"""Naver Pay (단건 결제형) — live when credentials exist, otherwise local demo."""

from __future__ import annotations

import os
import secrets
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx

FORCE_DEMO = os.getenv("MOMODANCE_NAVERPAY_DEMO", "").lower() in {
    "1",
    "true",
    "yes",
}


def _env(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key, "").strip()
        if value:
            return value
    return None


def client_id() -> str | None:
    return _env("NAVERPAY_CLIENT_ID", "NAVER_PAY_CLIENT_ID")


def client_secret() -> str | None:
    return _env("NAVERPAY_CLIENT_SECRET", "NAVER_PAY_CLIENT_SECRET")


def chain_id() -> str | None:
    return _env("NAVERPAY_CHAIN_ID", "NAVER_PAY_CHAIN_ID")


def partner_id() -> str | None:
    return _env("NAVERPAY_PARTNER_ID", "NAVER_PAY_PARTNER_ID")


def configured() -> bool:
    return bool(client_id() and client_secret() and chain_id() and partner_id())


def mode() -> str:
    if FORCE_DEMO or not configured():
        return "demo"
    return "live"


def is_production() -> bool:
    env = (_env("NAVERPAY_ENV") or "dev").lower()
    return env in {"live", "prod", "production"}


def reserve_api_url() -> str:
    pid = partner_id()
    assert pid
    host = "apis.naver.com" if is_production() else "dev.apis.naver.com"
    return f"https://{host}/{pid}/naverpay/payments/v2.2/reserve"


def apply_api_url() -> str:
    if is_production():
        return (
            "https://pay.paygate.naver.com/naverpay-partner/"
            "naverpay/payments/v2.2/apply/payment"
        )
    return (
        "https://dev-pay.paygate.naver.com/naverpay-partner/"
        "naverpay/payments/v2.2/apply/payment"
    )


def checkout_url(reserve_id: str) -> str:
    if is_production():
        return f"https://pay.naver.com/payments/{reserve_id}"
    return f"https://test-pay.naver.com/payments/{reserve_id}"


def make_merchant_pay_key(order_id: int) -> str:
    return f"md-{order_id}-{secrets.token_hex(8)}"


def merchant_user_key(*, user_id: int | None, guest_token: str | None, order_id: int) -> str:
    if user_id is not None:
        return f"user-{user_id}"
    if guest_token:
        return f"guest-{guest_token[:16]}"
    return f"order-{order_id}"


def item_name_for_order(order: Any) -> str:
    items = list(getattr(order, "items", []) or [])
    if not items:
        return f"momodance #{order.id}"
    first = items[0].name
    if len(items) == 1:
        return first[:100]
    return f"{first} 외 {len(items) - 1}건"[:100]


def product_items_for_order(order: Any) -> list[dict[str, Any]]:
    items = list(getattr(order, "items", []) or [])
    if not items:
        return [
            {
                "categoryType": "PRODUCT",
                "categoryId": "GENERAL",
                "uid": f"order-{order.id}",
                "name": f"momodance #{order.id}",
                "count": 1,
            }
        ]
    out: list[dict[str, Any]] = []
    for item in items:
        out.append(
            {
                "categoryType": "PRODUCT",
                "categoryId": "GENERAL",
                "uid": str(item.product_id),
                "name": str(item.name)[:100],
                "count": int(item.quantity or 1),
            }
        )
    return out


def _with_query(url: str, **params: str) -> str:
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    for key, value in params.items():
        if value is not None and value != "":
            query[key] = value
    return urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment)
    )


def _headers(*, idempotency: str | None = None) -> dict[str, str]:
    cid = client_id()
    secret = client_secret()
    chain = chain_id()
    assert cid and secret and chain
    headers = {
        "X-Naver-Client-Id": cid,
        "X-Naver-Client-Secret": secret,
        "X-NaverPay-Chain-Id": chain,
        "Content-Type": "application/json",
    }
    if idempotency:
        headers["X-NaverPay-Idempotency-Key"] = idempotency
    return headers


async def reserve_payment(
    *,
    order_id: int,
    merchant_user_key: str,
    product_name: str,
    product_count: int,
    total_amount: int,
    return_url: str,
    product_items: list[dict[str, Any]],
) -> dict[str, str]:
    """Reserve Naver Pay checkout. Returns merchant_pay_key, reserve_id, redirect_url, mode."""
    merchant_pay_key = make_merchant_pay_key(order_id)
    pay_mode = mode()

    if pay_mode == "demo":
        payment_id = f"demo_np_{secrets.token_hex(10)}"
        redirect_url = _with_query(
            return_url,
            demo="1",
            resultCode="Success",
            paymentId=payment_id,
            merchantPayKey=merchant_pay_key,
        )
        return {
            "mode": "demo",
            "merchant_pay_key": merchant_pay_key,
            "reserve_id": f"demo_rsv_{secrets.token_hex(6)}",
            "redirect_url": redirect_url,
            "payment_id": payment_id,
        }

    payload = {
        "merchantPayKey": merchant_pay_key,
        "merchantUserKey": merchant_user_key,
        "productName": product_name,
        "productCount": max(1, int(product_count)),
        "totalPayAmount": int(total_amount),
        "taxScopeAmount": int(total_amount),
        "taxExScopeAmount": 0,
        "returnUrl": return_url,
        "productItems": product_items,
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            reserve_api_url(),
            headers=_headers(),
            json=payload,
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("message") or body.get("code") or detail
        except Exception:
            pass
        raise RuntimeError(f"네이버페이 결제 예약 실패: {detail}")

    body = res.json() or {}
    # Some responses nest under body
    inner = body.get("body") if isinstance(body.get("body"), dict) else body
    code = str(body.get("code") or inner.get("code") or "")
    reserve_id = str(
        (inner or {}).get("reserveId")
        or body.get("reserveId")
        or ""
    )
    if code and code not in {"Success", "success"} and not reserve_id:
        message = body.get("message") or (inner or {}).get("message") or code
        raise RuntimeError(f"네이버페이 결제 예약 실패: {message}")
    if not reserve_id:
        raise RuntimeError("네이버페이 응답에 reserveId가 없습니다.")

    return {
        "mode": "live",
        "merchant_pay_key": merchant_pay_key,
        "reserve_id": reserve_id,
        "redirect_url": checkout_url(reserve_id),
        "payment_id": "",
    }


async def apply_payment(*, payment_id: str) -> dict[str, Any]:
    """Approve a reserved Naver Pay payment. Demo ids complete locally."""
    if payment_id.startswith("demo_np_") or mode() == "demo":
        return {
            "code": "Success",
            "body": {
                "paymentId": payment_id,
                "detail": {
                    "paymentId": payment_id,
                    "admissionState": "SUCCESS",
                    "totalPayAmount": 0,
                },
            },
            "demo": True,
        }

    async with httpx.AsyncClient(timeout=60.0) as client:
        res = await client.post(
            apply_api_url(),
            headers={
                **_headers(idempotency=secrets.token_hex(16)),
                "Content-Type": "application/x-www-form-urlencoded",
            },
            data={"paymentId": payment_id},
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("message") or body.get("code") or detail
        except Exception:
            pass
        raise RuntimeError(f"네이버페이 결제 승인 실패: {detail}")

    body = res.json() or {}
    code = str(body.get("code") or "")
    if code not in {"Success", "AlreadyComplete"}:
        message = body.get("message") or code or "승인 실패"
        raise RuntimeError(f"네이버페이 결제 승인 실패: {message}")
    return {**body, "demo": False}

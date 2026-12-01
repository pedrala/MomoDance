"""PayPal Checkout (Orders v2) — live when credentials exist, otherwise local demo."""

from __future__ import annotations

import base64
import os
import secrets
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx

FORCE_DEMO = os.getenv("MOMODANCE_PAYPAL_DEMO", "").lower() in {"1", "true", "yes"}


def _env(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key, "").strip()
        if value:
            return value
    return None


def client_id() -> str | None:
    return _env("PAYPAL_CLIENT_ID")


def client_secret() -> str | None:
    return _env("PAYPAL_CLIENT_SECRET")


def configured() -> bool:
    return bool(client_id() and client_secret())


def mode() -> str:
    if FORCE_DEMO or not configured():
        return "demo"
    return "live"


def api_base() -> str:
    env = (_env("PAYPAL_ENV") or "sandbox").lower()
    if env in {"live", "production", "prod"}:
        return "https://api-m.paypal.com"
    return "https://api-m.sandbox.paypal.com"


def amount_payload(total_krw: int) -> dict[str, str]:
    """PayPal amount. Default converts KRW→USD for sandbox-friendly checkout."""
    currency = (_env("PAYPAL_CURRENCY") or "USD").upper()
    if currency == "KRW":
        return {"currency_code": "KRW", "value": str(max(1, int(total_krw)))}
    try:
        rate = float(_env("PAYPAL_KRW_PER_USD") or "1350")
    except ValueError:
        rate = 1350.0
    rate = rate if rate > 0 else 1350.0
    usd = max(0.01, round(total_krw / rate, 2))
    return {"currency_code": "USD", "value": f"{usd:.2f}"}


def item_name_for_order(order: Any) -> str:
    items = list(getattr(order, "items", []) or [])
    if not items:
        return f"momodance #{order.id}"
    first = items[0].name
    if len(items) == 1:
        return first[:120]
    return f"{first} +{len(items) - 1}"[:120]


def _with_query(url: str, **params: str) -> str:
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    for key, value in params.items():
        if value:
            query[key] = value
    return urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment)
    )


async def _access_token(client: httpx.AsyncClient) -> str:
    cid = client_id()
    secret = client_secret()
    assert cid and secret
    basic = base64.b64encode(f"{cid}:{secret}".encode()).decode()
    res = await client.post(
        f"{api_base()}/v1/oauth2/token",
        headers={
            "Authorization": f"Basic {basic}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        data={"grant_type": "client_credentials"},
    )
    if res.status_code >= 400:
        raise RuntimeError(f"PayPal 토큰 발급 실패: {res.text}")
    token = (res.json() or {}).get("access_token")
    if not token:
        raise RuntimeError("PayPal access_token이 없습니다.")
    return str(token)


async def create_order(
    *,
    order_id: int,
    item_name: str,
    total_amount_krw: int,
    return_url: str,
    cancel_url: str,
) -> dict[str, str]:
    """Create a PayPal order. Returns paypal_order_id, redirect_url, mode."""
    pay_mode = mode()
    if pay_mode == "demo":
        paypal_id = f"demo_pp_{secrets.token_hex(8)}"
        redirect_url = _with_query(return_url, demo="1", token=paypal_id)
        return {
            "mode": "demo",
            "paypal_order_id": paypal_id,
            "redirect_url": redirect_url,
        }

    amount = amount_payload(total_amount_krw)
    payload = {
        "intent": "CAPTURE",
        "purchase_units": [
            {
                "reference_id": str(order_id),
                "description": item_name,
                "amount": amount,
            }
        ],
        "application_context": {
            "brand_name": "momodance",
            "landing_page": "NO_PREFERENCE",
            "user_action": "PAY_NOW",
            "return_url": return_url,
            "cancel_url": cancel_url,
        },
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        token = await _access_token(client)
        res = await client.post(
            f"{api_base()}/v2/checkout/orders",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            json=payload,
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("message") or body.get("name") or detail
        except Exception:
            pass
        raise RuntimeError(f"PayPal 주문 생성 실패: {detail}")

    body = res.json()
    paypal_id = str(body.get("id") or "")
    approve = ""
    for link in body.get("links") or []:
        if link.get("rel") == "approve" and link.get("href"):
            approve = str(link["href"])
            break
    if not paypal_id or not approve:
        raise RuntimeError("PayPal 응답에 order id / approve URL이 없습니다.")
    return {
        "mode": "live",
        "paypal_order_id": paypal_id,
        "redirect_url": approve,
    }


async def capture_order(*, paypal_order_id: str) -> dict[str, Any]:
    """Capture an approved PayPal order. Demo ids complete locally."""
    if paypal_order_id.startswith("demo_pp_") or mode() == "demo":
        return {
            "id": paypal_order_id,
            "status": "COMPLETED",
            "capture_id": f"DEMO-PP-{secrets.token_hex(4).upper()}",
            "demo": True,
        }

    async with httpx.AsyncClient(timeout=30.0) as client:
        token = await _access_token(client)
        res = await client.post(
            f"{api_base()}/v2/checkout/orders/{paypal_order_id}/capture",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            json={},
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("message") or body.get("name") or detail
        except Exception:
            pass
        raise RuntimeError(f"PayPal 결제 승인 실패: {detail}")

    body = res.json()
    status = str(body.get("status") or "")
    capture_id = paypal_order_id
    try:
        units = body.get("purchase_units") or []
        payments = (units[0] or {}).get("payments") or {}
        captures = payments.get("captures") or []
        if captures:
            capture_id = str(captures[0].get("id") or capture_id)
    except Exception:
        pass
    if status and status not in {"COMPLETED", "APPROVED"}:
        # Some responses nest status on capture
        pass
    return {**body, "capture_id": capture_id[:64], "demo": False}

"""Toss Payments (Toss Pay) — live when secret key exists, otherwise local demo."""

from __future__ import annotations

import base64
import os
import secrets
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx

FORCE_DEMO = os.getenv("MOMODANCE_TOSSPAY_DEMO", "").lower() in {"1", "true", "yes"}
API_BASE = "https://api.tosspayments.com"


def _env(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key, "").strip()
        if value:
            return value
    return None


def secret_key() -> str | None:
    return _env("TOSS_SECRET_KEY", "TOSSPAYMENTS_SECRET_KEY")


def client_key() -> str | None:
    return _env("TOSS_CLIENT_KEY", "TOSSPAYMENTS_CLIENT_KEY")


def configured() -> bool:
    return bool(secret_key())


def mode() -> str:
    if FORCE_DEMO or not configured():
        return "demo"
    return "live"


def make_order_id(order_id: int) -> str:
    """Toss orderId: 6–64 chars, [A-Za-z0-9-_=]."""
    return f"md-{order_id}-{secrets.token_hex(8)}"


def item_name_for_order(order: Any) -> str:
    items = list(getattr(order, "items", []) or [])
    if not items:
        return f"momodance #{order.id}"
    first = items[0].name
    if len(items) == 1:
        return first[:100]
    return f"{first} 외 {len(items) - 1}건"[:100]


def _with_query(url: str, **params: str) -> str:
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    for key, value in params.items():
        if value is not None and value != "":
            query[key] = value
    return urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment)
    )


def _auth_header() -> str:
    key = secret_key()
    assert key
    encoded = base64.b64encode(f"{key}:".encode()).decode()
    return f"Basic {encoded}"


async def create_payment(
    *,
    order_id: int,
    order_name: str,
    amount: int,
    success_url: str,
    fail_url: str,
) -> dict[str, str]:
    """Create a Toss Pay checkout window. Returns toss_order_id, redirect_url, mode."""
    toss_order_id = make_order_id(order_id)
    pay_mode = mode()

    if pay_mode == "demo":
        payment_key = f"demo_toss_{secrets.token_hex(10)}"
        redirect_url = _with_query(
            success_url,
            demo="1",
            paymentKey=payment_key,
            orderId=toss_order_id,
            amount=str(amount),
        )
        return {
            "mode": "demo",
            "toss_order_id": toss_order_id,
            "redirect_url": redirect_url,
            "payment_key": payment_key,
        }

    payload = {
        "method": "CARD",
        "amount": int(amount),
        "orderId": toss_order_id,
        "orderName": order_name,
        "successUrl": success_url,
        "failUrl": fail_url,
        "flowMode": "DIRECT",
        "easyPay": "TOSSPAY",
        "currency": "KRW",
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            f"{API_BASE}/v1/payments",
            headers={
                "Authorization": _auth_header(),
                "Content-Type": "application/json",
            },
            json=payload,
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("message") or body.get("code") or detail
        except Exception:
            pass
        raise RuntimeError(f"토스페이 결제 생성 실패: {detail}")

    body = res.json()
    checkout = body.get("checkout") or {}
    redirect = str(checkout.get("url") or "")
    if not redirect:
        raise RuntimeError("토스페이 응답에 checkout.url이 없습니다.")
    return {
        "mode": "live",
        "toss_order_id": toss_order_id,
        "redirect_url": redirect,
        "payment_key": str(body.get("paymentKey") or ""),
    }


async def confirm_payment(
    *,
    payment_key: str,
    toss_order_id: str,
    amount: int,
) -> dict[str, Any]:
    """Confirm an authorized Toss payment. Demo keys complete locally."""
    if payment_key.startswith("demo_toss_") or mode() == "demo":
        return {
            "paymentKey": payment_key,
            "orderId": toss_order_id,
            "status": "DONE",
            "totalAmount": amount,
            "demo": True,
        }

    payload = {
        "paymentKey": payment_key,
        "orderId": toss_order_id,
        "amount": int(amount),
    }
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.post(
            f"{API_BASE}/v1/payments/confirm",
            headers={
                "Authorization": _auth_header(),
                "Content-Type": "application/json",
            },
            json=payload,
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("message") or body.get("code") or detail
        except Exception:
            pass
        raise RuntimeError(f"토스페이 결제 승인 실패: {detail}")

    body = res.json()
    return {**body, "demo": False}

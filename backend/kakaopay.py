"""Kakao Pay helpers — live API when configured, otherwise local demo redirect."""

from __future__ import annotations

import os
import secrets
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx

FORCE_DEMO = os.getenv("MOMOSTATION_KAKAOPAY_DEMO", "").lower() in {"1", "true", "yes"}

READY_URL = "https://kapi.kakao.com/v1/payment/ready"
APPROVE_URL = "https://kapi.kakao.com/v1/payment/approve"


def _env(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key, "").strip()
        if value:
            return value
    return None


def admin_key() -> str | None:
    return _env("KAKAO_ADMIN_KEY", "KAKAO_PAY_ADMIN_KEY")


def cid() -> str:
    return _env("KAKAO_PAY_CID") or "TCANKOR"


def configured() -> bool:
    return bool(admin_key())


def mode() -> str:
    if FORCE_DEMO or not configured():
        return "demo"
    return "live"


def _with_query(url: str, **params: str) -> str:
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    for key, value in params.items():
        if value:
            query[key] = value
    return urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment)
    )


def partner_user_id(*, user_id: int | None, guest_token: str | None, order_id: int) -> str:
    if user_id is not None:
        return f"user-{user_id}"
    if guest_token:
        return f"guest-{guest_token[:16]}"
    return f"order-{order_id}"


def item_name_for_order(order: Any) -> str:
    items = list(getattr(order, "items", []) or [])
    if not items:
        return f"MomoStation #{order.id}"
    first = items[0].name
    if len(items) == 1:
        return first[:100]
    return f"{first} 외 {len(items) - 1}건"[:100]


async def ready(
    *,
    order_id: int,
    partner_user_id: str,
    item_name: str,
    quantity: int,
    total_amount: int,
    approval_url: str,
    cancel_url: str,
    fail_url: str,
) -> dict[str, str]:
    """Start Kakao Pay. Returns tid, redirect_url, mode."""
    pay_mode = mode()
    if pay_mode == "demo":
        tid = f"demo_tid_{secrets.token_hex(8)}"
        redirect_url = _with_query(approval_url, demo="1", tid=tid)
        return {"mode": "demo", "tid": tid, "redirect_url": redirect_url}

    key = admin_key()
    assert key
    data = {
        "cid": cid(),
        "partner_order_id": str(order_id),
        "partner_user_id": partner_user_id,
        "item_name": item_name,
        "quantity": max(1, quantity),
        "total_amount": total_amount,
        "tax_free_amount": 0,
        "approval_url": approval_url,
        "cancel_url": cancel_url,
        "fail_url": fail_url,
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        res = await client.post(
            READY_URL,
            headers={
                "Authorization": f"KakaoAK {key}",
                "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
            },
            data=data,
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("msg") or body.get("error_message") or detail
        except Exception:
            pass
        raise RuntimeError(f"카카오페이 준비 실패: {detail}")

    body = res.json()
    tid = str(body.get("tid") or "")
    redirect_url = (
        body.get("next_redirect_pc_url")
        or body.get("next_redirect_mobile_url")
        or body.get("next_redirect_app_url")
        or ""
    )
    if not tid or not redirect_url:
        raise RuntimeError("카카오페이 응답에 tid/redirect가 없습니다.")
    return {"mode": "live", "tid": tid, "redirect_url": redirect_url}


async def approve(
    *,
    tid: str,
    order_id: int,
    partner_user_id: str,
    pg_token: str,
) -> dict[str, Any]:
    """Approve payment. Demo tid/pg_token completes locally."""
    if tid.startswith("demo_tid_") or mode() == "demo":
        return {
            "aid": f"DEMO-KPAY-{secrets.token_hex(4).upper()}",
            "payment_method_type": "MONEY",
            "demo": True,
        }

    key = admin_key()
    if not key:
        raise RuntimeError("카카오페이 Admin Key가 설정되지 않았습니다.")

    data = {
        "cid": cid(),
        "tid": tid,
        "partner_order_id": str(order_id),
        "partner_user_id": partner_user_id,
        "pg_token": pg_token,
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        res = await client.post(
            APPROVE_URL,
            headers={
                "Authorization": f"KakaoAK {key}",
                "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
            },
            data=data,
        )
    if res.status_code >= 400:
        detail = res.text
        try:
            body = res.json()
            detail = body.get("msg") or body.get("error_message") or detail
        except Exception:
            pass
        raise RuntimeError(f"카카오페이 승인 실패: {detail}")

    body = res.json()
    aid = str(body.get("aid") or body.get("tid") or f"KPAY-{order_id}")
    return {**body, "aid": aid, "demo": False}

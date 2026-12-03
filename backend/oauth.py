"""Social login helpers for Google / Apple / Kakao (real OAuth or local demo)."""

from __future__ import annotations

import os
import secrets
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlencode

import httpx
from jose import jwt

PROVIDERS = ("google", "apple", "kakao")

API_BASE = os.getenv("MOMODANCE_API_URL", "http://127.0.0.1:8000").rstrip("/")
FRONTEND_BASE = os.getenv("MOMODANCE_FRONTEND_URL", "http://127.0.0.1:3000").rstrip("/")
# Force demo even when credentials exist: MOMODANCE_OAUTH_DEMO=1
FORCE_DEMO = os.getenv("MOMODANCE_OAUTH_DEMO", "").lower() in {"1", "true", "yes"}


@dataclass
class OAuthIdentity:
    provider: str
    provider_id: str
    email: str
    name: str
    picture_url: str | None = None


def _env(*keys: str) -> str | None:
    for key in keys:
        value = os.getenv(key, "").strip()
        if value:
            return value
    return None


def google_configured() -> bool:
    return bool(_env("GOOGLE_CLIENT_ID") and _env("GOOGLE_CLIENT_SECRET"))


def kakao_configured() -> bool:
    return bool(_env("KAKAO_REST_API_KEY") or _env("KAKAO_CLIENT_ID"))


def apple_configured() -> bool:
    return bool(
        _env("APPLE_CLIENT_ID")
        and _env("APPLE_TEAM_ID")
        and _env("APPLE_KEY_ID")
        and (_env("APPLE_PRIVATE_KEY") or _env("APPLE_PRIVATE_KEY_PATH"))
    )


def provider_mode(provider: str) -> str:
    if FORCE_DEMO:
        return "demo"
    if provider == "google" and google_configured():
        return "oauth"
    if provider == "kakao" and kakao_configured():
        return "oauth"
    if provider == "apple" and apple_configured():
        return "oauth"
    return "demo"


def list_providers() -> list[dict[str, str]]:
    return [
        {
            "id": provider,
            "mode": provider_mode(provider),
            "start_url": f"{API_BASE}/api/auth/oauth/{provider}/start",
        }
        for provider in PROVIDERS
    ]


def callback_url(provider: str) -> str:
    return f"{API_BASE}/api/auth/oauth/{provider}/callback"


def default_frontend_redirect() -> str:
    return f"{FRONTEND_BASE}/auth/callback"


def _secret() -> str:
    return os.getenv("MOMODANCE_SECRET", "momodance-dev-secret-change-me")


def build_state(frontend_redirect: str, provider: str | None = None) -> str:
    nonce = secrets.token_urlsafe(12)
    payload: dict = {
        "r": frontend_redirect,
        "n": nonce,
        "exp": int(time.time()) + 600,
    }
    if provider:
        payload["p"] = provider
        payload["demo"] = True
    return jwt.encode(payload, _secret(), algorithm="HS256")


def parse_state(state: str) -> str:
    try:
        payload = jwt.decode(state, _secret(), algorithms=["HS256"])
        return str(payload.get("r") or default_frontend_redirect())
    except Exception:
        return default_frontend_redirect()


def validate_demo_state(state: str, provider: str) -> str:
    """Return frontend redirect if demo state is valid for provider."""
    try:
        payload = jwt.decode(state, _secret(), algorithms=["HS256"])
    except Exception as exc:
        raise ValueError("invalid_state") from exc
    if not payload.get("demo"):
        raise ValueError("not_demo_state")
    if str(payload.get("p") or "") != provider:
        raise ValueError("provider_mismatch")
    return str(payload.get("r") or default_frontend_redirect())


def consent_url(provider: str, state: str, frontend_redirect: str | None = None) -> str:
    """Build consent page URL, preserving locale prefix from the callback redirect."""
    redirect = frontend_redirect or default_frontend_redirect()
    if "/auth/callback" in redirect:
        origin_and_locale = redirect.split("/auth/callback", 1)[0]
    else:
        origin_and_locale = FRONTEND_BASE
    return (
        f"{origin_and_locale}/auth/oauth/consent"
        f"?{urlencode({'provider': provider, 'state': state})}"
    )


def authorization_url(provider: str, state: str) -> str:
    redirect_uri = callback_url(provider)
    if provider == "google":
        params = {
            "client_id": _env("GOOGLE_CLIENT_ID"),
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "online",
            "include_granted_scopes": "true",
            "state": state,
            "prompt": "select_account",
        }
        return f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"

    if provider == "kakao":
        client_id = _env("KAKAO_REST_API_KEY") or _env("KAKAO_CLIENT_ID")
        params = {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "state": state,
            # Nickname and profile photo, so the site can use the Kakao picture.
            "scope": "profile_nickname,profile_image",
        }
        return f"https://kauth.kakao.com/oauth/authorize?{urlencode(params)}"

    if provider == "apple":
        params = {
            "client_id": _env("APPLE_CLIENT_ID"),
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "response_mode": "query",
            "scope": "name email",
            "state": state,
        }
        return f"https://appleid.apple.com/auth/authorize?{urlencode(params)}"

    raise ValueError(f"Unknown provider: {provider}")


def _apple_client_secret() -> str:
    private_key = _env("APPLE_PRIVATE_KEY")
    if not private_key:
        path = _env("APPLE_PRIVATE_KEY_PATH")
        if not path:
            raise RuntimeError("Apple private key missing")
        private_key = open(path, encoding="utf-8").read()
    private_key = private_key.replace("\\n", "\n")
    now = int(time.time())
    headers = {"kid": _env("APPLE_KEY_ID")}
    payload = {
        "iss": _env("APPLE_TEAM_ID"),
        "iat": now,
        "exp": now + 60 * 30,
        "aud": "https://appleid.apple.com",
        "sub": _env("APPLE_CLIENT_ID"),
    }
    return jwt.encode(payload, private_key, algorithm="ES256", headers=headers)


def exchange_code(provider: str, code: str) -> OAuthIdentity:
    redirect_uri = callback_url(provider)
    if provider == "google":
        return _exchange_google(code, redirect_uri)
    if provider == "kakao":
        return _exchange_kakao(code, redirect_uri)
    if provider == "apple":
        return _exchange_apple(code, redirect_uri)
    raise ValueError(f"Unknown provider: {provider}")


def _exchange_google(code: str, redirect_uri: str) -> OAuthIdentity:
    with httpx.Client(timeout=20) as client:
        token_res = client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": _env("GOOGLE_CLIENT_ID"),
                "client_secret": _env("GOOGLE_CLIENT_SECRET"),
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
        )
        token_res.raise_for_status()
        access_token = token_res.json()["access_token"]
        info_res = client.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        info_res.raise_for_status()
        info = info_res.json()

    provider_id = str(info.get("sub") or "")
    email = str(info.get("email") or f"google_{provider_id}@oauth.momodance.app").lower()
    name = str(info.get("name") or info.get("given_name") or "Google User")
    if not provider_id:
        raise RuntimeError("Google user id missing")
    return OAuthIdentity("google", provider_id, email, name)


def _exchange_kakao(code: str, redirect_uri: str) -> OAuthIdentity:
    client_id = _env("KAKAO_REST_API_KEY") or _env("KAKAO_CLIENT_ID")
    data: dict[str, Any] = {
        "grant_type": "authorization_code",
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "code": code,
    }
    secret = _env("KAKAO_CLIENT_SECRET")
    if secret:
        data["client_secret"] = secret

    with httpx.Client(timeout=20) as client:
        token_res = client.post("https://kauth.kakao.com/oauth/token", data=data)
        token_res.raise_for_status()
        access_token = token_res.json()["access_token"]
        info_res = client.get(
            "https://kapi.kakao.com/v2/user/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        info_res.raise_for_status()
        info = info_res.json()

    provider_id = str(info.get("id") or "")
    kakao_account = info.get("kakao_account") or {}
    profile = kakao_account.get("profile") or info.get("properties") or {}
    email = str(
        kakao_account.get("email") or f"kakao_{provider_id}@oauth.momodance.app"
    ).lower()
    name = str(profile.get("nickname") or "카카오 사용자")
    if not provider_id:
        raise RuntimeError("Kakao user id missing")
    picture = (
        profile.get("profile_image_url")
        or profile.get("thumbnail_image_url")
        or (info.get("properties") or {}).get("profile_image")
        or (info.get("properties") or {}).get("thumbnail_image")
    )
    picture_url = str(picture).strip() if picture else None
    return OAuthIdentity("kakao", provider_id, email, name, picture_url or None)


def _exchange_apple(code: str, redirect_uri: str) -> OAuthIdentity:
    with httpx.Client(timeout=20) as client:
        token_res = client.post(
            "https://appleid.apple.com/auth/token",
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri,
                "client_id": _env("APPLE_CLIENT_ID"),
                "client_secret": _apple_client_secret(),
            },
        )
        token_res.raise_for_status()
        token_payload = token_res.json()
        id_token = token_payload.get("id_token")
        if not id_token:
            raise RuntimeError("Apple id_token missing")
        claims = jwt.get_unverified_claims(id_token)

    provider_id = str(claims.get("sub") or "")
    email = str(claims.get("email") or f"apple_{provider_id}@oauth.momodance.app").lower()
    name = "Apple User"
    if not provider_id:
        raise RuntimeError("Apple user id missing")
    return OAuthIdentity("apple", provider_id, email, name)


def demo_identity(provider: str) -> OAuthIdentity:
    if provider not in PROVIDERS:
        raise ValueError(f"Unknown provider: {provider}")
    labels = {
        "google": ("Google", "google"),
        "apple": ("Apple", "apple"),
        "kakao": ("카카오", "kakao"),
    }
    label, slug = labels[provider]
    return OAuthIdentity(
        provider=provider,
        provider_id=f"demo-{slug}",
        email=f"{slug}.demo@momodance.app",
        name=f"{label} 데모",
    )

"""Standalone admin auth (not storefront users). Defaults: admin / admin."""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from auth import ALGORITHM, SECRET_KEY

security = HTTPBearer(auto_error=False)

ADMIN_USERNAME = (os.getenv("ADMIN_USERNAME") or "admin").strip()
ADMIN_PASSWORD = (os.getenv("ADMIN_PASSWORD") or "admin").strip()
ADMIN_TOKEN_HOURS = 12


def create_admin_token() -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=ADMIN_TOKEN_HOURS)
    payload = {"sub": "admin", "role": "admin", "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def verify_admin_credentials(username: str, password: str) -> bool:
    return username.strip() == ADMIN_USERNAME and password == ADMIN_PASSWORD


def get_current_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="관리자 로그인이 필요합니다.",
        )
    try:
        payload = jwt.decode(
            credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM]
        )
        if payload.get("role") != "admin" or payload.get("sub") != "admin":
            raise JWTError("not admin")
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="유효하지 않은 관리자 토큰입니다.",
        )
    return "admin"

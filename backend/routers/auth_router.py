import secrets
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from auth import (
    create_access_token,
    create_password_reset_token,
    get_current_user,
    hash_password,
    parse_password_reset_token,
    verify_password,
)
from database import get_db
from models import User
import oauth
from photos import (
    apply_kakao_profile,
    delete_user_photo,
    save_user_photo,
    set_profile_photo,
    user_to_out,
)
from style_tags import serialize_style_tags
from schemas import (
    AuthProviderOut,
    ChangePasswordRequest,
    FindIdRequest,
    FindIdResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    FoundAccountOut,
    LoginRequest,
    OAuthDemoRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
    UserOut,
    UserProfileUpdate,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: User) -> TokenResponse:
    return TokenResponse(
        access_token=create_access_token(user.id),
        user=user_to_out(user),
    )


def _upsert_oauth_user(db: Session, identity: oauth.OAuthIdentity) -> User:
    user = (
        db.query(User)
        .filter(
            User.auth_provider == identity.provider,
            User.provider_id == identity.provider_id,
        )
        .first()
    )
    if user:
        if identity.name and user.name != identity.name:
            user.name = identity.name[:100]
        if identity.email and user.email != identity.email:
            # keep stable email unless empty placeholder collision
            clash = (
                db.query(User)
                .filter(User.email == identity.email, User.id != user.id)
                .first()
            )
            if not clash:
                user.email = identity.email
        db.commit()
        db.refresh(user)
        return _with_kakao_profile(db, user, identity)

    by_email = db.query(User).filter(User.email == identity.email.lower()).first()
    if by_email:
        # Link existing email account to this social provider
        by_email.auth_provider = identity.provider
        by_email.provider_id = identity.provider_id
        if identity.name:
            by_email.name = identity.name[:100]
        db.commit()
        db.refresh(by_email)
        return _with_kakao_profile(db, by_email, identity)

    user = User(
        email=identity.email.lower(),
        name=identity.name[:100],
        hashed_password=hash_password(secrets.token_urlsafe(32)),
        auth_provider=identity.provider,
        provider_id=identity.provider_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _with_kakao_profile(db, user, identity)


def _with_kakao_profile(db: Session, user: User, identity: oauth.OAuthIdentity) -> User:
    if identity.provider == "kakao" and identity.picture_url:
        return apply_kakao_profile(db, user, identity.picture_url)
    return user


def _frontend_with_token(redirect: str, token: str) -> str:
    sep = "&" if "?" in redirect else "?"
    return f"{redirect}{sep}{urlencode({'token': token})}"


def _frontend_with_error(redirect: str, detail: str) -> str:
    sep = "&" if "?" in redirect else "?"
    return f"{redirect}{sep}{urlencode({'error': detail})}"


@router.post("/signup", response_model=TokenResponse)
def signup(body: SignupRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = body.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="이미 가입된 이메일입니다.",
        )

    user = User(
        email=email,
        name=body.name.strip(),
        hashed_password=hash_password(body.password),
        auth_provider="email",
        provider_id=None,
        usual_size=body.usual_size,
        style_tags=serialize_style_tags(body.style_tags),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _token_response(user)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = body.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if (
        not user
        or not user.hashed_password
        or user.auth_provider != "email"
        or not verify_password(body.password, user.hashed_password)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="이메일 또는 비밀번호가 올바르지 않습니다.",
        )
    return _token_response(user)


def _normalize_phone(value: str | None) -> str:
    if not value:
        return ""
    return "".join(ch for ch in value if ch.isdigit())


def _mask_email(email: str) -> str:
    local, _, domain = email.partition("@")
    if not domain:
        return "***"
    if len(local) <= 2:
        masked_local = local[:1] + "*"
    else:
        masked_local = local[:2] + "*" * max(1, len(local) - 2)
    return f"{masked_local}@{domain}"


@router.get("/providers", response_model=list[AuthProviderOut])
def providers() -> list[AuthProviderOut]:
    return [AuthProviderOut(**item) for item in oauth.list_providers()]


@router.post("/find-id", response_model=FindIdResponse)
def find_id(body: FindIdRequest, db: Session = Depends(get_db)) -> FindIdResponse:
    name = body.name.strip()
    phone_digits = _normalize_phone(body.phone)
    if len(phone_digits) < 9:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="연락처를 확인해 주세요.",
        )

    candidates = db.query(User).filter(User.name == name).all()
    matched: list[FoundAccountOut] = []
    for user in candidates:
        if _normalize_phone(user.phone) != phone_digits:
            continue
        matched.append(
            FoundAccountOut(
                email_masked=_mask_email(user.email),
                auth_provider=user.auth_provider or "email",
            )
        )

    if not matched:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="일치하는 계정을 찾지 못했습니다. 이름·연락처를 확인해 주세요.",
        )
    return FindIdResponse(accounts=matched)


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    body: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> ForgotPasswordResponse:
    email = body.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()

    # Avoid email enumeration for missing accounts
    if not user:
        return ForgotPasswordResponse(
            message="가입된 이메일이면 비밀번호 재설정 안내를 보냅니다. (데모: 계정이 없으면 토큰이 발급되지 않습니다.)",
            reset_token=None,
            auth_provider=None,
        )

    if body.name and body.name.strip() and body.name.strip() != user.name:
        return ForgotPasswordResponse(
            message="이름 또는 이메일이 일치하지 않습니다.",
            reset_token=None,
            auth_provider=user.auth_provider,
        )

    if user.auth_provider != "email":
        return ForgotPasswordResponse(
            message=f"이 계정은 {user.auth_provider} 로그인 전용입니다. 소셜 로그인으로 접속해 주세요.",
            reset_token=None,
            auth_provider=user.auth_provider,
        )

    token = create_password_reset_token(user.id)
    return ForgotPasswordResponse(
        message="비밀번호 재설정 링크를 준비했습니다. (데모: 메일 대신 아래 링크로 이동합니다.)",
        reset_token=token,
        auth_provider="email",
    )


@router.post("/reset-password")
def reset_password(
    body: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    try:
        user_id = parse_password_reset_token(body.token)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="재설정 링크가 만료되었거나 올바르지 않습니다.",
        ) from None

    user = db.get(User, user_id)
    if not user or user.auth_provider != "email":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="재설정할 수 있는 계정이 아닙니다.",
        )

    user.hashed_password = hash_password(body.password)
    db.commit()
    return {"message": "비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요."}


@router.post("/change-password")
def change_password(
    body: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    if (user.auth_provider or "email") != "email":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="소셜 로그인 계정은 비밀번호를 변경할 수 없습니다.",
        )
    if not user.hashed_password or not verify_password(
        body.current_password,
        user.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="현재 비밀번호가 올바르지 않습니다.",
        )
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="새 비밀번호는 현재 비밀번호와 달라야 합니다.",
        )
    user.hashed_password = hash_password(body.new_password)
    db.commit()
    return {"message": "비밀번호가 변경되었습니다."}


@router.get("/oauth/{provider}/start")
def oauth_start(
    provider: str,
    redirect: str | None = Query(default=None),
):
    provider = provider.lower().strip()
    if provider not in oauth.PROVIDERS:
        raise HTTPException(status_code=404, detail="지원하지 않는 로그인 수단입니다.")

    frontend_redirect = (redirect or oauth.default_frontend_redirect()).strip()
    if not frontend_redirect.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="잘못된 redirect URL입니다.")

    mode = oauth.provider_mode(provider)
    if mode == "demo":
        # Local simulation of provider consent (no instant login)
        state = oauth.build_state(frontend_redirect, provider=provider)
        return RedirectResponse(
            url=oauth.consent_url(provider, state, frontend_redirect),
            status_code=302,
        )

    state = oauth.build_state(frontend_redirect)
    return RedirectResponse(url=oauth.authorization_url(provider, state), status_code=302)


@router.get("/oauth/{provider}/callback")
def oauth_callback(
    provider: str,
    db: Session = Depends(get_db),
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
):
    provider = provider.lower().strip()
    frontend_redirect = oauth.parse_state(state) if state else oauth.default_frontend_redirect()

    if provider not in oauth.PROVIDERS:
        return RedirectResponse(
            url=_frontend_with_error(frontend_redirect, "unsupported_provider"),
            status_code=302,
        )
    if error:
        return RedirectResponse(
            url=_frontend_with_error(frontend_redirect, error),
            status_code=302,
        )
    if not code:
        return RedirectResponse(
            url=_frontend_with_error(frontend_redirect, "missing_code"),
            status_code=302,
        )

    try:
        identity = oauth.exchange_code(provider, code)
        user = _upsert_oauth_user(db, identity)
        token = create_access_token(user.id)
        return RedirectResponse(
            url=_frontend_with_token(frontend_redirect, token),
            status_code=302,
        )
    except Exception:
        return RedirectResponse(
            url=_frontend_with_error(frontend_redirect, "oauth_failed"),
            status_code=302,
        )


@router.post("/oauth/demo", response_model=TokenResponse)
def oauth_demo(body: OAuthDemoRequest, db: Session = Depends(get_db)) -> TokenResponse:
    provider = body.provider.lower().strip()
    if provider not in oauth.PROVIDERS:
        raise HTTPException(status_code=400, detail="지원하지 않는 로그인 수단입니다.")
    if oauth.provider_mode(provider) != "demo":
        raise HTTPException(
            status_code=400,
            detail="이 제공자는 실제 OAuth로 설정되어 있습니다. 시작 URL을 사용하세요.",
        )
    if not body.state:
        raise HTTPException(
            status_code=400,
            detail="OAuth state가 필요합니다. 로그인 버튼으로 다시 시작해 주세요.",
        )
    try:
        oauth.validate_demo_state(body.state, provider)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="만료되었거나 잘못된 로그인 요청입니다. 다시 시도해 주세요.",
        ) from None
    identity = oauth.demo_identity(provider)
    user = _upsert_oauth_user(db, identity)
    return _token_response(user)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return user_to_out(user)


@router.patch("/me", response_model=UserOut)
def update_me(
    body: UserProfileUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    data = body.model_dump(exclude_unset=True)
    if "name" in data and data["name"] is not None:
        user.name = data["name"].strip()
    for field in (
        "usual_size",
        "phone",
        "address",
        "address_detail",
        "card_number",
        "card_expiry",
    ):
        if field in data:
            setattr(user, field, data[field])
    # An empty list clears the tags; leaving the field out keeps them as they are.
    if data.get("style_tags") is not None:
        user.style_tags = serialize_style_tags(data["style_tags"])
    db.commit()
    db.refresh(user)
    return user_to_out(user)


@router.post("/photos", response_model=UserOut)
async def upload_photo(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = await save_user_photo(db, user, file)
    return user_to_out(updated)


@router.delete("/photos/{photo_id}", response_model=UserOut)
def remove_photo(
    photo_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = delete_user_photo(db, user, photo_id)
    return user_to_out(updated)


@router.post("/photos/{photo_id}/profile", response_model=UserOut)
def choose_profile_photo(
    photo_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = set_profile_photo(db, user, photo_id)
    return user_to_out(updated)

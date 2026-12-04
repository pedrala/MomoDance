from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from admin_auth import (
    create_admin_token,
    get_current_admin,
    verify_admin_credentials,
)
from data.products import get_by_id
from database import get_db
from models import ProductInquiry, User

router = APIRouter(prefix="/api/admin", tags=["admin"])


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class AdminLoginOut(BaseModel):
    token: str
    token_type: str = "bearer"


class AdminInquiryOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    user_id: int
    author_name: str
    question: str
    is_public: bool = True
    answer: str | None = None
    answered_at: str | None = None
    created_at: str


class AdminInquiryListOut(BaseModel):
    items: list[AdminInquiryOut]
    total_count: int


class AdminAnswerRequest(BaseModel):
    answer: str = Field(min_length=1, max_length=4000)


def _fmt(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.strftime("%Y.%m.%d %H:%M")


def _serialize(row: ProductInquiry) -> AdminInquiryOut:
    product = get_by_id(row.product_id)
    return AdminInquiryOut(
        id=row.id,
        product_id=row.product_id,
        product_name=(product or {}).get("name") or f"#{row.product_id}",
        user_id=row.user_id,
        author_name=row.user.name if row.user else "회원",
        question=row.question,
        is_public=bool(row.is_public) if row.is_public is not None else True,
        answer=row.answer,
        answered_at=_fmt(row.answered_at),
        created_at=_fmt(row.created_at) or "",
    )


@router.post("/login", response_model=AdminLoginOut)
def admin_login(body: AdminLoginRequest) -> AdminLoginOut:
    if not verify_admin_credentials(body.username, body.password):
        raise HTTPException(status_code=401, detail="아이디 또는 비밀번호가 올바르지 않습니다.")
    return AdminLoginOut(token=create_admin_token())


@router.get("/inquiries", response_model=AdminInquiryListOut)
def list_admin_inquiries(
    unanswered_only: bool = True,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminInquiryListOut:
    query = (
        db.query(ProductInquiry)
        .options(joinedload(ProductInquiry.user))
        .order_by(ProductInquiry.created_at.desc())
    )
    if unanswered_only:
        query = query.filter(
            (ProductInquiry.answer.is_(None)) | (ProductInquiry.answer == "")
        )
    rows = query.all()
    items = [_serialize(row) for row in rows]
    return AdminInquiryListOut(items=items, total_count=len(items))


class AdminUserOut(BaseModel):
    id: int
    email: str
    name: str
    auth_provider: str = "email"
    can_moderate: bool = False


class AdminModeratorRequest(BaseModel):
    can_moderate: bool


def _user_out(user: User) -> AdminUserOut:
    return AdminUserOut(
        id=user.id,
        email=user.email,
        name=user.name,
        auth_provider=user.auth_provider or "email",
        can_moderate=bool(user.can_moderate),
    )


@router.get("/users", response_model=list[AdminUserOut])
def list_admin_users(
    q: str = "",
    moderators_only: bool = False,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> list[AdminUserOut]:
    """Accounts to give or take away the review/inquiry delete permission.

    `moderators_only` lists who has it now; otherwise `q` searches by email or name.
    """
    query = db.query(User)
    if moderators_only:
        query = query.filter(User.can_moderate.is_(True))
    else:
        needle = q.strip().lower()
        if not needle:
            return []
        query = query.filter(
            func.lower(User.email).contains(needle, autoescape=True)
            | func.lower(User.name).contains(needle, autoescape=True)
        )
    rows = query.order_by(User.id.asc()).limit(50).all()
    return [_user_out(row) for row in rows]


@router.put("/users/{user_id}/moderator", response_model=AdminUserOut)
def set_moderator(
    user_id: int,
    body: AdminModeratorRequest,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminUserOut:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="계정을 찾을 수 없습니다.")
    user.can_moderate = body.can_moderate
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.post("/inquiries/{inquiry_id}/answer", response_model=AdminInquiryOut)
def answer_inquiry(
    inquiry_id: int,
    body: AdminAnswerRequest,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> AdminInquiryOut:
    row = (
        db.query(ProductInquiry)
        .options(joinedload(ProductInquiry.user))
        .filter(ProductInquiry.id == inquiry_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="문의를 찾을 수 없습니다.")
    text = body.answer.strip()
    if len(text) < 1:
        raise HTTPException(status_code=400, detail="답변을 입력해 주세요.")
    row.answer = text
    row.answered_at = datetime.utcnow()
    db.commit()
    row = (
        db.query(ProductInquiry)
        .options(joinedload(ProductInquiry.user))
        .filter(ProductInquiry.id == inquiry_id)
        .one()
    )
    return _serialize(row)

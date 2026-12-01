from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from auth import get_current_user, get_optional_user
from data.products import get_by_id
from database import get_db
from models import ProductInquiry, ProductReview, User
from schemas import (
    ProductInquiryCreate,
    ProductInquiryListOut,
    ProductInquiryOut,
    ProductReviewCreate,
    ProductReviewListOut,
    ProductReviewOut,
)

router = APIRouter(prefix="/api/products", tags=["product-feedback"])

SECRET_TITLE = "비밀글입니다."


def _fmt(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.strftime("%Y.%m.%d")


def _assert_product(product_id: int) -> None:
    if not get_by_id(product_id):
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")


def _serialize_review(row: ProductReview) -> ProductReviewOut:
    return ProductReviewOut(
        id=row.id,
        product_id=row.product_id,
        user_id=row.user_id,
        author_name=row.user.name if row.user else "회원",
        rating=row.rating,
        body=row.body,
        created_at=_fmt(row.created_at) or "",
    )


def _serialize_inquiry(
    row: ProductInquiry, *, viewer: User | None
) -> ProductInquiryOut:
    is_public = bool(row.is_public) if row.is_public is not None else True
    is_author = viewer is not None and viewer.id == row.user_id
    # Private posts: only author sees content; everyone else gets locked title.
    locked = (not is_public) and (not is_author)
    return ProductInquiryOut(
        id=row.id,
        product_id=row.product_id,
        user_id=row.user_id,
        author_name=row.user.name if row.user else "회원",
        question=SECRET_TITLE if locked else row.question,
        is_public=is_public,
        is_secret=locked,
        answer=None if locked else row.answer,
        answered_at=None if locked else _fmt(row.answered_at),
        created_at=_fmt(row.created_at) or "",
    )


@router.get("/{product_id}/reviews", response_model=ProductReviewListOut)
def list_reviews(product_id: int, db: Session = Depends(get_db)) -> ProductReviewListOut:
    _assert_product(product_id)
    rows = (
        db.query(ProductReview)
        .options(joinedload(ProductReview.user))
        .filter(ProductReview.product_id == product_id)
        .order_by(ProductReview.created_at.desc())
        .all()
    )
    items = [_serialize_review(row) for row in rows]
    return ProductReviewListOut(items=items, total_count=len(items))


@router.post("/{product_id}/reviews", response_model=ProductReviewOut)
def create_review(
    product_id: int,
    body: ProductReviewCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductReviewOut:
    _assert_product(product_id)
    existing = (
        db.query(ProductReview)
        .filter(
            ProductReview.product_id == product_id,
            ProductReview.user_id == user.id,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail="이미 이 상품에 리뷰를 작성했습니다.",
        )
    text = body.body.strip()
    if len(text) < 2:
        raise HTTPException(status_code=400, detail="리뷰 내용을 입력해 주세요.")

    row = ProductReview(
        product_id=product_id,
        user_id=user.id,
        rating=body.rating,
        body=text,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    row = (
        db.query(ProductReview)
        .options(joinedload(ProductReview.user))
        .filter(ProductReview.id == row.id)
        .one()
    )
    return _serialize_review(row)


@router.get("/{product_id}/inquiries", response_model=ProductInquiryListOut)
def list_inquiries(
    product_id: int,
    db: Session = Depends(get_db),
    viewer: User | None = Depends(get_optional_user),
) -> ProductInquiryListOut:
    _assert_product(product_id)
    query = (
        db.query(ProductInquiry)
        .options(joinedload(ProductInquiry.user))
        .filter(ProductInquiry.product_id == product_id)
        .order_by(ProductInquiry.created_at.desc())
    )
    # Guests only see public posts. Logged-in users see public + secret placeholders.
    if viewer is None:
        query = query.filter(
            (ProductInquiry.is_public.is_(True)) | (ProductInquiry.is_public.is_(None))
        )
    rows = query.all()
    items = [_serialize_inquiry(row, viewer=viewer) for row in rows]
    return ProductInquiryListOut(items=items, total_count=len(items))


@router.post("/{product_id}/inquiries", response_model=ProductInquiryOut)
def create_inquiry(
    product_id: int,
    body: ProductInquiryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductInquiryOut:
    _assert_product(product_id)
    text = body.question.strip()
    if len(text) < 2:
        raise HTTPException(status_code=400, detail="문의 내용을 입력해 주세요.")

    row = ProductInquiry(
        product_id=product_id,
        user_id=user.id,
        question=text,
        is_public=bool(body.is_public),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    row = (
        db.query(ProductInquiry)
        .options(joinedload(ProductInquiry.user))
        .filter(ProductInquiry.id == row.id)
        .one()
    )
    return _serialize_inquiry(row, viewer=user)

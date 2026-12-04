from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session, joinedload, selectinload

from auth import get_current_user, get_optional_user
from data.products import get_by_id
from database import get_db
from models import (
    Order,
    OrderItem,
    ProductInquiry,
    ProductReview,
    ReviewPhoto,
    User,
)
from schemas import (
    ProductInquiryCreate,
    ProductInquiryListOut,
    ProductInquiryOut,
    ProductReviewListOut,
    ProductReviewOut,
)

router = APIRouter(prefix="/api/products", tags=["product-feedback"])

SECRET_TITLE = "비밀글입니다."

REVIEW_NOT_PURCHASED = (
    "배송이 완료되지 않은 상품에는 리뷰를 작성할 수 없습니다. "
    "주문한 상품이라면 수령한 후에 작성해주세요."
)
# Order statuses that count as "bought it". The shop has no shipping-tracking
# status yet, so a paid order is the earliest point we can verify; add the
# delivered status here once order fulfilment is tracked.
REVIEWABLE_ORDER_STATUSES = ("paid", "delivered")

REVIEW_PHOTO_MAX_COUNT = 3
REVIEW_PHOTO_MAX_BYTES = 5 * 1024 * 1024
REVIEW_PHOTO_TYPES = {"image/jpeg", "image/png", "image/webp"}


def sniff_image_type(data: bytes) -> str | None:
    """Detect the real image type from magic bytes (never trust the client header)."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def mask_name(name: str) -> str:
    """Show only the first and last character of a public display name."""
    chars = list((name or "").strip())
    if not chars:
        return "회원"
    if len(chars) == 1:
        return "*"
    if len(chars) == 2:
        return chars[0] + "*"
    return chars[0] + "*" * (len(chars) - 2) + chars[-1]


def has_purchased(db: Session, user: User, product_id: int) -> bool:
    return (
        db.query(OrderItem.id)
        .join(Order, Order.id == OrderItem.order_id)
        .filter(
            Order.user_id == user.id,
            Order.status.in_(REVIEWABLE_ORDER_STATUSES),
            OrderItem.product_id == product_id,
        )
        .first()
        is not None
    )


def review_photo_url(photo_id: int) -> str:
    return f"/api/products/review-photos/{photo_id}"


def _fmt(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.strftime("%Y.%m.%d")


def _assert_product(product_id: int) -> None:
    if not get_by_id(product_id):
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")


def require_moderator(user: User = Depends(get_current_user)) -> User:
    """Accounts the admin allowed (admin page > 글 관리 권한) may delete any review or inquiry.

    Checked against the database on every call, so taking the permission away works at once.
    """
    if not user.can_moderate:
        raise HTTPException(status_code=403, detail="글을 삭제할 권한이 없습니다.")
    return user


def _serialize_review(row: ProductReview, *, viewer: User | None = None) -> ProductReviewOut:
    return ProductReviewOut(
        id=row.id,
        product_id=row.product_id,
        rating=row.rating,
        body=row.body,
        created_at=_fmt(row.created_at) or "",
        photo_urls=[review_photo_url(p.id) for p in (row.photos or [])],
        is_mine=viewer is not None and viewer.id == row.user_id,
    )


def _review_query(db: Session):
    # defer(data): listing reviews must not pull the image bytes.
    return db.query(ProductReview).options(
        selectinload(ProductReview.photos).defer(ReviewPhoto.data),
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
        author_name=mask_name(row.user.name) if row.user else "회원",
        question=SECRET_TITLE if locked else row.question,
        is_public=is_public,
        is_secret=locked,
        answer=None if locked else row.answer,
        answered_at=None if locked else _fmt(row.answered_at),
        created_at=_fmt(row.created_at) or "",
    )


@router.get("/{product_id}/reviews", response_model=ProductReviewListOut)
def list_reviews(
    product_id: int,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> ProductReviewListOut:
    _assert_product(product_id)
    rows = (
        _review_query(db)
        .filter(ProductReview.product_id == product_id)
        .order_by(ProductReview.created_at.desc())
        .all()
    )
    items = [_serialize_review(row, viewer=viewer) for row in rows]
    return ProductReviewListOut(items=items, total_count=len(items))


@router.get("/{product_id}/reviews/eligibility")
def review_eligibility(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    _assert_product(product_id)
    return {"can_review": has_purchased(db, user, product_id)}


@router.get("/review-photos/{photo_id}")
def get_review_photo(photo_id: int, db: Session = Depends(get_db)) -> Response:
    photo = db.query(ReviewPhoto).filter(ReviewPhoto.id == photo_id).first()
    if not photo:
        raise HTTPException(status_code=404, detail="사진을 찾을 수 없습니다.")
    return Response(
        content=bytes(photo.data),
        media_type=photo.content_type,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@router.post("/{product_id}/reviews", response_model=ProductReviewOut)
async def create_review(
    product_id: int,
    rating: int = Form(5, ge=1, le=5),
    body: str = Form(..., max_length=2000),
    photos: list[UploadFile] | None = File(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductReviewOut:
    """Create a review. Photos are optional (up to 3, stored in the database)."""
    _assert_product(product_id)
    if not has_purchased(db, user, product_id):
        raise HTTPException(status_code=403, detail=REVIEW_NOT_PURCHASED)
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
    text = body.strip()
    if len(text) < 2:
        raise HTTPException(status_code=400, detail="리뷰 내용을 입력해 주세요.")

    # Browsers send an empty part when no file is chosen; ignore those.
    uploads = [f for f in (photos or []) if f.filename]
    if len(uploads) > REVIEW_PHOTO_MAX_COUNT:
        raise HTTPException(
            status_code=400,
            detail=f"사진은 최대 {REVIEW_PHOTO_MAX_COUNT}장까지 첨부할 수 있습니다.",
        )
    photo_rows: list[ReviewPhoto] = []
    for upload in uploads:
        data = await upload.read()
        if not data:
            raise HTTPException(status_code=400, detail="빈 파일입니다.")
        if len(data) > REVIEW_PHOTO_MAX_BYTES:
            raise HTTPException(
                status_code=400, detail="사진 한 장의 크기는 5MB 이하여야 합니다."
            )
        content_type = sniff_image_type(data)
        if content_type not in REVIEW_PHOTO_TYPES:
            raise HTTPException(
                status_code=400,
                detail="JPEG, PNG, WebP 이미지만 첨부할 수 있습니다.",
            )
        photo_rows.append(ReviewPhoto(content_type=content_type, data=data))

    row = ProductReview(
        product_id=product_id,
        user_id=user.id,
        rating=rating,
        body=text,
        photos=photo_rows,
    )
    db.add(row)
    db.commit()
    row = _review_query(db).filter(ProductReview.id == row.id).one()
    return _serialize_review(row, viewer=user)


@router.delete("/{product_id}/reviews/{review_id}", status_code=204)
def delete_review(
    product_id: int,
    review_id: int,
    _moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
) -> Response:
    row = (
        db.query(ProductReview)
        .filter(ProductReview.id == review_id, ProductReview.product_id == product_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="리뷰를 찾을 수 없습니다.")
    db.delete(row)  # the photos go with it
    db.commit()
    return Response(status_code=204)


@router.delete("/{product_id}/inquiries/{inquiry_id}", status_code=204)
def delete_inquiry(
    product_id: int,
    inquiry_id: int,
    _moderator: User = Depends(require_moderator),
    db: Session = Depends(get_db),
) -> Response:
    row = (
        db.query(ProductInquiry)
        .filter(ProductInquiry.id == inquiry_id, ProductInquiry.product_id == product_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="문의를 찾을 수 없습니다.")
    db.delete(row)
    db.commit()
    return Response(status_code=204)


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

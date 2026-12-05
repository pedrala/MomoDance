"""Admin: create, edit and delete shop products, and upload their images.

Everything here needs the admin token. The shop reads products from the database, and a
product touched here is marked admin_managed so the startup seed never resets it.
"""

from __future__ import annotations

import json
import re
import uuid

from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func
from sqlalchemy.orm import Session

from admin_auth import get_current_admin
from data.products import PRODUCTS
from database import get_db
from models import (
    CartItem,
    DeletedProduct,
    OrderItem,
    Product,
    ProductInquiry,
    ProductReview,
    TryOnJob,
    WishlistItem,
)
from paths import DATA_DIR
from routers.product_feedback_router import sniff_image_type
from seed import product_to_dict
from style_tags import normalize_style_tags, serialize_style_tags

router = APIRouter(prefix="/api/admin/products", tags=["admin-products"])

PRODUCT_UPLOAD = DATA_DIR / "uploads" / "products"
UPLOAD_URL_PREFIX = "/uploads/products/"
IMAGE_MAX_BYTES = 8 * 1024 * 1024
IMAGE_EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

# Same list the shop menus use; a category outside it would never appear in the shop.
CATEGORIES = ("상의", "하의", "세트", "잡화", "오버핏", "트레이닝룩", "K팝 댄스웨어", "남성")
# Products created in the admin page start here, clear of the ids used by the bundled catalog.
NEW_PRODUCT_MIN_ID = 1000
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def _clean_list(values: list[str], label: str) -> list[str]:
    cleaned: list[str] = []
    for raw in values:
        value = str(raw).strip()
        if not value:
            continue
        if len(value) > 40:
            raise ValueError(f"{label} 항목이 너무 깁니다.")
        if value not in cleaned:
            cleaned.append(value)
    if not cleaned:
        raise ValueError(f"{label}을(를) 하나 이상 입력해 주세요.")
    return cleaned


def _check_image_url(value: str) -> str:
    value = value.strip()
    if not value or len(value) > 500:
        raise ValueError("이미지 주소가 올바르지 않습니다.")
    if not (value.startswith("/") or value.startswith("https://")):
        raise ValueError("이미지는 업로드한 파일이어야 합니다.")
    return value


class ProductAdminIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    slug: str | None = Field(default=None, max_length=120)
    category: str
    # Who the product is cut for; shown on the product page.
    gender: Literal["female", "male", "unisex"]
    price: int = Field(ge=0, le=100_000_000)
    colors: list[str] = Field(max_length=20)
    sizes: list[str] = Field(max_length=20)
    size_tip: str = Field(default="", max_length=255)
    size_up: bool = True
    summary: str = Field(default="", max_length=2000)
    description: str = Field(default="", max_length=10000)
    fabric: str = Field(default="", max_length=255)
    image: str
    gallery: list[str] = Field(default_factory=list, max_length=20)
    look_tag: str | None = Field(default=None, max_length=100)
    style_tags: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("상품명을 입력해 주세요.")
        return value

    @field_validator("slug")
    @classmethod
    def _slug(cls, value: str | None) -> str | None:
        value = (value or "").strip().lower()
        if not value:
            return None
        if not SLUG_RE.match(value):
            raise ValueError("주소(slug)는 영문 소문자·숫자·하이픈(-)만 쓸 수 있어요.")
        return value

    @field_validator("category")
    @classmethod
    def _category(cls, value: str) -> str:
        if value not in CATEGORIES:
            raise ValueError("카테고리를 목록에서 선택해 주세요.")
        return value

    @field_validator("colors")
    @classmethod
    def _colors(cls, value: list[str]) -> list[str]:
        return _clean_list(value, "컬러")

    @field_validator("sizes")
    @classmethod
    def _sizes(cls, value: list[str]) -> list[str]:
        return _clean_list(value, "사이즈")

    @field_validator("image")
    @classmethod
    def _image(cls, value: str) -> str:
        return _check_image_url(value)

    @field_validator("gallery")
    @classmethod
    def _gallery(cls, value: list[str]) -> list[str]:
        return [_check_image_url(v) for v in value]

    @field_validator("look_tag")
    @classmethod
    def _look_tag(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        return value or None

    @field_validator("style_tags")
    @classmethod
    def _style_tags(cls, value: list[str]) -> list[str]:
        return normalize_style_tags(value)


class ImageOut(BaseModel):
    url: str


def _gallery_with_main(image: str, gallery: list[str]) -> list[str]:
    """Main image first, then the others, no repeats (the shop shows the rest as detail images)."""
    out = [image]
    for url in gallery:
        if url not in out:
            out.append(url)
    return out


def _upload_files_in(urls: list[str]) -> set[str]:
    return {u[len(UPLOAD_URL_PREFIX):] for u in urls if u.startswith(UPLOAD_URL_PREFIX)}


def _remove_upload_files(db: Session, names: set[str]) -> None:
    """Delete uploaded image files that no product uses any more.

    A picture an order still shows (order items keep the image they were bought with)
    stays on disk.
    """
    for name in names:
        if not name or "/" in name or "\\" in name or name.startswith("."):
            continue
        in_orders = db.query(
            db.query(OrderItem)
            .filter(OrderItem.image == f"{UPLOAD_URL_PREFIX}{name}")
            .exists()
        ).scalar()
        if in_orders:
            continue
        path = PRODUCT_UPLOAD / name
        if path.is_file():
            path.unlink()


def _all_images(row: Product) -> list[str]:
    return [row.image, *json.loads(row.gallery_json or "[]")]


def _apply(row: Product, body: ProductAdminIn) -> None:
    row.name = body.name
    row.category = body.category
    row.gender = body.gender
    row.price = body.price
    row.colors_json = json.dumps(body.colors, ensure_ascii=False)
    row.sizes_json = json.dumps(body.sizes, ensure_ascii=False)
    row.size_tip = body.size_tip.strip()
    row.size_up = body.size_up
    row.summary = body.summary.strip()
    row.description = body.description.strip()
    row.fabric = body.fabric.strip()
    row.image = body.image
    row.gallery_json = json.dumps(
        _gallery_with_main(body.image, body.gallery), ensure_ascii=False
    )
    row.look_tag = body.look_tag
    row.style_tags = serialize_style_tags(body.style_tags)
    row.admin_managed = True


def _slug_taken(db: Session, slug: str, except_id: int | None) -> bool:
    query = db.query(Product).filter(Product.slug == slug)
    if except_id is not None:
        query = query.filter(Product.id != except_id)
    return db.query(query.exists()).scalar()


@router.get("")
def list_products(
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.query(Product).order_by(Product.id.asc()).all()
    return {"items": [product_to_dict(r) for r in rows], "categories": list(CATEGORIES)}


@router.post("/images", response_model=ImageOut)
async def upload_product_image(
    file: UploadFile = File(...),
    _admin: str = Depends(get_current_admin),
) -> ImageOut:
    data = await file.read(IMAGE_MAX_BYTES + 1)
    if len(data) > IMAGE_MAX_BYTES:
        raise HTTPException(status_code=413, detail="이미지는 8MB 이하만 올릴 수 있어요.")
    kind = sniff_image_type(data)
    if kind not in IMAGE_EXT:
        raise HTTPException(
            status_code=400, detail="JPG, PNG, WEBP 이미지만 올릴 수 있어요."
        )
    PRODUCT_UPLOAD.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{IMAGE_EXT[kind]}"
    (PRODUCT_UPLOAD / filename).write_bytes(data)
    return ImageOut(url=f"{UPLOAD_URL_PREFIX}{filename}")


@router.post("", status_code=201)
def create_product(
    body: ProductAdminIn,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    top = db.query(func.max(Product.id)).scalar() or 0
    new_id = max(NEW_PRODUCT_MIN_ID, top + 1)
    slug = body.slug or f"product-{new_id}"
    if _slug_taken(db, slug, None):
        raise HTTPException(status_code=409, detail="이미 쓰고 있는 주소(slug)예요.")
    row = Product(id=new_id, slug=slug)
    _apply(row, body)
    db.add(row)
    db.commit()
    db.refresh(row)
    return product_to_dict(row)


@router.put("/{product_id}")
def update_product(
    product_id: int,
    body: ProductAdminIn,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    row = db.query(Product).filter(Product.id == product_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    before = set(_all_images(row))
    if body.slug and body.slug != row.slug:
        if _slug_taken(db, body.slug, product_id):
            raise HTTPException(status_code=409, detail="이미 쓰고 있는 주소(slug)예요.")
        row.slug = body.slug
    _apply(row, body)
    db.commit()
    db.refresh(row)
    # Uploaded pictures this product no longer shows are removed from disk.
    gone = before - set(_all_images(row))
    _remove_upload_files(db, _upload_files_in(list(gone)))
    return product_to_dict(row)


@router.delete("/{product_id}", status_code=204)
def delete_product(
    product_id: int,
    _admin: str = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Response:
    row = db.query(Product).filter(Product.id == product_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    ordered = (
        db.query(func.count(OrderItem.id))
        .filter(OrderItem.product_id == product_id)
        .scalar()
    )
    if ordered:
        raise HTTPException(
            status_code=409,
            detail=(
                f"주문 {ordered}건에 포함된 상품이라 삭제할 수 없어요. "
                "주문 내역은 보존해야 해요."
            ),
        )
    images = _all_images(row)
    # Shopping and try-on state, plus the reviews and questions about it, go with the product.
    db.query(CartItem).filter(CartItem.product_id == product_id).delete()
    db.query(WishlistItem).filter(WishlistItem.product_id == product_id).delete()
    db.query(TryOnJob).filter(TryOnJob.product_id == product_id).delete()
    for review in db.query(ProductReview).filter(ProductReview.product_id == product_id):
        db.delete(review)  # its photos go with it
    db.query(ProductInquiry).filter(ProductInquiry.product_id == product_id).delete()
    db.delete(row)
    # A bundled product would be put back by the next startup seed unless remembered.
    if product_id in {item["id"] for item in PRODUCTS} and not db.get(
        DeletedProduct, product_id
    ):
        db.add(DeletedProduct(id=product_id))
    db.commit()
    _remove_upload_files(db, _upload_files_in(images))
    return Response(status_code=204)

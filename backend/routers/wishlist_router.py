from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import get_current_user
from data.products import get_by_id
from database import get_db
from models import User, WishlistItem
from schemas import (
    WishCountOut,
    WishlistItemCreate,
    WishlistItemOut,
    WishlistOut,
    WishlistToggleOut,
)

router = APIRouter(prefix="/api/wishlist", tags=["wishlist"])


def _wish_count(db: Session, product_id: int) -> int:
    total = (
        db.query(func.count(WishlistItem.id))
        .filter(WishlistItem.product_id == product_id)
        .scalar()
    )
    return int(total or 0)


def _build_wishlist(db: Session, user: User) -> WishlistOut:
    rows = (
        db.query(WishlistItem)
        .filter(WishlistItem.user_id == user.id)
        .order_by(WishlistItem.created_at.desc())
        .all()
    )
    items: list[WishlistItemOut] = []
    product_ids: list[int] = []
    for row in rows:
        product = get_by_id(row.product_id)
        if not product:
            continue
        product_ids.append(row.product_id)
        items.append(
            WishlistItemOut(
                id=row.id,
                product_id=row.product_id,
                name=product["name"],
                image=product["image"],
                price=product["price"],
                category=product["category"],
                summary=product.get("summary") or "",
            )
        )
    return WishlistOut(
        items=items,
        total_count=len(items),
        product_ids=product_ids,
    )


@router.get("", response_model=WishlistOut)
def get_wishlist(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WishlistOut:
    return _build_wishlist(db, user)


@router.get("/products/{product_id}/count", response_model=WishCountOut)
def product_wish_count(product_id: int, db: Session = Depends(get_db)) -> WishCountOut:
    if not get_by_id(product_id):
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    return WishCountOut(count=_wish_count(db, product_id))


@router.post("/toggle", response_model=WishlistToggleOut)
def toggle_wishlist(
    body: WishlistItemCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WishlistToggleOut:
    product = get_by_id(body.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")

    existing = (
        db.query(WishlistItem)
        .filter(
            WishlistItem.user_id == user.id,
            WishlistItem.product_id == body.product_id,
        )
        .first()
    )
    wished = False
    if existing:
        db.delete(existing)
        wished = False
    else:
        db.add(WishlistItem(user_id=user.id, product_id=body.product_id))
        wished = True

    user_id = user.id
    db.commit()
    user = db.get(User, user_id)
    assert user is not None
    return WishlistToggleOut(
        wished=wished,
        wish_count=_wish_count(db, body.product_id),
        wishlist=_build_wishlist(db, user),
    )


@router.delete("/items/{product_id}", response_model=WishlistOut)
def remove_wishlist_item(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WishlistOut:
    item = (
        db.query(WishlistItem)
        .filter(
            WishlistItem.user_id == user.id,
            WishlistItem.product_id == product_id,
        )
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="관심상품을 찾을 수 없습니다.")
    user_id = user.id
    db.delete(item)
    db.commit()
    user = db.get(User, user_id)
    assert user is not None
    return _build_wishlist(db, user)

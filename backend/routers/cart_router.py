from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from auth import get_current_user
from data.products import get_by_id
from database import get_db
from models import CartItem, User
from schemas import CartItemCreate, CartItemOut, CartItemUpdate, CartOut

router = APIRouter(prefix="/api/cart", tags=["cart"])


def _build_cart(db: Session, user: User) -> CartOut:
    items_out: list[CartItemOut] = []
    total_quantity = 0
    total_price = 0

    for item in user.cart_items:
        product = get_by_id(item.product_id)
        if not product:
            continue
        line_total = product["price"] * item.quantity
        items_out.append(
            CartItemOut(
                id=item.id,
                product_id=item.product_id,
                name=product["name"],
                image=product["image"],
                price=product["price"],
                size=item.size,
                color=item.color,
                quantity=item.quantity,
                line_total=line_total,
            )
        )
        total_quantity += item.quantity
        total_price += line_total

    return CartOut(
        items=items_out,
        total_quantity=total_quantity,
        total_price=total_price,
    )


@router.get("", response_model=CartOut)
def get_cart(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    return _build_cart(db, user)


@router.post("/items", response_model=CartOut)
def add_item(
    body: CartItemCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    product = get_by_id(body.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")

    if body.size not in product["sizes"]:
        raise HTTPException(status_code=400, detail="선택할 수 없는 사이즈입니다.")
    if body.color not in product["colors"]:
        raise HTTPException(status_code=400, detail="선택할 수 없는 컬러입니다.")

    existing = (
        db.query(CartItem)
        .filter(
            CartItem.user_id == user.id,
            CartItem.product_id == body.product_id,
            CartItem.size == body.size,
            CartItem.color == body.color,
        )
        .first()
    )

    if existing:
        existing.quantity = min(20, existing.quantity + body.quantity)
    else:
        db.add(
            CartItem(
                user_id=user.id,
                product_id=body.product_id,
                size=body.size,
                color=body.color,
                quantity=body.quantity,
            )
        )

    user_id = user.id
    db.commit()
    user = db.get(User, user_id)
    assert user is not None
    return _build_cart(db, user)


@router.patch("/items/{item_id}", response_model=CartOut)
def update_item(
    item_id: int,
    body: CartItemUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    item = (
        db.query(CartItem)
        .filter(CartItem.id == item_id, CartItem.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="장바구니 항목을 찾을 수 없습니다.")

    item.quantity = body.quantity
    user_id = user.id
    db.commit()
    user = db.get(User, user_id)
    assert user is not None
    return _build_cart(db, user)


@router.delete("/items/{item_id}", response_model=CartOut)
def remove_item(
    item_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    item = (
        db.query(CartItem)
        .filter(CartItem.id == item_id, CartItem.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="장바구니 항목을 찾을 수 없습니다.")

    user_id = user.id
    db.delete(item)
    db.commit()
    user = db.get(User, user_id)
    assert user is not None
    return _build_cart(db, user)


@router.delete("", response_model=CartOut)
def clear_cart(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    user_id = user.id
    db.query(CartItem).filter(CartItem.user_id == user.id).delete()
    db.commit()
    user = db.get(User, user_id)
    assert user is not None
    return _build_cart(db, user)

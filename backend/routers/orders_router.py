import secrets
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from auth import get_current_user
from data.products import get_by_id
from database import get_db
from models import CartItem, Order, OrderItem, User
from schemas import OrderCreate, OrderItemOut, OrderOut, PayRequest

router = APIRouter(prefix="/api/orders", tags=["orders"])


def _serialize_order(order: Order) -> OrderOut:
    items = [
        OrderItemOut(
            id=item.id,
            product_id=item.product_id,
            name=item.name,
            image=item.image,
            price=item.price,
            size=item.size,
            color=item.color,
            quantity=item.quantity,
            line_total=item.price * item.quantity,
        )
        for item in order.items
    ]
    return OrderOut(
        id=order.id,
        status=order.status,
        recipient_name=order.recipient_name,
        phone=order.phone,
        address=order.address,
        address_detail=order.address_detail or "",
        memo=order.memo or "",
        total_price=order.total_price,
        payment_method=order.payment_method,
        payment_ref=order.payment_ref,
        paid_at=order.paid_at.isoformat() if order.paid_at else None,
        created_at=order.created_at.isoformat(),
        items=items,
    )


def _get_user_order(db: Session, user: User, order_id: int) -> Order:
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order_id, Order.user_id == user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="주문을 찾을 수 없습니다.")
    return order


@router.post("", response_model=OrderOut)
def create_order(
    body: OrderCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    cart_items = db.query(CartItem).filter(CartItem.user_id == user.id).all()
    if not cart_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="장바구니가 비어 있습니다.",
        )

    # 프로필에 평소 사이즈가 없으면 구매 시 필수 입력 후 저장
    if not user.usual_size:
        if not body.usual_size:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="평소 옷 사이즈를 입력해 주세요.",
            )
        user.usual_size = body.usual_size
    elif body.usual_size:
        # 구매 시 변경하면 프로필도 갱신
        user.usual_size = body.usual_size

    # 배송 정보는 다음 구매를 위해 프로필에 저장
    user.phone = body.phone.strip()
    user.address = body.address.strip()
    user.address_detail = body.address_detail.strip() or None

    order_items: list[OrderItem] = []
    total_price = 0

    for cart_item in cart_items:
        product = get_by_id(cart_item.product_id)
        if not product:
            raise HTTPException(
                status_code=400,
                detail=f"상품 ID {cart_item.product_id}를 찾을 수 없습니다.",
            )
        line_total = product["price"] * cart_item.quantity
        total_price += line_total
        order_items.append(
            OrderItem(
                product_id=product["id"],
                name=product["name"],
                image=product["image"],
                price=product["price"],
                size=cart_item.size,
                color=cart_item.color,
                quantity=cart_item.quantity,
            )
        )

    order = Order(
        user_id=user.id,
        status="pending_payment",
        recipient_name=body.recipient_name.strip(),
        phone=body.phone.strip(),
        address=body.address.strip(),
        address_detail=body.address_detail.strip(),
        memo=body.memo.strip(),
        total_price=total_price,
        items=order_items,
    )
    db.add(order)
    db.query(CartItem).filter(CartItem.user_id == user.id).delete()
    db.commit()

    order = _get_user_order(db, user, order.id)
    return _serialize_order(order)


@router.get("", response_model=list[OrderOut])
def list_orders(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    orders = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return [_serialize_order(order) for order in orders]


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    return _serialize_order(_get_user_order(db, user, order_id))


@router.post("/{order_id}/pay", response_model=OrderOut)
def pay_order(
    order_id: int,
    body: PayRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_user_order(db, user, order_id)

    if order.status == "paid":
        raise HTTPException(status_code=400, detail="이미 결제된 주문입니다.")
    if order.status == "cancelled":
        raise HTTPException(status_code=400, detail="취소된 주문입니다.")
    if order.status != "pending_payment":
        raise HTTPException(status_code=400, detail="결제할 수 없는 주문 상태입니다.")

    method = body.method.strip().lower()
    if method not in {"card", "transfer"}:
        raise HTTPException(status_code=400, detail="지원하지 않는 결제 수단입니다.")

    # Demo payment gateway (local). Card ending with 0000 fails on purpose.
    if method == "card":
        digits = "".join(ch for ch in (body.card_number or "") if ch.isdigit())
        if len(digits) < 12:
            raise HTTPException(
                status_code=400,
                detail="카드 번호를 확인해 주세요. (데모: 12자리 이상)",
            )
        if digits.endswith("0000"):
            raise HTTPException(
                status_code=402,
                detail="결제에 실패했습니다. (데모: 0000으로 끝나는 카드는 실패)",
            )
        if not body.card_expiry or not body.card_cvc:
            raise HTTPException(
                status_code=400,
                detail="유효기간과 CVC를 입력해 주세요.",
            )
        # 데모: 다음 결제 자동 입력을 위해 번호/유효기간만 저장 (CVC 제외)
        user.card_number = digits
        user.card_expiry = body.card_expiry.strip()

    order.status = "paid"
    order.payment_method = method
    order.payment_ref = f"DEMO-{secrets.token_hex(4).upper()}"
    order.paid_at = datetime.utcnow()
    db.commit()

    order = _get_user_order(db, user, order_id)
    return _serialize_order(order)


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_user_order(db, user, order_id)
    if order.status != "pending_payment":
        raise HTTPException(
            status_code=400,
            detail="결제 대기 중인 주문만 취소할 수 있습니다.",
        )
    order.status = "cancelled"
    db.commit()
    order = _get_user_order(db, user, order_id)
    return _serialize_order(order)

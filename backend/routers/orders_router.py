import secrets
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload, object_session

from auth import get_current_user
from data.products import get_by_id
from database import get_db
import kakaopay
import naverpay
import paypal
import tosspay
from models import CartItem, Order, OrderItem, User
from schemas import (
    GuestOrderCreate,
    GuestOrderLookup,
    KakaoPayApproveRequest,
    KakaoPayReadyOut,
    KakaoPayReadyRequest,
    NaverPayApplyRequest,
    NaverPayReserveOut,
    NaverPayReserveRequest,
    OrderCreate,
    OrderItemOut,
    OrderOut,
    PayPalCaptureRequest,
    PayPalCreateOut,
    PayPalCreateRequest,
    PayRequest,
    TossPayConfirmRequest,
    TossPayCreateOut,
    TossPayCreateRequest,
)

router = APIRouter(prefix="/api/orders", tags=["orders"])

# A member (or the same guest email) cannot buy 5 or more units in total.
PURCHASE_UNIT_LIMIT = 5


def _ordered_units(
    db: Session,
    *,
    user_id: int | None = None,
    guest_email: str | None = None,
) -> int:
    """Units already ordered and not cancelled. Pending orders count too."""
    query = (
        db.query(func.coalesce(func.sum(OrderItem.quantity), 0))
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.status != "cancelled")
    )
    if user_id is not None:
        query = query.filter(Order.user_id == user_id)
    elif guest_email:
        query = query.filter(
            Order.user_id.is_(None),
            Order.guest_email == guest_email.strip().lower(),
        )
    else:
        return 0
    return int(query.scalar() or 0)


def _assert_purchase_limit(
    db: Session,
    *,
    user_id: int | None = None,
    guest_email: str | None = None,
    extra: int = 0,
) -> None:
    if _ordered_units(db, user_id=user_id, guest_email=guest_email) + extra >= PURCHASE_UNIT_LIMIT:
        raise HTTPException(status_code=400, detail="purchase_limit")


def _serialize_order(order: Order, *, include_guest_token: bool = False) -> OrderOut:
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
    is_guest = order.user_id is None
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
        is_guest=is_guest,
        guest_email=order.guest_email if is_guest else None,
        guest_token=order.guest_token if include_guest_token and is_guest else None,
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


def _get_guest_order(db: Session, order_id: int, token: str) -> Order:
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(
            Order.id == order_id,
            Order.user_id.is_(None),
            Order.guest_token == token,
        )
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="주문을 찾을 수 없습니다.")
    return order


def _build_order_items_from_lines(
    lines: list[tuple[int, str, str, int]],
) -> tuple[list[OrderItem], int]:
    order_items: list[OrderItem] = []
    total_price = 0
    for product_id, size, color, quantity in lines:
        product = get_by_id(product_id)
        if not product:
            raise HTTPException(
                status_code=400,
                detail=f"상품 ID {product_id}를 찾을 수 없습니다.",
            )
        if size not in product["sizes"]:
            raise HTTPException(status_code=400, detail="선택할 수 없는 사이즈입니다.")
        if color not in product["colors"]:
            raise HTTPException(status_code=400, detail="선택할 수 없는 컬러입니다.")
        line_total = product["price"] * quantity
        total_price += line_total
        order_items.append(
            OrderItem(
                product_id=product["id"],
                name=product["name"],
                image=product["image"],
                price=product["price"],
                size=size,
                color=color,
                quantity=quantity,
            )
        )
    return order_items, total_price


def _assert_payable(order: Order) -> None:
    if order.status == "paid":
        raise HTTPException(status_code=400, detail="이미 결제된 주문입니다.")
    if order.status == "cancelled":
        raise HTTPException(status_code=400, detail="취소된 주문입니다.")
    if order.status != "pending_payment":
        raise HTTPException(status_code=400, detail="결제할 수 없는 주문 상태입니다.")
    db = object_session(order)
    if db is not None:
        _assert_purchase_limit(
            db,
            user_id=order.user_id,
            guest_email=order.guest_email,
        )


def _apply_payment(order: Order, body: PayRequest, user: User | None) -> None:
    _assert_payable(order)

    method = body.method.strip().lower()
    if method not in {"card", "transfer"}:
        raise HTTPException(status_code=400, detail="지원하지 않는 결제 수단입니다.")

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
        if user is not None:
            user.card_number = digits
            user.card_expiry = body.card_expiry.strip()

    order.status = "paid"
    order.payment_method = method
    order.payment_ref = f"DEMO-{secrets.token_hex(4).upper()}"
    order.paid_at = datetime.utcnow()


async def _kakaopay_ready(order: Order, body: KakaoPayReadyRequest) -> KakaoPayReadyOut:
    _assert_payable(order)
    quantity = sum(item.quantity for item in order.items) or 1
    partner = kakaopay.partner_user_id(
        user_id=order.user_id,
        guest_token=order.guest_token,
        order_id=order.id,
    )
    try:
        result = await kakaopay.ready(
            order_id=order.id,
            partner_user_id=partner,
            item_name=kakaopay.item_name_for_order(order),
            quantity=quantity,
            total_amount=order.total_price,
            approval_url=body.approval_url.strip(),
            cancel_url=body.cancel_url.strip(),
            fail_url=body.fail_url.strip(),
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    order.kakao_tid = result["tid"]
    order.payment_method = "kakaopay"
    return KakaoPayReadyOut(
        mode=result["mode"],
        tid=result["tid"],
        redirect_url=result["redirect_url"],
        order_id=order.id,
    )


async def _kakaopay_approve(
    order: Order,
    body: KakaoPayApproveRequest,
) -> None:
    _assert_payable(order)
    if not order.kakao_tid:
        raise HTTPException(
            status_code=400,
            detail="카카오페이 결제가 시작되지 않았습니다. 다시 시도해 주세요.",
        )
    partner = kakaopay.partner_user_id(
        user_id=order.user_id,
        guest_token=order.guest_token,
        order_id=order.id,
    )
    try:
        result = await kakaopay.approve(
            tid=order.kakao_tid,
            order_id=order.id,
            partner_user_id=partner,
            pg_token=body.pg_token.strip(),
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=402, detail=str(exc)) from exc

    aid = str(result.get("aid") or f"KPAY-{order.id}")[:64]
    order.status = "paid"
    order.payment_method = "kakaopay"
    order.payment_ref = aid
    order.paid_at = datetime.utcnow()


async def _paypal_create(order: Order, body: PayPalCreateRequest) -> PayPalCreateOut:
    _assert_payable(order)
    try:
        result = await paypal.create_order(
            order_id=order.id,
            item_name=paypal.item_name_for_order(order),
            total_amount_krw=order.total_price,
            return_url=body.return_url.strip(),
            cancel_url=body.cancel_url.strip(),
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    order.payment_method = "paypal"
    order.payment_ref = result["paypal_order_id"][:64]
    return PayPalCreateOut(
        mode=result["mode"],
        paypal_order_id=result["paypal_order_id"],
        redirect_url=result["redirect_url"],
        order_id=order.id,
    )


async def _paypal_capture(order: Order, body: PayPalCaptureRequest) -> None:
    _assert_payable(order)
    paypal_order_id = body.paypal_order_id.strip()
    if not order.payment_ref or order.payment_method != "paypal":
        raise HTTPException(
            status_code=400,
            detail="PayPal 결제가 시작되지 않았습니다. 다시 시도해 주세요.",
        )
    if order.payment_ref != paypal_order_id:
        raise HTTPException(
            status_code=400,
            detail="PayPal 주문 정보가 일치하지 않습니다. 다시 시도해 주세요.",
        )
    try:
        result = await paypal.capture_order(paypal_order_id=paypal_order_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=402, detail=str(exc)) from exc

    capture_id = str(result.get("capture_id") or paypal_order_id)[:64]
    order.status = "paid"
    order.payment_method = "paypal"
    order.payment_ref = capture_id
    order.paid_at = datetime.utcnow()


async def _tosspay_create(order: Order, body: TossPayCreateRequest) -> TossPayCreateOut:
    _assert_payable(order)
    try:
        result = await tosspay.create_payment(
            order_id=order.id,
            order_name=tosspay.item_name_for_order(order),
            amount=order.total_price,
            success_url=body.success_url.strip(),
            fail_url=body.fail_url.strip(),
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    order.payment_method = "tosspay"
    order.payment_ref = result["toss_order_id"][:64]
    return TossPayCreateOut(
        mode=result["mode"],
        toss_order_id=result["toss_order_id"],
        redirect_url=result["redirect_url"],
        order_id=order.id,
    )


async def _tosspay_confirm(order: Order, body: TossPayConfirmRequest) -> None:
    _assert_payable(order)
    toss_order_id = body.toss_order_id.strip()
    payment_key = body.payment_key.strip()
    if not order.payment_ref or order.payment_method != "tosspay":
        raise HTTPException(
            status_code=400,
            detail="토스페이 결제가 시작되지 않았습니다. 다시 시도해 주세요.",
        )
    if order.payment_ref != toss_order_id:
        raise HTTPException(
            status_code=400,
            detail="토스페이 주문 정보가 일치하지 않습니다. 다시 시도해 주세요.",
        )
    if body.amount != order.total_price:
        raise HTTPException(
            status_code=400,
            detail="결제 금액이 주문 금액과 일치하지 않습니다.",
        )
    try:
        result = await tosspay.confirm_payment(
            payment_key=payment_key,
            toss_order_id=toss_order_id,
            amount=order.total_price,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=402, detail=str(exc)) from exc

    ref = str(result.get("paymentKey") or payment_key)[:64]
    order.status = "paid"
    order.payment_method = "tosspay"
    order.payment_ref = ref
    order.paid_at = datetime.utcnow()


async def _naverpay_reserve(
    order: Order, body: NaverPayReserveRequest
) -> NaverPayReserveOut:
    _assert_payable(order)
    quantity = sum(item.quantity for item in order.items) or 1
    user_key = naverpay.merchant_user_key(
        user_id=order.user_id,
        guest_token=order.guest_token,
        order_id=order.id,
    )
    try:
        result = await naverpay.reserve_payment(
            order_id=order.id,
            merchant_user_key=user_key,
            product_name=naverpay.item_name_for_order(order),
            product_count=quantity,
            total_amount=order.total_price,
            return_url=body.return_url.strip(),
            product_items=naverpay.product_items_for_order(order),
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    order.payment_method = "naverpay"
    order.payment_ref = result["merchant_pay_key"][:64]
    return NaverPayReserveOut(
        mode=result["mode"],
        merchant_pay_key=result["merchant_pay_key"],
        reserve_id=result["reserve_id"],
        redirect_url=result["redirect_url"],
        order_id=order.id,
    )


async def _naverpay_apply(order: Order, body: NaverPayApplyRequest) -> None:
    _assert_payable(order)
    payment_id = body.payment_id.strip()
    if not order.payment_ref or order.payment_method != "naverpay":
        raise HTTPException(
            status_code=400,
            detail="네이버페이 결제가 시작되지 않았습니다. 다시 시도해 주세요.",
        )
    try:
        result = await naverpay.apply_payment(payment_id=payment_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=402, detail=str(exc)) from exc

    if not result.get("demo"):
        detail = ((result.get("body") or {}).get("detail")) or {}
        paid_amount = detail.get("totalPayAmount")
        if paid_amount is not None and int(paid_amount) != order.total_price:
            raise HTTPException(
                status_code=400,
                detail="결제 금액이 주문 금액과 일치하지 않습니다.",
            )

    order.status = "paid"
    order.payment_method = "naverpay"
    order.payment_ref = payment_id[:64]
    order.paid_at = datetime.utcnow()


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

    if not user.usual_size:
        if not body.usual_size:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="평소 옷 사이즈를 입력해 주세요.",
            )
        user.usual_size = body.usual_size
    elif body.usual_size:
        user.usual_size = body.usual_size

    user.phone = body.phone.strip()
    user.address = body.address.strip()
    user.address_detail = body.address_detail.strip() or None

    lines = [
        (item.product_id, item.size, item.color, item.quantity) for item in cart_items
    ]
    _assert_purchase_limit(
        db,
        user_id=user.id,
        extra=sum(item.quantity for item in cart_items),
    )
    order_items, total_price = _build_order_items_from_lines(lines)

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


@router.post("/guest", response_model=OrderOut)
def create_guest_order(
    body: GuestOrderCreate,
    db: Session = Depends(get_db),
) -> OrderOut:
    if not body.usual_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="평소 옷 사이즈를 입력해 주세요.",
        )

    lines = [
        (item.product_id, item.size, item.color, item.quantity) for item in body.items
    ]
    guest_email = str(body.guest_email).lower().strip()
    _assert_purchase_limit(
        db,
        guest_email=guest_email,
        extra=sum(item.quantity for item in body.items),
    )
    order_items, total_price = _build_order_items_from_lines(lines)
    token = secrets.token_urlsafe(24)

    order = Order(
        user_id=None,
        guest_email=guest_email,
        guest_token=token,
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
    db.commit()

    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(Order.id == order.id)
        .first()
    )
    assert order is not None
    return _serialize_order(order, include_guest_token=True)


@router.post("/guest/lookup", response_model=OrderOut)
def lookup_guest_order(
    body: GuestOrderLookup,
    db: Session = Depends(get_db),
) -> OrderOut:
    email = str(body.guest_email).lower().strip()
    order = (
        db.query(Order)
        .options(joinedload(Order.items))
        .filter(
            Order.id == body.order_id,
            Order.user_id.is_(None),
            Order.guest_email == email,
        )
        .first()
    )
    if not order or not order.guest_token:
        raise HTTPException(
            status_code=404,
            detail="주문번호와 이메일이 일치하는 비회원 주문을 찾지 못했습니다.",
        )
    return _serialize_order(order, include_guest_token=True)


@router.get("/guest/{order_id}", response_model=OrderOut)
def get_guest_order(
    order_id: int,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> OrderOut:
    return _serialize_order(_get_guest_order(db, order_id, token))


@router.post("/guest/{order_id}/pay", response_model=OrderOut)
def pay_guest_order(
    order_id: int,
    body: PayRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_guest_order(db, order_id, token)
    _apply_payment(order, body, user=None)
    db.commit()
    order = _get_guest_order(db, order_id, token)
    return _serialize_order(order)


@router.post("/guest/{order_id}/kakaopay/ready", response_model=KakaoPayReadyOut)
async def kakaopay_ready_guest(
    order_id: int,
    body: KakaoPayReadyRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> KakaoPayReadyOut:
    order = _get_guest_order(db, order_id, token)
    result = await _kakaopay_ready(order, body)
    db.commit()
    return result


@router.post("/guest/{order_id}/kakaopay/approve", response_model=OrderOut)
async def kakaopay_approve_guest(
    order_id: int,
    body: KakaoPayApproveRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_guest_order(db, order_id, token)
    await _kakaopay_approve(order, body)
    db.commit()
    order = _get_guest_order(db, order_id, token)
    return _serialize_order(order)


@router.post("/guest/{order_id}/paypal/create", response_model=PayPalCreateOut)
async def paypal_create_guest(
    order_id: int,
    body: PayPalCreateRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> PayPalCreateOut:
    order = _get_guest_order(db, order_id, token)
    result = await _paypal_create(order, body)
    db.commit()
    return result


@router.post("/guest/{order_id}/paypal/capture", response_model=OrderOut)
async def paypal_capture_guest(
    order_id: int,
    body: PayPalCaptureRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_guest_order(db, order_id, token)
    await _paypal_capture(order, body)
    db.commit()
    order = _get_guest_order(db, order_id, token)
    return _serialize_order(order)


@router.post("/guest/{order_id}/tosspay/create", response_model=TossPayCreateOut)
async def tosspay_create_guest(
    order_id: int,
    body: TossPayCreateRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> TossPayCreateOut:
    order = _get_guest_order(db, order_id, token)
    result = await _tosspay_create(order, body)
    db.commit()
    return result


@router.post("/guest/{order_id}/tosspay/confirm", response_model=OrderOut)
async def tosspay_confirm_guest(
    order_id: int,
    body: TossPayConfirmRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_guest_order(db, order_id, token)
    await _tosspay_confirm(order, body)
    db.commit()
    order = _get_guest_order(db, order_id, token)
    return _serialize_order(order)


@router.post("/guest/{order_id}/naverpay/reserve", response_model=NaverPayReserveOut)
async def naverpay_reserve_guest(
    order_id: int,
    body: NaverPayReserveRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> NaverPayReserveOut:
    order = _get_guest_order(db, order_id, token)
    result = await _naverpay_reserve(order, body)
    db.commit()
    return result


@router.post("/guest/{order_id}/naverpay/apply", response_model=OrderOut)
async def naverpay_apply_guest(
    order_id: int,
    body: NaverPayApplyRequest,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_guest_order(db, order_id, token)
    await _naverpay_apply(order, body)
    db.commit()
    order = _get_guest_order(db, order_id, token)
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
    _apply_payment(order, body, user=user)
    db.commit()
    order = _get_user_order(db, user, order_id)
    return _serialize_order(order)


@router.post("/{order_id}/kakaopay/ready", response_model=KakaoPayReadyOut)
async def kakaopay_ready(
    order_id: int,
    body: KakaoPayReadyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> KakaoPayReadyOut:
    order = _get_user_order(db, user, order_id)
    result = await _kakaopay_ready(order, body)
    db.commit()
    return result


@router.post("/{order_id}/kakaopay/approve", response_model=OrderOut)
async def kakaopay_approve(
    order_id: int,
    body: KakaoPayApproveRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_user_order(db, user, order_id)
    await _kakaopay_approve(order, body)
    db.commit()
    order = _get_user_order(db, user, order_id)
    return _serialize_order(order)


@router.post("/{order_id}/paypal/create", response_model=PayPalCreateOut)
async def paypal_create(
    order_id: int,
    body: PayPalCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PayPalCreateOut:
    order = _get_user_order(db, user, order_id)
    result = await _paypal_create(order, body)
    db.commit()
    return result


@router.post("/{order_id}/paypal/capture", response_model=OrderOut)
async def paypal_capture(
    order_id: int,
    body: PayPalCaptureRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_user_order(db, user, order_id)
    await _paypal_capture(order, body)
    db.commit()
    order = _get_user_order(db, user, order_id)
    return _serialize_order(order)


@router.post("/{order_id}/tosspay/create", response_model=TossPayCreateOut)
async def tosspay_create(
    order_id: int,
    body: TossPayCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TossPayCreateOut:
    order = _get_user_order(db, user, order_id)
    result = await _tosspay_create(order, body)
    db.commit()
    return result


@router.post("/{order_id}/tosspay/confirm", response_model=OrderOut)
async def tosspay_confirm(
    order_id: int,
    body: TossPayConfirmRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_user_order(db, user, order_id)
    await _tosspay_confirm(order, body)
    db.commit()
    order = _get_user_order(db, user, order_id)
    return _serialize_order(order)


@router.post("/{order_id}/naverpay/reserve", response_model=NaverPayReserveOut)
async def naverpay_reserve(
    order_id: int,
    body: NaverPayReserveRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NaverPayReserveOut:
    order = _get_user_order(db, user, order_id)
    result = await _naverpay_reserve(order, body)
    db.commit()
    return result


@router.post("/{order_id}/naverpay/apply", response_model=OrderOut)
async def naverpay_apply(
    order_id: int,
    body: NaverPayApplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _get_user_order(db, user, order_id)
    await _naverpay_apply(order, body)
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

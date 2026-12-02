"""Create 10 test accounts and a few reviews on every product.

Run from the backend directory (uses DATABASE_URL, else the local SQLite file):

    python seed_test_data.py

Reviews require a purchase, so each account also gets one paid test order
(payment_method="test") containing the products it reviews. Safe to re-run:
existing accounts, orders and reviews are left alone.

Accounts: test01@momodance.test ... test10@momodance.test
Password: Test1234!  (override with MOMODANCE_TEST_PASSWORD)
Do not run this against a live store you do not want filled with test data.
"""

from __future__ import annotations

import os
import random
from datetime import datetime, timedelta

from auth import hash_password
from database import Base, SessionLocal, engine, ensure_schema
from data.products import PRODUCTS
from models import Order, OrderItem, ProductInquiry, ProductReview, User

ACCOUNT_COUNT = 10
# Display names for test01..test10. Inquiries show these masked (first/last letter only).
TEST_NAMES = [
    "Taylor Swift",
    "Beyonce Knowles",
    "Rihanna Fenty",
    "Adele Adkins",
    "Ed Sheeran",
    "Bruno Mars",
    "Billie Eilish",
    "Justin Bieber",
    "Dua Lipa",
    "Harry Styles",
]
REVIEWS_PER_PRODUCT = 4
INQUIRY_ACCOUNT_COUNT = 5  # test01..test05 post the inquiries
INQUIRIES_PER_PRODUCT = 2
PASSWORD = os.getenv("MOMODANCE_TEST_PASSWORD") or "Test1234!"
ORDER_REF_PREFIX = "TEST-SEED-"

OPENERS = [
    "수업에서 입어봤는데",
    "연습실에서 한 달째 입고 있는데",
    "무대 연습 때 입어봤는데",
    "친구 추천으로 샀는데",
    "택배 받자마자 입어봤는데",
    "취미반 수업에 입고 갔는데",
]
FIT = [
    "오버핏이라 팔을 크게 써도 걸리는 데가 없어요.",
    "평소 사이즈보다 한 치수 크게 샀더니 딱 좋은 여유예요.",
    "핏이 넉넉해서 바닥 동작이나 턴을 할 때도 편해요.",
    "라인이 과하지 않아서 거울에 비친 모습이 깔끔해요.",
    "사이즈 팁대로 골랐더니 길이와 품이 잘 맞아요.",
]
FEEL = [
    "땀이 나도 몸에 달라붙지 않아서 쾌적해요.",
    "가볍고 신축성이 좋아서 움직임이 자유로워요.",
    "세탁 후에도 형태가 크게 변하지 않았어요.",
    "색감이 사진과 비슷해서 만족스러워요.",
    "다른 옷과 매치하기 쉬워서 자주 손이 가요.",
]
CLOSERS = [
    "다음엔 다른 색도 사보려고요.",
    "수업용으로 추천합니다.",
    "가격 대비 만족도가 높아요.",
    "친구들한테도 추천했어요.",
    "배송도 빨라서 좋았어요.",
]
# A little variety in ratings: mostly 4-5, occasionally 3.
RATINGS = [5, 5, 5, 4, 4, 4, 3]


def build_text(rng: random.Random) -> str:
    return " ".join(
        [
            rng.choice(OPENERS) + " " + rng.choice(FIT),
            rng.choice(FEEL),
            rng.choice(CLOSERS),
        ]
    )


# (question, admin answer). {name} is the product name.
INQUIRY_QA: list[tuple[str, str]] = [
    (
        "{name} 사이즈 고민이에요. 평소 M을 입는데 어떤 사이즈가 좋을까요?",
        "사이즈 팁에 적힌 대로 평소보다 한 치수 업을 추천드려요. 여유 있게 입으시는 분들이 많아요.",
    ),
    (
        "배송은 보통 며칠 정도 걸리나요?",
        "결제 완료 후 보통 2~3 영업일 안에 출고되며, 지역에 따라 1~2일 더 걸릴 수 있어요.",
    ),
    (
        "세탁은 어떻게 하면 좋을까요? 세탁기 돌려도 괜찮나요?",
        "세탁망에 넣고 찬물에 중성세제로 약하게 돌려 주시고, 건조기는 피해 주세요.",
    ),
    (
        "{name} 실물 색감이 사진과 많이 다른가요?",
        "모니터와 조명에 따라 약간 차이가 있을 수 있어요. 상세 이미지의 색감을 기준으로 봐 주세요.",
    ),
    (
        "교환이나 반품은 어떻게 신청하나요?",
        "수령 후 7일 이내에 support@momodance.shop 으로 주문번호와 함께 연락 주시면 절차를 안내드려요.",
    ),
    (
        "수업용으로 입어도 땀 흡수가 잘 되나요?",
        "상품 정보의 원단 항목을 참고해 주세요. 수업용으로 자주 찾으시는 분들이 많아요.",
    ),
    (
        "{name} 키 165cm인데 기장이 어떨까요?",
        "기장은 상세 이미지의 착용 컷을 참고해 주세요. 키 165cm 기준으로 길이 여유가 있는 편이에요.",
    ),
    (
        "재입고 일정이 있을까요?",
        "재입고 일정은 정해지면 공지로 안내드릴게요. 기다려 주셔서 감사합니다.",
    ),
]


def seed_inquiries(db: Session, users: list[User]) -> int:
    """Post inquiries from the test accounts, each answered and public. Idempotent."""
    # Separate RNG, and every random draw happens before the existence check,
    # so re-runs produce the same rows and skip them.
    rng = random.Random(20261204)
    now = datetime.utcnow()
    added = 0
    for idx, product in enumerate(PRODUCTS):
        for k in range(INQUIRIES_PER_PRODUCT):
            user = users[(idx * INQUIRIES_PER_PRODUCT + k) % len(users)]
            template, answer = rng.choice(INQUIRY_QA)
            question = template.format(name=product["name"])
            created = now - timedelta(days=rng.randint(2, 20), hours=rng.randint(0, 23))
            answered = min(now, created + timedelta(hours=rng.randint(2, 30)))

            exists = (
                db.query(ProductInquiry.id)
                .filter(
                    ProductInquiry.user_id == user.id,
                    ProductInquiry.product_id == product["id"],
                    ProductInquiry.question == question,
                )
                .first()
            )
            if exists:
                continue
            db.add(
                ProductInquiry(
                    product_id=product["id"],
                    user_id=user.id,
                    question=question,
                    is_public=True,
                    answer=answer,
                    answered_at=answered,
                    created_at=created,
                )
            )
            added += 1
    db.commit()
    return added


def main() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    rng = random.Random(20261203)  # deterministic text so re-runs match
    db = SessionLocal()
    try:
        # 1) accounts
        users: list[User] = []
        for n in range(1, ACCOUNT_COUNT + 1):
            email = f"test{n:02d}@momodance.test"
            user = db.query(User).filter(User.email == email).first()
            if user is not None:
                user.name = TEST_NAMES[n - 1]  # keep names in sync on re-runs
            if user is None:
                user = User(
                    email=email,
                    name=TEST_NAMES[n - 1],
                    hashed_password=hash_password(PASSWORD),
                    auth_provider="email",
                    usual_size=rng.choice(["S", "M", "L"]),
                    phone="010-0000-%04d" % n,
                    address="서울특별시 마포구 테스트로 1",
                    address_detail=f"{n}01호",
                )
                db.add(user)
                db.flush()
            users.append(user)

        # 2) which account reviews which product (rotating, REVIEWS_PER_PRODUCT each)
        plan: dict[int, list[dict]] = {u.id: [] for u in users}
        for idx, product in enumerate(PRODUCTS):
            for k in range(REVIEWS_PER_PRODUCT):
                user = users[(idx * REVIEWS_PER_PRODUCT + k) % ACCOUNT_COUNT]
                plan[user.id].append(product)

        added_orders = added_reviews = 0
        now = datetime.utcnow()
        for user in users:
            products = plan[user.id]
            if not products:
                continue
            ref = f"{ORDER_REF_PREFIX}{user.id}"
            order = db.query(Order).filter(Order.payment_ref == ref).first()
            if order is None:
                paid_at = now - timedelta(days=rng.randint(10, 40))
                order = Order(
                    user_id=user.id,
                    status="paid",
                    recipient_name=user.name,
                    phone=user.phone or "010-0000-0000",
                    address=user.address or "서울특별시 마포구 테스트로 1",
                    address_detail=user.address_detail or "",
                    memo="테스트 주문",
                    total_price=sum(int(p["price"]) for p in products),
                    payment_method="test",
                    payment_ref=ref,
                    paid_at=paid_at,
                    created_at=paid_at,
                )
                for p in products:
                    order.items.append(
                        OrderItem(
                            product_id=p["id"],
                            name=p["name"],
                            image=p["image"],
                            price=int(p["price"]),
                            size=(p.get("sizes") or ["M"])[0],
                            color=(p.get("colors") or [""])[0],
                            quantity=1,
                        )
                    )
                db.add(order)
                added_orders += 1

            for p in products:
                exists = (
                    db.query(ProductReview.id)
                    .filter(
                        ProductReview.user_id == user.id,
                        ProductReview.product_id == p["id"],
                    )
                    .first()
                )
                if exists:
                    continue
                db.add(
                    ProductReview(
                        product_id=p["id"],
                        user_id=user.id,
                        rating=rng.choice(RATINGS),
                        body=build_text(rng),
                        created_at=now - timedelta(days=rng.randint(1, 9), hours=rng.randint(0, 23)),
                    )
                )
                added_reviews += 1

        db.commit()
        added_inquiries = seed_inquiries(db, users[:INQUIRY_ACCOUNT_COUNT])
        print(
            f"accounts: {ACCOUNT_COUNT}, new orders: {added_orders}, "
            f"new reviews: {added_reviews}, new inquiries: {added_inquiries}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()

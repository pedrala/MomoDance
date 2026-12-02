"""Sample photo reviews (one per catalog product), stored in the database.

Each review is written by a clearly labelled sample account ("샘플 고객 …") so
shoppers can tell them apart from real feedback. The photo bytes are inserted
into `review_photos` (Postgres bytea in production, BLOB on local SQLite).

Photo files live in `data/sample_reviews/<product_id>.jpg`. To use different
photos, replace those files, delete the sample reviews (or the whole sample
account) and restart the API; the seed re-creates whatever is missing.

Set MOMODANCE_SEED_SAMPLE_REVIEWS=0 to skip this seed entirely.
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path

from sqlalchemy.orm import Session

from auth import hash_password
from models import ProductReview, ReviewPhoto, User

SAMPLE_DIR = Path(__file__).resolve().parent / "data" / "sample_reviews"
SAMPLE_EMAIL_DOMAIN = "sample.momodance.invalid"

# (account label, product id, rating, review text)
SAMPLE_REVIEWS: list[tuple[str, int, int, str]] = [
    ("A", 1, 5, "한 치수 크게 입었는데 팔을 올려도 전혀 안 딸려 올라가요. 수업 내내 편했어요."),
    ("B", 7, 5, "상하의 세트라 고민 없이 입고 가기 좋아요. 땀 흡수도 좋아서 연습실 베이직으로 딱입니다."),
    ("C", 15, 4, "카키 색감이 사진보다 차분해서 좋아요. 카고 주머니 덕분에 폰 넣어두기 편해요."),
    ("D", 16, 5, "메탈릭 광택이 거울에 비치니까 동작이 더 선명해 보여요. 무대 영상에도 예쁘게 나옵니다."),
    ("A", 17, 5, "블랙 카고는 역시 실패가 없네요. 핏이 넉넉해서 스텝 밟을 때 걸리는 게 없어요."),
    ("B", 18, 4, "집업 숏 세트 귀엽고 가벼워요. 허리 라인이 살아서 걸스힙합 수업에 잘 어울려요."),
    ("C", 19, 5, "롱슬리브가 와이드해서 웨이브 동작이 큼직하게 보여요. 라벤더 색이 정말 예뻐요."),
    ("D", 20, 5, "와이드 팬츠 밑단이 끌리지 않고 떨어지는 핏이 좋아요. 앉았다 일어나도 편합니다."),
    ("A", 21, 4, "레오파드 패턴이 과하지 않아서 데일리로도 입고 있어요. 기모감이 있어 따뜻해요."),
    ("B", 22, 5, "카모 와이드 팬츠 포인트로 입기 좋아요. 힙합 수업에서 칭찬 많이 받았어요."),
    ("C", 23, 5, "트레이닝 세트로 샀는데 신축성이 좋아서 바닥 동작 할 때도 불편함이 없어요."),
    ("D", 24, 4, "슬레이트 톤이 세련돼요. 카고 포켓 위치가 적당해서 움직일 때 덜렁거리지 않아요."),
    ("A", 25, 5, "네온 포인트 크롭 자켓이 무대에서 확 눈에 띄어요. 어깨 가동 범위도 넉넉합니다."),
    ("B", 26, 5, "그래픽 카고 룩 디테일이 생각보다 훨씬 좋아요. 사진 찍으면 실물이 더 잘 나와요."),
]


def _sample_user(db: Session, label: str) -> User:
    email = f"sample-{label.lower()}@{SAMPLE_EMAIL_DOMAIN}"
    user = db.query(User).filter(User.email == email).first()
    if user:
        return user
    user = User(
        email=email,
        name=f"샘플 고객 {label}",
        # Random password nobody knows: the sample accounts cannot be logged into.
        hashed_password=hash_password(secrets.token_urlsafe(32)),
        auth_provider="sample",
        provider_id=secrets.token_hex(8),
    )
    db.add(user)
    db.flush()
    return user


def seed_sample_reviews(db: Session) -> int:
    """Insert one photo review per product when missing. Returns how many were added."""
    if (os.getenv("MOMODANCE_SEED_SAMPLE_REVIEWS") or "1").strip() in {"0", "false", "no"}:
        return 0

    added = 0
    for label, product_id, rating, text in SAMPLE_REVIEWS:
        path = SAMPLE_DIR / f"{product_id}.jpg"
        if not path.is_file():
            continue
        user = _sample_user(db, label)
        exists = (
            db.query(ProductReview.id)
            .filter(
                ProductReview.product_id == product_id,
                ProductReview.user_id == user.id,
            )
            .first()
        )
        if exists:
            continue
        db.add(
            ProductReview(
                product_id=product_id,
                user_id=user.id,
                rating=rating,
                body=text,
                photos=[ReviewPhoto(content_type="image/jpeg", data=path.read_bytes())],
            )
        )
        added += 1
    db.commit()
    return added

from typing import Any

# Local product images live in Next.js: public/products/
IMG_STUDIO = "/products/studio-gray-set.jpg"
IMG_STREET = "/products/street-denim-look.jpg"

PRODUCTS: list[dict[str, Any]] = [
    {
        "id": 1,
        "slug": "overfit-tee-black",
        "name": "오버핏 댄스 티",
        "category": "상의",
        "price": 29000,
        "colors": ["블랙", "화이트", "핑크"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "평소보다 한 치수 업 추천",
        "size_up": True,
        "summary": "팔 올려도 안 딸리는 수업용 오버핏 티셔츠",
        "description": (
            "스트릿·방송댄스 수업용으로 만든 오버핏 티셔츠예요. "
            "면 혼방 원단이라 땀 흡수와 통기가 좋고, 암스·웨이브 동작에도 "
            "소매가 잘 따라오지 않도록 어깨와 암홀 여유를 넉넉히 잡았어요. "
            "평소 옷보다 한 치수 크게 입는 걸 추천합니다."
        ),
        "fabric": "면 65% · 폴리에스터 35%",
        "image": IMG_STREET,
        "gallery": [IMG_STREET, IMG_STUDIO],
        "look_tag": "월수금 기본셋",
    },
    {
        "id": 2,
        "slug": "jogger-pants-charcoal",
        "name": "스트레치 조거 팬츠",
        "category": "하의",
        "price": 39000,
        "colors": ["차콜", "블랙"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "앉고 점프할 여유 +1 사이즈",
        "size_up": True,
        "summary": "스쿼트·턴에도 편한 밴딩 조거",
        "description": (
            "연습실 바닥에서도 움직이기 쉬운 스트레치 조거예요. "
            "허리 밴딩과 밑단 스트링으로 핏을 조절할 수 있고, "
            "허벅지·엉덩이 여유를 넉넉히 줘서 앉았다 일어나도 당김이 적어요. "
            "오버핏 티나 후드와 세트로 많이 입습니다."
        ),
        "fabric": "폴리에스터 80% · 스판덱스 20%",
        "image": IMG_STUDIO,
        "gallery": [IMG_STUDIO, IMG_STREET],
        "look_tag": "월수금 기본셋",
    },
    {
        "id": 3,
        "slug": "crop-tank-pink",
        "name": "소프트 크롭 탱크",
        "category": "상의",
        "price": 24000,
        "colors": ["베이비핑크", "블랙", "화이트"],
        "sizes": ["XS", "S", "M", "L"],
        "size_tip": "여유핏 원하면 +1, 딱 붙게는 평소 사이즈",
        "size_up": True,
        "summary": "거울 앞에서 포인트 되는 수업용 크롭",
        "description": (
            "방송댄스 수업에서 자주 입는 크롭 탱크예요. "
            "부드러운 골지 원단으로 몸에 너무 타이트하지 않게 떨어지며, "
            "팔 올리는 동작에도 기장이 안정적이에요. "
            "와이드 팬츠나 바이커숏과 매치하면 연습실 룩이 완성됩니다."
        ),
        "fabric": "면 90% · 스판덱스 10%",
        "image": IMG_STUDIO,
        "gallery": [IMG_STUDIO, IMG_STREET],
        "look_tag": "크롭 연습룩",
    },
    {
        "id": 4,
        "slug": "wide-pants-black",
        "name": "플로우 와이드 팬츠",
        "category": "하의",
        "price": 42000,
        "colors": ["블랙", "그레이"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "댄스 여유핏으로 한 치수 업",
        "size_up": True,
        "summary": "턴할 때 실루엣이 예쁜 와이드",
        "description": (
            "움직임이 보일 때 라인이 예쁘게 흐르는 와이드 팬츠예요. "
            "가벼운 원단이라 턴·스텝이 답답하지 않고, "
            "하이웨이스트 밴딩으로 크롭 상의와도 잘 맞아요. "
            "취미 수강생 수업룩으로 제일 많이 나가는 하의입니다."
        ),
        "fabric": "폴리에스터 95% · 스판덱스 5%",
        "image": IMG_STUDIO,
        "gallery": [IMG_STUDIO, IMG_STREET],
        "look_tag": "크롭 연습룩",
    },
    {
        "id": 5,
        "slug": "zip-hoodie-lavender",
        "name": "라이트 집업 후드",
        "category": "상의",
        "price": 49000,
        "colors": ["라벤더", "블랙", "그레이"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "레이어드용 — 한 치수 업 추천",
        "size_up": True,
        "summary": "수업 전후 커버용, 가벼운 집업 후드",
        "description": (
            "연습 전후 체온 조절용으로 입기 좋은 라이트 집업이에요. "
            "너무 두껍지 않아서 스튜디오 안에서도 걸치기 편하고, "
            "소매 밴딩이 팔 동작을 방해하지 않아요. "
            "바이커숏이나 조거 위에 툭 걸치는 커버룩으로 추천합니다."
        ),
        "fabric": "면 60% · 폴리에스터 40%",
        "image": IMG_STREET,
        "gallery": [IMG_STREET, IMG_STUDIO],
        "look_tag": "후드 커버룩",
    },
    {
        "id": 6,
        "slug": "biker-shorts-black",
        "name": "하이웨이스트 바이커숏",
        "category": "하의",
        "price": 27000,
        "colors": ["블랙", "차콜"],
        "sizes": ["XS", "S", "M", "L"],
        "size_tip": "신축 기준 — 평소 사이즈 또는 타이트하면 +1",
        "size_up": False,
        "summary": "레깅스처럼 붙지만 답답하지 않은 숏",
        "description": (
            "방송댄스·스트릿 수업에서 자주 신는 바이커숏이에요. "
            "하이웨이스트라 움직임에도 말려 올라가지 않고, "
            "사방 스트레치 원단으로 스쿼트와 그라운드 동작이 편해요. "
            "후드나 오버핏 티와 레이어드하면 완성도 높은 연습룩이 됩니다."
        ),
        "fabric": "나일론 75% · 스판덱스 25%",
        "image": IMG_STREET,
        "gallery": [IMG_STREET, IMG_STUDIO],
        "look_tag": "후드 커버룩",
    },
    {
        "id": 7,
        "slug": "class-set-basic",
        "name": "수업룩 베이직 세트",
        "category": "세트",
        "price": 62000,
        "colors": ["블랙", "핑크"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "세트 기준 한 치수 업 추천",
        "size_up": True,
        "summary": "오버핏 티 + 조거 — 코디 고민 없을 때",
        "description": (
            "취미 수강생이 가장 많이 고르는 수업용 세트예요. "
            "오버핏 티와 스트레치 조거를 맞춰 구성했고, "
            "둘 다 댄스 여유핏이라 사이즈는 평소보다 한 치수 크게 고르면 됩니다. "
            "월·수·금 정규 수업룩으로 바로 입을 수 있어요."
        ),
        "fabric": "상의 면혼방 · 하의 폴리·스판",
        "image": IMG_STUDIO,
        "gallery": [IMG_STUDIO, IMG_STREET],
        "look_tag": "월수금 기본셋",
    },
    {
        "id": 8,
        "slug": "sweat-band-set",
        "name": "헤어밴드 · 양말 세트",
        "category": "잡화",
        "price": 12000,
        "colors": ["핑크", "블랙", "화이트"],
        "sizes": ["FREE"],
        "size_tip": "프리사이즈",
        "size_up": False,
        "summary": "수업 필수 잡화 — 땀·머리 정리용",
        "description": (
            "연습실에서 바로 쓰기 좋은 헤어밴드와 크루 양말 세트예요. "
            "땀 흡수 좋은 원단으로 장시간 수업에도 쾌적하고, "
            "핑크·블랙 컬러로 MomoStation 톤에 맞춰 골랐습니다."
        ),
        "fabric": "면 · 폴리에스터",
        "image": IMG_STREET,
        "gallery": [IMG_STREET],
        "look_tag": None,
    },
]


def get_all() -> list[dict[str, Any]]:
    return PRODUCTS


def get_by_id(product_id: int) -> dict[str, Any] | None:
    return next((p for p in PRODUCTS if p["id"] == product_id), None)


def get_by_slug(slug: str) -> dict[str, Any] | None:
    return next((p for p in PRODUCTS if p["slug"] == slug), None)

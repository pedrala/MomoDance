from typing import Any

# Local product images live in Next.js: public/products/
# Each product uses a unique primary image (no duplicates in the sample grid).
IMG_STUDIO = "/products/studio-gray-set.jpg"
IMG_STREET = "/products/street-denim-look.jpg"
IMG_KHAKI_CARGO = "/products/khaki-cargo-look.jpg"
IMG_KHAKI_GRAPHIC_CARGO = "/products/khaki-graphic-cargo-look.jpg"
IMG_KHAKI_GRAPHIC_CARGO_DETAIL = "/products/khaki-graphic-cargo-detail.jpg"
IMG_METALLIC_TRACK = "/products/metallic-track-set.jpg"
IMG_BLACK_CARGO = "/products/black-cargo-street.jpg"
IMG_LAV_ZIP = "/products/lavender-zip-short.jpg"
IMG_LAV_LS = "/products/lavender-longsleeve-wide.jpg"
IMG_LAV_WIDE = "/products/lavender-wide-pants.jpg"
IMG_LEOPARD = "/products/leopard-wide-pants.jpg"
IMG_MOONSTAR = "/products/moonstar-training-set.jpg"
IMG_SLATE_CARGO = "/products/slate-cargo-look.jpg"
IMG_A20_NEON = "/products/a20-neon-racing-jacket.jpg"
IMG_CAMO_CUBIC = "/products/camo-cubic-wide-front.jpg"
IMG_CAMO_CUBIC_SIDE = "/products/camo-cubic-wide-side.jpg"
IMG_CAMO_CUBIC_BACK = "/products/camo-cubic-wide-back.jpg"
IMG_CAMO_CUBIC_DETAIL = "/products/camo-cubic-wide-detail.jpg"
IMG_CAMO_CUBIC_SIZE = "/products/camo-cubic-wide-size.jpg"
IMG_PINK_CARGO = "/products/pink-embroidery-cargo-front.jpg"
IMG_PINK_CARGO_DETAIL = "/products/pink-embroidery-cargo-detail.jpg"
IMG_PINK_CARGO_SIZE = "/products/pink-embroidery-cargo-size.jpg"

PRODUCTS: list[dict[str, Any]] = [
    {
        "id": 1,
        "slug": "overfit-tee-black",
        "name": "오버핏 댄스 티",
        "category": "상의",
        "price": 47000,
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
        "gallery": [IMG_STREET],
        "look_tag": "월수금 기본셋",
    },
    {
        "id": 7,
        "slug": "class-set-basic",
        "name": "수업룩 베이직 세트",
        "category": "세트",
        "price": 47000,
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
        "gallery": [IMG_STUDIO],
        "look_tag": "월수금 기본셋",
    },
    {
        "id": 15,
        "slug": "khaki-cargo-street-look",
        "name": "카키 루즈 카고 룩",
        "category": "오버핏",
        "price": 47000,
        "colors": ["카키", "블랙"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "루즈 카고 — 평소 +1 사이즈",
        "size_up": True,
        "summary": "골지 탱크와 맞춘 오버사이즈 카고",
        "description": (
            "블랙 골지 탱크에 올리브 카키 카고를 맞춘 스트릿 연습룩이에요. "
            "허벅지·밑단 여유가 커서 턴과 스텝이 답답하지 않고, "
            "드로스트링으로 웨이스트를 조절할 수 있어요. "
            "모자까지 얹으면 바로 수업·외출 겸용 코디가 됩니다."
        ),
        "fabric": "면 · 나일론 혼방",
        "image": IMG_KHAKI_CARGO,
        "gallery": [IMG_KHAKI_CARGO],
        "look_tag": "카고 스트릿",
    },
    {
        "id": 16,
        "slug": "metallic-track-set",
        "name": "메탈릭 트랙 세트",
        "category": "트레이닝룩",
        "price": 47000,
        "colors": ["실버", "그레이"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "세트 기준 한 치수 업 추천",
        "size_up": True,
        "summary": "크롭 윈드브레이커 + 와이드 트랙 팬츠",
        "description": (
            "메탈릭 그레이 크롭 자켓과 와이드 트랙 팬츠를 맞춘 트레이닝 세트예요. "
            "가벼운 나일론 감이라 워밍업·이동용으로 편하고, "
            "화이트 파이핑이 연습실에서도 포인트가 돼요. "
            "둘 다 여유핏이라 평소보다 한 치수 크게 고르면 춤추기 좋습니다."
        ),
        "fabric": "나일론 · 폴리에스터",
        "image": IMG_METALLIC_TRACK,
        "gallery": [IMG_METALLIC_TRACK],
        "look_tag": "트랙 트레이닝",
    },
    {
        "id": 17,
        "slug": "black-cargo-street-look",
        "name": "블랙 카고 스트릿 룩",
        "category": "오버핏",
        "price": 47000,
        "colors": ["블랙"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "루즈핏 — 평소 +1 사이즈",
        "size_up": True,
        "summary": "크롭 집업과 블랙 와이드 카고",
        "description": (
            "크롭 집업 위에 블랙 오버사이즈 카고를 올린 올블랙 스트릿 룩이에요. "
            "카고 실루엣이 넓어서 그라운드 동작에도 여유가 있고, "
            "그래픽 디테일이 거울 앞에서 포인트가 됩니다. "
            "연습실·외출 모두 소화하는 기본 오버핏 코디입니다."
        ),
        "fabric": "면 · 폴리에스터",
        "image": IMG_BLACK_CARGO,
        "gallery": [IMG_BLACK_CARGO],
        "look_tag": "카고 스트릿",
    },
    {
        "id": 18,
        "slug": "lavender-zip-short-set",
        "name": "라벤더 집업 숏 세트",
        "category": "세트",
        "price": 47000,
        "colors": ["라벤더", "그레이"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "세트 기준 한 치수 업 추천",
        "size_up": True,
        "summary": "라이트 집업 + 와이드 스웻 숏",
        "description": (
            "라벤더 라이트 집업과 그레이 와이드 스웻 숏을 맞춘 세트예요. "
            "얇은 집업이라 스튜디오 안에서도 걸치기 편하고, "
            "무릎 아래 기장의 숏이 다리 라인을 살려줘요. "
            "비니나 레그워머와 레이어드하면 연습실 포인트 룩이 됩니다."
        ),
        "fabric": "면 혼방 · 스웻",
        "image": IMG_LAV_ZIP,
        "gallery": [IMG_LAV_ZIP],
        "look_tag": "라벤더 레이어",
    },
    {
        "id": 19,
        "slug": "lavender-longsleeve-wide-look",
        "name": "라벤더 롱슬리브 와이드 룩",
        "category": "오버핏",
        "price": 47000,
        "colors": ["라벤더", "화이트"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "오버핏 — 한 치수 업 추천",
        "size_up": True,
        "summary": "그래픽 롱슬리브와 화이트 벌룬 팬츠",
        "description": (
            "연라벤더 롱슬리브에 화이트 와이드 스웻팬츠를 맞춘 오버핏 룩이에요. "
            "벌룬 실루엣이 턴할 때 라인을 예쁘게 살리고, "
            "면 혼방이라 땀이 차도 쾌적해요. "
            "비니만 얹어도 완성도 높은 수업·외출 코디가 됩니다."
        ),
        "fabric": "면 · 폴리에스터",
        "image": IMG_LAV_LS,
        "gallery": [IMG_LAV_LS],
        "look_tag": "라벤더 레이어",
    },
    {
        "id": 20,
        "slug": "lavender-wide-pants",
        "name": "라벤더 와이드 팬츠",
        "category": "하의",
        "price": 47000,
        "colors": ["라벤더", "퍼플"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "와이드 — 평소 +1 사이즈",
        "size_up": True,
        "summary": "볼륨감 있는 라벤더 와이드",
        "description": (
            "더스티 라벤더 톤의 오버사이즈 와이드 팬츠예요. "
            "밴딩 웨이스트와 드로스트링으로 핏을 조절하고, "
            "허벅지 로고·사이드 디테일이 스트릿 포인트를 줘요. "
            "메시·크롭 상의와 매치하면 연습실 룩이 바로 완성됩니다."
        ),
        "fabric": "면 60% · 폴리에스터 40%",
        "image": IMG_LAV_WIDE,
        "gallery": [IMG_LAV_WIDE],
        "look_tag": "라벤더 레이어",
    },
    {
        "id": 21,
        "slug": "leopard-wide-sweatpants",
        "name": "레오파드 와이드 스웻팬츠",
        "category": "하의",
        "price": 47000,
        "colors": ["레오파드", "브라운"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "와이드 — 한 치수 업 추천",
        "size_up": True,
        "summary": "패턴이 포인트인 벌룬 스웻팬츠",
        "description": (
            "다크 레오파드 패턴의 와이드 스웻팬츠예요. "
            "밑단 그래픽이 다리 라인을 살리고, "
            "플리스 감으로 체온 유지도 괜찮아요. "
            "블랙 메시·크롭 상의와 레이어드하면 연습실에서도 존재감 있는 하의입니다."
        ),
        "fabric": "폴리에스터 · 면 혼방",
        "image": IMG_LEOPARD,
        "gallery": [IMG_LEOPARD],
        "look_tag": "패턴 와이드",
    },
    {
        "id": 23,
        "slug": "moonstar-training-set",
        "name": "문스타 트레이닝 세트",
        "category": "트레이닝룩",
        "price": 47000,
        "colors": ["오트밀", "블랙"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "세트 기준 한 치수 업 추천",
        "size_up": True,
        "summary": "쿼터집 + 와이드 팬츠 — 문·별 그래픽",
        "description": (
            "쿼터집 스웨트와 와이드 팬츠를 맞춘 트레이닝 세트예요. "
            "문·별 그래픽이 허벅지에 들어가 연습실에서도 티가 나고, "
            "오트밀·블랙 두 컬러로 맞춰 입을 수 있어요. "
            "워밍업부터 수업·외출까지 한 세트로 해결됩니다."
        ),
        "fabric": "면 혼방 스웨트",
        "image": IMG_MOONSTAR,
        "gallery": [IMG_MOONSTAR],
        "look_tag": "트랙 트레이닝",
    },
    {
        "id": 24,
        "slug": "slate-cargo-street-look",
        "name": "슬레이트 카고 룩",
        "category": "오버핏",
        "price": 47000,
        "colors": ["슬레이트", "블루그레이"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "루즈 카고 — 평소 +1 사이즈",
        "size_up": True,
        "summary": "화이트 티와 맞춘 블루그레이 카고",
        "description": (
            "심플 화이트 티에 슬레이트 블루 카고를 맞춘 미니멀 스트릿 룩이에요. "
            "와이드 카고 실루엣이 움직임을 방해하지 않고, "
            "캡만 얹어도 연습실 코디가 완성돼요. "
            "데일리·수업 겸용으로 부담 없이 입기 좋습니다."
        ),
        "fabric": "면 · 나일론",
        "image": IMG_SLATE_CARGO,
        "gallery": [IMG_SLATE_CARGO],
        "look_tag": "카고 스트릿",
    },
    {
        "id": 25,
        "slug": "a20-neon-racing-jacket",
        "name": "A20-NEON 레이싱 크롭 자켓",
        "category": "K팝 댄스웨어",
        "price": 47000,
        "colors": ["화이트·블랙"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "댄스 여유핏 — 한 치수 업 추천",
        "size_up": True,
        "summary": "A20-NEON 컨셉 — 레이싱 그래픽 크롭 자켓",
        "description": (
            "A20-NEON 컨셉을 그대로 담은 K-pop 댄스웨어 크롭 자켓이에요. "
            "화이트·블랙 컬러 블록과 볼드 레이싱 그래픽이 무대·연습실에서 "
            "바로 눈에 띄고, 크롭 기장으로 암스·웨이브 동작이 편합니다. "
            "NEON 무드의 스트릿 댄스 룩을 완성하고 싶을 때 첫 번째로 고르세요."
        ),
        "fabric": "합성 가죽 · 폴리에스터 안감",
        "image": IMG_A20_NEON,
        "gallery": [IMG_A20_NEON],
        "look_tag": "A20-NEON",
    },
    {
        "id": 26,
        "slug": "khaki-graphic-cargo-look",
        "name": "카키 그래픽 카고 룩",
        "category": "오버핏",
        "price": 47000,
        "colors": ["카키", "베이지"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "루즈 카고 — 평소 +1 사이즈",
        "size_up": True,
        "summary": "블랙 탱크와 맞춘 와이드 그래픽 카고",
        "description": (
            "블랙 스쿱넥 탱크에 카키 와이드 카고를 맞춘 오버핏 스트릿 룩이에요. "
            "허벅지 플랩 포켓과 그래픽 포인트가 연습실에서도 티가 나고, "
            "밑단이 넉넉해 스텝·턴이 답답하지 않아요. "
            "드로스트링 웨이스트로 핏을 조절해 수업·외출 겸용으로 입기 좋습니다."
        ),
        "fabric": "면 · 나일론 혼방",
        "image": IMG_KHAKI_GRAPHIC_CARGO,
        "gallery": [IMG_KHAKI_GRAPHIC_CARGO, IMG_KHAKI_GRAPHIC_CARGO_DETAIL],
        "look_tag": "카고 스트릿",
    },
    {
        "id": 27,
        "slug": "camo-cubic-wide-pants",
        "name": "카모 큐빅 와이드 팬츠",
        "category": "하의",
        "price": 47000,
        "colors": ["카모"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "사이즈표 기준 — 평소 사이즈",
        "size_up": False,
        "summary": "옆선 큐빅과 글리터 원단의 카모 와이드",
        "description": (
            "밀리터리 카무플라주 배색의 와이드 트레이닝 팬츠예요. "
            "옆선에 정교한 큐빅 장식이 들어가 있고, "
            "원단 자체에 글리터가 섞여 조명 아래에서 반짝입니다. "
            "밑단이 넉넉해 스텝·턴이 편하고, 베이지 홀터와 매치하면 "
            "연습실 포인트 룩이 됩니다. 사이즈는 키·몸무게·허리·엉덩이 둘레 표를 기준으로 고르세요."
        ),
        "fabric": "폴리에스터 · 글리터",
        "image": IMG_CAMO_CUBIC,
        "gallery": [
            IMG_CAMO_CUBIC,
            IMG_CAMO_CUBIC_SIDE,
            IMG_CAMO_CUBIC_BACK,
            IMG_CAMO_CUBIC_DETAIL,
            IMG_CAMO_CUBIC_SIZE,
        ],
        "look_tag": "카모 트레이닝",
    },
    {
        "id": 28,
        "slug": "pink-embroidery-wide-cargo",
        "name": "핑크 자수 와이드 카고",
        "category": "하의",
        "price": 39000,
        "colors": ["블랙"],
        "sizes": ["S", "M", "L", "XL"],
        "size_tip": "사이즈표 기준 — 평소 사이즈",
        "size_up": False,
        "summary": "핑크 입체 자수와 사이드 포켓의 와이드 카고",
        "description": (
            "허벅지에 핑크 입체 자수가 들어간 블랙 와이드 카고예요. "
            "허리 스트링으로 핏을 조절할 수 있고, "
            "양쪽 사이드 포켓과 장식 끈이 연습실에서도 포인트가 됩니다. "
            "밑단이 넉넉해 스텝·턴이 편하고, 핑크 크롭 티와 매치하면 "
            "스트릿 룩이 완성됩니다. 사이즈는 키·몸무게·허리·엉덩이 둘레 표를 기준으로 고르세요."
        ),
        "fabric": "면 혼방",
        "image": IMG_PINK_CARGO,
        "gallery": [IMG_PINK_CARGO, IMG_PINK_CARGO_DETAIL, IMG_PINK_CARGO_SIZE],
        "look_tag": "자수 카고",
    },
    {
        "id": 29,
        "slug": "basrak-overfit-wide-dance-set",
        "name": "바스락 오버핏 와이드 댄스 세트",
        "category": "남성",
        "price": 49000,
        "colors": ["브라운", "블랙", "화이트"],
        "sizes": ["XS", "S", "S+", "M", "M+", "L", "L+", "XL"],
        "size_tip": "모델 185cm / 67kg · 상의 XL 착용. S+/M+/L+는 기장 추가 사이즈예요.",
        "size_up": True,
        "summary": "바스락 소재 오버핏 티 + 와이드 팬츠. 스트릿·방송댄스용 사계절 세트",
        "description": (
            "바스락 소재라 가벼운 소리와 실루엣이 살아 있는 오버핏 티셔츠와 와이드 팬츠 세트예요.\n"
            "스트릿댄스·방송댄스·힙합 연습과 무대에 맞춰 사계절 모두 입을 수 있어요.\n\n"
            "· 상의: 오버핏 반팔 티\n"
            "· 하의: 와이드/파라슈트 실루엣 팬츠 (사이드 스트랩 디테일)\n"
            "· 소재: 바스락 소재\n"
            "· 시즌: 사계절\n\n"
            "사이즈표(단위 cm, 평측정 기준 ±1~3cm 오차 있을 수 있음)\n"
            "XS  총장 95 / 허리 62 / 엉덩이 124 / 허벅지 77\n"
            "S   총장 98 / 허리 65 / 엉덩이 128 / 허벅지 79\n"
            "S+  총장 101 / 허리 65 / 엉덩이 128 / 허벅지 79 (기장 추가)\n"
            "M   총장 101 / 허리 68 / 엉덩이 132 / 허벅지 81\n"
            "M+  총장 104 / 허리 68 / 엉덩이 132 / 허벅지 81 (기장 추가)\n"
            "L   총장 104 / 허리 71 / 엉덩이 136 / 허벅지 83\n"
            "L+  총장 107 / 허리 71 / 엉덩이 136 / 허벅지 83 (기장 추가)\n"
            "XL  총장 107 / 허리 74 / 엉덩이 140 / 허벅지 85\n\n"
            "#스트릿댄스 #방송댄스복 #남자댄스옷 #힙합 #댄스복"
        ),
        "fabric": "바스락 소재",
        "image": "/products/basrak-overfit-wide-main.jpg",
        "gallery": [
            "/products/basrak-overfit-wide-main.jpg",
            "/products/basrak-overfit-wide-black.jpg",
            "/products/basrak-overfit-wide-white.jpg",
            "/products/basrak-overfit-wide-size.jpg",
        ],
        "look_tag": "스트릿댄스",
        "gender": "male",
    },
    {
        "id": 30,
        "slug": "painting-pants",
        "name": "페인팅 팬츠",
        "category": "남성",
        "price": 52000,
        "colors": ["그레이"],
        "sizes": ["XS", "S", "S+", "M", "M+", "L", "L+", "XL"],
        "size_tip": "와이드 실루엣이라 평소 사이즈 또는 한 치수 업 추천. S+/M+/L+는 기장 추가예요.",
        "size_up": True,
        "summary": "잉크 스플래터 페인팅 디테일의 와이드 스트릿 댄스 팬츠",
        "description": (
            "연그레이 베이스에 다크 잉크 스플래터·드립 페인팅이 들어간 와이드 팬츠예요.\n"
            "백포켓 스터드 디테일과 오버사이즈 실루엣으로 스트릿·힙합·방송댄스 무드에 맞춰요.\n\n"
            "· 하의: 와이드/오버사이즈 페인팅 팬츠\n"
            "· 컬러: 그레이 (페인팅 프린트)\n"
            "· 시즌: 사계절\n\n"
            "사이즈는 사이즈표를 참고해 주세요. S+/M+/L+는 기장 추가 옵션이에요.\n\n"
            "#스트릿댄스 #방송댄스복 #남자댄스옷 #힙합 #댄스복"
        ),
        "fabric": "코튼 혼방",
        "image": "/products/painting-pants-back.jpg",
        "gallery": [
            "/products/painting-pants-back.jpg",
            "/products/painting-pants-front.jpg",
        ],
        "look_tag": "스트릿댄스",
        "gender": "male",
    },
    {
        "id": 31,
        "slug": "star-camo-street-pants",
        "name": "스타 카모 스트릿 팬츠",
        "category": "남성",
        "price": 49000,
        "colors": ["카모"],
        "sizes": ["XS", "S", "S+", "M", "M+", "L", "L+", "XL"],
        "size_tip": "와이드 실루엣 — 평소 사이즈 또는 +1. S+/M+/L+는 기장 추가예요.",
        "size_up": True,
        "summary": "스타 패턴 카모 와이드 스트릿 댄스 팬츠",
        "description": (
            "다크 카모 워시 위에 스타 패턴이 반복되는 와이드 스트릿 팬츠예요.\n"
            "드로스트링 웨이스트와 오버사이즈 실루엣으로 스트릿·힙합·방송댄스 연습에 맞춰요.\n\n"
            "· 하의: 와이드 스타 카모 스트릿 팬츠\n"
            "· 컬러: 카모 (스타 프린트)\n"
            "· 시즌: 사계절\n\n"
            "사이즈표(단위 cm, 평측정 기준 ±1~3cm 오차 있을 수 있음)\n"
            "XS  총장 95 / 허리 61 / 엉덩이 134\n"
            "S   총장 98 / 허리 64 / 엉덩이 138\n"
            "S+  총장 101 / 허리 64 / 엉덩이 138 (기장 추가)\n"
            "M   총장 101 / 허리 67 / 엉덩이 142\n"
            "M+  총장 104 / 허리 67 / 엉덩이 142 (기장 추가)\n"
            "L   총장 107 / 허리 70 / 엉덩이 146\n"
            "L+  총장 110 / 허리 70 / 엉덩이 146 (기장 추가)\n"
            "XL  총장 113 / 허리 73 / 엉덩이 150\n\n"
            "#스트릿댄스 #방송댄스복 #남자댄스옷 #힙합 #댄스복"
        ),
        "fabric": "코튼 혼방",
        "image": "/products/star-camo-street-pants-main.jpg",
        "gallery": [
            "/products/star-camo-street-pants-main.jpg",
            "/products/star-camo-street-pants-size.jpg",
        ],
        "look_tag": "스트릿댄스",
        "gender": "male",
    },
    {
        "id": 32,
        "slug": "camo-pocket-pants",
        "name": "카모 포켓 팬츠",
        "category": "남성",
        "price": 52000,
        "colors": ["카모"],
        "sizes": ["S", "M", "L", "XL", "XXL"],
        "size_tip": "와이드 카고 실루엣 — 평소 사이즈 또는 +1 추천",
        "size_up": True,
        "summary": "문·별 그래픽 포인트의 와이드 카모 포켓 팬츠",
        "description": (
            "포레스트 카모 패턴의 와이드 포켓 팬츠예요. 허벅지 문·별 그래픽과 오버사이즈 실루엣으로 "
            "스트릿·힙합·방송댄스 무드에 맞춰요.\n\n"
            "· 하의: 와이드 카모 포켓 팬츠\n"
            "· 컬러: 카모\n"
            "· 시즌: 사계절\n\n"
            "사이즈표(단위 cm, 평측정 기준 ±1~3cm 오차 있을 수 있음)\n"
            "S    총장 99 / 허리 65 / 엉덩이 127\n"
            "M    총장 102 / 허리 70 / 엉덩이 132\n"
            "L    총장 105 / 허리 75 / 엉덩이 137\n"
            "XL   총장 109 / 허리 80 / 엉덩이 142\n"
            "XXL  총장 114 / 허리 85 / 엉덩이 147\n\n"
            "#스트릿댄스 #방송댄스복 #남자댄스옷 #힙합 #댄스복"
        ),
        "fabric": "코튼 혼방",
        "image": "/products/camo-pocket-pants-front.jpg",
        "gallery": [
            "/products/camo-pocket-pants-front.jpg",
            "/products/camo-pocket-pants-back.jpg",
            "/products/camo-pocket-pants-size.jpg",
        ],
        "look_tag": "스트릿댄스",
        "gender": "male",
    },

]


def _with_styles(product: dict[str, Any]) -> dict[str, Any]:
    from data.product_styles import styles_for

    return {**product, "style_tags": styles_for(product["id"])}


# The database is the source of truth (the admin page edits it). The list above only
# seeds it at startup, and answers when the database cannot be read at all.


def get_all() -> list[dict[str, Any]]:
    try:
        from database import SessionLocal
        from seed import list_products_from_db

        db = SessionLocal()
        try:
            rows = list_products_from_db(db)
        finally:
            db.close()
        if rows:
            return rows
    except Exception:
        pass
    return [_with_styles(product) for product in PRODUCTS]


def get_by_id(product_id: int) -> dict[str, Any] | None:
    try:
        from database import SessionLocal
        from seed import get_product_from_db

        db = SessionLocal()
        try:
            return get_product_from_db(db, product_id)
        finally:
            db.close()
    except Exception:
        product = next((p for p in PRODUCTS if p["id"] == product_id), None)
        return _with_styles(product) if product else None


def get_by_slug(slug: str) -> dict[str, Any] | None:
    try:
        from database import SessionLocal
        from seed import get_product_by_slug_from_db

        db = SessionLocal()
        try:
            return get_product_by_slug_from_db(db, slug)
        finally:
            db.close()
    except Exception:
        product = next((p for p in PRODUCTS if p["slug"] == slug), None)
        return _with_styles(product) if product else None

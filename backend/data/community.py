"""Cities offered by the community globe.

The slugs must match src/lib/communityCities.ts (that file also holds the map
coordinates and the translated names).
"""

from datetime import date, datetime, timedelta

COMMUNITY_CITIES: tuple[str, ...] = (
    # United States
    "newyork",
    "losangeles",
    "chicago",
    "sanfrancisco",
    "houston",
    # Europe
    "london",
    "paris",
    "berlin",
    "madrid",
    "rome",
    # Asia
    "seoul",
    "busan",
    "tokyo",
    "osaka",
    "shanghai",
    "singapore",
    "manila",
    "bangkok",
    "bali",
    # Oceania
    "sydney",
    "melbourne",
)


def is_city(slug: str) -> bool:
    return slug in COMMUNITY_CITIES


def _norm(value: str) -> str:
    """Case/space/punctuation-insensitive form used to compare typed names."""
    return "".join(ch for ch in value.casefold() if ch.isalnum())


# Names (ko/en) of the built-in cities, to stop members re-adding them.
STATIC_CITY_NAMES: frozenset[str] = frozenset(
    _norm(name)
    for name in (
        *COMMUNITY_CITIES,
        "뉴욕", "로스앤젤레스", "시카고", "샌프란시스코", "휴스턴",
        "런던", "파리", "베를린", "마드리드", "로마",
        "서울", "부산", "도쿄", "오사카", "상하이", "싱가포르", "마닐라", "방콕", "발리",
        "시드니", "멜버른",
        "New York", "Los Angeles", "San Francisco", "Seoul", "Tokyo",
        "東京", "ソウル", "大阪",
    )
)

# Typed continent -> built-in region key. Anything else becomes a new continent.
_REGION_ALIASES: dict[str, tuple[str, ...]] = {
    "asia": ("아시아", "asia", "アジア"),
    "us": ("미국", "usa", "us", "unitedstates", "unitedstatesofamerica", "america", "アメリカ", "米国"),
    "eu": ("유럽", "europe", "ヨーロッパ", "欧州"),
    "oceania": ("오세아니아", "oceania", "オセアニア"),
}
_ALIAS_TO_REGION = {_norm(a): region for region, names in _REGION_ALIASES.items() for a in names}


def region_for_continent(continent: str) -> str | None:
    return _ALIAS_TO_REGION.get(_norm(continent))


def same_name(a: str, b: str) -> bool:
    return _norm(a) == _norm(b)


def is_static_city_name(name: str) -> bool:
    return _norm(name) in STATIC_CITY_NAMES


def cutoff_date() -> date:
    """Meetups before this date count as past.

    One day of slack keeps "today" valid for members in US time zones, which
    are still on the previous calendar day when it is already tomorrow in UTC.
    """
    return datetime.utcnow().date() - timedelta(days=1)

"""Cities offered by the community globe.

The slugs must match src/lib/communityCities.ts (that file also holds the map
coordinates and the translated names).
"""

import math
import unicodedata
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


# Trailing words that mean "city" or a metro, so "뉴욕시" counts as "뉴욕".
_ADMIN_SUFFIXES = (
    "특별자치시",
    "특별자치도",
    "특별시",
    "광역시",
    "city",
    "都",
    "府",
    "県",
    "市",
    "시",
    "군",
    "구",
    "도",
)


def name_cores(name: str) -> set[str]:
    """The typed name plus the same name with one administrative suffix removed."""
    core = _norm(name)
    if not core:
        return set()
    cores = {core}
    for suffix in _ADMIN_SUFFIXES:
        ending = _norm(suffix)
        if ending and core.endswith(ending) and len(core) - len(ending) >= 2:
            cores.add(core[: -len(ending)])
    return cores


def is_static_city_name(name: str) -> bool:
    return bool(name_cores(name) & STATIC_CITY_NAMES)


# Same coordinates as src/lib/communityCities.ts, so a typed city can be rejected
# when it lands on a city the globe already shows.
CITY_POINTS: dict[str, tuple[float, float]] = {
    "newyork": (40.7128, -74.006),
    "losangeles": (34.0522, -118.2437),
    "chicago": (41.8781, -87.6298),
    "sanfrancisco": (37.7749, -122.4194),
    "houston": (29.7604, -95.3698),
    "london": (51.5074, -0.1278),
    "paris": (48.8566, 2.3522),
    "berlin": (52.52, 13.405),
    "madrid": (40.4168, -3.7038),
    "rome": (41.9028, 12.4964),
    "seoul": (37.5665, 126.978),
    "busan": (35.1796, 129.0756),
    "tokyo": (35.6762, 139.6503),
    "osaka": (34.6937, 135.5023),
    "shanghai": (31.2304, 121.4737),
    "singapore": (1.3521, 103.8198),
    "manila": (14.5995, 120.9842),
    "bangkok": (13.7563, 100.5018),
    "bali": (-8.6705, 115.2126),
    "sydney": (-33.8688, 151.2093),
    "melbourne": (-37.8136, 144.9631),
}

# Two points closer than this are the same city (a different spelling of it).
SAME_CITY_KM = 20


def same_place(a: tuple[float, float], b: tuple[float, float]) -> bool:
    lat1, lng1 = math.radians(a[0]), math.radians(a[1])
    lat2, lng2 = math.radians(b[0]), math.radians(b[1])
    dlat = lat2 - lat1
    dlng = lng2 - lng1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h)) <= SAME_CITY_KM


def matches_site_language(text: str, locale: str) -> bool:
    """True when every letter is written in the site language.

    Korean is Hangul only, English is Latin only, Japanese is kana or kanji.
    Digits and punctuation are ignored. A mix (서울 Seoul) matches none of them.
    """
    scripts: set[str] = set()
    for ch in unicodedata.normalize("NFKC", text):
        if ch.isspace() or ch.isdigit():
            continue
        category = unicodedata.category(ch)
        if category[0] in "PZS" or category == "Cf":
            continue
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3 or 0x1100 <= code <= 0x11FF or 0x3130 <= code <= 0x318F:
            scripts.add("hangul")
        elif 0x3040 <= code <= 0x30FF or 0x31F0 <= code <= 0x31FF:
            scripts.add("kana")
        elif 0x4E00 <= code <= 0x9FFF or 0x3400 <= code <= 0x4DBF:
            scripts.add("han")
        elif "LATIN" in unicodedata.name(ch, ""):
            scripts.add("latin")
        else:
            scripts.add("other")
    if "other" in scripts or not scripts:
        return False
    if locale == "ko":
        return scripts == {"hangul"}
    if locale == "en":
        return scripts == {"latin"}
    if locale == "ja":
        return scripts <= {"kana", "han"}
    return False


def cutoff_date() -> date:
    """Meetups before this date count as past.

    One day of slack keeps "today" valid for members in US time zones, which
    are still on the previous calendar day when it is already tomorrow in UTC.
    """
    return datetime.utcnow().date() - timedelta(days=1)

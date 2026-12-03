"""Best-effort city lookup used to place member-added cities on the globe.

Uses OpenStreetMap's public Nominatim service (no key). It must never make adding
a city fail: any problem simply returns None and the city shows in the list only.
"""

import logging
import time

import httpx

logger = logging.getLogger(__name__)

_URL = "https://nominatim.openstreetmap.org/search"
# Nominatim's usage policy requires an identifying User-Agent.
_HEADERS = {"User-Agent": "MomoDance/1.0 (https://momodance.shop)"}


def _norm(value: str) -> str:
    return "".join(ch for ch in value.casefold() if ch.isalnum())


def _search(client: httpx.Client, query: str, limit: int, lang: str | None = None) -> list[dict]:
    params: dict[str, str | int] = {"q": query, "format": "jsonv2", "limit": limit}
    if lang:
        params["accept-language"] = lang
    # One retry covers the one-request-per-second limit and a slow answer.
    for attempt in range(2):
        try:
            response = client.get(_URL, params=params)
        except httpx.TimeoutException:
            time.sleep(1.2)
            continue
        if response.status_code == 429:
            time.sleep(1.2)
            continue
        response.raise_for_status()
        return response.json()
    return []


def _point(result: dict) -> tuple[float, float] | None:
    lat = float(result["lat"])
    lng = float(result["lon"])
    if -90 <= lat <= 90 and -180 <= lng <= 180:
        return lat, lng
    return None


def geocode_city(name: str, country: str) -> tuple[float, float] | None:
    try:
        with httpx.Client(headers=_HEADERS, timeout=6.0) as client:
            results = _search(client, f"{name}, {country}", 1)
            if results:
                return _point(results[0])

            # Long or localized country names often miss ("남아프리카공화국"). Search by
            # the city name alone, and only accept a hit whose country matches what was typed.
            wanted = _norm(country)
            time.sleep(1.1)  # Nominatim allows one request per second.
            for lang in ("ko", "en"):
                for result in _search(client, name, 5, lang):
                    shown = _norm(str(result.get("display_name", "")))
                    if wanted and wanted in shown:
                        return _point(result)
                time.sleep(1.1)
    except Exception:  # network, bad JSON, rate limit ... never block the request
        logger.warning("City geocoding failed for %r, %r", name, country, exc_info=True)
    return None

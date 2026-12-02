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


def cutoff_date() -> date:
    """Meetups before this date count as past.

    One day of slack keeps "today" valid for members in US time zones, which
    are still on the previous calendar day when it is already tomorrow in UTC.
    """
    return datetime.utcnow().date() - timedelta(days=1)

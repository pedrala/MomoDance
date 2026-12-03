"""Style tags a member can save on their account (signup and profile).

The tag ids are fixed here and mirrored in src/lib/styleTags.ts; the labels live in
the message files so every language shows its own wording.
"""

from __future__ import annotations

ALLOWED_STYLE_TAGS = (
    "overfit",
    "street",
    "hiphop",
    "kpop",
    "girly",
    "cargo",
    "crop",
    "allblack",
    "lovely",
    "sporty",
    "y2k",
    "minimal",
)


def normalize_style_tags(value: list[str] | None) -> list[str]:
    """Validate a list of tag ids: no unknown tags, no duplicates, order kept."""
    if not value:
        return []
    cleaned: list[str] = []
    for raw in value:
        tag = str(raw).strip().lower()
        if not tag:
            continue
        if tag not in ALLOWED_STYLE_TAGS:
            raise ValueError("style_tags contains an unknown tag")
        if tag not in cleaned:
            cleaned.append(tag)
    return cleaned


def serialize_style_tags(tags: list[str] | None) -> str | None:
    """Stored on the user as a comma separated string, None when empty."""
    cleaned = normalize_style_tags(tags)
    return ",".join(cleaned) if cleaned else None


def parse_style_tags(stored: str | None) -> list[str]:
    """Read the stored string back, ignoring anything that is no longer a valid tag."""
    if not stored:
        return []
    return [tag for tag in stored.split(",") if tag in ALLOWED_STYLE_TAGS]

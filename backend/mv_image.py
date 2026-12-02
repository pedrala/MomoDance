"""Find a music video image for a song name.

Hosts never upload this picture: the song name is searched on the internet and
the best matching official music video decides the image.

1. YouTube's public search page (no API key) -> the video's thumbnail.
2. Apple's iTunes Search API (no API key) -> the music video artwork, as a fallback.

Every lookup is best effort: on any failure the group is simply saved without an
image, and a host can save again to retry.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass

import httpx

log = logging.getLogger("momodance.mv_image")

_TIMEOUT = httpx.Timeout(5.0, connect=3.0)
_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9,ko;q=0.8",
    # Skip the cookie consent interstitial YouTube shows in some regions.
    "Cookie": "CONSENT=YES+1; SOCS=CAI",
}

# Words that carry no information about which song is meant.
_STOPWORDS = {
    "mv", "m", "v", "official", "music", "video", "the", "feat", "ft", "and",
    "audio", "ver", "version",
}
_GOOD_TITLE = re.compile(r"\bm\s*/\s*v\b|\bmv\b|music video|뮤직비디오|official", re.I)
_BAD_TITLE = re.compile(
    r"reaction|reacts|cover|dance practice|choreography|lyrics?|가사|\blive\b|"
    r"fancam|직캠|karaoke|instrumental|teaser|tutorial|remix|#shorts|mashup|"
    r"slowed|sped up|nightcore|playlist|1 hour|stage|performance|behind|making|"
    r"\bmr\b|inst\.|ost",
    re.I,
)


@dataclass(frozen=True)
class MvImage:
    image_url: str
    video_id: str | None
    video_title: str | None


def find_mv_image(song: str) -> MvImage | None:
    """Return the music video image for a song name, or None when nothing fits."""
    song = song.strip()
    if not song:
        return None
    for finder in (_from_youtube, _from_itunes):
        try:
            found = finder(song)
        except Exception:  # noqa: BLE001 - lookup is best effort, never block saving
            log.warning("MV image lookup via %s failed for %r", finder.__name__, song, exc_info=True)
            found = None
        if found:
            return found
    return None


def _tokens(text: str) -> list[str]:
    words = re.findall(r"\w+", text.lower())
    return [w for w in words if len(w) > 1 and w not in _STOPWORDS]


def _duration_seconds(text: str | None) -> int | None:
    if not text:
        return None
    parts = text.split(":")
    if not all(p.isdigit() for p in parts):
        return None
    seconds = 0
    for part in parts:
        seconds = seconds * 60 + int(part)
    return seconds


def _runs_text(node: dict | None) -> str:
    if not node:
        return ""
    if "simpleText" in node:
        return str(node["simpleText"])
    return "".join(str(run.get("text", "")) for run in node.get("runs", []))


def _video_renderers(data: object) -> list[dict]:
    """Every videoRenderer in the page data, in on-page (relevance) order."""
    found: list[dict] = []
    stack = [data]
    while stack:
        node = stack.pop()
        if isinstance(node, dict):
            renderer = node.get("videoRenderer")
            if isinstance(renderer, dict):
                found.append(renderer)
            # Reverse so popping keeps document order.
            stack.extend(reversed(list(node.values())))
        elif isinstance(node, list):
            stack.extend(reversed(node))
    return found


def _pick_video(song: str, renderers: list[dict]) -> tuple[str, str] | None:
    wanted = _tokens(song)
    best: tuple[float, str, str] | None = None
    for rank, renderer in enumerate(renderers[:12]):
        video_id = renderer.get("videoId")
        if not isinstance(video_id, str) or len(video_id) != 11:
            continue
        title = _runs_text(renderer.get("title"))
        channel = _runs_text(renderer.get("ownerText"))
        seconds = _duration_seconds(_runs_text(renderer.get("lengthText")))
        if seconds is None:  # live streams and premieres have no length
            continue

        haystack = set(_tokens(f"{title} {channel}"))
        matched = [w for w in wanted if w in haystack or any(w in h for h in haystack)]
        if wanted and not matched:
            continue  # nothing links this video to the song the host typed

        score = -rank * 0.1
        if len(matched) == len(wanted):
            score += 2
        if _GOOD_TITLE.search(title):
            score += 3
        if _BAD_TITLE.search(title):
            score -= 4
        if seconds < 90 or seconds > 900:
            score -= 3
        if best is None or score > best[0]:
            best = (score, video_id, title)
    return (best[1], best[2]) if best else None


def _from_youtube(song: str) -> MvImage | None:
    with httpx.Client(timeout=_TIMEOUT, headers=_HEADERS, follow_redirects=True) as client:
        renderers: list[dict] = []
        # YouTube now and then answers with a slow or reduced page; one retry fixes it.
        for attempt in (1, 2):
            try:
                response = client.get(
                    "https://www.youtube.com/results",
                    # sp filters the results to videos only.
                    params={"search_query": f"{song} official MV", "sp": "EgIQAQ=="},
                )
                response.raise_for_status()
            except httpx.HTTPError as exc:
                log.info("YouTube search attempt %d failed for %r: %s", attempt, song, exc)
                continue
            match = re.search(r"ytInitialData\s*=\s*(\{.*?\});\s*</script>", response.text, re.S)
            if match:
                renderers = _video_renderers(json.loads(match.group(1)))
            if renderers:
                break
            log.info("YouTube search attempt %d had no results for %r", attempt, song)
        picked = _pick_video(song, renderers)
        if not picked:
            return None
        video_id, title = picked

        # maxresdefault is a clean 16:9 frame but does not exist for every video.
        image_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
        maxres = f"https://i.ytimg.com/vi/{video_id}/maxresdefault.jpg"
        try:
            if client.head(maxres).status_code == 200:
                image_url = maxres
        except httpx.HTTPError:
            pass
        return MvImage(image_url=image_url, video_id=video_id, video_title=title[:200])


def _from_itunes(song: str) -> MvImage | None:
    wanted = _tokens(song)
    with httpx.Client(timeout=_TIMEOUT, headers={"User-Agent": _HEADERS["User-Agent"]}) as client:
        response = client.get(
            "https://itunes.apple.com/search",
            params={"term": song, "media": "musicVideo", "limit": 5, "country": "KR"},
        )
        response.raise_for_status()
        for item in response.json().get("results", []):
            artwork = item.get("artworkUrl100")
            artist = str(item.get("artistName", ""))
            track = str(item.get("trackName", ""))
            if not isinstance(artwork, str):
                continue
            haystack = " ".join(_tokens(f"{artist} {track}"))
            if wanted and not any(w in haystack for w in wanted):
                continue
            return MvImage(
                image_url=re.sub(r"/\d+x\d+bb\.", "/1280x720bb.", artwork),
                video_id=None,
                video_title=f"{artist} - {track}"[:200],
            )
    return None

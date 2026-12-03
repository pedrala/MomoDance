"""Find the most watched choreography / tutorial video for a song name.

Like the music video image, hosts never pick this: the song name is searched on
YouTube (public search page, no API key) and, among the videos that are really a
dance tutorial or choreography for that song, the one with the most views wins.

Every lookup is best effort: on any failure the group is saved without a video, and
a host can save again to retry.
"""

from __future__ import annotations

import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

import httpx

from mv_image import (
    _HEADERS,
    _STOPWORDS,
    _TIMEOUT,
    _duration_seconds,
    _runs_text,
    _video_renderers,
)

log = logging.getLogger("momodance.tutorial_video")

# Two searches in two languages: tutorials are titled in English, Korean or Japanese.
_QUERIES = ("{song} dance tutorial", "{song} 안무 튜토리얼", "{song} choreography")

# The title must say it is a dance lesson or a choreography video.
_DANCE_TITLE = re.compile(
    r"tutorial|튜토리얼|안무|dance|choreo|choom|how to|step by step|mirror|"
    r"거울|배우기|レッスン|振り付け|振付|ダンス",
    re.I,
)
_BAD_TITLE = re.compile(
    r"reaction|reacts|리액션|lyrics?|가사|fancam|직캠|karaoke|instrumental|"
    r"mashup|nightcore|slowed|sped up|remix|#shorts|\bshorts\b|playlist|"
    r"1 hour|compilation|review|\bmr\b|inst\.",
    re.I,
)
# Several songs in one video ("A + B + C") is not a lesson for this song.
_MEDLEY = re.compile(r"\s\+\s|medley|메들리|\bvs\.?\b", re.I)


@dataclass(frozen=True)
class TutorialVideo:
    video_id: str
    title: str
    views: int


def find_tutorial_video(song: str) -> TutorialVideo | None:
    """Return the most viewed dance tutorial for a song name, or None."""
    song = song.strip()
    if not song:
        return None
    try:
        return _search(song)
    except Exception:  # noqa: BLE001 - lookup is best effort, never block saving
        log.warning("Tutorial lookup failed for %r", song, exc_info=True)
        return None


def _tokens(text: str) -> list[str]:
    """Words of a title. "2.0" stays one word, so a song named "BTS 2.0" is not
    mistaken for every other BTS song; one-letter words are skipped unless numeric."""
    words = re.findall(r"\w+(?:\.\w+)*", text.lower())
    return [w for w in words if (len(w) > 1 or w.isdigit()) and w not in _STOPWORDS]


def _views(renderer: dict) -> int:
    """View count from "2,940 views" / "조회수 1,234회"; 0 when YouTube hides it."""
    digits = re.sub(r"[^\d]", "", _runs_text(renderer.get("viewCountText")))
    return int(digits) if digits else 0


def _fetch(client: httpx.Client, query: str) -> list[dict]:
    # YouTube now and then answers with a slow or reduced page; one retry fixes it.
    for attempt in (1, 2):
        try:
            response = client.get(
                "https://www.youtube.com/results",
                # sp filters the results to videos only.
                params={"search_query": query, "sp": "EgIQAQ=="},
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            log.info("YouTube search attempt %d failed for %r: %s", attempt, query, exc)
            continue
        match = re.search(r"ytInitialData\s*=\s*(\{.*?\});\s*</script>", response.text, re.S)
        if match:
            renderers = _video_renderers(json.loads(match.group(1)))
            if renderers:
                return renderers[:20]
    return []


def _search(song: str) -> TutorialVideo | None:
    wanted = _tokens(song)
    with httpx.Client(timeout=_TIMEOUT, headers=_HEADERS, follow_redirects=True) as client:
        with ThreadPoolExecutor(max_workers=len(_QUERIES)) as pool:
            pages = list(pool.map(lambda q: _fetch(client, q.format(song=song)), _QUERIES))

    seen: set[str] = set()
    best: TutorialVideo | None = None
    for renderer in (r for page in pages for r in page):
        video_id = renderer.get("videoId")
        if not isinstance(video_id, str) or len(video_id) != 11 or video_id in seen:
            continue
        seen.add(video_id)

        title = _runs_text(renderer.get("title"))
        seconds = _duration_seconds(_runs_text(renderer.get("lengthText")))
        # Live streams have no length; very short or very long clips are not lessons.
        if seconds is None or seconds < 30 or seconds > 30 * 60:
            continue
        if not _DANCE_TITLE.search(title) or _BAD_TITLE.search(title) or _MEDLEY.search(title):
            continue

        # Every word of the song name must appear, or a popular unrelated song wins.
        haystack = set(_tokens(f"{title} {_runs_text(renderer.get('ownerText'))}"))
        if wanted and not all(w in haystack or any(w in h for h in haystack) for w in wanted):
            continue

        views = _views(renderer)
        if best is None or views > best.views:
            best = TutorialVideo(video_id=video_id, title=title[:200], views=views)
    return best

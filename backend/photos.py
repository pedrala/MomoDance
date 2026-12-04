"""User photo upload helpers for virtual try-on prep."""

from __future__ import annotations

import logging
import uuid
from pathlib import Path
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from models import User, UserPhoto
from paths import DATA_DIR
from schemas import UserOut, UserPhotoOut
from style_tags import parse_style_tags

UPLOAD_ROOT = DATA_DIR / "uploads" / "photos"
MAX_PHOTOS = 3
MAX_BYTES = 5 * 1024 * 1024
ALLOWED_CONTENT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def ensure_upload_dir() -> None:
    UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)


def photo_public_url(filename: str) -> str:
    return f"/uploads/photos/{filename}"


def is_kakao_profile_filename(filename: str) -> bool:
    """The picture copied from Kakao. It is the site profile, not a try-on photo."""
    return filename.startswith("kakao_")


logger = logging.getLogger(__name__)


# Background colors for the default profile avatar (shown when no photo is uploaded).
AVATAR_COLORS = ("#E5758C", "#6FA86B", "#8B7FD6", "#4FA3C7", "#E39A4F")


def default_avatar_color(user_id: int) -> str:
    """One of the five colors, fixed per member so it never changes between visits."""
    return AVATAR_COLORS[user_id % len(AVATAR_COLORS)]


def public_avatar(user: User) -> dict:
    """What other members see of a profile picture: the photo, or the default color."""
    photo = next((p for p in (user.photos or []) if p.id == user.profile_photo_id), None)
    return {
        "profile_photo_url": photo_public_url(photo.filename) if photo else None,
        "avatar_color": default_avatar_color(user.id),
    }


def user_to_out(user: User) -> UserOut:
    photos = [
        UserPhotoOut(
            id=photo.id,
            url=photo_public_url(photo.filename),
            is_profile=user.profile_photo_id == photo.id,
        )
        for photo in (user.photos or [])
        if not is_kakao_profile_filename(photo.filename)
    ]
    profile = next((p for p in (user.photos or []) if p.id == user.profile_photo_id), None)
    profile_url = photo_public_url(profile.filename) if profile else None
    return UserOut(
        id=user.id,
        email=user.email,
        name=user.name,
        auth_provider=user.auth_provider or "email",
        usual_size=user.usual_size,
        style_tags=parse_style_tags(user.style_tags),
        phone=user.phone,
        address=user.address,
        address_detail=user.address_detail,
        card_number=user.card_number,
        card_expiry=user.card_expiry,
        photos=photos,
        profile_photo_url=profile_url,
        profile_photo_id=user.profile_photo_id,
        avatar_color=default_avatar_color(user.id),
        can_moderate=bool(user.can_moderate),
    )


async def save_user_photo(db: Session, user: User, file: UploadFile) -> User:
    count = (
        db.query(UserPhoto)
        .filter(UserPhoto.user_id == user.id, ~UserPhoto.filename.like("kakao_%"))
        .count()
    )
    if count >= MAX_PHOTOS:
        raise HTTPException(
            status_code=400,
            detail=f"사진은 최대 {MAX_PHOTOS}장까지 업로드할 수 있습니다.",
        )

    content_type = (file.content_type or "").lower()
    ext = ALLOWED_CONTENT.get(content_type)
    if not ext:
        raise HTTPException(
            status_code=400,
            detail="JPEG, PNG, WebP 이미지만 업로드할 수 있습니다.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="빈 파일입니다.")
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="파일 크기는 5MB 이하여야 합니다.")

    ensure_upload_dir()
    filename = f"{user.id}_{uuid.uuid4().hex}{ext}"
    path = UPLOAD_ROOT / filename
    path.write_bytes(data)

    photo = UserPhoto(user_id=user.id, filename=filename)
    db.add(photo)
    db.flush()

    # First photo becomes profile by default
    if user.profile_photo_id is None:
        user.profile_photo_id = photo.id

    db.commit()
    db.refresh(user)
    return user


def delete_user_photo(db: Session, user: User, photo_id: int) -> User:
    from models import TryOnJob
    from tryon.storage import delete_result_file

    photo = (
        db.query(UserPhoto)
        .filter(UserPhoto.id == photo_id, UserPhoto.user_id == user.id)
        .first()
    )
    if not photo:
        raise HTTPException(status_code=404, detail="사진을 찾을 수 없습니다.")

    path = UPLOAD_ROOT / photo.filename
    if path.is_file():
        path.unlink()

    related_jobs = (
        db.query(TryOnJob)
        .filter(TryOnJob.user_id == user.id, TryOnJob.photo_id == photo_id)
        .all()
    )
    for job in related_jobs:
        delete_result_file(job.result_filename)
        db.delete(job)

    was_profile = user.profile_photo_id == photo.id
    db.delete(photo)
    db.flush()

    if was_profile:
        remaining = (
            db.query(UserPhoto)
            .filter(UserPhoto.user_id == user.id)
            .order_by(UserPhoto.id.asc())
            .first()
        )
        user.profile_photo_id = remaining.id if remaining else None

    db.commit()
    db.refresh(user)
    return user


def set_profile_photo(db: Session, user: User, photo_id: int) -> User:
    photo = (
        db.query(UserPhoto)
        .filter(UserPhoto.id == photo_id, UserPhoto.user_id == user.id)
        .first()
    )
    if not photo:
        raise HTTPException(status_code=404, detail="사진을 찾을 수 없습니다.")

    user.profile_photo_id = photo.id
    db.commit()
    db.refresh(user)
    return user


def _image_ext(data: bytes, content_type: str) -> str | None:
    kind = content_type.split(";")[0].strip().lower()
    if kind in ALLOWED_CONTENT:
        return ALLOWED_CONTENT[kind]
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return ".webp"
    return None


def _allowed_kakao_image_url(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return host == "kakaocdn.net" or host.endswith(".kakaocdn.net") or host.endswith(".kakao.com")


def apply_kakao_profile(db: Session, user: User, image_url: str) -> User:
    """Copy the Kakao profile image and use it as this member's site profile.

    Replaces the previously copied Kakao image instead of adding another photo.
    A download problem leaves the account as it was so login still succeeds.
    """
    if not _allowed_kakao_image_url(image_url):
        logger.warning("Rejected Kakao profile image host for user %s", user.id)
        return user
    try:
        with httpx.Client(timeout=10, follow_redirects=True) as client:
            response = client.get(image_url)
            response.raise_for_status()
            final_url = str(response.url)
            data = response.content
            content_type = response.headers.get("content-type", "")
    except Exception:
        logger.warning("Kakao profile image download failed for user %s", user.id, exc_info=True)
        return user
    if not _allowed_kakao_image_url(final_url):
        logger.warning("Rejected redirected Kakao profile image for user %s", user.id)
        return user
    ext = _image_ext(data, content_type)
    if not ext or not data or len(data) > MAX_BYTES:
        logger.warning("Kakao profile image was empty or not a supported image")
        return user

    ensure_upload_dir()
    existing = (
        db.query(UserPhoto)
        .filter(UserPhoto.user_id == user.id, UserPhoto.filename.like("kakao_%"))
        .order_by(UserPhoto.id.asc())
        .first()
    )
    filename = f"kakao_{user.id}_{uuid.uuid4().hex}{ext}"
    (UPLOAD_ROOT / filename).write_bytes(data)
    if existing:
        old_path = UPLOAD_ROOT / existing.filename
        if old_path.is_file() and old_path.name != filename:
            old_path.unlink()
        existing.filename = filename
        photo = existing
    else:
        photo = UserPhoto(user_id=user.id, filename=filename)
        db.add(photo)
        db.flush()
    user.profile_photo_id = photo.id
    db.commit()
    db.refresh(user)
    db.expire(user, ["photos"])
    return user

"""User photo upload helpers for virtual try-on prep."""

from __future__ import annotations

import uuid
from pathlib import Path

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
    ]
    profile_url = next((p.url for p in photos if p.is_profile), None)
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
    )


async def save_user_photo(db: Session, user: User, file: UploadFile) -> User:
    count = db.query(UserPhoto).filter(UserPhoto.user_id == user.id).count()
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

"""Local storage for try-on result images and product/person bytes."""

from __future__ import annotations

import base64
import mimetypes
import uuid
from pathlib import Path

from paths import DATA_DIR
from photos import UPLOAD_ROOT as PHOTOS_ROOT

BACKEND_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_ROOT.parent
TRYON_UPLOAD_ROOT = DATA_DIR / "uploads" / "tryon"


def ensure_tryon_upload_dir() -> None:
    TRYON_UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)


def tryon_public_url(filename: str) -> str:
    return f"/uploads/tryon/{filename}"


def resolve_product_image_path(image_path: str) -> Path:
    """Map product image URL path (/products/foo.jpg) to Next.js public file, or an admin upload."""
    relative = image_path.lstrip("/")
    if relative.startswith("uploads/products/"):
        # Pictures uploaded in the admin page live on the data volume, not in Next.js public/.
        uploaded = DATA_DIR / relative
        if uploaded.is_file():
            return uploaded
    candidates = [
        PROJECT_ROOT / "public" / relative,
        BACKEND_ROOT / "public" / relative,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(f"상품 이미지를 찾을 수 없습니다: {image_path}")


def resolve_user_photo_path(filename: str) -> Path:
    path = PHOTOS_ROOT / filename
    if not path.is_file():
        raise FileNotFoundError(f"사용자 사진을 찾을 수 없습니다: {filename}")
    return path


def file_to_data_uri(path: Path) -> str:
    mime, _ = mimetypes.guess_type(str(path))
    if not mime or not mime.startswith("image/"):
        mime = "image/jpeg"
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def save_result_bytes(data: bytes, ext: str = ".png") -> str:
    ensure_tryon_upload_dir()
    if not ext.startswith("."):
        ext = f".{ext}"
    filename = f"{uuid.uuid4().hex}{ext}"
    (TRYON_UPLOAD_ROOT / filename).write_bytes(data)
    return filename


def delete_result_file(filename: str | None) -> None:
    if not filename:
        return
    path = TRYON_UPLOAD_ROOT / filename
    if path.is_file():
        path.unlink()

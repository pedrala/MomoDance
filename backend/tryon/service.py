"""Try-on job orchestration: rate limit, start, poll, persist."""

from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session

from data.products import get_by_id
from models import TryOnJob, User, UserPhoto
from tryon.provider import get_provider_name, poll_tryon, start_tryon
from tryon.storage import (
    delete_result_file,
    resolve_product_image_path,
    resolve_user_photo_path,
    tryon_public_url,
)

DAILY_LIMIT = 10


def job_to_out(job: TryOnJob) -> dict:
    return {
        "id": job.id,
        "product_id": job.product_id,
        "photo_id": job.photo_id,
        "status": job.status,
        "result_url": (
            tryon_public_url(job.result_filename) if job.result_filename else None
        ),
        "error": job.error,
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "updated_at": job.updated_at.isoformat() if job.updated_at else None,
    }


def _count_today(db: Session, user_id: int) -> int:
    since = datetime.utcnow() - timedelta(hours=24)
    return (
        db.query(TryOnJob)
        .filter(TryOnJob.user_id == user_id, TryOnJob.created_at >= since)
        .count()
    )


async def create_tryon_job(
    db: Session,
    user: User,
    *,
    product_id: int,
    photo_id: int | None,
) -> TryOnJob:
    if _count_today(db, user.id) >= DAILY_LIMIT:
        raise HTTPException(
            status_code=429,
            detail=f"가상 피팅은 24시간에 {DAILY_LIMIT}회까지 이용할 수 있습니다.",
        )

    product = get_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")

    resolved_photo_id = photo_id or user.profile_photo_id
    if not resolved_photo_id:
        raise HTTPException(
            status_code=400,
            detail="가상 피팅에 사용할 사진을 먼저 업로드해 주세요.",
        )

    photo = (
        db.query(UserPhoto)
        .filter(UserPhoto.id == resolved_photo_id, UserPhoto.user_id == user.id)
        .first()
    )
    if not photo:
        raise HTTPException(status_code=404, detail="선택한 사진을 찾을 수 없습니다.")

    try:
        person_path = resolve_user_photo_path(photo.filename)
        garment_path = resolve_product_image_path(product["image"])
    except FileNotFoundError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    job = TryOnJob(
        user_id=user.id,
        product_id=product_id,
        photo_id=photo.id,
        status="pending",
        provider=get_provider_name(),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    job.status = "processing"
    db.commit()

    result = await start_tryon(
        person_path=person_path,
        garment_path=garment_path,
        product_category=product.get("category"),
    )

    job.provider_job_id = result.provider_job_id
    if result.status == "done":
        job.status = "done"
        job.result_filename = result.result_filename
        job.error = None
    elif result.status == "failed":
        job.status = "failed"
        job.error = result.error or "가상 피팅에 실패했습니다."
    else:
        job.status = "processing"
        job.error = None

    job.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(job)
    return job


async def refresh_tryon_job(db: Session, job: TryOnJob) -> TryOnJob:
    if job.status in {"done", "failed"}:
        return job
    if not job.provider_job_id:
        job.status = "failed"
        job.error = job.error or "처리 ID가 없습니다."
        job.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(job)
        return job

    result = await poll_tryon(job.provider_job_id)
    if result.status == "processing":
        job.status = "processing"
    elif result.status == "done":
        if job.result_filename and job.result_filename != result.result_filename:
            delete_result_file(job.result_filename)
        job.status = "done"
        job.result_filename = result.result_filename
        job.error = None
    else:
        job.status = "failed"
        job.error = result.error or "가상 피팅에 실패했습니다."

    job.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(job)
    return job


def list_user_jobs(db: Session, user: User, *, limit: int = 20) -> list[TryOnJob]:
    return (
        db.query(TryOnJob)
        .filter(TryOnJob.user_id == user.id)
        .order_by(TryOnJob.id.desc())
        .limit(limit)
        .all()
    )


def get_user_job(db: Session, user: User, job_id: int) -> TryOnJob:
    job = (
        db.query(TryOnJob)
        .filter(TryOnJob.id == job_id, TryOnJob.user_id == user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="가상 피팅 결과를 찾을 수 없습니다.")
    return job

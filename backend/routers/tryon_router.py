from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import User
from tryon.service import (
    create_tryon_job,
    get_user_job,
    job_to_out,
    list_user_jobs,
    refresh_tryon_job,
)

router = APIRouter(prefix="/api/tryon", tags=["tryon"])


class TryOnCreate(BaseModel):
    product_id: int = Field(ge=1)
    photo_id: int | None = Field(default=None, ge=1)


class TryOnJobOut(BaseModel):
    id: int
    product_id: int
    photo_id: int
    status: str
    result_url: str | None = None
    error: str | None = None
    created_at: str | None = None
    updated_at: str | None = None


@router.post("", response_model=TryOnJobOut)
async def start_tryon(
    body: TryOnCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    job = await create_tryon_job(
        db,
        user,
        product_id=body.product_id,
        photo_id=body.photo_id,
    )
    return job_to_out(job)


@router.get("", response_model=list[TryOnJobOut])
async def my_tryons(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    jobs = list_user_jobs(db, user)
    refreshed: list[dict] = []
    for job in jobs:
        if job.status == "processing":
            job = await refresh_tryon_job(db, job)
        refreshed.append(job_to_out(job))
    return refreshed


@router.get("/{job_id}", response_model=TryOnJobOut)
async def tryon_status(
    job_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    job = get_user_job(db, user, job_id)
    if job.status == "processing":
        job = await refresh_tryon_job(db, job)
    return job_to_out(job)

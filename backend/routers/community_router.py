from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from auth import get_current_user, get_optional_user
from data.community import COMMUNITY_CITIES, cutoff_date, is_city
from database import get_db
from models import CommunityGroup, CommunityMember, User
from routers.product_feedback_router import mask_name
from schemas import (
    CommunityCityStatOut,
    CommunityGroupCreate,
    CommunityGroupDetailOut,
    CommunityGroupSummaryOut,
)

router = APIRouter(prefix="/api/community", tags=["community"])


def _assert_city(city: str) -> None:
    if not is_city(city):
        raise HTTPException(status_code=404, detail="도시를 찾을 수 없습니다.")


def _group_query(db: Session):
    return db.query(CommunityGroup).options(
        joinedload(CommunityGroup.author),
        selectinload(CommunityGroup.members).joinedload(CommunityMember.user),
    )


def _get_group(db: Session, group_id: int) -> CommunityGroup:
    group = _group_query(db).filter(CommunityGroup.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="모임을 찾을 수 없습니다.")
    return group


def _summary(group: CommunityGroup, viewer: User | None) -> dict:
    return {
        "id": group.id,
        "city": group.city,
        "title": group.title,
        "event_date": group.event_date.isoformat(),
        "place": group.place,
        "author_name": mask_name(group.author.name),
        "member_count": len(group.members),
        "joined": viewer is not None
        and any(m.user_id == viewer.id for m in group.members),
        "is_mine": viewer is not None and group.author_id == viewer.id,
        "is_past": group.event_date < cutoff_date(),
    }


def _detail(group: CommunityGroup, viewer: User | None) -> CommunityGroupDetailOut:
    return CommunityGroupDetailOut(
        **_summary(group, viewer),
        body=group.body,
        # The author joins first, so the host is listed first.
        members=[mask_name(m.user.name) for m in group.members],
        created_at=group.created_at.strftime("%Y.%m.%d"),
    )


@router.get("/cities", response_model=list[CommunityCityStatOut])
def list_cities(db: Session = Depends(get_db)) -> list[CommunityCityStatOut]:
    """Every community city with the number of upcoming groups and joined members."""
    rows = (
        db.query(
            CommunityGroup.city,
            func.count(func.distinct(CommunityGroup.id)),
            func.count(CommunityMember.id),
        )
        .outerjoin(CommunityMember, CommunityMember.group_id == CommunityGroup.id)
        .filter(CommunityGroup.event_date >= cutoff_date())
        .group_by(CommunityGroup.city)
        .all()
    )
    stats = {city: (int(groups), int(members)) for city, groups, members in rows}
    return [
        CommunityCityStatOut(
            city=slug,
            group_count=stats.get(slug, (0, 0))[0],
            member_count=stats.get(slug, (0, 0))[1],
        )
        for slug in COMMUNITY_CITIES
    ]


@router.get("/cities/{city}/groups", response_model=list[CommunityGroupSummaryOut])
def list_city_groups(
    city: str,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[CommunityGroupSummaryOut]:
    _assert_city(city)
    groups = (
        _group_query(db)
        .filter(CommunityGroup.city == city)
        .order_by(CommunityGroup.event_date.asc(), CommunityGroup.id.asc())
        .all()
    )
    return [CommunityGroupSummaryOut(**_summary(g, viewer)) for g in groups]


@router.post(
    "/cities/{city}/groups",
    response_model=CommunityGroupDetailOut,
    status_code=201,
)
def create_group(
    city: str,
    body: CommunityGroupCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityGroupDetailOut:
    _assert_city(city)
    group = CommunityGroup(
        city=city,
        title=body.title,
        event_date=body.event_date,
        place=body.place,
        body=body.body,
        author_id=user.id,
    )
    db.add(group)
    db.flush()
    # The host is the first member, so the count starts at 1.
    db.add(CommunityMember(group_id=group.id, user_id=user.id))
    db.commit()
    return _detail(_get_group(db, group.id), user)


@router.get("/groups/{group_id}", response_model=CommunityGroupDetailOut)
def get_group(
    group_id: int,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> CommunityGroupDetailOut:
    return _detail(_get_group(db, group_id), viewer)


@router.post("/groups/{group_id}/join", response_model=CommunityGroupDetailOut)
def join_group(
    group_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityGroupDetailOut:
    group = _get_group(db, group_id)
    if group.event_date < cutoff_date():
        raise HTTPException(status_code=400, detail="이미 지난 모임입니다.")
    if not any(m.user_id == user.id for m in group.members):
        db.add(CommunityMember(group_id=group.id, user_id=user.id))
        try:
            db.commit()
        except IntegrityError:
            # A double click raced us; the member row already exists.
            db.rollback()
    return _detail(_get_group(db, group_id), user)


@router.delete("/groups/{group_id}/join", response_model=CommunityGroupDetailOut)
def leave_group(
    group_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityGroupDetailOut:
    group = _get_group(db, group_id)
    if group.author_id == user.id:
        raise HTTPException(
            status_code=400,
            detail="모임을 만든 사람은 참가를 취소할 수 없어요. 모임을 삭제해 주세요.",
        )
    member = next((m for m in group.members if m.user_id == user.id), None)
    if member:
        db.delete(member)
        db.commit()
    return _detail(_get_group(db, group_id), user)


@router.delete("/groups/{group_id}", status_code=204)
def delete_group(
    group_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    group = _get_group(db, group_id)
    if group.author_id != user.id:
        raise HTTPException(status_code=403, detail="모임을 만든 사람만 삭제할 수 있어요.")
    db.delete(group)
    db.commit()
    return Response(status_code=204)

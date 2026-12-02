from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from auth import get_current_user, get_optional_user
from data.community import COMMUNITY_CITIES, cutoff_date, is_city
from database import get_db
from models import (
    CommunityChatMessage,
    CommunityChatPresence,
    CommunityChatRoom,
    CommunityGroup,
    CommunityMember,
    User,
)
from mv_image import find_mv_image
from routers.product_feedback_router import mask_name
from schemas import (
    CommunityChatMessageIn,
    CommunityChatOut,
    CommunityCityStatOut,
    CommunityGroupCreate,
    CommunityGroupDetailOut,
    CommunityGroupSummaryOut,
    CommunityGroupUpdate,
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
        "song": group.song,
        "image_url": group.image_url,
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


def _apply_mv_image(group: CommunityGroup, song: str) -> None:
    """Look the song up on the internet and store its music video image on the group.

    Clears the old image when nothing is found, so a group never shows the picture of
    a previous song.
    """
    found = find_mv_image(song)
    group.image_url = found.image_url if found else None
    group.video_id = found.video_id if found else None
    group.video_title = found.video_title if found else None


def ensure_chat_rooms(db: Session) -> None:
    """Give every existing group a chat room. New groups get one in create_group."""
    missing = (
        db.query(CommunityGroup.id)
        .outerjoin(CommunityChatRoom, CommunityChatRoom.group_id == CommunityGroup.id)
        .filter(CommunityChatRoom.id.is_(None))
        .all()
    )
    for (group_id,) in missing:
        db.add(CommunityChatRoom(group_id=group_id))
    if missing:
        db.commit()


def _room_for(db: Session, group: CommunityGroup) -> CommunityChatRoom:
    # Drop cached membership so enter, leave, and new messages show up immediately.
    db.expire_all()
    room = (
        db.query(CommunityChatRoom)
        .options(
            selectinload(CommunityChatRoom.messages).joinedload(CommunityChatMessage.user),
            selectinload(CommunityChatRoom.presence).joinedload(CommunityChatPresence.user),
        )
        .filter(CommunityChatRoom.group_id == group.id)
        .first()
    )
    if room:
        return room
    room = CommunityChatRoom(group_id=group.id)
    db.add(room)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return _room_for(db, group)


def _is_member(group: CommunityGroup, user: User) -> bool:
    return any(member.user_id == user.id for member in group.members)


def _require_member(group: CommunityGroup, user: User) -> None:
    if not _is_member(group, user):
        raise HTTPException(
            status_code=403,
            detail="모임에 참가한 사람만 채팅방에 들어갈 수 있어요.",
        )


def _chat_out(room: CommunityChatRoom, user: User) -> CommunityChatOut:
    in_room = any(person.user_id == user.id for person in room.presence)
    # History stays in the room; only people currently inside can read it.
    messages = room.messages[-100:] if in_room else []
    return CommunityChatOut(
        in_room=in_room,
        present=[mask_name(person.user.name) for person in room.presence],
        messages=[
            {
                "id": message.id,
                "author_name": mask_name(message.user.name),
                "body": message.body,
                "created_at": message.created_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "is_mine": message.user_id == user.id,
            }
            for message in messages
        ],
    )


def _detail(group: CommunityGroup, viewer: User | None) -> CommunityGroupDetailOut:
    return CommunityGroupDetailOut(
        **_summary(group, viewer),
        video_url=(
            f"https://www.youtube.com/watch?v={group.video_id}" if group.video_id else None
        ),
        video_title=group.video_title,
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
        song=body.song,
        title=body.title,
        event_date=body.event_date,
        place=body.place,
        body=body.body,
        author_id=user.id,
    )
    _apply_mv_image(group, body.song)
    db.add(group)
    db.flush()
    # The host is the first member, so the count starts at 1.
    db.add(CommunityMember(group_id=group.id, user_id=user.id))
    db.add(CommunityChatRoom(group_id=group.id))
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
        room = (
            db.query(CommunityChatRoom)
            .filter(CommunityChatRoom.group_id == group.id)
            .first()
        )
        if room:
            db.query(CommunityChatPresence).filter(
                CommunityChatPresence.room_id == room.id,
                CommunityChatPresence.user_id == user.id,
            ).delete()
        db.commit()
    return _detail(_get_group(db, group_id), user)


@router.patch("/groups/{group_id}", response_model=CommunityGroupDetailOut)
def update_group(
    group_id: int,
    body: CommunityGroupUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityGroupDetailOut:
    group = _get_group(db, group_id)
    if group.author_id != user.id:
        raise HTTPException(status_code=403, detail="모임을 만든 사람만 수정할 수 있어요.")
    # Keep an already-past date, but do not let the host move the meetup into the past.
    if body.event_date < cutoff_date() and body.event_date != group.event_date:
        raise HTTPException(status_code=400, detail="모임 날짜는 오늘 이후로 선택해 주세요.")
    song_changed = (group.song or "").casefold() != body.song.casefold()
    group.song = body.song
    # Search again only when the song changed, or when an earlier search found nothing.
    if song_changed or not group.image_url:
        _apply_mv_image(group, body.song)
    group.title = body.title
    group.event_date = body.event_date
    group.place = body.place
    group.body = body.body
    db.commit()
    return _detail(_get_group(db, group_id), user)


@router.get("/groups/{group_id}/chat", response_model=CommunityChatOut)
def get_chat(
    group_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityChatOut:
    group = _get_group(db, group_id)
    _require_member(group, user)
    return _chat_out(_room_for(db, group), user)


@router.post("/groups/{group_id}/chat/enter", response_model=CommunityChatOut)
def enter_chat(
    group_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityChatOut:
    group = _get_group(db, group_id)
    _require_member(group, user)
    room = _room_for(db, group)
    if not any(person.user_id == user.id for person in room.presence):
        db.add(CommunityChatPresence(room_id=room.id, user_id=user.id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
    return _chat_out(_room_for(db, group), user)


@router.delete("/groups/{group_id}/chat/enter", response_model=CommunityChatOut)
def leave_chat(
    group_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityChatOut:
    group = _get_group(db, group_id)
    _require_member(group, user)
    room = _room_for(db, group)
    db.query(CommunityChatPresence).filter(
        CommunityChatPresence.room_id == room.id,
        CommunityChatPresence.user_id == user.id,
    ).delete()
    db.commit()
    return _chat_out(_room_for(db, group), user)


@router.post("/groups/{group_id}/chat/messages", response_model=CommunityChatOut)
def post_chat_message(
    group_id: int,
    body: CommunityChatMessageIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityChatOut:
    group = _get_group(db, group_id)
    _require_member(group, user)
    room = _room_for(db, group)
    if not any(person.user_id == user.id for person in room.presence):
        raise HTTPException(status_code=403, detail="채팅방에 들어간 뒤에 메시지를 보낼 수 있어요.")
    db.add(CommunityChatMessage(room_id=room.id, user_id=user.id, body=body.body))
    db.commit()
    return _chat_out(_room_for(db, group), user)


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

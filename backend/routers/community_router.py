import uuid
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from auth import get_current_user, get_optional_user
from data.community import (
    COMMUNITY_CITIES,
    cutoff_date,
    CITY_POINTS,
    STATIC_CITY_NAMES,
    is_city,
    matches_site_language,
    name_cores,
    region_for_continent,
    same_name,
    same_place,
)
from database import get_db
from geocode import geocode_city
from models import (
    CommunityBoardPost,
    CommunityChatMessage,
    CommunityChatPresence,
    CommunityChatRoom,
    CommunityCustomCity,
    CommunityGroup,
    CommunityMember,
    CommunityPhoto,
    CommunityTutorialNote,
    User,
)
from paths import DATA_DIR
from photos import public_avatar
from mv_image import find_mv_image
from routers.product_feedback_router import mask_name
from tutorial_video import find_tutorial_video
from schemas import (
    CommunityBoardPostIn,
    CommunityBoardPostOut,
    CommunityChatMessageIn,
    CommunityChatOut,
    CommunityPhotoOut,
    CommunityTutorialNoteIn,
    CommunityTutorialNoteOut,
    CommunityCityCreate,
    CommunityCityStatOut,
    CommunityGroupCreate,
    CommunityGroupDetailOut,
    CommunityGroupSummaryOut,
    CommunityGroupUpdate,
)

router = APIRouter(prefix="/api/community", tags=["community"])


def _assert_city(db: Session, city: str) -> None:
    if is_city(city):
        return
    exists = db.query(CommunityCustomCity.id).filter(CommunityCustomCity.slug == city).first()
    if not exists:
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


def _apply_tutorial_video(group: CommunityGroup, song: str) -> None:
    """Look the song up on YouTube and store its most watched dance tutorial.

    Clears the old video when nothing is found, so a group never shows the tutorial
    of a previous song.
    """
    found = find_tutorial_video(song)
    new_id = found.video_id if found else None
    if new_id != group.tutorial_video_id:
        # The move notes are timed against the old video, so they no longer fit.
        group.tutorial_notes.clear()
    group.tutorial_video_id = new_id
    group.tutorial_video_title = found.title if found else None
    group.tutorial_views = found.views if found else None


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
    # Drop cached membership so entering and new messages show up immediately.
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
                **public_avatar(message.user),
            }
            for message in messages
        ],
    )


def _member_list(group: CommunityGroup, viewer: User | None) -> list[dict]:
    """The viewer first, then everyone else with the newest join on top."""
    newest_first = sorted(group.members, key=lambda member: (member.created_at, member.id), reverse=True)
    if viewer is not None:
        mine = [member for member in newest_first if member.user_id == viewer.id]
        rest = [member for member in newest_first if member.user_id != viewer.id]
        newest_first = mine + rest
    return [
        {
            "name": mask_name(member.user.name),
            "is_host": member.user_id == group.author_id,
            "is_me": viewer is not None and member.user_id == viewer.id,
            **public_avatar(member.user),
        }
        for member in newest_first
    ]


def _detail(group: CommunityGroup, viewer: User | None) -> CommunityGroupDetailOut:
    return CommunityGroupDetailOut(
        **_summary(group, viewer),
        video_url=(
            f"https://www.youtube.com/watch?v={group.video_id}" if group.video_id else None
        ),
        video_title=group.video_title,
        tutorial_video_id=group.tutorial_video_id,
        tutorial_video_title=group.tutorial_video_title,
        tutorial_video_url=(
            f"https://www.youtube.com/watch?v={group.tutorial_video_id}"
            if group.tutorial_video_id
            else None
        ),
        body=group.body,
        # The author joins first, so the host is listed first.
        members=_member_list(group, viewer),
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
    result = [
        CommunityCityStatOut(
            city=slug,
            group_count=stats.get(slug, (0, 0))[0],
            member_count=stats.get(slug, (0, 0))[1],
        )
        for slug in COMMUNITY_CITIES
    ]
    # Member-added cities follow in the order they were added, which also gives the
    # order of the new continents at the bottom of the list.
    customs = db.query(CommunityCustomCity).order_by(CommunityCustomCity.id.asc()).all()
    result.extend(_custom_stat(c, stats.get(c.slug, (0, 0))) for c in customs)
    return result


def _custom_stat(city: CommunityCustomCity, stat: tuple[int, int]) -> CommunityCityStatOut:
    return CommunityCityStatOut(
        city=city.slug,
        group_count=stat[0],
        member_count=stat[1],
        name=city.name,
        country=city.country,
        continent=city.continent,
        region=city.region,
        lat=city.lat,
        lng=city.lng,
    )


@router.get("/cities/{city}", response_model=CommunityCityStatOut)
def get_city(city: str, db: Session = Depends(get_db)) -> CommunityCityStatOut:
    """One city (built-in or member-added), mostly so the page can show a custom name."""
    if is_city(city):
        return CommunityCityStatOut(city=city, group_count=0, member_count=0)
    custom = db.query(CommunityCustomCity).filter(CommunityCustomCity.slug == city).first()
    if not custom:
        raise HTTPException(status_code=404, detail="도시를 찾을 수 없습니다.")
    return _custom_stat(custom, (0, 0))


MAX_CUSTOM_CITIES = 300
MAX_CITIES_PER_USER_PER_DAY = 5


@router.post("/cities", response_model=CommunityCityStatOut, status_code=201)
def create_city(
    body: CommunityCityCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityCityStatOut:
    # Names must be written in the language the page is showing.
    if not all(
        matches_site_language(value, body.locale)
        for value in (body.name, body.country, body.continent)
    ):
        raise HTTPException(status_code=400, detail="city_language")
    existing = db.query(CommunityCustomCity).all()
    if len(existing) >= MAX_CUSTOM_CITIES:
        raise HTTPException(status_code=400, detail="더 이상 도시를 추가할 수 없어요.")
    # Same name, a "서울시" style suffix of it, or a known built-in city.
    cores = name_cores(body.name)
    known = set(STATIC_CITY_NAMES)
    for city in existing:
        known.update(name_cores(city.name))
    if cores & known:
        raise HTTPException(status_code=409, detail="city_exists")
    since = datetime.utcnow() - timedelta(days=1)
    recent = sum(1 for c in existing if c.user_id == user.id and c.created_at >= since)
    if recent >= MAX_CITIES_PER_USER_PER_DAY:
        raise HTTPException(
            status_code=429,
            detail="하루에 추가할 수 있는 도시 수를 넘었어요. 내일 다시 시도해 주세요.",
        )

    # Reuse the spelling of a continent that already exists so "Africa" and "africa"
    # do not become two sections.
    region = region_for_continent(body.continent)
    continent = body.continent
    if region is None:
        for c in existing:
            if c.region is None and same_name(c.continent, body.continent):
                continent = c.continent
                break

    coords = geocode_city(body.name, body.country)
    # A different spelling of a city already on the globe ("토론토" after "Toronto").
    if coords and (
        any(same_place(coords, point) for point in CITY_POINTS.values())
        or any(c.lat is not None and c.lng is not None and same_place(coords, (c.lat, c.lng)) for c in existing)
    ):
        raise HTTPException(status_code=409, detail="city_exists")
    city = CommunityCustomCity(
        # Placeholder until the id is known. The column is VARCHAR(32), which Postgres enforces
        # (SQLite does not), so a full 32-character uuid hex plus the prefix did not fit.
        slug=f"tmp-{uuid.uuid4().hex[:24]}",
        name=body.name,
        country=body.country,
        continent=continent,
        region=region,
        lat=coords[0] if coords else None,
        lng=coords[1] if coords else None,
        user_id=user.id,
    )
    db.add(city)
    db.flush()
    city.slug = f"custom-{city.id}"
    db.commit()
    db.refresh(city)
    return _custom_stat(city, (0, 0))


@router.get("/cities/{city}/groups", response_model=list[CommunityGroupSummaryOut])
def list_city_groups(
    city: str,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[CommunityGroupSummaryOut]:
    _assert_city(db, city)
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
    _assert_city(db, city)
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
    _apply_tutorial_video(group, body.song)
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
    if song_changed or not group.tutorial_video_id:
        _apply_tutorial_video(group, body.song)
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
    for photo in db.query(CommunityPhoto).filter(CommunityPhoto.group_id == group.id):
        _remove_photo_file(photo.filename)
    db.delete(group)
    db.commit()
    return Response(status_code=204)


COMMUNITY_UPLOAD = DATA_DIR / "uploads" / "community"
_PHOTO_MAX_BYTES = 8 * 1024 * 1024
_PHOTO_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


def _remove_photo_file(filename: str) -> None:
    path = COMMUNITY_UPLOAD / filename
    if path.is_file():
        path.unlink()


def _stamp(value) -> str:
    return value.strftime("%Y-%m-%dT%H:%M:%SZ")


def _require_joined(group: CommunityGroup, user: User) -> None:
    if not _is_member(group, user):
        raise HTTPException(status_code=403, detail="모임에 참가한 사람만 글을 쓸 수 있어요.")


@router.get("/groups/{group_id}/posts", response_model=list[CommunityBoardPostOut])
def list_posts(
    group_id: int,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[CommunityBoardPostOut]:
    group = _get_group(db, group_id)
    rows = (
        db.query(CommunityBoardPost)
        .options(joinedload(CommunityBoardPost.user))
        .filter(CommunityBoardPost.group_id == group.id)
        .order_by(CommunityBoardPost.id.desc())
        .limit(100)
        .all()
    )
    return [
        CommunityBoardPostOut(
            id=row.id,
            title=row.title,
            body=row.body,
            author_name=mask_name(row.user.name),
            created_at=_stamp(row.created_at),
            is_mine=viewer is not None and row.user_id == viewer.id,
            can_delete=viewer is not None
            and (row.user_id == viewer.id or group.author_id == viewer.id),
        )
        for row in rows
    ]


@router.post(
    "/groups/{group_id}/posts",
    response_model=CommunityBoardPostOut,
    status_code=201,
)
def create_post(
    group_id: int,
    body: CommunityBoardPostIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityBoardPostOut:
    group = _get_group(db, group_id)
    _require_joined(group, user)
    row = CommunityBoardPost(
        group_id=group.id,
        user_id=user.id,
        title=body.title,
        body=body.body,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return CommunityBoardPostOut(
        id=row.id,
        title=row.title,
        body=row.body,
        author_name=mask_name(user.name),
        created_at=_stamp(row.created_at),
        is_mine=True,
        can_delete=True,
    )


@router.delete("/groups/{group_id}/posts/{post_id}", status_code=204)
def delete_post(
    group_id: int,
    post_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    group = _get_group(db, group_id)
    row = (
        db.query(CommunityBoardPost)
        .filter(CommunityBoardPost.id == post_id, CommunityBoardPost.group_id == group.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="글을 찾을 수 없습니다.")
    if row.user_id != user.id and group.author_id != user.id:
        raise HTTPException(status_code=403, detail="자신이 쓴 글만 지울 수 있어요.")
    db.delete(row)
    db.commit()
    return Response(status_code=204)


_MAX_TUTORIAL_NOTES = 300


def _note_out(
    row: CommunityTutorialNote, group: CommunityGroup, viewer: User | None
) -> CommunityTutorialNoteOut:
    return CommunityTutorialNoteOut(
        id=row.id,
        seconds=row.seconds,
        body=row.body,
        author_name=mask_name(row.user.name),
        is_mine=viewer is not None and row.user_id == viewer.id,
        can_delete=viewer is not None
        and (row.user_id == viewer.id or group.author_id == viewer.id),
        **public_avatar(row.user),
    )


@router.get(
    "/groups/{group_id}/tutorial-notes", response_model=list[CommunityTutorialNoteOut]
)
def list_tutorial_notes(
    group_id: int,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[CommunityTutorialNoteOut]:
    group = _get_group(db, group_id)
    rows = (
        db.query(CommunityTutorialNote)
        .options(joinedload(CommunityTutorialNote.user))
        .filter(CommunityTutorialNote.group_id == group.id)
        .order_by(CommunityTutorialNote.seconds.asc(), CommunityTutorialNote.id.asc())
        .all()
    )
    return [_note_out(row, group, viewer) for row in rows]


@router.post(
    "/groups/{group_id}/tutorial-notes",
    response_model=CommunityTutorialNoteOut,
    status_code=201,
)
def create_tutorial_note(
    group_id: int,
    body: CommunityTutorialNoteIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityTutorialNoteOut:
    group = _get_group(db, group_id)
    if not _is_member(group, user):
        raise HTTPException(
            status_code=403, detail="모임에 참가한 사람만 동작 설명을 남길 수 있어요."
        )
    if not group.tutorial_video_id:
        raise HTTPException(status_code=400, detail="튜토리얼 영상이 아직 없어요.")
    count = (
        db.query(CommunityTutorialNote)
        .filter(CommunityTutorialNote.group_id == group.id)
        .count()
    )
    if count >= _MAX_TUTORIAL_NOTES:
        raise HTTPException(status_code=400, detail="동작 설명을 더 이상 추가할 수 없어요.")
    row = CommunityTutorialNote(
        group_id=group.id, user_id=user.id, seconds=body.seconds, body=body.body
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _note_out(row, group, user)


@router.delete("/groups/{group_id}/tutorial-notes/{note_id}", status_code=204)
def delete_tutorial_note(
    group_id: int,
    note_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    group = _get_group(db, group_id)
    row = (
        db.query(CommunityTutorialNote)
        .filter(
            CommunityTutorialNote.id == note_id,
            CommunityTutorialNote.group_id == group.id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="동작 설명을 찾을 수 없습니다.")
    if row.user_id != user.id and group.author_id != user.id:
        raise HTTPException(status_code=403, detail="자신이 쓴 설명만 지울 수 있어요.")
    db.delete(row)
    db.commit()
    return Response(status_code=204)


def _photo_out(row: CommunityPhoto, group: CommunityGroup, viewer: User | None) -> CommunityPhotoOut:
    return CommunityPhotoOut(
        id=row.id,
        url=f"/uploads/community/{row.filename}",
        author_name=mask_name(row.user.name),
        created_at=_stamp(row.created_at),
        is_mine=viewer is not None and row.user_id == viewer.id,
        can_delete=viewer is not None
        and (row.user_id == viewer.id or group.author_id == viewer.id),
    )


@router.get("/groups/{group_id}/photos", response_model=list[CommunityPhotoOut])
def list_photos(
    group_id: int,
    viewer: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[CommunityPhotoOut]:
    group = _get_group(db, group_id)
    rows = (
        db.query(CommunityPhoto)
        .options(joinedload(CommunityPhoto.user))
        .filter(CommunityPhoto.group_id == group.id)
        .order_by(CommunityPhoto.id.desc())
        .limit(200)
        .all()
    )
    return [_photo_out(row, group, viewer) for row in rows]


@router.post(
    "/groups/{group_id}/photos",
    response_model=CommunityPhotoOut,
    status_code=201,
)
async def upload_photo(
    group_id: int,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityPhotoOut:
    """Any signed-in visitor may add a picture; joining is not required."""
    group = _get_group(db, group_id)
    ext = _PHOTO_TYPES.get((file.content_type or "").lower())
    if not ext:
        raise HTTPException(status_code=400, detail="JPEG, PNG, WebP 이미지만 올릴 수 있어요.")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="빈 파일입니다.")
    if len(data) > _PHOTO_MAX_BYTES:
        raise HTTPException(status_code=400, detail="파일 크기는 8MB 이하여야 해요.")
    COMMUNITY_UPLOAD.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    Path(COMMUNITY_UPLOAD / filename).write_bytes(data)
    row = CommunityPhoto(group_id=group.id, user_id=user.id, filename=filename)
    db.add(row)
    db.commit()
    db.refresh(row)
    row.user = user
    return _photo_out(row, group, user)


@router.delete("/groups/{group_id}/photos/{photo_id}", status_code=204)
def delete_photo(
    group_id: int,
    photo_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    group = _get_group(db, group_id)
    row = (
        db.query(CommunityPhoto)
        .filter(CommunityPhoto.id == photo_id, CommunityPhoto.group_id == group.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="사진을 찾을 수 없습니다.")
    if row.user_id != user.id and group.author_id != user.id:
        raise HTTPException(status_code=403, detail="자신이 올린 사진만 지울 수 있어요.")
    _remove_photo_file(row.filename)
    db.delete(row)
    db.commit()
    return Response(status_code=204)

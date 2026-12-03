"""Create 3 test community groups in each of 10 cities, hosted by the test accounts.

Run from the backend directory. Uses DATABASE_URL when set, otherwise the local
SQLite file:

    python seed_test_groups.py                      # local
    DATABASE_URL=postgresql://... python seed_test_groups.py   # production

Safe to re-run: a group that already exists (same city and title) is skipped, and
the test accounts are only created when they are missing. The test accounts use the
same password as seed_test_data.py (MOMODANCE_TEST_PASSWORD overrides it).
"""

from __future__ import annotations

from datetime import date, datetime

from auth import hash_password
from database import Base, SessionLocal, engine, ensure_schema
from models import CommunityChatRoom, CommunityGroup, CommunityMember, User
from seed_test_data import ACCOUNT_COUNT, PASSWORD, TEST_NAMES

# (city slug, place) for the 10 cities, in order.
CITIES: list[tuple[str, str]] = [
    ("chicago", "Millennium Park, Chicago"),
    ("sanfrancisco", "Dolores Park, San Francisco"),
    ("houston", "Discovery Green, Houston"),
    ("berlin", "Mauerpark, Berlin"),
    ("madrid", "Retiro Park, Madrid"),
    ("rome", "Villa Borghese, Rome"),
    ("busan", "Haeundae Beach, Busan"),
    ("osaka", "Nakanoshima Park, Osaka"),
    ("shanghai", "Xuhui Riverside, Shanghai"),
    ("singapore", "Marina Barrage, Singapore"),
]
GROUPS_PER_CITY = 3

# Fixed dates (upcoming, spread over about 8 weeks) so re-runs produce the same rows.
DATES: list[date] = [
    date(2026, 12, 12), date(2026, 12, 13), date(2026, 12, 19), date(2026, 12, 20),
    date(2026, 12, 26), date(2027, 1, 2), date(2027, 1, 9), date(2027, 1, 16),
    date(2027, 1, 23), date(2027, 1, 30), date(2027, 1, 31), date(2027, 2, 6),
    date(2027, 2, 13), date(2027, 2, 14), date(2027, 2, 20), date(2027, 2, 27),
    date(2027, 3, 6), date(2027, 3, 13), date(2027, 3, 20), date(2027, 3, 27),
    date(2027, 4, 3), date(2027, 4, 10), date(2027, 4, 17), date(2027, 4, 24),
    date(2027, 5, 1), date(2027, 5, 8), date(2027, 5, 15), date(2027, 5, 22),
    date(2027, 5, 29), date(2027, 6, 5),
]

# Songs per group (K-pop, varied). Index = city_index * GROUPS_PER_CITY + k.
SONGS: list[str] = [
    "ITZY 'Cheshire'", "aespa 'Supernova'", "LE SSERAFIM 'UNFORGIVEN'",
    "NewJeans 'Super Shy'", "Stray Kids 'S-Class'", "BLACKPINK 'Pink Venom'",
    "TWICE 'Set Me Free'", "IVE 'LOVE DIVE'", "Kep1er 'WA DA DA'",
    "(G)I-DLE 'Queencard'", "SEVENTEEN 'Super'", "TOMORROW X TOGETHER 'Sugar Rush Ride'",
    "Red Velvet 'Feel My Rhythm'", "KISS OF LIFE 'Igloo'", "ZEROBASEONE 'In Bloom'",
    "NMIXX 'Blue Valentine'", "ENHYPEN 'Bite Me'", "RIIZE 'Impossible'",
    "TREASURE 'Darari'", "ATEEZ 'Guerrilla'", "Stray Kids 'Chk Chk Boom'",
    "IU 'Love poem'", "ILLIT 'Magnetic'", "BOYNEXTDOOR 'Earth, Wind & Fire'",
    "CSR 'Hello Summer'", "Jessi 'Nunu Nana'", "NCT DREAM 'Glitch Mode'",
    "BABYMONSTER 'SHEESH'", "XG 'WOKE UP'", "Kiss of Life 'Shhh'",
]

TITLE_TEMPLATES: list[str] = [
    "{song} dance practice",
    "{song} cover session (beginners welcome)",
    "{song} street dance meetup",
]

BODY_TEMPLATE = (
    "{city_name}에서 함께 춤춰요! 초보자도 환영합니다.\n"
    "연습 시작 전에 간단히 워밍업을 하고, 안무를 같이 맞춰 본 뒤 커버 영상을 찍을 예정이에요.\n"
    "편한 운동복과 실내화, 물을 챙겨 오세요."
)

CITY_NAMES_KO = {
    "chicago": "시카고",
    "sanfrancisco": "샌프란시스코",
    "houston": "휴스턴",
    "berlin": "베를린",
    "madrid": "마드리드",
    "rome": "로마",
    "busan": "부산",
    "osaka": "오사카",
    "shanghai": "상하이",
    "singapore": "싱가포르",
}


def get_or_create_hosts(db) -> list[User]:
    """Return the test accounts test01..test10, creating any that are missing."""
    users: list[User] = []
    for n in range(1, ACCOUNT_COUNT + 1):
        email = f"test{n:02d}@momodance.test"
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            user = User(
                email=email,
                name=TEST_NAMES[n - 1],
                hashed_password=hash_password(PASSWORD),
                auth_provider="email",
                usual_size="M",
                phone="010-0000-%04d" % n,
                address="서울특별시 마포구 테스트로 1",
                address_detail=f"{n}01호",
            )
            db.add(user)
            db.flush()
        users.append(user)
    return users


def main() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    db = SessionLocal()
    try:
        hosts = get_or_create_hosts(db)
        added = skipped = 0
        for city_idx, (city, place) in enumerate(CITIES):
            for k in range(GROUPS_PER_CITY):
                slot = city_idx * GROUPS_PER_CITY + k
                song = SONGS[slot]
                title = TITLE_TEMPLATES[k].format(song=song)
                exists = (
                    db.query(CommunityGroup.id)
                    .filter(CommunityGroup.city == city, CommunityGroup.title == title)
                    .first()
                )
                if exists:
                    skipped += 1
                    continue
                host = hosts[slot % ACCOUNT_COUNT]
                group = CommunityGroup(
                    city=city,
                    song=song,
                    title=title,
                    event_date=DATES[slot],
                    place=place,
                    body=BODY_TEMPLATE.format(city_name=CITY_NAMES_KO[city]),
                    author_id=host.id,
                    created_at=datetime.utcnow(),
                )
                db.add(group)
                db.flush()
                # Same as create_group: the host joins automatically and gets a chat room.
                db.add(CommunityMember(group_id=group.id, user_id=host.id))
                db.add(CommunityChatRoom(group_id=group.id))
                added += 1
        db.commit()
        print(f"groups added: {added}, already existing: {skipped}")
    finally:
        db.close()


if __name__ == "__main__":
    main()

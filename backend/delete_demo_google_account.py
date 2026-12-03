"""Delete the Google demo account (google.demo@momodance.app) safely.

Run from the backend directory. Uses DATABASE_URL when set, otherwise the local
SQLite file. Dry run by default: it prints what would change and rolls back.

    python delete_demo_google_account.py                          # preview (local)
    python delete_demo_google_account.py --apply                  # delete (local)
    DATABASE_URL=postgresql://... python delete_demo_google_account.py          # preview (production)
    DATABASE_URL=postgresql://... python delete_demo_google_account.py --apply  # delete (production)

What happens to the account's data:
- Groups it hosted are kept and handed to test01 (test01 also joins them as host).
- Custom cities it added are kept and handed to test01.
- Its cart, wishlist, profile photos, try-on jobs, group memberships, chat messages,
  presence, group photos, board posts and tutorial notes are deleted.
- If it has orders, product reviews or product inquiries, nothing is changed and the
  script stops, because those are sales or customer records.

Every table with a foreign key to users must be listed in one of the three groups
below. The script refuses to run if a new one is added without a decision.
"""

from __future__ import annotations

import sys

from sqlalchemy import delete, func, select

from database import Base, SessionLocal
from models import CommunityCustomCity, CommunityGroup, CommunityMember, User

DEMO_EMAIL = "google.demo@momodance.app"
DEMO_PROVIDER = "google"
DEMO_PROVIDER_ID = "demo-google"
HANDOFF_EMAIL = "test01@momodance.test"

# Stop (no changes) if any of these reference the account.
BLOCKING_TABLES = ("orders", "product_reviews", "product_inquiries")
# (table, column) pairs whose rows are handed to the test account instead of deleted.
HANDOFF = (("community_groups", "author_id"), ("community_custom_cities", "user_id"))
# Personal rows that are removed with the account.
DELETED_TABLES = (
    "user_photos",
    "cart_items",
    "wishlist_items",
    "tryon_jobs",
    "community_group_members",
    "community_chat_messages",
    "community_chat_presence",
    "community_board_posts",
    "community_tutorial_notes",
    "community_photos",
)


def user_fk_columns() -> list[tuple[str, str]]:
    """Every (table, column) that references users.id, from the live schema."""
    found: list[tuple[str, str]] = []
    for table in Base.metadata.tables.values():
        for column in table.columns:
            for fk in column.foreign_keys:
                if fk.column.table.name == "users":
                    found.append((table.name, column.name))
    return found


def check_decisions_cover_schema() -> None:
    decided = set(HANDOFF) | {(t, "user_id") for t in BLOCKING_TABLES + DELETED_TABLES}
    unknown = set(user_fk_columns()) - decided
    if unknown:
        raise SystemExit(f"Decide how to handle these before running: {sorted(unknown)}")


def count_refs(db, table_name: str, column: str, user_id: int) -> int:
    table = Base.metadata.tables[table_name]
    return db.execute(
        select(func.count()).select_from(table).where(table.c[column] == user_id)
    ).scalar_one()


def run(apply: bool) -> int:
    check_decisions_cover_schema()
    db = SessionLocal()
    try:
        demo = (
            db.query(User)
            .filter(
                User.email == DEMO_EMAIL,
                User.auth_provider == DEMO_PROVIDER,
                User.provider_id == DEMO_PROVIDER_ID,
            )
            .first()
        )
        if demo is None:
            print("No Google demo account found. Nothing to do.")
            return 0

        handoff = db.query(User).filter(User.email == HANDOFF_EMAIL).first()
        print(f"Account: id={demo.id} name={demo.name!r} email={demo.email}")

        blocked = {}
        for table_name in BLOCKING_TABLES:
            n = count_refs(db, table_name, "user_id", demo.id)
            if n:
                blocked[table_name] = n
        if blocked:
            print(f"Stopped: the account has records that must not be deleted: {blocked}")
            print("Nothing was changed.")
            return 1

        if handoff is None:
            hosted = count_refs(db, "community_groups", "author_id", demo.id)
            custom = count_refs(db, "community_custom_cities", "user_id", demo.id)
            if hosted or custom:
                print(f"Stopped: {HANDOFF_EMAIL} is needed to take over {hosted} group(s) "
                      f"and {custom} custom city(ies). Run seed_test_groups.py first.")
                return 1

        print("Plan:")
        # 1) Hand over groups it hosted: give test01 the host role and membership.
        hosted_groups = db.query(CommunityGroup).filter(CommunityGroup.author_id == demo.id).all()
        for group in hosted_groups:
            print(f"  hand over group {group.id} ({group.title!r}) to {HANDOFF_EMAIL}")
            group.author_id = handoff.id
            already = (
                db.query(CommunityMember.id)
                .filter(CommunityMember.group_id == group.id, CommunityMember.user_id == handoff.id)
                .first()
            )
            if not already:
                db.add(CommunityMember(group_id=group.id, user_id=handoff.id))

        # 2) Hand over custom cities it added.
        for city in db.query(CommunityCustomCity).filter(CommunityCustomCity.user_id == demo.id).all():
            print(f"  hand over custom city {city.slug} ({city.name!r}) to {HANDOFF_EMAIL}")
            city.user_id = handoff.id
        db.flush()

        # 3) Delete personal rows.
        for table_name in DELETED_TABLES:
            n = count_refs(db, table_name, "user_id", demo.id)
            if n:
                print(f"  delete {n} row(s) from {table_name}")
                table = Base.metadata.tables[table_name]
                db.execute(delete(table).where(table.c["user_id"] == demo.id))

        # 4) Delete the account itself and make sure nothing still points at it.
        db.execute(delete(Base.metadata.tables["users"]).where(
            Base.metadata.tables["users"].c["id"] == demo.id
        ))
        db.flush()
        for table_name, column in user_fk_columns():
            left = count_refs(db, table_name, column, demo.id)
            if left:
                raise RuntimeError(f"{table_name}.{column} still references the account ({left})")

        if apply:
            db.commit()
            print("Deleted. Changes committed.")
        else:
            db.rollback()
            print("Preview only (no changes). Re-run with --apply to delete.")
        return 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(run(apply="--apply" in sys.argv[1:]))

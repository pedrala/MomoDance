from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_PATH = Path(__file__).resolve().parent / "momostation.db"
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def ensure_schema() -> None:
    """Add new columns to existing SQLite DBs (create_all won't alter)."""
    with engine.begin() as conn:
        rows = conn.execute(text("PRAGMA table_info(users)")).fetchall()
        columns = {row[1] for row in rows}
        alterations = {
            "usual_size": "VARCHAR(10)",
            "phone": "VARCHAR(30)",
            "address": "VARCHAR(255)",
            "address_detail": "VARCHAR(255)",
            "card_number": "VARCHAR(32)",
            "card_expiry": "VARCHAR(7)",
            "auth_provider": "VARCHAR(20) DEFAULT 'email'",
            "provider_id": "VARCHAR(128)",
        }
        for name, col_type in alterations.items():
            if name not in columns:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {name} {col_type}"))
        conn.execute(
            text(
                "UPDATE users SET auth_provider = 'email' "
                "WHERE auth_provider IS NULL OR auth_provider = ''"
            )
        )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

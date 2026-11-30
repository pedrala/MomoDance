import os
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_PATH = Path(__file__).resolve().parent / "momodance.db"


def _database_url() -> str:
    url = (os.getenv("DATABASE_URL") or "").strip()
    if url:
        # Railway sometimes provides postgres:// — SQLAlchemy wants postgresql://
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://") :]
        return url
    return f"sqlite:///{DB_PATH}"


DATABASE_URL = _database_url()
IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=not IS_SQLITE,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def ensure_schema() -> None:
    """SQLite-only column patches (create_all won't alter existing tables)."""
    if not IS_SQLITE:
        return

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
            "profile_photo_id": "INTEGER",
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

        order_rows = conn.execute(text("PRAGMA table_info(orders)")).fetchall()
        if order_rows:
            order_cols = {row[1]: row for row in order_rows}
            if "guest_email" not in order_cols:
                conn.execute(
                    text("ALTER TABLE orders ADD COLUMN guest_email VARCHAR(255)")
                )
            if "guest_token" not in order_cols:
                conn.execute(
                    text("ALTER TABLE orders ADD COLUMN guest_token VARCHAR(64)")
                )
            if "kakao_tid" not in order_cols:
                conn.execute(
                    text("ALTER TABLE orders ADD COLUMN kakao_tid VARCHAR(64)")
                )
            order_rows = conn.execute(text("PRAGMA table_info(orders)")).fetchall()
            order_cols = {row[1]: row for row in order_rows}
            user_id_col = order_cols.get("user_id")
            if user_id_col is not None and int(user_id_col[3]) == 1:
                conn.execute(text("PRAGMA foreign_keys=OFF"))
                conn.execute(
                    text(
                        """
                        CREATE TABLE orders_guest_mig (
                            id INTEGER NOT NULL PRIMARY KEY,
                            user_id INTEGER,
                            guest_email VARCHAR(255),
                            guest_token VARCHAR(64),
                            status VARCHAR(32) NOT NULL,
                            recipient_name VARCHAR(100) NOT NULL,
                            phone VARCHAR(30) NOT NULL,
                            address VARCHAR(255) NOT NULL,
                            address_detail VARCHAR(255) NOT NULL,
                            memo TEXT NOT NULL,
                            total_price INTEGER NOT NULL,
                            payment_method VARCHAR(40),
                            payment_ref VARCHAR(64),
                            kakao_tid VARCHAR(64),
                            paid_at DATETIME,
                            created_at DATETIME NOT NULL,
                            FOREIGN KEY(user_id) REFERENCES users (id)
                        )
                        """
                    )
                )
                conn.execute(
                    text(
                        """
                        INSERT INTO orders_guest_mig (
                            id, user_id, guest_email, guest_token, status,
                            recipient_name, phone, address, address_detail, memo,
                            total_price, payment_method, payment_ref, kakao_tid,
                            paid_at, created_at
                        )
                        SELECT
                            id, user_id, guest_email, guest_token, status,
                            recipient_name, phone, address, address_detail, memo,
                            total_price, payment_method, payment_ref, kakao_tid,
                            paid_at, created_at
                        FROM orders
                        """
                    )
                )
                conn.execute(text("DROP TABLE orders"))
                conn.execute(text("ALTER TABLE orders_guest_mig RENAME TO orders"))
                conn.execute(
                    text("CREATE INDEX IF NOT EXISTS ix_orders_user_id ON orders (user_id)")
                )
                conn.execute(
                    text(
                        "CREATE INDEX IF NOT EXISTS ix_orders_guest_token "
                        "ON orders (guest_token)"
                    )
                )
                conn.execute(text("PRAGMA foreign_keys=ON"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

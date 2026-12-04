import os

from paths import DATA_DIR

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_PATH = DATA_DIR / "momodance.db"
_env_url = (os.getenv("DATABASE_URL") or "").strip()
if _env_url.startswith("postgres://"):
    _env_url = "postgresql://" + _env_url[len("postgres://"):]
if _env_url.startswith("postgresql://"):
    _env_url = "postgresql+psycopg://" + _env_url[len("postgresql://"):]
IS_SQLITE = not _env_url
DATABASE_URL = _env_url or f"sqlite:///{DB_PATH}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


# Columns added to community_groups after the table first shipped.
_COMMUNITY_GROUP_COLUMNS = {
    "song": "VARCHAR(120)",
    "image_url": "VARCHAR(500)",
    "video_id": "VARCHAR(20)",
    "video_title": "VARCHAR(200)",
    "tutorial_video_id": "VARCHAR(20)",
    "tutorial_video_title": "VARCHAR(200)",
    "tutorial_views": "BIGINT",
}


def ensure_schema() -> None:
    """Add new columns to existing DBs (create_all won't alter)."""
    with engine.begin() as conn:
        if not IS_SQLITE:
            # Postgres: only additive columns we introduce after first deploy
            conn.execute(
                text(
                    """
                    ALTER TABLE product_inquiries
                    ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT TRUE
                    """
                )
            )
            for name, col_type in _COMMUNITY_GROUP_COLUMNS.items():
                conn.execute(
                    text(
                        f"ALTER TABLE community_groups "
                        f"ADD COLUMN IF NOT EXISTS {name} {col_type}"
                    )
                )
            conn.execute(
                text("ALTER TABLE users ADD COLUMN IF NOT EXISTS style_tags VARCHAR(255)")
            )
            conn.execute(
                text(
                    "ALTER TABLE users "
                    "ADD COLUMN IF NOT EXISTS can_moderate BOOLEAN NOT NULL DEFAULT FALSE"
                )
            )
            conn.execute(
                text("ALTER TABLE products ADD COLUMN IF NOT EXISTS style_tags VARCHAR(255)")
            )
            conn.execute(
                text(
                    "ALTER TABLE products "
                    "ADD COLUMN IF NOT EXISTS admin_managed BOOLEAN NOT NULL DEFAULT FALSE"
                )
            )
            conn.execute(
                text("ALTER TABLE products ADD COLUMN IF NOT EXISTS gender VARCHAR(10)")
            )
            return
        # SQLite path below
        rows = conn.execute(text("PRAGMA table_info(users)")).fetchall()
        columns = {row[1] for row in rows}
        alterations = {
            "usual_size": "VARCHAR(10)",
            "style_tags": "VARCHAR(255)",
            "phone": "VARCHAR(30)",
            "address": "VARCHAR(255)",
            "address_detail": "VARCHAR(255)",
            "card_number": "VARCHAR(32)",
            "card_expiry": "VARCHAR(7)",
            "auth_provider": "VARCHAR(20) DEFAULT 'email'",
            "provider_id": "VARCHAR(128)",
            "profile_photo_id": "INTEGER",
            "can_moderate": "BOOLEAN NOT NULL DEFAULT 0",
        }
        for name, col_type in alterations.items():
            if name not in columns:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {name} {col_type}"))

        product_rows = conn.execute(text("PRAGMA table_info(products)")).fetchall()
        if product_rows and "style_tags" not in {row[1] for row in product_rows}:
            conn.execute(text("ALTER TABLE products ADD COLUMN style_tags VARCHAR(255)"))
        if product_rows and "gender" not in {row[1] for row in product_rows}:
            conn.execute(text("ALTER TABLE products ADD COLUMN gender VARCHAR(10)"))
        if product_rows and "admin_managed" not in {row[1] for row in product_rows}:
            conn.execute(
                text(
                    "ALTER TABLE products "
                    "ADD COLUMN admin_managed BOOLEAN NOT NULL DEFAULT 0"
                )
            )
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

        inquiry_rows = conn.execute(
            text("PRAGMA table_info(product_inquiries)")
        ).fetchall()
        if inquiry_rows:
            inquiry_cols = {row[1] for row in inquiry_rows}
            if "is_public" not in inquiry_cols:
                conn.execute(
                    text(
                        "ALTER TABLE product_inquiries "
                        "ADD COLUMN is_public BOOLEAN DEFAULT 1"
                    )
                )

        group_rows = conn.execute(
            text("PRAGMA table_info(community_groups)")
        ).fetchall()
        if group_rows:
            group_cols = {row[1] for row in group_rows}
            for name, col_type in _COMMUNITY_GROUP_COLUMNS.items():
                if name not in group_cols:
                    conn.execute(
                        text(f"ALTER TABLE community_groups ADD COLUMN {name} {col_type}")
                    )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

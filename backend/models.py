from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    false,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class Product(Base):
    """Catalog products (seeded from data/products.py). Images live on the Next.js CDN."""

    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(40), index=True)
    price: Mapped[int] = mapped_column(Integer)
    colors_json: Mapped[str] = mapped_column(Text, default="[]")
    sizes_json: Mapped[str] = mapped_column(Text, default="[]")
    size_tip: Mapped[str] = mapped_column(String(255), default="")
    size_up: Mapped[bool] = mapped_column(Boolean, default=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    description: Mapped[str] = mapped_column(Text, default="")
    fabric: Mapped[str] = mapped_column(String(255), default="")
    image: Mapped[str] = mapped_column(String(500))
    gallery_json: Mapped[str] = mapped_column(Text, default="[]")
    look_tag: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # 스타일 태그 (콤마로 구분한 id, 예: "street,cargo"; style_tags.py 참고)
    style_tags: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # True once the admin created or edited this product in the admin page. The startup
    # seed then leaves it alone instead of resetting it to the values in data/products.py.
    admin_managed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    # female | male | unisex; empty for products created before this was added
    gender: Mapped[str | None] = mapped_column(String(10), nullable=True)


class DeletedProduct(Base):
    """Ids of catalog products the admin deleted, so the startup seed does not re-add them."""

    __tablename__ = "deleted_products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    hashed_password: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # email | google | apple | kakao
    auth_provider: Mapped[str] = mapped_column(String(20), default="email")
    provider_id: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    # 평소 옷 사이즈 (댄스 여유핏 추천의 기준)
    usual_size: Mapped[str | None] = mapped_column(String(10), nullable=True)
    # 스타일 태그 (콤마로 구분한 id, 예: "street,hiphop"; style_tags.py 참고)
    style_tags: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address_detail: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # 데모용 저장된 카드 (CVC는 저장하지 않음)
    card_number: Mapped[str | None] = mapped_column(String(32), nullable=True)
    card_expiry: Mapped[str | None] = mapped_column(String(7), nullable=True)
    # 가상 피팅용 개인 사진 중 프로필로 선택한 사진
    profile_photo_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # 리뷰·문의 글을 지울 수 있는 운영 권한 (관리자 페이지에서 계정별로 부여)
    can_moderate: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    cart_items: Mapped[list["CartItem"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    wishlist_items: Mapped[list["WishlistItem"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    orders: Mapped[list["Order"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    photos: Mapped[list["UserPhoto"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
        order_by="UserPhoto.id",
    )
    tryon_jobs: Mapped[list["TryOnJob"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    reviews: Mapped[list["ProductReview"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    inquiries: Mapped[list["ProductInquiry"]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )


class UserPhoto(Base):
    __tablename__ = "user_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    filename: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="photos")


class CartItem(Base):
    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "product_id",
            "size",
            "color",
            name="uq_cart_line",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[int] = mapped_column(Integer, index=True)
    size: Mapped[str] = mapped_column(String(20))
    color: Mapped[str] = mapped_column(String(40))
    quantity: Mapped[int] = mapped_column(Integer, default=1)

    user: Mapped["User"] = relationship(back_populates="cart_items")


class WishlistItem(Base):
    __tablename__ = "wishlist_items"
    __table_args__ = (
        UniqueConstraint("user_id", "product_id", name="uq_wishlist_product"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[int] = mapped_column(Integer, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="wishlist_items")


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    # null = guest checkout
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        index=True,
        nullable=True,
    )
    guest_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    guest_token: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), default="pending_payment")
    recipient_name: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(30))
    address: Mapped[str] = mapped_column(String(255))
    address_detail: Mapped[str] = mapped_column(String(255), default="")
    memo: Mapped[str] = mapped_column(Text, default="")
    total_price: Mapped[int] = mapped_column(Integer, default=0)
    payment_method: Mapped[str | None] = mapped_column(String(40), nullable=True)
    payment_ref: Mapped[str | None] = mapped_column(String(64), nullable=True)
    kakao_tid: Mapped[str | None] = mapped_column(String(64), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User | None"] = relationship(back_populates="orders")
    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order",
        cascade="all, delete-orphan",
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    product_id: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(200))
    image: Mapped[str] = mapped_column(String(500))
    price: Mapped[int] = mapped_column(Integer)
    size: Mapped[str] = mapped_column(String(20))
    color: Mapped[str] = mapped_column(String(40))
    quantity: Mapped[int] = mapped_column(Integer)

    order: Mapped["Order"] = relationship(back_populates="items")


class TryOnJob(Base):
    __tablename__ = "tryon_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[int] = mapped_column(Integer, index=True)
    photo_id: Mapped[int] = mapped_column(Integer, index=True)
    # pending | processing | done | failed
    status: Mapped[str] = mapped_column(String(20), default="pending")
    provider: Mapped[str] = mapped_column(String(40), default="fashn")
    provider_job_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    result_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )

    user: Mapped["User"] = relationship(back_populates="tryon_jobs")


class ProductReview(Base):
    __tablename__ = "product_reviews"
    __table_args__ = (
        UniqueConstraint("user_id", "product_id", name="uq_review_user_product"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    product_id: Mapped[int] = mapped_column(Integer, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    rating: Mapped[int] = mapped_column(Integer, default=5)
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="reviews")
    photos: Mapped[list["ReviewPhoto"]] = relationship(
        back_populates="review",
        cascade="all, delete-orphan",
        order_by="ReviewPhoto.id",
    )


class ReviewPhoto(Base):
    """Optional photo attached to a product review. Bytes live in the database
    (Postgres bytea in production, BLOB in local SQLite)."""

    __tablename__ = "review_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    review_id: Mapped[int] = mapped_column(
        ForeignKey("product_reviews.id", ondelete="CASCADE"), index=True
    )
    content_type: Mapped[str] = mapped_column(String(40))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    review: Mapped["ProductReview"] = relationship(back_populates="photos")


class ProductInquiry(Base):
    __tablename__ = "product_inquiries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    product_id: Mapped[int] = mapped_column(Integer, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    question: Mapped[str] = mapped_column(Text)
    is_public: Mapped[bool] = mapped_column(Boolean, default=True)
    answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    answered_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship(back_populates="inquiries")


class BulkOrderRequest(Base):
    """Group-order inquiry submitted from the public 단체주문문의 form (no login needed)."""

    __tablename__ = "bulk_order_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    company: Mapped[str] = mapped_column(String(150))
    phone: Mapped[str] = mapped_column(String(20))
    email: Mapped[str] = mapped_column(String(254))
    product_numbers: Mapped[str | None] = mapped_column(String(300), nullable=True)
    quantity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    message: Mapped[str] = mapped_column(Text)
    desired_date: Mapped[str | None] = mapped_column(String(10), nullable=True)
    payment_method: Mapped[str | None] = mapped_column(String(30), nullable=True)
    cash_receipt: Mapped[bool] = mapped_column(Boolean, default=False)
    tax_invoice: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class CommunityGroup(Base):
    """A K-POP street performance meetup a member posts for one of the community cities."""

    __tablename__ = "community_groups"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    # Slug from data/community.py (e.g. "newyork")
    city: Mapped[str] = mapped_column(String(30), index=True)
    title: Mapped[str] = mapped_column(String(120))
    event_date: Mapped[date] = mapped_column(Date, index=True)
    place: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    # K-POP song the group performs (required for new groups; None on older ones)
    song: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # Music video image found automatically from the song name (see mv_image.py)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    video_id: Mapped[str | None] = mapped_column(String(20), nullable=True)
    video_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    # Most watched dance tutorial / choreography video, shown on the board tab
    # (see tutorial_video.py)
    tutorial_video_id: Mapped[str | None] = mapped_column(String(20), nullable=True)
    tutorial_video_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    tutorial_views: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    author: Mapped["User"] = relationship()
    members: Mapped[list["CommunityMember"]] = relationship(
        back_populates="group",
        cascade="all, delete-orphan",
        order_by="CommunityMember.id",
    )
    chat_room: Mapped["CommunityChatRoom | None"] = relationship(
        back_populates="group",
        cascade="all, delete-orphan",
        uselist=False,
    )
    posts: Mapped[list["CommunityBoardPost"]] = relationship(
        cascade="all, delete-orphan",
    )
    photos: Mapped[list["CommunityPhoto"]] = relationship(
        cascade="all, delete-orphan",
    )
    tutorial_notes: Mapped[list["CommunityTutorialNote"]] = relationship(
        cascade="all, delete-orphan",
    )


class CommunityMember(Base):
    """A member who joined a community group (the author joins automatically)."""

    __tablename__ = "community_group_members"
    __table_args__ = (
        UniqueConstraint("group_id", "user_id", name="uq_community_member"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(
        ForeignKey("community_groups.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    group: Mapped["CommunityGroup"] = relationship(back_populates="members")
    user: Mapped["User"] = relationship()


class CommunityChatRoom(Base):
    """One chat room per community group, created together with the group."""

    __tablename__ = "community_chat_rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(
        ForeignKey("community_groups.id", ondelete="CASCADE"), unique=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    group: Mapped["CommunityGroup"] = relationship(back_populates="chat_room")
    messages: Mapped[list["CommunityChatMessage"]] = relationship(
        back_populates="room",
        cascade="all, delete-orphan",
        order_by="CommunityChatMessage.id",
    )
    presence: Mapped[list["CommunityChatPresence"]] = relationship(
        back_populates="room",
        cascade="all, delete-orphan",
    )


class CommunityChatMessage(Base):
    __tablename__ = "community_chat_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(
        ForeignKey("community_chat_rooms.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    room: Mapped["CommunityChatRoom"] = relationship(back_populates="messages")
    user: Mapped["User"] = relationship()


class CommunityChatPresence(Base):
    """A group member who is currently inside the chat room."""

    __tablename__ = "community_chat_presence"
    __table_args__ = (
        UniqueConstraint("room_id", "user_id", name="uq_community_chat_presence"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(
        ForeignKey("community_chat_rooms.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    room: Mapped["CommunityChatRoom"] = relationship(back_populates="presence")
    user: Mapped["User"] = relationship()


class CommunityBoardPost(Base):
    """A bulletin-board post inside a community group. Any member may write one."""

    __tablename__ = "community_board_posts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(
        ForeignKey("community_groups.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship()


class CommunityTutorialNote(Base):
    """A move explanation tied to a time in the group's tutorial video.

    Any member may add one. While the video plays, the notes show up like chat
    messages when playback reaches `seconds`. They belong to the stored tutorial
    video, so they are removed when the group's tutorial video changes.
    """

    __tablename__ = "community_tutorial_notes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(
        ForeignKey("community_groups.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    seconds: Mapped[int] = mapped_column(Integer)
    body: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship()


class CommunityCustomCity(Base):
    """A city added by a member on top of the built-in globe cities.

    `region` is one of the built-in regions (us/eu/asia/oceania) when the typed
    continent matches one, otherwise it is NULL and `continent` is shown as its
    own section at the bottom of the list. `lat`/`lng` come from a best-effort
    geocoder and may be NULL (the city then only shows in the list).
    """

    __tablename__ = "community_custom_cities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(60))
    country: Mapped[str] = mapped_column(String(60))
    continent: Mapped[str] = mapped_column(String(60))
    region: Mapped[str | None] = mapped_column(String(16), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class CommunityPhoto(Base):
    """A picture in a community group's album."""

    __tablename__ = "community_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(
        ForeignKey("community_groups.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    filename: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    user: Mapped["User"] = relationship()

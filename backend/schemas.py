from datetime import date

from pydantic import BaseModel, EmailStr, Field, field_validator

from data.community import cutoff_date

from size_utils import ALLOWED_SIZES, normalize_usual_size
from style_tags import normalize_style_tags


class SignupRequest(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=6, max_length=128)
    usual_size: str | None = None
    style_tags: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("usual_size")
    @classmethod
    def validate_usual_size(cls, value: str | None) -> str | None:
        try:
            return normalize_usual_size(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc

    @field_validator("style_tags")
    @classmethod
    def validate_style_tags(cls, value: list[str]) -> list[str]:
        return normalize_style_tags(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class FindIdRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=9, max_length=30)


class FoundAccountOut(BaseModel):
    email_masked: str
    auth_provider: str


class FindIdResponse(BaseModel):
    accounts: list[FoundAccountOut]


class ForgotPasswordRequest(BaseModel):
    email: EmailStr
    name: str | None = Field(default=None, max_length=100)


class ForgotPasswordResponse(BaseModel):
    message: str
    # Demo only: real mail delivery would omit these
    reset_token: str | None = None
    auth_provider: str | None = None


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10)
    password: str = Field(min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


def _empty_to_none(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


class UserPhotoOut(BaseModel):
    id: int
    url: str
    is_profile: bool = False


class UserOut(BaseModel):
    id: int
    email: EmailStr
    name: str
    auth_provider: str = "email"
    usual_size: str | None = None
    style_tags: list[str] = []
    phone: str | None = None
    address: str | None = None
    address_detail: str | None = None
    card_number: str | None = None
    card_expiry: str | None = None
    photos: list[UserPhotoOut] = []
    profile_photo_url: str | None = None
    profile_photo_id: int | None = None
    avatar_color: str | None = None
    # True for accounts the admin allowed to delete reviews and inquiries.
    can_moderate: bool = False

    model_config = {"from_attributes": True}


class OAuthDemoRequest(BaseModel):
    provider: str
    state: str
    redirect: str | None = None


class AuthProviderOut(BaseModel):
    id: str
    mode: str
    start_url: str


class UserProfileUpdate(BaseModel):
    usual_size: str | None = None
    style_tags: list[str] | None = Field(default=None, max_length=20)
    name: str | None = Field(default=None, min_length=1, max_length=100)
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=255)
    address_detail: str | None = Field(default=None, max_length=255)
    card_number: str | None = Field(default=None, max_length=32)
    card_expiry: str | None = Field(default=None, max_length=7)

    @field_validator("usual_size")
    @classmethod
    def validate_usual_size(cls, value: str | None) -> str | None:
        try:
            return normalize_usual_size(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc

    @field_validator("style_tags")
    @classmethod
    def validate_style_tags(cls, value: list[str] | None) -> list[str] | None:
        return None if value is None else normalize_style_tags(value)

    @field_validator("phone", "address", "address_detail", "card_number", "card_expiry")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        return _empty_to_none(value)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CartItemCreate(BaseModel):
    product_id: int
    size: str = Field(min_length=1, max_length=20)
    color: str = Field(min_length=1, max_length=40)
    quantity: int = Field(default=1, ge=1, le=20)


class CartItemUpdate(BaseModel):
    quantity: int = Field(ge=1, le=20)


class CartItemOut(BaseModel):
    id: int
    product_id: int
    name: str
    image: str
    price: int
    size: str
    color: str
    quantity: int
    line_total: int


class CartOut(BaseModel):
    items: list[CartItemOut]
    total_quantity: int
    total_price: int


class WishlistItemCreate(BaseModel):
    product_id: int = Field(ge=1)


class WishlistItemOut(BaseModel):
    id: int
    product_id: int
    name: str
    image: str
    price: int
    category: str
    summary: str


class WishlistOut(BaseModel):
    items: list[WishlistItemOut]
    total_count: int
    product_ids: list[int]


class WishCountOut(BaseModel):
    count: int


class WishlistToggleOut(BaseModel):
    wished: bool
    wish_count: int
    wishlist: WishlistOut


class OrderCreate(BaseModel):
    recipient_name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=9, max_length=30)
    address: str = Field(min_length=3, max_length=255)
    address_detail: str = Field(default="", max_length=255)
    memo: str = Field(default="", max_length=500)
    # 프로필에 없을 때 구매 시 입력 → 저장
    usual_size: str | None = None

    @field_validator("usual_size")
    @classmethod
    def validate_usual_size(cls, value: str | None) -> str | None:
        try:
            return normalize_usual_size(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    name: str
    image: str
    price: int
    size: str
    color: str
    quantity: int
    line_total: int


class OrderOut(BaseModel):
    id: int
    status: str
    recipient_name: str
    phone: str
    address: str
    address_detail: str
    memo: str
    total_price: int
    payment_method: str | None
    payment_ref: str | None
    paid_at: str | None
    created_at: str
    items: list[OrderItemOut]
    is_guest: bool = False
    guest_email: str | None = None
    guest_token: str | None = None


class GuestOrderItemIn(BaseModel):
    product_id: int
    size: str = Field(min_length=1, max_length=20)
    color: str = Field(min_length=1, max_length=40)
    quantity: int = Field(ge=1, le=20)


class GuestOrderCreate(BaseModel):
    guest_email: EmailStr
    recipient_name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=9, max_length=30)
    address: str = Field(min_length=3, max_length=255)
    address_detail: str = Field(default="", max_length=255)
    memo: str = Field(default="", max_length=500)
    usual_size: str | None = None
    items: list[GuestOrderItemIn] = Field(min_length=1)

    @field_validator("usual_size")
    @classmethod
    def validate_usual_size(cls, value: str | None) -> str | None:
        try:
            return normalize_usual_size(value)
        except ValueError as exc:
            raise ValueError(str(exc)) from exc


class GuestOrderLookup(BaseModel):
    order_id: int = Field(ge=1)
    guest_email: EmailStr


class PayRequest(BaseModel):
    method: str = Field(
        description="card | transfer | kakaopay | paypal | tosspay | naverpay"
    )
    card_number: str | None = Field(default=None, max_length=32)
    card_expiry: str | None = Field(default=None, max_length=7)
    card_cvc: str | None = Field(default=None, max_length=4)


class KakaoPayReadyRequest(BaseModel):
    approval_url: str = Field(min_length=8, max_length=500)
    cancel_url: str = Field(min_length=8, max_length=500)
    fail_url: str = Field(min_length=8, max_length=500)


class KakaoPayReadyOut(BaseModel):
    mode: str
    tid: str
    redirect_url: str
    order_id: int


class KakaoPayApproveRequest(BaseModel):
    pg_token: str = Field(min_length=1, max_length=200)


class PayPalCreateRequest(BaseModel):
    return_url: str = Field(min_length=8, max_length=500)
    cancel_url: str = Field(min_length=8, max_length=500)


class PayPalCreateOut(BaseModel):
    mode: str
    paypal_order_id: str
    redirect_url: str
    order_id: int


class PayPalCaptureRequest(BaseModel):
    paypal_order_id: str = Field(min_length=4, max_length=64)


class TossPayCreateRequest(BaseModel):
    success_url: str = Field(min_length=8, max_length=500)
    fail_url: str = Field(min_length=8, max_length=500)


class TossPayCreateOut(BaseModel):
    mode: str
    toss_order_id: str
    redirect_url: str
    order_id: int


class TossPayConfirmRequest(BaseModel):
    payment_key: str = Field(min_length=4, max_length=200)
    toss_order_id: str = Field(min_length=6, max_length=64)
    amount: int = Field(ge=1)


class NaverPayReserveRequest(BaseModel):
    return_url: str = Field(min_length=8, max_length=500)


class NaverPayReserveOut(BaseModel):
    mode: str
    merchant_pay_key: str
    reserve_id: str
    redirect_url: str
    order_id: int


class NaverPayApplyRequest(BaseModel):
    payment_id: str = Field(min_length=4, max_length=64)


class ProductReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5, default=5)
    body: str = Field(min_length=2, max_length=2000)


class ProductReviewOut(BaseModel):
    # Reviews never expose the author's id or name. is_mine tells the viewer
    # whether this review is their own, so the UI can show it as such.
    id: int
    product_id: int
    rating: int
    body: str
    created_at: str
    photo_urls: list[str] = Field(default_factory=list)
    is_mine: bool = False


class ProductReviewListOut(BaseModel):
    items: list[ProductReviewOut]
    total_count: int


class ProductInquiryCreate(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    is_public: bool = True


class ProductInquiryOut(BaseModel):
    id: int
    product_id: int
    user_id: int
    author_name: str
    question: str
    is_public: bool = True
    is_secret: bool = False
    answer: str | None = None
    answered_at: str | None = None
    created_at: str


class ProductInquiryListOut(BaseModel):
    items: list[ProductInquiryOut]
    total_count: int


class SizeRecommendOut(BaseModel):
    usual_size: str | None
    recommended_size: str | None
    allowed_sizes: list[str] = list(ALLOWED_SIZES)


BULK_PAYMENT_METHODS = ("cash", "corporate_card", "personal_card")


class BulkOrderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    company: str = Field(min_length=1, max_length=150)
    phone: str = Field(min_length=9, max_length=20)
    email: EmailStr
    product_numbers: str = Field(default="", max_length=300)
    quantity: int | None = Field(default=None, ge=1, le=1_000_000)
    message: str = Field(min_length=1, max_length=20000)
    desired_date: str = Field(default="", max_length=10)
    payment_method: str = Field(default="", max_length=30)
    cash_receipt: bool = False
    tax_invoice: bool = False
    privacy_agreed: bool
    # Hidden honeypot field: real visitors never fill it in.
    website: str = Field(default="", max_length=200)

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        digits = "".join(ch for ch in value if ch.isdigit())
        if not 9 <= len(digits) <= 11:
            raise ValueError("휴대폰번호를 숫자만 정확히 입력해 주세요.")
        return digits

    @field_validator("desired_date")
    @classmethod
    def validate_desired_date(cls, value: str) -> str:
        if not value:
            return ""
        from datetime import date

        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError("수령희망일 형식이 올바르지 않습니다.") from exc
        return value

    @field_validator("payment_method")
    @classmethod
    def validate_payment_method(cls, value: str) -> str:
        if value and value not in BULK_PAYMENT_METHODS:
            raise ValueError("희망결제수단이 올바르지 않습니다.")
        return value


class BulkOrderOut(BaseModel):
    id: int


class CommunityGroupCreate(BaseModel):
    song: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=120)
    event_date: date
    place: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("song", "title", "place", "body")
    @classmethod
    def strip_required(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("필수 항목을 입력해 주세요.")
        return value

    @field_validator("event_date")
    @classmethod
    def validate_event_date(cls, value: date) -> date:
        if value < cutoff_date():
            raise ValueError("모임 날짜는 오늘 이후로 선택해 주세요.")
        return value


class CommunityGroupUpdate(BaseModel):
    """Same fields as create, but a past date is allowed so a host can edit an old meetup."""

    song: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=120)
    event_date: date
    place: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("song", "title", "place", "body")
    @classmethod
    def strip_required(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("필수 항목을 입력해 주세요.")
        return value


class CommunityCityStatOut(BaseModel):
    city: str
    group_count: int
    member_count: int
    # Only set for member-added cities (built-in ones are named by the frontend).
    name: str | None = None
    country: str | None = None
    continent: str | None = None
    region: str | None = None
    lat: float | None = None
    lng: float | None = None


class CommunityCityCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    country: str = Field(min_length=1, max_length=60)
    continent: str = Field(min_length=1, max_length=60)
    # The language the page is showing, so the names can be required to match it.
    locale: str = Field(min_length=2, max_length=5)

    @field_validator("name", "country", "continent")
    @classmethod
    def strip_required(cls, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise ValueError("필수 항목을 입력해 주세요.")
        return value

    @field_validator("locale")
    @classmethod
    def locale_known(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in ("ko", "en", "ja"):
            raise ValueError("지원하지 않는 언어예요.")
        return value


class CommunityGroupSummaryOut(BaseModel):
    id: int
    city: str
    song: str | None
    image_url: str | None
    title: str
    event_date: str
    place: str
    author_name: str
    member_count: int
    joined: bool
    is_mine: bool
    is_past: bool


class CommunityMemberOut(BaseModel):
    name: str
    is_host: bool
    is_me: bool
    profile_photo_url: str | None = None
    avatar_color: str | None = None


class CommunityGroupDetailOut(CommunityGroupSummaryOut):
    video_url: str | None
    video_title: str | None
    # Most watched dance tutorial for the song, shown on top of the board tab
    tutorial_video_id: str | None
    tutorial_video_title: str | None
    tutorial_video_url: str | None
    body: str
    members: list[CommunityMemberOut]
    created_at: str


class CommunityChatMessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=1000)

    @field_validator("body")
    @classmethod
    def strip_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("메시지를 입력해 주세요.")
        return value


class CommunityChatMessageOut(BaseModel):
    id: int
    author_name: str
    body: str
    created_at: str
    is_mine: bool
    profile_photo_url: str | None = None
    avatar_color: str | None = None


class CommunityChatOut(BaseModel):
    in_room: bool
    present: list[str]
    messages: list[CommunityChatMessageOut]


class CommunityBoardPostIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("title", "body")
    @classmethod
    def strip_required(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("필수 항목을 입력해 주세요.")
        return value


class CommunityBoardPostOut(BaseModel):
    id: int
    title: str
    body: str
    author_name: str
    created_at: str
    is_mine: bool
    can_delete: bool


class CommunityTutorialNoteIn(BaseModel):
    # Where in the tutorial video the explanation belongs (up to 12 hours)
    seconds: int = Field(ge=0, le=43200)
    body: str = Field(min_length=1, max_length=200)

    @field_validator("body")
    @classmethod
    def strip_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("동작 설명을 입력해 주세요.")
        return value


class CommunityTutorialNoteOut(BaseModel):
    id: int
    seconds: int
    body: str
    author_name: str
    profile_photo_url: str | None = None
    avatar_color: str | None = None
    is_mine: bool
    can_delete: bool


class CommunityPhotoOut(BaseModel):
    id: int
    url: str
    author_name: str
    created_at: str
    is_mine: bool
    can_delete: bool

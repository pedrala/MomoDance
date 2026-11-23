from pydantic import BaseModel, EmailStr, Field


class SignupRequest(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    email: EmailStr
    name: str

    model_config = {"from_attributes": True}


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


class OrderCreate(BaseModel):
    recipient_name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=9, max_length=30)
    address: str = Field(min_length=3, max_length=255)
    address_detail: str = Field(default="", max_length=255)
    memo: str = Field(default="", max_length=500)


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


class PayRequest(BaseModel):
    method: str = Field(description="card | transfer")
    card_number: str | None = Field(default=None, max_length=32)
    card_expiry: str | None = Field(default=None, max_length=7)
    card_cvc: str | None = Field(default=None, max_length=4)

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from data.products import get_all, get_by_id, get_by_slug
from database import Base, engine, ensure_schema
from routers import auth_router, cart_router, orders_router, wishlist_router

Base.metadata.create_all(bind=engine)
ensure_schema()

app = FastAPI(
    title="MomoStation API",
    description="스트릿·방송댄스 연습실룩 API (AI 사이즈 추천 확장용)",
    version="0.5.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(cart_router.router)
app.include_router(wishlist_router.router)
app.include_router(orders_router.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/products")
def list_products(
    category: str | None = Query(
        default=None,
        description="상의|하의|세트|잡화|오버핏|트레이닝룩",
    ),
) -> list[dict]:
    products = get_all()
    if category:
        products = [p for p in products if p["category"] == category]
    return products


@app.get("/api/products/by-slug/{slug}")
def product_by_slug(slug: str) -> dict:
    product = get_by_slug(slug)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    return product


@app.get("/api/products/{product_id}")
def product_detail(product_id: int) -> dict:
    product = get_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    return product

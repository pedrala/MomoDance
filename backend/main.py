import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from data.products import get_all, get_by_id, get_by_slug
from paths import DATA_DIR
from database import Base, SessionLocal, engine, ensure_schema
from photos import ensure_upload_dir
from routers import (
    admin_products_router,
    admin_router,
    auth_router,
    bulk_order_router,
    cart_router,
    community_router,
    orders_router,
    product_feedback_router,
    tryon_router,
    wishlist_router,
)
from sample_reviews import seed_sample_reviews
from seed import (
    get_product_by_slug_from_db,
    get_product_from_db,
    list_products_from_db,
    seed_products,
)
from tryon.storage import ensure_tryon_upload_dir


def cors_origins() -> list[str]:
    """Local + production frontends. Extra origins via MOMODANCE_CORS_ORIGINS (comma-separated)."""
    origins = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://momodance.shop",
        "https://www.momodance.shop",
    ]
    frontend = (os.getenv("MOMODANCE_FRONTEND_URL") or "").strip().rstrip("/")
    if frontend and frontend not in origins:
        origins.append(frontend)
    for part in (os.getenv("MOMODANCE_CORS_ORIGINS") or "").split(","):
        origin = part.strip().rstrip("/")
        if origin and origin not in origins:
            origins.append(origin)
    return origins


Base.metadata.create_all(bind=engine)
ensure_schema()
ensure_upload_dir()
ensure_tryon_upload_dir()

_db = SessionLocal()
try:
    seed_products(_db)
    seed_sample_reviews(_db)
    community_router.ensure_chat_rooms(_db)
finally:
    _db.close()

app = FastAPI(
    title="momodance API",
    description="스트릿·방송댄스 연습실룩 API (AI 사이즈 추천 확장용)",
    version="0.6.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

uploads_photos = DATA_DIR / "uploads" / "photos"
uploads_photos.mkdir(parents=True, exist_ok=True)
app.mount(
    "/uploads/photos",
    StaticFiles(directory=str(uploads_photos)),
    name="user_photos",
)

uploads_community = DATA_DIR / "uploads" / "community"
uploads_community.mkdir(parents=True, exist_ok=True)
app.mount(
    "/uploads/community",
    StaticFiles(directory=str(uploads_community)),
    name="community_photos",
)

uploads_products = DATA_DIR / "uploads" / "products"
uploads_products.mkdir(parents=True, exist_ok=True)
app.mount(
    "/uploads/products",
    StaticFiles(directory=str(uploads_products)),
    name="product_images",
)

uploads_tryon = DATA_DIR / "uploads" / "tryon"
uploads_tryon.mkdir(parents=True, exist_ok=True)
app.mount(
    "/uploads/tryon",
    StaticFiles(directory=str(uploads_tryon)),
    name="tryon_results",
)

app.include_router(auth_router.router)
app.include_router(cart_router.router)
app.include_router(wishlist_router.router)
app.include_router(orders_router.router)
app.include_router(tryon_router.router)
app.include_router(product_feedback_router.router)
app.include_router(admin_router.router)
app.include_router(admin_products_router.router)
app.include_router(bulk_order_router.router)
app.include_router(community_router.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/products")
def list_products(
    category: str | None = Query(
        default=None,
        description="남성|상의|하의|세트|잡화|오버핏|트레이닝룩|K팝 댄스웨어",
    ),
) -> list[dict]:
    db = SessionLocal()
    try:
        products = list_products_from_db(db, category)
        if products:
            return products
    finally:
        db.close()
    products = get_all()
    if category:
        products = [p for p in products if p["category"] == category]
    return products


@app.get("/api/products/by-slug/{slug}")
def product_by_slug(slug: str) -> dict:
    db = SessionLocal()
    try:
        product = get_product_by_slug_from_db(db, slug)
    finally:
        db.close()
    if not product:
        product = get_by_slug(slug)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    return product


@app.get("/api/products/{product_id}")
def product_detail(product_id: int) -> dict:
    db = SessionLocal()
    try:
        product = get_product_from_db(db, product_id)
    finally:
        db.close()
    if not product:
        product = get_by_id(product_id)
    if not product:
        raise HTTPException(status_code=404, detail="상품을 찾을 수 없습니다.")
    return product

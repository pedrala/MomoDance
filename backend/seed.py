"""Seed / upsert product catalog into the database."""

from __future__ import annotations

import json

from sqlalchemy.orm import Session

from data.product_styles import styles_for
from data.products import PRODUCTS
from models import DeletedProduct, Product
from style_tags import parse_style_tags, serialize_style_tags


def product_to_dict(row: Product) -> dict:
    return {
        "id": row.id,
        "slug": row.slug,
        "name": row.name,
        "category": row.category,
        "price": row.price,
        "colors": json.loads(row.colors_json or "[]"),
        "sizes": json.loads(row.sizes_json or "[]"),
        "size_tip": row.size_tip,
        "size_up": bool(row.size_up),
        "summary": row.summary,
        "description": row.description,
        "fabric": row.fabric,
        "image": row.image,
        "gallery": json.loads(row.gallery_json or "[]"),
        "look_tag": row.look_tag,
        "style_tags": parse_style_tags(row.style_tags),
        # Edited in the admin page: the shop shows these texts as typed, not the bundled translations.
        "managed": bool(row.admin_managed),
        "gender": row.gender,
    }


def seed_products(db: Session) -> int:
    """Add or refresh the bundled catalog, but never touch what the admin took over.

    Products the admin edited (admin_managed) keep their values, and ids the admin
    deleted stay deleted.
    """
    count = 0
    deleted_ids = {row.id for row in db.query(DeletedProduct).all()}
    for item in PRODUCTS:
        if item["id"] in deleted_ids:
            continue
        row = db.query(Product).filter(Product.id == item["id"]).first()
        if row is not None and row.admin_managed:
            continue
        payload = {
            "slug": item["slug"],
            "name": item["name"],
            "category": item["category"],
            "price": int(item["price"]),
            "colors_json": json.dumps(item.get("colors") or [], ensure_ascii=False),
            "sizes_json": json.dumps(item.get("sizes") or [], ensure_ascii=False),
            "size_tip": item.get("size_tip") or "",
            "size_up": bool(item.get("size_up", True)),
            "summary": item.get("summary") or "",
            "description": item.get("description") or "",
            "fabric": item.get("fabric") or "",
            "image": item["image"],
            "gallery_json": json.dumps(item.get("gallery") or [], ensure_ascii=False),
            "look_tag": item.get("look_tag"),
            "style_tags": serialize_style_tags(styles_for(item["id"])),
            "gender": item.get("gender"),
        }
        if row is None:
            db.add(Product(id=item["id"], **payload))
        else:
            for key, value in payload.items():
                setattr(row, key, value)
        count += 1
    db.commit()
    return count


def list_products_from_db(db: Session, category: str | None = None) -> list[dict]:
    # Newest catalog ids first so freshly added products land at the top of each tab.
    query = db.query(Product).order_by(Product.id.desc())
    if category:
        query = query.filter(Product.category == category)
    return [product_to_dict(row) for row in query.all()]


def get_product_from_db(db: Session, product_id: int) -> dict | None:
    row = db.query(Product).filter(Product.id == product_id).first()
    return product_to_dict(row) if row else None


def get_product_by_slug_from_db(db: Session, slug: str) -> dict | None:
    row = db.query(Product).filter(Product.slug == slug).first()
    return product_to_dict(row) if row else None

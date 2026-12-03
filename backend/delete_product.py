"""Delete one product from the database (for example a leftover duplicate).

Run from the backend directory. Uses DATABASE_URL when set, otherwise the local
SQLite file. Dry run by default: it prints what would change and rolls back.

    python delete_product.py --product-id 22                 # preview (local)
    python delete_product.py --product-id 22 --apply         # delete (local)
    DATABASE_URL=postgresql://... python delete_product.py --product-id 22          # preview (production)
    DATABASE_URL=postgresql://... python delete_product.py --product-id 22 --apply  # delete (production)

Why this is needed: seed_products() only adds and updates products listed in
backend/data/products.py. It never removes rows, so a product that was deleted from
the code (like duplicate id 22) stays in an existing database.

What happens:
- Rows that refer to the product in cart_items, wishlist_items, and tryon_jobs are
  deleted, because they only hold a shopping or try-on state.
- If order_items, product_reviews or product_inquiries refer to it, nothing is
  changed and the script stops. Those are order or customer records.
- Then the product row itself is deleted.
"""

from __future__ import annotations

import argparse
import sys

from sqlalchemy import delete, func, select

from database import Base, SessionLocal
from models import Product

# Stop (no changes) if any of these refer to the product.
BLOCKING_TABLES = ("order_items", "product_reviews", "product_inquiries")
# Shopping and try-on state that is removed together with the product.
DELETED_TABLES = ("cart_items", "wishlist_items", "tryon_jobs")


def product_refs(db, product_id: int) -> dict[str, int]:
    """Row counts per table that have a product_id column pointing at this product."""
    counts: dict[str, int] = {}
    for table in Base.metadata.tables.values():
        if "product_id" not in table.c:
            continue
        n = db.execute(
            select(func.count()).select_from(table).where(table.c["product_id"] == product_id)
        ).scalar_one()
        if n:
            counts[table.name] = n
    return counts


def check_decisions_cover_schema(db, product_id: int) -> None:
    decided = set(BLOCKING_TABLES) | set(DELETED_TABLES) | {"products"}
    unknown = [
        table.name
        for table in Base.metadata.tables.values()
        if "product_id" in table.c and table.name not in decided
    ]
    if unknown:
        raise SystemExit(f"Decide how to handle these tables before running: {sorted(unknown)}")


def run(product_id: int, apply: bool) -> int:
    db = SessionLocal()
    try:
        check_decisions_cover_schema(db, product_id)
        product = db.query(Product).filter(Product.id == product_id).first()
        if product is None:
            print(f"No product with id {product_id}. Nothing to do.")
            return 0
        print(f"Product: id={product.id} slug={product.slug!r} name={product.name!r}")

        counts = product_refs(db, product_id)
        blocked = {t: counts[t] for t in BLOCKING_TABLES if t in counts}
        if blocked:
            print(f"Stopped: the product is referenced by records that must be kept: {blocked}")
            print("Nothing was changed.")
            return 1

        print("Plan:")
        for table_name in DELETED_TABLES:
            n = counts.get(table_name, 0)
            if n:
                print(f"  delete {n} row(s) from {table_name}")
                table = Base.metadata.tables[table_name]
                db.execute(delete(table).where(table.c["product_id"] == product_id))
        print(f"  delete product row id={product.id}")
        db.delete(product)
        db.flush()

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
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--product-id", type=int, required=True)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    sys.exit(run(args.product_id, args.apply))

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import BulkOrderRequest
from schemas import BulkOrderCreate, BulkOrderOut

router = APIRouter(prefix="/api/bulk-orders", tags=["bulk-orders"])


@router.post("", response_model=BulkOrderOut, status_code=201)
def create_bulk_order(
    body: BulkOrderCreate,
    db: Session = Depends(get_db),
) -> BulkOrderOut:
    if not body.privacy_agreed:
        raise HTTPException(
            status_code=400, detail="개인정보 수집·이용에 동의해 주세요."
        )
    # Bots fill the hidden field; answer as if it worked and store nothing.
    if body.website.strip():
        return BulkOrderOut(id=0)

    row = BulkOrderRequest(
        name=body.name.strip(),
        company=body.company.strip(),
        phone=body.phone,
        email=str(body.email).strip(),
        product_numbers=body.product_numbers.strip() or None,
        quantity=body.quantity,
        message=body.message.strip(),
        desired_date=body.desired_date or None,
        payment_method=body.payment_method or None,
        cash_receipt=body.cash_receipt,
        tax_invoice=body.tax_invoice,
    )
    if not row.message:
        raise HTTPException(status_code=400, detail="문의 내용을 입력해 주세요.")
    db.add(row)
    db.commit()
    db.refresh(row)
    return BulkOrderOut(id=row.id)

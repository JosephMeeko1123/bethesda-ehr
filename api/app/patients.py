from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Patient
from app.schemas import Page, PatientRow

router = APIRouter(prefix="/patients", tags=["patients"])
DB = Annotated[Session, Depends(get_db)]


@router.get("", response_model=Page[PatientRow])
def list_patients(
    db: DB,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    query = select(Patient)
    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(
        query.order_by(Patient.last_name, Patient.first_name, Patient.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return Page(items=items, total=total, page=page, page_size=page_size)

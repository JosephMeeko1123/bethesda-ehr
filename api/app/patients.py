from datetime import date, datetime
from enum import StrEnum
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import Integer, String, and_, cast, false, func, or_, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Patient, Status
from app.schemas import Page, PatientIn, PatientOut, PatientRow

MAX_PAGE = 10_000
router = APIRouter(prefix="/patients", tags=["patients"])
DB = Annotated[Session, Depends(get_db)]


class Sort(StrEnum):
    NAME = "name"
    DOB = "dob"
    LAST_VISIT = "last_visit"
    STATUS = "status"


class Order(StrEnum):
    ASC = "asc"
    DESC = "desc"


SORT_COLUMNS = {
    Sort.NAME: (Patient.last_name, Patient.first_name),
    Sort.DOB: (Patient.dob,),
    Sort.LAST_VISIT: (Patient.last_visit,),
    Sort.STATUS: (Patient.status,),
}


DATE_FORMATS = ("%m/%d/%Y", "%Y-%m-%d", "%m-%d-%Y")


def parse_date(term: str) -> date | None:
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(term, fmt).date()
        except ValueError:
            pass
    return None


def contains(term: str) -> str:
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


DISPLAY_DATE = "Mon FMDD, YYYY"  # matches how the UI shows dates, e.g. "Jul 4, 1964"
SEARCHABLE = (
    Patient.first_name,
    Patient.last_name,
    func.to_char(Patient.dob, DISPLAY_DATE),
    func.to_char(Patient.last_visit, DISPLAY_DATE),
    cast(func.date_part("year", func.age(Patient.dob)), Integer).cast(String),
    cast(Patient.status, String),
)


def search_filter(term: str):
    """An exact date of birth, or every word matching something shown in the patient's row."""
    if dob := parse_date(term):
        return Patient.dob == dob
    words = term.replace(",", " ").split()
    if not words:
        return false()
    return and_(*(or_(*(col.ilike(contains(w), escape="\\") for col in SEARCHABLE)) for w in words))


def get_patient(patient_id: int, db: Session) -> Patient:
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Patient not found")
    return patient


@router.get("", response_model=Page[PatientRow])
def list_patients(
    db: DB,
    q: Annotated[str | None, Query(max_length=100)] = None,
    status_: Annotated[Status | None, Query(alias="status")] = None,
    sort: Sort = Sort.NAME,
    order: Order = Order.ASC,
    page: Annotated[int, Query(ge=1, le=MAX_PAGE)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    query = select(Patient)
    if q and (term := q.strip()):
        query = query.where(search_filter(term))
    if status_:
        query = query.where(Patient.status == status_)

    direction = "desc" if order == Order.DESC else "asc"
    ordering = [getattr(col, direction)().nulls_last() for col in SORT_COLUMNS[sort]]

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(
        query.order_by(*ordering, Patient.id).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/{patient_id}", response_model=PatientOut)
def read_patient(patient_id: int, db: DB):
    return get_patient(patient_id, db)


@router.post("", response_model=PatientOut, status_code=status.HTTP_201_CREATED)
def create_patient(body: PatientIn, db: DB):
    patient = Patient(**body.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


@router.put("/{patient_id}", response_model=PatientOut)
def update_patient(patient_id: int, body: PatientIn, db: DB):
    patient = get_patient(patient_id, db)
    for field, value in body.model_dump().items():
        setattr(patient, field, value)
    db.commit()
    db.refresh(patient)
    return patient


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient(patient_id: int, db: DB):
    db.delete(get_patient(patient_id, db))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

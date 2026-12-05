"""/patients routes: list (search, filter, sort, paging), read, create, update, archive, restore.

DELETE archives rather than erases, like notes: the chart is kept and can be restored.
"""

from datetime import UTC, datetime
from enum import StrEnum
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app import clinic
from app.db import get_db
from app.models import Patient, Status
from app.schemas import NoteOut, Page, PatientIn, PatientOut, PatientRow
from app.search import note_matches, search_filter

MAX_PAGE = 10_000
router = APIRouter(prefix="/patients", tags=["patients"])
DB = Annotated[Session, Depends(get_db)]


class Sort(StrEnum):
    NAME = "name"
    DOB = "dob"
    LAST_VISIT = "last_visit"
    STATUS = "status"


class Visit(StrEnum):
    OVERDUE = "overdue"  # seen before, but not within OVERDUE_AFTER
    NEW = "new"  # never seen here


class Order(StrEnum):
    ASC = "asc"
    DESC = "desc"


SORT_COLUMNS = {
    Sort.NAME: (Patient.last_name, Patient.first_name),
    Sort.DOB: (Patient.dob,),
    Sort.LAST_VISIT: (Patient.last_visit,),
    Sort.STATUS: (Patient.status,),
}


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
    archived: bool = False,
    visit: Visit | None = None,
):
    query = select(Patient).where(
        Patient.archived_at.is_not(None) if archived else Patient.archived_at.is_(None)
    )
    if q and (term := q.strip()):
        query = query.where(search_filter(term))
    if status_:
        query = query.where(Patient.status == status_)
    if visit == Visit.OVERDUE:
        query = query.where(Patient.last_visit <= clinic.today() - clinic.OVERDUE_AFTER)
    elif visit == Visit.NEW:
        query = query.where(Patient.last_visit.is_(None))

    # Missing values (a patient never seen) go last either way, after the real dates.
    direction = "desc" if order == Order.DESC else "asc"
    ordering = [getattr(col, direction)().nulls_last() for col in SORT_COLUMNS[sort]]

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    patients = db.scalars(
        query.order_by(*ordering, Patient.id).offset((page - 1) * page_size).limit(page_size)
    ).all()
    matches = note_matches(db, [p.id for p in patients], q) if q else {}
    items = [
        PatientRow.model_validate(p).model_copy(
            update={
                "note_match": NoteOut.model_validate(matches[p.id]) if p.id in matches else None
            }
        )
        for p in patients
    ]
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
def archive_patient(patient_id: int, db: DB):
    # One conditional UPDATE, so two concurrent requests can't both archive (or move the time).
    archived = db.scalar(
        update(Patient)
        .where(Patient.id == patient_id, Patient.archived_at.is_(None))
        .values(archived_at=datetime.now(UTC))
        .returning(Patient.id)
    )
    db.commit()
    if archived is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Patient not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{patient_id}/restore", response_model=PatientOut)
def restore_patient(patient_id: int, db: DB):
    patient = get_patient(patient_id, db)
    patient.archived_at = None
    db.commit()
    db.refresh(patient)
    return patient

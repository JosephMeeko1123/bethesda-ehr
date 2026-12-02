"""/patients/{id}/notes routes: list, add and archive a patient's chart notes.

DELETE archives rather than erases: the note disappears from the chart and from search,
but the record stays, as charting rules expect.
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Note
from app.patients import get_patient
from app.schemas import NoteIn, NoteOut

router = APIRouter(prefix="/patients/{patient_id}/notes", tags=["notes"])
DB = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[NoteOut])
def list_notes(patient_id: int, db: DB, include_archived: bool = False):
    get_patient(patient_id, db)
    query = select(Note).where(Note.patient_id == patient_id)
    if not include_archived:
        query = query.where(Note.archived_at.is_(None))
    return db.scalars(query.order_by(Note.taken_at.desc(), Note.id.desc())).all()


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def add_note(patient_id: int, body: NoteIn, db: DB):
    get_patient(patient_id, db)
    note = Note(patient_id=patient_id, **body.model_dump())
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def archive_note(patient_id: int, note_id: int, db: DB):
    note = db.scalar(
        select(Note).where(
            Note.id == note_id, Note.patient_id == patient_id, Note.archived_at.is_(None)
        )
    )
    if note is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Note not found")
    note.archived_at = datetime.now(UTC)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

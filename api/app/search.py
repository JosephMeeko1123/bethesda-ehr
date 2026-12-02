"""Patient search: each word must match a patient field (as displayed) or one of their notes."""

from datetime import date, datetime

from sqlalchemy import Integer, String, and_, cast, exists, false, func, or_, select
from sqlalchemy.orm import Session

from app.models import Note, Patient

DATE_FORMATS = ("%m/%d/%Y", "%Y-%m-%d", "%m-%d-%Y")
DISPLAY_DATE = "Mon FMDD, YYYY"  # how the UI shows dates, e.g. "Jul 4, 1964"
ROW_FIELDS = (
    Patient.first_name,
    Patient.last_name,
    func.to_char(Patient.dob, DISPLAY_DATE),
    func.to_char(Patient.last_visit, DISPLAY_DATE),
    cast(func.date_part("year", func.age(Patient.dob)), Integer).cast(String),
    cast(Patient.status, String),
    Patient.email,
    Patient.phone,
    func.regexp_replace(Patient.phone, "[^0-9]", "", "g"),
    Patient.address_line,
    Patient.city,
    Patient.state,
    Patient.postal_code,
    cast(Patient.blood_type, String),
    func.array_to_string(Patient.conditions, " "),
    func.array_to_string(Patient.allergies, " "),
)


def parse_date(term: str) -> date | None:
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(term, fmt).date()
        except ValueError:
            pass
    return None


def contains(column, word: str):
    escaped = word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return column.ilike(f"%{escaped}%", escape="\\")


def words_in(term: str) -> list[str]:
    return term.replace(",", " ").split()


def row_matches(word: str):
    # Sex must match the whole word: "male" is inside "female".
    return or_(
        *(contains(col, word) for col in ROW_FIELDS), cast(Patient.sex, String) == word.lower()
    )


def note_mentions(word: str):
    return exists().where(
        Note.patient_id == Patient.id, Note.archived_at.is_(None), contains(Note.body, word)
    )


def search_filter(term: str):
    if dob := parse_date(term):
        return Patient.dob == dob
    words = words_in(term)
    if not words:
        return false()
    return and_(*(or_(row_matches(w), note_mentions(w)) for w in words))


def note_matches(db: Session, patient_ids: list[int], term: str) -> dict[int, Note]:
    """For patients the row alone doesn't explain, return the note that explains them best:
    the one containing the most of the unexplained words, then the newest."""
    words = words_in(term)
    if not patient_ids or not words or parse_date(term.strip()):
        return {}
    explained_by_row = {
        w: set(db.scalars(select(Patient.id).where(Patient.id.in_(patient_ids), row_matches(w))))
        for w in words
    }
    missing = {pid: [w for w in words if pid not in explained_by_row[w]] for pid in patient_ids}
    candidates = db.scalars(
        select(Note)
        .where(
            Note.patient_id.in_([pid for pid, ws in missing.items() if ws]),
            Note.archived_at.is_(None),
            or_(*(contains(Note.body, w) for w in words)),
        )
        .order_by(Note.taken_at.desc(), Note.id.desc())
    )
    best: dict[int, tuple[int, Note]] = {}
    for note in candidates:
        body = note.body.lower()
        score = sum(w.lower() in body for w in missing[note.patient_id])
        if score and score > best.get(note.patient_id, (0, None))[0]:
            best[note.patient_id] = (score, note)
    return {pid: note for pid, (_, note) in best.items()}

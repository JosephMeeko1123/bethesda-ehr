"""The practice at a glance.

GET /dashboard: counts by status, the latest notes, active patients due for a visit (seen, but
not in 365 days or more), active patients never seen, and a profile of current (unarchived)
patients: ages, sex, blood types, most common allergies and conditions, and where they live.
GET /dashboard/briefing: a few sentences about the whole practice, written by Claude from those
aggregates only (no names or charts), or by a template.
"""

import json
import re
from collections import Counter
from datetime import date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy import String, case, cast, func, literal, select
from sqlalchemy.orm import Session

from app import ai, clinic, vocabulary
from app.db import get_db
from app.models import BloodType, Note, Patient, Sex, Status
from app.schemas import NoteOut

LIST_SIZE = 8  # enough rows for the largest card; smaller cards show fewer
DUE_AFTER = timedelta(days=365)
TOP = 6
# The briefing names a condition or allergy only if it is an approved clinical term (see
# app/vocabulary.py) and a town only if it is on the map; each must be shared by at least this many
# current patients. Free-text chart labels never leave the server.
MIN_SHARED = 5
MAPPED_TOWNS = {
    "Albany", "Brownsville", "Corvallis", "Cottage Grove", "Dallas", "Eugene", "Halsey",
    "Harrisburg", "Independence", "Jefferson", "Junction City", "Keizer", "Lebanon", "Monmouth",
    "Philomath", "Salem", "Scio", "Silverton", "Springfield", "Stayton", "Sweet Home", "Woodburn",
}  # fmt: skip
AGE_BANDS = [
    (0, 17, "0–17"),
    (18, 34, "18–34"),
    (35, 49, "35–49"),
    (50, 64, "50–64"),
    (65, 79, "65–79"),
    (80, 200, "80+"),
]
BRIEFING = """You write a short briefing about a medical practice for its staff, from the
aggregate numbers in the user message (no individual patients). Two to four plain sentences:
who the practice serves, the most common conditions and allergies, and what needs attention
(patients due for a visit, recent note activity). Use the numbers given; don't invent or advise.
Uncommon or unlisted conditions, allergies and towns are left out on purpose; don't speculate.
If an allergy or condition name looks like placeholder or test text, call it an entry to verify.
One paragraph, plain text, no markdown, ending with a period."""
BRIEF_SHAPE = re.compile(r"[^\n]{40,900}[.!?]")
router = APIRouter(prefix="/dashboard", tags=["dashboard"])
DB = Annotated[Session, Depends(get_db)]


class PatientBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    sex: Sex | None
    status: Status
    last_visit: date | None


class RecentNote(BaseModel):
    note: NoteOut
    patient: PatientBrief


class Tally(BaseModel):
    label: str
    count: int


class Place(BaseModel):
    city: str
    state: str | None
    count: int


class Profile(BaseModel):
    """Current (unarchived) patients only."""

    total: int
    ages: list[Tally]  # fixed bands, youngest first
    sexes: list[Tally]  # Female, Male, Not recorded
    blood_types: list[Tally]  # every type plus Unknown
    allergies: list[Tally]  # most common first (top 6), case-insensitive
    conditions: list[Tally]
    places: list[Place]  # by city, most patients first; no city is left out


class Briefing(BaseModel):
    text: str
    source: Literal["ai", "template"]
    model: str | None
    fallback_reason: Literal["no_key", "unavailable", "incomplete"] | None


class Dashboard(BaseModel):
    counts: dict[str, int]  # active, inactive, deceased (unarchived) and archived
    recent_notes: list[RecentNote]
    due_count: int
    due: list[PatientBrief]  # seen before, longest since a visit first
    new_count: int
    new: list[PatientBrief]  # active patients never seen here, newest record first
    profile: Profile
    generated_at: datetime


@router.get("", response_model=Dashboard)
def dashboard(db: DB):
    current = Patient.archived_at.is_(None)
    # One statement, so every count comes from the same snapshot.
    bucket = case(
        (Patient.archived_at.is_not(None), literal("archived")), else_=cast(Patient.status, String)
    )
    rows = dict(db.execute(select(bucket, func.count()).group_by(bucket)).all())
    counts = {key: rows.get(key, 0) for key in [*(s.value for s in Status), "archived"]}

    recent = db.execute(
        select(Note, Patient)
        .join(Patient, Note.patient_id == Patient.id)
        .where(Note.archived_at.is_(None), current)
        .order_by(Note.taken_at.desc(), Note.id.desc())
        .limit(LIST_SIZE)
    ).all()

    due_filter = (
        current,
        Patient.status == Status.ACTIVE,
        Patient.last_visit <= clinic.today() - DUE_AFTER,
    )
    due = db.scalars(
        select(Patient)
        .where(*due_filter)
        # Same order as the patient list sorted by Last visit ↑, so "View all" continues it.
        .order_by(Patient.last_visit.asc(), Patient.id)
        .limit(LIST_SIZE)
    ).all()
    new_filter = (current, Patient.status == Status.ACTIVE, Patient.last_visit.is_(None))
    new = db.scalars(
        select(Patient)
        .where(*new_filter)
        .order_by(Patient.created_at.desc(), Patient.id.desc())
        .limit(LIST_SIZE)
    ).all()

    return Dashboard(
        counts=counts,
        recent_notes=[RecentNote(note=n, patient=p) for n, p in recent],
        due_count=db.scalar(select(func.count()).select_from(Patient).where(*due_filter)),
        due=due,
        new_count=db.scalar(select(func.count()).select_from(Patient).where(*new_filter)),
        new=new,
        profile=profile(db),
        generated_at=datetime.now(clinic.CLINIC_TZ),
    )


def common(lists: list[list[str]]) -> list[Tally]:
    """Most common items across patients, matched case-insensitively, shown as most often typed."""
    counts, spellings = Counter(), {}
    for items in lists:
        for item in {i.strip().lower(): i.strip() for i in items}.items():
            counts[item[0]] += 1
            spellings.setdefault(item[0], Counter())[item[1]] += 1
    return [
        Tally(label=spellings[key].most_common(1)[0][0], count=n)
        for key, n in counts.most_common(TOP)
    ]


def profile(db: Session) -> Profile:
    """One read of current patients, aggregated here so every number comes from one snapshot."""
    rows = db.execute(
        select(
            Patient.dob,
            Patient.sex,
            Patient.blood_type,
            Patient.allergies,
            Patient.conditions,
            Patient.city,
            Patient.state,
        ).where(Patient.archived_at.is_(None))
    ).all()
    today = clinic.today()
    years = [
        today.year - r.dob.year - ((today.month, today.day) < (r.dob.month, r.dob.day))
        for r in rows
    ]
    sexes = Counter(r.sex for r in rows)
    bloods = Counter(r.blood_type for r in rows)
    places = Counter((r.city, r.state) for r in rows if r.city)
    return Profile(
        total=len(rows),
        ages=[
            Tally(label=label, count=sum(lo <= y <= hi for y in years))
            for lo, hi, label in AGE_BANDS
        ],
        sexes=[
            Tally(label="Female", count=sexes[Sex.FEMALE]),
            Tally(label="Male", count=sexes[Sex.MALE]),
            Tally(label="Not recorded", count=sexes[None]),
        ],
        blood_types=[Tally(label=b.value, count=bloods[b]) for b in BloodType]
        + [Tally(label="Unknown", count=bloods[None])],
        allergies=common([r.allergies for r in rows]),
        conditions=common([r.conditions for r in rows]),
        places=[Place(city=c, state=s, count=n) for (c, s), n in places.most_common()],
    )


def top(tallies: list[Tally]) -> str:
    return ", ".join(f"{t.label} ({t.count})" for t in tallies[:3]) or "none recorded"


def shared(tallies: list[Tally], terms: set[str]) -> list[dict]:
    """Approved terms common enough to describe the practice, not a person."""
    return [
        {"label": t.label.strip(), "count": t.count}
        for t in tallies
        if t.count >= MIN_SHARED and vocabulary.approved(t.label, terms)
    ]


def patients(n: int) -> str:
    return f"{n} active patient has" if n == 1 else f"{n} active patients have"


def briefing_template(d: Dashboard) -> str:
    p = d.profile
    if not p.total:
        return "The practice has no current patients yet. Add a patient to see a briefing here."
    biggest = max(p.ages, key=lambda t: t.count)
    return (
        f"The practice has {p.total} current patients ({d.counts['active']} active), "
        f"most often aged {biggest.label}. "
        f"The most common conditions are {top(p.conditions)}; "
        f"the most common allergies are {top(p.allergies)}. "
        f"{patients(d.due_count)} not had a visit in a year or more, "
        f"and {patients(d.new_count)} not been seen yet."
    )


@router.get("/briefing", response_model=Briefing)
def briefing(db: DB):
    d = dashboard(db)
    month_ago = clinic.today() - timedelta(days=30)
    since = datetime.combine(month_ago, datetime.min.time(), clinic.CLINIC_TZ)
    notes_30d = db.scalar(
        select(func.count())
        .select_from(Note)
        .join(Patient, Note.patient_id == Patient.id)
        .where(Note.archived_at.is_(None), Patient.archived_at.is_(None), Note.taken_at >= since)
    )
    facts = {
        "today": clinic.today().isoformat(),
        "counts_by_status": d.counts,
        "current_patients": d.profile.total,
        **d.profile.model_dump(include={"ages", "sexes", "blood_types"}),
        "most_common_conditions": shared(d.profile.conditions, vocabulary.CONDITIONS),
        "most_common_allergies": shared(d.profile.allergies, vocabulary.ALLERGIES),
        "towns": shared(
            [Tally(label=p.city, count=p.count) for p in d.profile.places if p.state == "OR"],
            MAPPED_TOWNS,
        ),
        "active_patients_due_for_a_visit": d.due_count,
        "active_patients_never_seen": d.new_count,
        "notes_in_last_30_days": notes_30d,
    }
    text, reason = ai.ask(BRIEFING, json.dumps(facts, ensure_ascii=False), BRIEF_SHAPE, 400)
    return Briefing(
        text=text or briefing_template(d),
        source="ai" if text else "template",
        model=ai.MODEL if text else None,
        fallback_reason=reason,
    )

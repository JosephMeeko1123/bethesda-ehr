"""Pydantic request and response shapes. Validation rules for patient input live here."""

from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    ValidationInfo,
    field_validator,
    model_validator,
)

from app.models import BloodType, Sex, Status

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Address = Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)]
City = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[\d\s()+.-]{7,20}$")]
State = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z]{2}$")
]
PostalCode = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\d{5}(-\d{4})?$")]
Item = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]

OPTIONAL_TEXT = ("email", "phone", "address_line", "city", "state", "postal_code")


class PatientIn(BaseModel):
    first_name: Name
    last_name: Name
    dob: date
    sex: Sex = Sex.UNKNOWN
    email: EmailStr | None = None
    phone: Phone | None = None
    address_line: Address | None = None
    city: City | None = None
    state: State | None = None
    postal_code: PostalCode | None = None
    blood_type: BloodType | None = None
    status: Status = Status.ACTIVE
    allergies: list[Item] = Field(default_factory=list, max_length=50)
    conditions: list[Item] = Field(default_factory=list, max_length=50)
    last_visit: date | None = None

    @model_validator(mode="before")
    @classmethod
    def drop_blanks(cls, data: Any) -> Any:
        if isinstance(data, dict):
            for key in OPTIONAL_TEXT:
                if isinstance(data.get(key), str) and not data[key].strip():
                    data[key] = None
            for key in ("allergies", "conditions"):
                if isinstance(data.get(key), list):
                    data[key] = [v for v in data[key] if not isinstance(v, str) or v.strip()]
        return data

    @field_validator("dob")
    @classmethod
    def plausible_dob(cls, value: date) -> date:
        today = date.today()
        if value > today:
            raise ValueError("Date of birth can't be in the future")
        if value.year < today.year - 130:
            raise ValueError("Date of birth is more than 130 years ago")
        return value

    @field_validator("last_visit")
    @classmethod
    def plausible_last_visit(cls, value: date | None, info: ValidationInfo) -> date | None:
        if value and value > date.today():
            raise ValueError("Last visit can't be in the future")
        if value and (dob := info.data.get("dob")) and value < dob:
            raise ValueError("Last visit can't be before the date of birth")
        return value

    @field_validator("phone")
    @classmethod
    def phone_has_digits(cls, value: str | None) -> str | None:
        if value and not 7 <= sum(c.isdigit() for c in value) <= 15:
            raise ValueError("Phone number needs 7 to 15 digits")
        return value

    @field_validator("allergies", "conditions")
    @classmethod
    def unique(cls, values: list[str]) -> list[str]:
        return list(dict.fromkeys(values))


class NoteIn(BaseModel):
    taken_at: AwareDatetime | None = Field(default=None, validate_default=True)
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]

    @field_validator("taken_at")
    @classmethod
    def not_in_future(cls, value: datetime | None) -> datetime:
        now = datetime.now(UTC)
        if value is None:
            return now
        if value > now + timedelta(minutes=5):
            raise ValueError("Note time can't be in the future")
        return value


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    taken_at: datetime
    body: str
    created_at: datetime
    archived_at: datetime | None


class PatientOut(PatientIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str | None
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class PatientRow(PatientOut):
    """A list row: the full patient (so the UI can explain any match) plus the explaining note."""

    note_match: NoteOut | None = None


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int

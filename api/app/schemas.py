"""Pydantic request and response shapes. Validation rules for patient input live here."""

import re
import unicodedata
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Any

from pydantic import (
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    ValidationInfo,
    field_validator,
    model_validator,
)

from app import clinic
from app.models import BloodType, Sex, Status

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Address = Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)]
City = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=32)]
State = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True)]
ZIP = r"^[0-9]{5}(-[0-9]{4})?$"
PostalCode = Annotated[str, StringConstraints(strip_whitespace=True, pattern=ZIP)]
Item = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


def iso_date(value: Any) -> Any:
    """Accept "YYYY-MM-DD" only, so 03/04/1951 or a timestamp can't be read the wrong way."""
    if isinstance(value, date) or (
        isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value)
    ):
        return value
    raise ValueError("Use the format YYYY-MM-DD")


IsoDate = Annotated[date, BeforeValidator(iso_date)]

OPTIONAL_TEXT = ("email", "phone", "address_line", "city", "state", "postal_code")

US_STATES = set(
    """AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV
    NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY AS GU MP PR VI""".split()
)
# Words of letters in any script (with their combining marks) joined by a space, hyphen,
# apostrophe or period: "O'Brien", "Mary-Kate", "St. John", "José", "अनिता". No digits or symbols.
WORDS = re.compile(r"L[LM]*(?:(?:[ '’-]|\. ?)L[LM]*)*\.?")


def is_words(value: str) -> bool:
    """WORDS over each character's Unicode category (L letter, M mark), like the UI's \\p{L}."""
    shape = "".join(c if c in " '’-." else unicodedata.category(c)[0] for c in value)
    return bool(WORDS.fullmatch(shape))


class PatientIn(BaseModel):
    first_name: Name
    last_name: Name
    dob: IsoDate
    sex: Sex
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
    last_visit: IsoDate | None = None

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

    @field_validator("first_name", "last_name", "city")
    @classmethod
    def letters_only(cls, value: str | None) -> str | None:
        value = value and re.sub(r"\s+", " ", value)
        if value and not is_words(value):
            raise ValueError("Use letters, spaces, hyphens, apostrophes or periods")
        return value

    @field_validator("state")
    @classmethod
    def us_state(cls, value: str | None) -> str | None:
        if value and value not in US_STATES:
            raise ValueError("Use a US state code, like OR")
        return value

    @field_validator("dob")
    @classmethod
    def plausible_dob(cls, value: date) -> date:
        today = clinic.today()
        if value > today:
            raise ValueError("Date of birth can't be in the future")
        try:
            oldest = today.replace(year=today.year - 130)
        except ValueError:  # Feb 29
            oldest = today.replace(year=today.year - 130, day=28)
        if value < oldest:
            raise ValueError("Date of birth is more than 130 years ago")
        return value

    @field_validator("last_visit")
    @classmethod
    def plausible_last_visit(cls, value: date | None, info: ValidationInfo) -> date | None:
        if value and value > clinic.today():
            raise ValueError("Last visit can't be in the future")
        if value and (dob := info.data.get("dob")) and value < dob:
            raise ValueError("Last visit can't be before the date of birth")
        return value

    @field_validator("phone")
    @classmethod
    def us_phone(cls, value: str | None) -> str | None:
        """Ten digits (an optional leading 1), formatted as (541) 555-0142."""
        if value is None:
            return None
        digits = re.sub(r"[^0-9]", "", value)
        if not re.fullmatch(r"[0-9 ().+-]+", value) or not re.fullmatch(r"1?[2-9][0-9]{9}", digits):
            raise ValueError("Enter a 10-digit US phone number")
        digits = digits[-10:]
        return f"({digits[:3]}) {digits[3:6]}-{digits[6:]}"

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


class PatientOut(BaseModel):
    """What's stored, returned as is: input rules apply on write, not to rows already saved."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    dob: date
    sex: Sex | None
    email: str | None
    phone: str | None
    address_line: str | None
    city: str | None
    state: str | None
    postal_code: str | None
    blood_type: BloodType | None
    status: Status
    allergies: list[str]
    conditions: list[str]
    last_visit: date | None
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

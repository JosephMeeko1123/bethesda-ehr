from datetime import date

from pydantic import BaseModel, ConfigDict

from app.models import Status


class PatientRow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    dob: date
    last_visit: date | None
    status: Status


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int

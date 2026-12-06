from typing import Optional
from datetime import date
from pydantic import BaseModel, Field, field_validator

from schemas._common import INPUT_CONFIG, ORM_CONFIG


def _empty_date_to_none(value):
    # An empty <input type="date"> arrives as "" — we treat it as "no date".
    if isinstance(value, str) and not value.strip():
        return None
    return value


class ChecklistItemCreate(BaseModel):
    model_config = INPUT_CONFIG

    description: str = Field(min_length=1)
    due_date: Optional[date] = None
    position: Optional[int] = Field(default=None, ge=0)  # if None, the service computes the next one

    normalize_due_date = field_validator("due_date", mode="before")(_empty_date_to_none)


class ChecklistItemResponse(BaseModel):
    model_config = ORM_CONFIG

    id: int
    description: str
    due_date: Optional[date] = None
    is_done: bool
    position: int


class ChecklistItemUpdate(BaseModel):
    model_config = INPUT_CONFIG

    id: Optional[int] = None
    # None/omitted = keeps the current description; empty or whitespace-only string = 422.
    description: Optional[str] = Field(default=None, min_length=1)
    due_date: Optional[date] = None
    is_done: Optional[bool] = None
    position: Optional[int] = Field(default=None, ge=0)

    normalize_due_date = field_validator("due_date", mode="before")(_empty_date_to_none)

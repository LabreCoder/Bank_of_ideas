from typing import List, Optional
from datetime import date, datetime
from enum import Enum
from pydantic import BaseModel, field_validator, model_validator
from i18n import tr
from schemas._common import ORM_CONFIG, reject_null
from schemas.category import CategoryResponse
from schemas.owner import OwnerResponse
from schemas.checklist import (
    ChecklistItemCreate,
    ChecklistItemResponse,
    ChecklistItemUpdate,
    _empty_date_to_none,
)


def _check_date_order(model):
    # When both dates come in the payload. On update, the comparison with the value
    # already stored (when only one comes) is done in planning_service.update_planning.
    if model.start_date and model.due_date and model.due_date < model.start_date:
        raise ValueError(tr("due_date cannot be earlier than start_date"))
    return model


class PlanningStatus(str, Enum):
    not_started = "Not Started"
    under_review = "Under Review"
    started = "Started"
    in_development = "In Development"
    completed = "Completed"
    cancelled = "Cancelled"

TERMINAL_PLANNING_STATUSES = {PlanningStatus.completed, PlanningStatus.cancelled}


class PlanningCreate(BaseModel):
    idea_id: int
    details: Optional[str] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    status: PlanningStatus = PlanningStatus.not_started
    checklist_items: List[ChecklistItemCreate] = []

    normalize_dates = field_validator("start_date", "due_date", mode="before")(_empty_date_to_none)
    _date_order = model_validator(mode="after")(_check_date_order)


class PlanningUpdate(BaseModel):
    details: Optional[str] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    status: Optional[PlanningStatus] = None
    checklist_items: Optional[List[ChecklistItemUpdate]] = None

    normalize_dates = field_validator("start_date", "due_date", mode="before")(_empty_date_to_none)
    # status is NOT NULL in the database: explicit null -> 422 (omitting keeps the current one).
    _status_not_null = field_validator("status")(reject_null)
    _date_order = model_validator(mode="after")(_check_date_order)


class PlanningIdeaSummary(BaseModel):
    id: int
    name: str
    # Shown as a faded guide in the planning's empty details field (user request of 2026-12-30).
    description: Optional[str] = None
    category: Optional[CategoryResponse] = None
    owner: Optional[OwnerResponse] = None
    is_active: bool = True

    model_config = ORM_CONFIG


class PlanningResponse(BaseModel):
    id: int
    idea: PlanningIdeaSummary
    details: Optional[str] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    status: str
    created_at: datetime
    checklist_items: List[ChecklistItemResponse] = []

    model_config = ORM_CONFIG

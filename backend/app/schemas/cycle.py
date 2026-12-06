from typing import List, Optional
from datetime import date, datetime
from enum import Enum
from pydantic import BaseModel, Field, field_validator
from schemas._common import INPUT_CONFIG, ORM_CONFIG, reject_null
from schemas.planning import PlanningResponse


class CycleCreate(BaseModel):
    model_config = INPUT_CONFIG

    name: str = Field(min_length=1, max_length=255)  # VARCHAR(255) in the database
    description: Optional[str] = None
    start_date: date
    due_date: Optional[date] = None


class CycleUpdate(BaseModel):
    model_config = INPUT_CONFIG

    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    start_date: Optional[date] = None
    # D09: due_date can also come here, to save everything at once (atomic).
    # Explicit null clears the end date; omitting it keeps the current one.
    due_date: Optional[date] = None

    # Login (1B): only an admin changes the owner ("Cycle owner"); null = "Unassigned".
    owner_user_id: Optional[int] = None

    # name and start_date are NOT NULL in the database: explicit null -> 422.
    _not_null = field_validator("name", "start_date")(reject_null)


class CycleDueDateUpdate(BaseModel):
    due_date: Optional[date] = None


class CyclePlanningBind(BaseModel):
    planning_id: int
    confirm_candidate_due_date: bool = False


class DateCandidateOrigin(str, Enum):
    planning = "planning"
    checklist = "checklist"
    cycle = "cycle"


class PlanningDateValidationResult(BaseModel):
    planning_id: int
    idea_name: str
    candidate_due_date: Optional[date]
    origin: Optional[DateCandidateOrigin]
    is_valid: bool
    requires_confirmation: bool
    message: str


class CycleResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    start_date: date
    due_date: Optional[date] = None
    # Derived, never stored — same philosophy as Idea.execution_status.
    # One of: "Waiting Start", "In Progress", "Finished".
    status: str
    # D09: the end date has passed and the cycle is not "Finished". Derived.
    is_overdue: bool = False
    # Also derived. progress_percentage = completed / (total - cancelled),
    # in % (0-100). When the denominator is 0 (no planning yet, or
    # every linked one was cancelled), the value is 0.0 — those cases
    # always fall into status "Waiting Start" or remain without any
    # active planning, so 0% is a correct reading, not a placeholder.
    completed_plannings: int
    total_plannings: int
    progress_percentage: float
    created_at: datetime
    plannings: List[PlanningResponse] = []
    # Login (1B, UC-19). The numbers above (status, progress, totals) count only the
    # plannings the requester can see; the others show up only as a count.
    owner_user_id: Optional[int] = None
    owner_name: Optional[str] = None  # None = "Unassigned"
    can_edit: bool = True  # False = someone else's cycle with a planning of mine (read-only)
    hidden_plannings: int = 0  # "{n} planning(s) you can't see"

    model_config = ORM_CONFIG


class AssignUnownedResult(BaseModel):
    assigned: int
    still_unassigned: int
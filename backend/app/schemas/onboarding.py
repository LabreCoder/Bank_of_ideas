"""Schemas do tour de boas-vindas (docs/onboarding/PLANO_TOUR.md, v1)."""
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict

StepState = Literal["done", "skipped", "todo", "blocked", "not_applicable"]
StepMark = Literal["done", "skipped", "todo"]


class OnboardingStep(BaseModel):
    id: str
    kind: Literal["do", "read", "confirm"]
    state: StepState
    reason: Optional[str] = None


class OnboardingResponse(BaseModel):
    status: Literal["new", "running", "paused", "completed"]
    welcome_seen: bool
    checklist_hidden: bool
    role: Literal["admin", "member"]
    steps: List[OnboardingStep]
    done: int
    resolved: int
    total: int
    all_resolved: bool
    facts: Dict[str, bool]


class OnboardingUpdate(BaseModel):
    """Só os campos que mudam; "todo" desfaz a marca de um passo."""
    model_config = ConfigDict(extra="forbid")

    status: Optional[Literal["running", "paused", "completed"]] = None
    welcome_seen: Optional[bool] = None
    checklist_hidden: Optional[bool] = None
    steps: Optional[Dict[str, StepMark]] = None
    restart: bool = False

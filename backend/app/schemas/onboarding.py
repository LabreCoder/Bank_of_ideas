"""Schemas for the guided tours.

docs/tours-and-help/04-plan-and-execution.md §9 and 05-upgrade-analysis-plan-and-execution.md Part 2.
The catalog (which tours and steps exist) lives in the frontend (decision U-1): here the ids
are only checked for their format, so a bad value gives 422 instead of a database error.
"""
from typing import Dict, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

# Tour id: lowercase letters, digits and hyphens ("platform", "ideas"); fits String(16).
TOUR_ID = r"^[a-z][a-z0-9-]{0,15}$"
# Step id: one capital letter, a hyphen and two digits ("P-01", "I-07"); fits String(8).
STEP_ID = r"^[A-Z]-[0-9]{2}$"

Mode = Literal["read", "practice"]


class OnboardingResponse(BaseModel):
    role: Literal["admin", "member"]
    welcome_seen: bool
    active: bool
    # Current tour and step (or where the person stopped); null = none in progress.
    current_tour: Optional[str] = None
    current_step: Optional[str] = None
    # "read" (press Next) or "practice" (learn by doing).
    mode: Mode
    # Tours completed, with the version completed: {"ideas": 2}.
    completed: Dict[str, int]


class OnboardingUpdate(BaseModel):
    """Only the fields sent change. current_tour/current_step: null clears them."""
    model_config = ConfigDict(extra="forbid")

    welcome_seen: Optional[bool] = None
    active: Optional[bool] = None
    current_tour: Optional[str] = Field(default=None, pattern=TOUR_ID)
    current_step: Optional[str] = Field(default=None, pattern=STEP_ID)
    mode: Optional[Mode] = None


class TourCompletion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tour: str = Field(pattern=TOUR_ID)
    version: int = Field(ge=1, le=10_000)

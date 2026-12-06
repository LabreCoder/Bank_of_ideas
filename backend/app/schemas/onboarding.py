"""Schemas for the welcome tour (docs/tours-and-help/04-plan-and-execution.md §9)."""
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict


class OnboardingResponse(BaseModel):
    role: Literal["admin", "member"]
    welcome_seen: bool
    active: bool
    # Current tour and step (or where the person stopped); null = none in progress.
    current_tour: Optional[str] = None
    current_step: Optional[str] = None
    # Steps of each tour for the account's role (the frontend has the texts).
    tours: Dict[str, List[str]]


class OnboardingUpdate(BaseModel):
    """Only the fields sent change. current_tour/current_step: null clears them."""
    model_config = ConfigDict(extra="forbid")

    welcome_seen: Optional[bool] = None
    active: Optional[bool] = None
    current_tour: Optional[str] = None
    current_step: Optional[str] = None

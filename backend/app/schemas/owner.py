from typing import Optional
from pydantic import BaseModel, Field, field_validator

from schemas._common import INPUT_CONFIG, ORM_CONFIG, reject_null


class OwnerCreate(BaseModel):
    model_config = INPUT_CONFIG

    name: str = Field(min_length=1)


class OwnerResponse(BaseModel):
    # Allows building this schema directly from an ORM object
    # (idea.owner) instead of requiring a dict.
    model_config = ORM_CONFIG

    id: int
    name: str


class OwnerUpdate(BaseModel):
    model_config = INPUT_CONFIG

    name: Optional[str] = Field(default=None, min_length=1)

    _not_null = field_validator("name")(reject_null)


class OwnerListItem(OwnerResponse):
    """Lista de owners (GET /owner/). Login (1B, UC-18/UC-21): diz se o owner tem
    conta e quantas ideias tem; o e-mail da conta só vai para admin."""
    has_account: bool = False
    account_active: Optional[bool] = None  # None = sem conta; False = conta desativada
    account_email: Optional[str] = None  # só para admin
    idea_count: int = 0

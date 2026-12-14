from typing import Optional
from pydantic import BaseModel, Field, field_validator

from schemas._common import INPUT_CONFIG, ORM_CONFIG, reject_null


# Chosen color: "#RRGGBB".
COLOR_PATTERN = r"^#[0-9a-fA-F]{6}$"

# Used when the user creates a new category on the fly from the Ideas screen.
# description is VARCHAR(200) in the DB: validate here (422) instead of a 500.
class CategoryCreate(BaseModel):
    model_config = INPUT_CONFIG

    name: str = Field(min_length=1)
    description: Optional[str] = Field(default=None, max_length=200)
    color: Optional[str] = Field(default=None, pattern=COLOR_PATTERN)


# Fields the client can send when editing an existing category.
# Everything optional, same pattern as IdeaUpdate — lets a PUT/PATCH
# update just one field without needing to resend the whole object.
class CategoryUpdate(BaseModel):
    model_config = INPUT_CONFIG

    name: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = Field(default=None, max_length=200)
    # null clears the chosen color (goes back to the automatic one).
    color: Optional[str] = Field(default=None, pattern=COLOR_PATTERN)

    _not_null = field_validator("name")(reject_null)


class CategoryResponse(BaseModel):
    model_config = ORM_CONFIG

    name: str
    description: Optional[str] = None
    color: Optional[str] = None
    id: int


class CategoryListItem(CategoryResponse):
    """Category list (GET /category/). UX review (UX-19): how many ideas use the category, so
    Settings can disable "Delete" up front with the reason. Admins only (as the owners' count):
    None for members."""
    idea_count: Optional[int] = None

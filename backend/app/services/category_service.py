from typing import List
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from i18n import tr
from sqlalchemy import func

from models.category import Category
from models.idea import Idea
from schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse, CategoryListItem


def list_categories(db: Session, include_counts: bool = False) -> List[CategoryListItem]:
    categories = db.query(Category).order_by(Category.id).all()
    # Count only for admins (they are the only ones who can delete), as in list_owners.
    counts = (
        dict(db.query(Idea.category_id, func.count(Idea.id)).group_by(Idea.category_id).all())
        if include_counts
        else {}
    )
    return [
        CategoryListItem(
            **CategoryResponse.model_validate(c).model_dump(),
            idea_count=counts.get(c.id, 0) if include_counts else None,
        )
        for c in categories
    ]


def get_category(db: Session, category_id: int) -> CategoryResponse:
    category = db.query(Category).filter(Category.id == category_id).first()
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=tr("Category not found")
        )
    return CategoryResponse.model_validate(category)


def create_category(db: Session, payload: CategoryCreate) -> CategoryResponse:
    category = Category(name=payload.name, description=payload.description, color=payload.color)
    db.add(category)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=tr("Could not create category"),
        ) from e
    db.refresh(category)
    return CategoryResponse.model_validate(category)


def update_category(
    db: Session, category_id: int, payload: CategoryUpdate
) -> CategoryResponse:
    category = db.query(Category).filter(Category.id == category_id).first()
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=tr("Category not found")
        )

    # exclude_unset=True: only fields the client actually sent get overwritten,
    # same pattern used in idea_services.update_idea.
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(category, field, value)

    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=tr("Could not update category"),
        ) from e
    db.refresh(category)
    return CategoryResponse.model_validate(category)


def delete_category(db: Session, category_id: int) -> None:
    category = db.query(Category).filter(Category.id == category_id).first()
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=tr("Category not found")
        )
    try:
        db.delete(category)
        db.commit()
    except IntegrityError as e:
        db.rollback()
        # Happens if some idea still points at this category via FK.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=tr("Cannot delete category: it is still linked to one or more ideas"),
        ) from e
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from i18n import tr
from models.planning import Planning, PlanningChecklistItem
from schemas.planning import PlanningResponse
from services.planning_service import _get_or_404, _serialize
from schemas.checklist import ChecklistItemUpdate
from datetime import date
from models.user import AppUser

def _ordered_items(planning: Planning) -> List[PlanningChecklistItem]:
    return sorted(planning.checklist_items, key=lambda i: (i.position, i.id or 0))


def _renumber(items: List[PlanningChecklistItem]) -> None:
    # Positions always sequential (0..n-1): avoids duplicates after deletions.
    for index, item in enumerate(items):
        item.position = index


def add_checklist_item(
    db: Session,
    user: AppUser,
    planning_id: int,
    description: str,
    due_date: Optional[date] = None,
    position: Optional[int] = None,
) -> PlanningResponse:
    """
    Without `position`: the item goes to the end. With `position`: it is inserted at that
    index (clamped to 0..n) and the others are shifted.
    """
    planning = _get_or_404(db, planning_id, user)
    items = _ordered_items(planning)
    index = len(items) if position is None else max(0, min(position, len(items)))

    item = PlanningChecklistItem(description=description, due_date=due_date)
    items.insert(index, item)
    _renumber(items)
    planning.checklist_items.append(item)

    db.commit()
    db.refresh(planning)
    return _serialize(planning)


def toggle_checklist_item(
    db: Session, user: AppUser, planning_id: int, item_id: int
) -> PlanningResponse:
    _get_or_404(db, planning_id, user)  # checklist follows the planning's visibility
    item = (
        db.query(PlanningChecklistItem)
        .filter(
            PlanningChecklistItem.id == item_id,
            PlanningChecklistItem.planning_id == planning_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail=tr("Checklist item not found"))
    item.is_done = not item.is_done
    db.commit()
    planning = _get_or_404(db, planning_id, user)
    return _serialize(planning)


def update_checklist_item(
    db: Session, user: AppUser, planning_id: int, item_id: int, payload: ChecklistItemUpdate
) -> PlanningResponse:
    planning = _get_or_404(db, planning_id, user)
    item = (
        db.query(PlanningChecklistItem)
        .filter(
            PlanningChecklistItem.id == item_id,
            PlanningChecklistItem.planning_id == planning_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail=tr("Checklist item not found"))

    if payload.description is not None:
        item.description = payload.description

    if "due_date" in payload.model_fields_set:
        item.due_date = payload.due_date
    if payload.is_done is not None:
        item.is_done = payload.is_done

    if payload.position is not None:
        # Move = take it out of the list and insert it at the new index (clamped to 0..n),
        # renumbering all of them, as in add_checklist_item. It used to store the raw
        # position and leave two equal positions.
        items = [i for i in _ordered_items(planning) if i.id != item.id]
        items.insert(max(0, min(payload.position, len(items))), item)
        _renumber(items)

    db.commit()
    return _serialize(planning)


def delete_checklist_item(db: Session, user: AppUser, planning_id: int, item_id: int) -> PlanningResponse:
    _get_or_404(db, planning_id, user)  # checklist follows the planning's visibility
    item = (
        db.query(PlanningChecklistItem)
        .filter(
            PlanningChecklistItem.id == item_id,
            PlanningChecklistItem.planning_id == planning_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail=tr("Checklist item not found"))
    planning = _get_or_404(db, planning_id, user)
    remaining = [i for i in _ordered_items(planning) if i.id != item.id]
    planning.checklist_items.remove(item)  # delete-orphan deletes the row
    _renumber(remaining)
    db.commit()
    planning = _get_or_404(db, planning_id, user)
    return _serialize(planning)
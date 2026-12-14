"""Trash: deleted plannings and cycles kept 30 days (UX review Phase 3,
docs/ux-review/01-analysis-plan-and-execution.md).

- snapshot_planning / snapshot_cycle: called by the delete services right before db.delete(); they
  add a TrashItem with what is needed to re-create the rows. Same transaction as the delete.
- list_items: what the person deleted (admins: everything), newest first. Purges expired items.
- restore: re-creates the planning or cycle from the snapshot, reusing its old id when free.
  A planning comes back only if its idea still exists and has no other planning (one per idea);
  its cycle links come back when the cycle still exists and its dates fit. A cycle comes back with
  the plannings that still exist, fit its dates and are visible to its owner (the bind rule, UC-19).
  What could not be re-linked is listed in the answer ("skipped"), never silently dropped.
- delete_forever: removes the item for good.
"""
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from i18n import tr
from models.cycle import Cycle
from models.checklist import PlanningChecklistItem
from models.idea import Idea
from models.planning import Planning
from models.trash import TrashItem
from models.user import AppUser
from services import visibility as vis

RETENTION_DAYS = 30


def _iso(value) -> Optional[str]:
    return value.isoformat() if value is not None else None


def _date(value: Optional[str]) -> Optional[date]:
    return date.fromisoformat(value) if value else None


def _fits(due: Optional[date], cycle: Cycle) -> bool:
    """A planning fits a cycle when it has no due date or the due date is inside the cycle."""
    if due is None:
        return True
    return cycle.start_date <= due and (cycle.due_date is None or due <= cycle.due_date)


# ------------------------------------------------------------------ snapshots


def snapshot_planning(db: Session, user: AppUser, planning: Planning) -> None:
    items = sorted(planning.checklist_items, key=lambda i: (i.position, i.id or 0))
    db.add(
        TrashItem(
            kind="planning",
            original_id=planning.id,
            title=(planning.idea.name if planning.idea else f"#{planning.id}")[:255],
            deleted_by_user_id=user.id,
            payload={
                "idea_id": planning.idea_id,
                "details": planning.details,
                "start_date": _iso(planning.start_date),
                "due_date": _iso(planning.due_date),
                "status": planning.status,
                "created_at": _iso(planning.created_at),
                "checklist": [
                    {"description": i.description, "due_date": _iso(i.due_date), "is_done": bool(i.is_done)}
                    for i in items
                ],
                "cycle_ids": [c.id for c in planning.cycles],
            },
        )
    )


def snapshot_cycle(db: Session, user: AppUser, cycle: Cycle) -> None:
    db.add(
        TrashItem(
            kind="cycle",
            original_id=cycle.id,
            title=cycle.name[:255],
            deleted_by_user_id=user.id,
            payload={
                "name": cycle.name,
                "description": cycle.description,
                "start_date": _iso(cycle.start_date),
                "due_date": _iso(cycle.due_date),
                "owner_user_id": cycle.owner_user_id,
                "created_at": _iso(cycle.created_at),
                "planning_ids": [p.id for p in cycle.plannings],
            },
        )
    )


# ------------------------------------------------------------------ listing


def purge_expired(db: Session) -> None:
    limit = datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)
    db.query(TrashItem).filter(TrashItem.deleted_at < limit).delete(synchronize_session=False)
    db.commit()


def _visible_query(db: Session, user: AppUser):
    query = db.query(TrashItem)
    if not vis.is_admin(user):
        query = query.filter(TrashItem.deleted_by_user_id == user.id)
    return query


def list_items(db: Session, user: AppUser) -> List[dict]:
    purge_expired(db)
    rows = _visible_query(db, user).order_by(TrashItem.deleted_at.desc(), TrashItem.id.desc()).all()
    names = {}
    for row in rows:
        if row.deleted_by_user_id and row.deleted_by_user_id not in names:
            account = db.get(AppUser, row.deleted_by_user_id)
            names[row.deleted_by_user_id] = account.owner.name if account and account.owner else None
    return [
        {
            "id": row.id,
            "kind": row.kind,
            "original_id": row.original_id,
            "title": row.title,
            "deleted_at": row.deleted_at,
            "expires_at": row.deleted_at + timedelta(days=RETENTION_DAYS),
            "deleted_by_name": names.get(row.deleted_by_user_id),
        }
        for row in rows
    ]


def _get_item(db: Session, user: AppUser, item_id: int) -> TrashItem:
    purge_expired(db)
    item = _visible_query(db, user).filter(TrashItem.id == item_id).first()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=tr("Trash item not found"))
    return item


def delete_forever(db: Session, user: AppUser, item_id: int) -> None:
    item = _get_item(db, user, item_id)
    db.delete(item)
    db.commit()


# ------------------------------------------------------------------ restore


def restore(db: Session, user: AppUser, item_id: int) -> dict:
    item = _get_item(db, user, item_id)
    result = _restore_planning(db, user, item) if item.kind == "planning" else _restore_cycle(db, user, item)
    db.delete(item)
    db.commit()
    return result


def _restore_planning(db: Session, user: AppUser, item: TrashItem) -> dict:
    data = item.payload
    idea = db.get(Idea, data["idea_id"])
    if idea is None or not vis.idea_visible(user, idea):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=tr("The idea of this planning no longer exists."))
    if idea.planning is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=tr("This idea already has another planning. Delete it first to restore this one."),
        )
    planning = Planning(
        idea_id=idea.id,
        details=data.get("details"),
        start_date=_date(data.get("start_date")),
        due_date=_date(data.get("due_date")),
        status=data.get("status") or "Not Started",
    )
    if db.get(Planning, item.original_id) is None:
        planning.id = item.original_id
    if data.get("created_at"):
        planning.created_at = datetime.fromisoformat(data["created_at"])
    db.add(planning)
    db.flush()
    for position, it in enumerate(data.get("checklist") or []):
        db.add(
            PlanningChecklistItem(
                planning_id=planning.id,
                description=it["description"],
                due_date=_date(it.get("due_date")),
                is_done=bool(it.get("is_done")),
                position=position,
            )
        )
    skipped = []
    for cycle_id in data.get("cycle_ids") or []:
        cycle = db.get(Cycle, cycle_id)
        if cycle is not None and _fits(planning.due_date, cycle):
            cycle.plannings.append(planning)
        elif cycle is not None:
            skipped.append(cycle.name)
    db.flush()
    return {"kind": "planning", "restored_id": planning.id, "skipped": skipped}


def _restore_cycle(db: Session, user: AppUser, item: TrashItem) -> dict:
    data = item.payload
    owner_id = data.get("owner_user_id")
    if owner_id is not None and db.get(AppUser, owner_id) is None:
        owner_id = None  # the owner's account is gone: "Unassigned", like an orphan cycle
    cycle = Cycle(
        name=data["name"],
        description=data.get("description"),
        start_date=_date(data["start_date"]),
        due_date=_date(data.get("due_date")),
        owner_user_id=owner_id,
    )
    if db.get(Cycle, item.original_id) is None:
        cycle.id = item.original_id
    if data.get("created_at"):
        cycle.created_at = datetime.fromisoformat(data["created_at"])
    db.add(cycle)
    db.flush()
    skipped = []
    for planning_id in data.get("planning_ids") or []:
        planning = db.get(Planning, planning_id)
        if planning is None:
            continue
        if _fits(planning.due_date, cycle) and vis.visible_to_account(db, cycle.owner_user_id, planning):
            cycle.plannings.append(planning)
        else:
            skipped.append(planning.idea.name if planning.idea else f"#{planning.id}")
    db.flush()
    return {"kind": "cycle", "restored_id": cycle.id, "skipped": skipped}

"""Guided tours: one platform tour and one per area.

docs/tours-and-help/04-plan-and-execution.md §9 and 05-upgrade-analysis-plan-and-execution.md Part 2.
- The catalog (tours, steps, roles, texts, versions) lives in the frontend (decision U-1).
  The backend stores the person's progress and checks only the format of the ids
  (schemas/onboarding.py); showing admin-only steps is a matter of what the screen
  explains, not of security.
- Stored per account: welcome seen, tour open, current tour and step, the mode
  ("read" or "practice") and which version of each tour was completed (decision U-2).
"""
from typing import Optional

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from models.onboarding import UserOnboarding, UserTourCompletion
from models.user import AppUser
from services import auth_service


def _row(db: Session, user: AppUser) -> Optional[UserOnboarding]:
    return db.query(UserOnboarding).filter(UserOnboarding.user_id == user.id).first()


def _view(db: Session, user: AppUser, row: Optional[UserOnboarding]) -> dict:
    tour = row.current_tour if row is not None else None
    completed = {
        c.tour_id: c.version
        for c in db.query(UserTourCompletion).filter(UserTourCompletion.user_id == user.id).all()
    }
    return {
        "role": user.role,
        "welcome_seen": bool(row is not None and row.welcome_seen_at is not None),
        "active": bool(row is not None and row.active and tour is not None),
        "current_tour": tour,
        "current_step": row.current_step if tour is not None else None,
        "mode": row.mode if row is not None else "read",
        "completed": completed,
    }


def get_onboarding(db: Session, user: AppUser) -> dict:
    return _view(db, user, _row(db, user))


def _locked_row(db: Session, user: AppUser) -> UserOnboarding:
    # Creates the row if it doesn't exist; two tabs at the same time don't collide.
    db.execute(insert(UserOnboarding).values(user_id=user.id).on_conflict_do_nothing(index_elements=["user_id"]))
    db.flush()
    return db.query(UserOnboarding).filter(UserOnboarding.user_id == user.id).with_for_update().populate_existing().one()


def update_onboarding(db: Session, user: AppUser, fields: dict) -> dict:
    """`fields` carries only what the screen sent (two tabs: the last write wins)."""
    row = _locked_row(db, user)
    now = auth_service.utcnow()

    if fields.get("welcome_seen"):
        row.welcome_seen_at = row.welcome_seen_at or now
    if fields.get("mode") is not None:
        row.mode = fields["mode"]
    if "current_tour" in fields:
        row.current_tour = fields["current_tour"]
        if "current_step" not in fields:
            # Switched tour without saying the step: starts from the first one.
            row.current_step = None
    if "current_step" in fields:
        row.current_step = fields["current_step"]
    if row.current_tour is None:
        # A step only exists inside a tour, and with no tour nothing is open.
        row.current_step = None
        row.active = False
    elif fields.get("active") is not None:
        row.active = fields["active"]

    row.updated_at = now
    db.commit()
    db.refresh(row)
    return _view(db, user, row)


def complete_tour(db: Session, user: AppUser, tour: str, version: int) -> dict:
    """Records that the person finished `tour` (in this version) and closes it if it is the open one."""
    row = _locked_row(db, user)
    now = auth_service.utcnow()
    db.execute(
        insert(UserTourCompletion)
        .values(user_id=user.id, tour_id=tour, version=version, completed_at=now)
        .on_conflict_do_update(
            index_elements=["user_id", "tour_id"],
            set_={"version": version, "completed_at": now},
        )
    )
    if row.current_tour == tour:
        row.active = False
        row.current_tour = None
        row.current_step = None
    row.updated_at = now
    db.commit()
    db.refresh(row)
    return _view(db, user, row)

"""Guided tours: one platform tour and a short one per area.

docs/tours-and-help/04-plan-and-execution.md §9. Rules:
- the tours don't look at the person's data: with an empty or full database, the steps are
  the same and none marks itself;
- the person opens any tour whenever they want (Settings → Tours or the user menu),
  goes forward, back, jumps to any step and closes it; "Resume tour" goes back to the step
  where they stopped;
- no tour goes beyond 9 steps (so it isn't tiring);
- stores only: welcome seen, tour open, current tour and step.
"""
from typing import Dict, List, Optional

from fastapi import HTTPException, status
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from models.onboarding import UserOnboarding
from models.user import AppUser
from services import auth_service
from services import visibility as vis

# Steps of each tour. "admin_only" stays out of the member's sequence.
_TOURS = {
    # Overview: where each area is and the idea → planning → cycle flow.
    "platform": ["P-01", "P-02", "P-03", "P-04", "P-05", "P-06", "P-07", "P-08", "P-09"],
    "dashboard": ["D-01", "D-02", "D-03", "D-04", "D-05", "D-06"],
    "ideas": ["I-01", "I-02", "I-03", "I-04", "I-05"],
    "planning": ["L-01", "L-02", "L-03", "L-04", "L-05", "L-06"],
    "cycles": ["C-01", "C-02", "C-03", "C-04"],
    "settings": ["S-01", "S-02", "S-03", "S-04", "S-05", "S-06", "S-07"],
}
# P-03: "Everyone / Only mine" (only admins see it). S-05 and S-06: Users and Owners tabs.
ADMIN_ONLY = {"P-03", "S-05", "S-06"}
MAX_STEPS = 9


def tours_for(user: AppUser) -> Dict[str, List[str]]:
    admin = vis.is_admin(user)
    return {tour: [s for s in steps if admin or s not in ADMIN_ONLY] for tour, steps in _TOURS.items()}


def _row(db: Session, user: AppUser) -> Optional[UserOnboarding]:
    return db.query(UserOnboarding).filter(UserOnboarding.user_id == user.id).first()


def _view(user: AppUser, row: Optional[UserOnboarding]) -> dict:
    tours = tours_for(user)
    tour = row.current_tour if row is not None else None
    step = row.current_step if row is not None else None
    if tour not in tours:
        # No tour (or an old tour that no longer exists): nothing in progress.
        tour, step = None, None
    elif step not in tours[tour]:
        # Step from another role (the account changed from admin to member, for example): restarts the tour.
        step = None
    return {
        "role": user.role,
        "welcome_seen": bool(row is not None and row.welcome_seen_at is not None),
        "active": bool(row is not None and row.active and tour is not None),
        "current_tour": tour,
        "current_step": step,
        "tours": tours,
    }


def get_onboarding(db: Session, user: AppUser) -> dict:
    return _view(user, _row(db, user))


def _invalid(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=detail)


def update_onboarding(db: Session, user: AppUser, fields: dict) -> dict:
    """`fields` carries only what the screen sent (two tabs: the last write wins)."""
    tours = tours_for(user)
    # Creates the row if it doesn't exist; two tabs at the same time don't collide.
    db.execute(insert(UserOnboarding).values(user_id=user.id).on_conflict_do_nothing(index_elements=["user_id"]))
    db.flush()
    row = db.query(UserOnboarding).filter(UserOnboarding.user_id == user.id).with_for_update().populate_existing().one()

    if "current_tour" in fields:
        tour = fields["current_tour"]
        if tour is not None and tour not in tours:
            db.rollback()
            raise _invalid(f"Unknown tour: {tour}")
    else:
        # A stored tour that no longer exists (renamed/removed) or that the account
        # no longer has: counts as "none", as in _view. Before, even closing the
        # tour (PUT {"active": false}) gave 422 and the person was stuck.
        tour = row.current_tour if row.current_tour in tours else None
        if tour is None and row.current_tour is not None:
            row.current_tour = None
            row.current_step = None
    step = fields.get("current_step")
    if step is not None and (tour is None or step not in tours[tour]):
        db.rollback()
        raise _invalid(f"Unknown step for this tour and account: {step}")

    now = auth_service.utcnow()
    if fields.get("welcome_seen"):
        row.welcome_seen_at = row.welcome_seen_at or now
    if fields.get("active") is not None:
        row.active = fields["active"]
    if "current_tour" in fields:
        row.current_tour = tour
        if "current_step" not in fields:
            # Switched tour without saying the step: starts from the first one.
            row.current_step = None
    if "current_step" in fields:
        row.current_step = step
    row.updated_at = now
    db.commit()
    db.refresh(row)
    return _view(user, row)

"""Who sees what (login phase 1B). The only place with the visibility rules.

docs/accounts-and-login/01-use-case-specification.md: UC-15 (member sees what is theirs), UC-16 (admin sees everything),
UC-19 (cycles per person), section 5 (visibility table).

- "My" idea = I created it (created_by_user_id) OR the owner is mine (app_user.owner_id).
- Planning and checklist inherit the idea's visibility.
- Cycle: the owner (owner_user_id) and the admins; a member also sees, read-only,
  someone else's cycle that contains a planning of theirs ("Cycles with your plannings").
- Admin sees everything; with scope="mine" the lists show only what is theirs (without losing powers).
Groups/teams (future) come in as one more OR here.
"""
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from i18n import tr
from models.cycle import Cycle
from models.idea import Idea
from models.planning import Planning
from models.user import AppUser

SCOPE_ALL = "all"
SCOPE_MINE = "mine"


def is_admin(user: AppUser) -> bool:
    return user.role == "admin"


def sees_everything(user: AppUser, scope: Optional[str] = None) -> bool:
    """Admin sees everything, unless they ask for "Only mine" (?scope=mine). A member never does."""
    return is_admin(user) and scope != SCOPE_MINE


def mine_idea_clause(user: AppUser):
    return or_(Idea.created_by_user_id == user.id, Idea.owner_id == user.owner_id)


def idea_clause(user: AppUser, scope: Optional[str] = None):
    """SQL filter for visible ideas (None = no filter)."""
    return None if sees_everything(user, scope) else mine_idea_clause(user)


def idea_visible(user: AppUser, idea: Idea) -> bool:
    if is_admin(user):
        return True
    return idea.created_by_user_id == user.id or idea.owner_id == user.owner_id


def planning_visible(user: AppUser, planning: Planning) -> bool:
    return idea_visible(user, planning.idea)


def visible_to_account(db: Session, user_id: Optional[int], planning: Planning) -> bool:
    """Is the planning visible to account `user_id`? (cycle rule, UC-19)."""
    if user_id is None:
        return True  # cycle without an owner: only admins touch it
    account = db.get(AppUser, user_id)
    if account is None:
        return False
    return planning_visible(account, planning)


def cycle_owned(user: AppUser, cycle: Cycle) -> bool:
    return cycle.owner_user_id is not None and cycle.owner_user_id == user.id


def cycle_editable(user: AppUser, cycle: Cycle) -> bool:
    return is_admin(user) or cycle_owned(user, cycle)


def cycle_visible(user: AppUser, cycle: Cycle) -> bool:
    if cycle_editable(user, cycle):
        return True
    return any(planning_visible(user, p) for p in cycle.plannings)


def cycle_clause(user: AppUser, scope: Optional[str] = None):
    """SQL filter of cycles for the list. Member: their own + those holding a planning of theirs."""
    if sees_everything(user, scope):
        return None
    with_my_plannings = Cycle.plannings.any(Planning.idea.has(mine_idea_clause(user)))
    return or_(Cycle.owner_user_id == user.id, with_my_plannings)


def not_found(detail: str) -> HTTPException:
    """Item out of reach: 404, same as "doesn't exist" (doesn't confirm that it exists).
    `detail` is the whole message, already translated (e.g. tr("Idea not found")): in Portuguese
    the words around the item's name change with it, so "{entity} not found" can't be a template."""
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


def require_admin(user: AppUser) -> None:
    if not is_admin(user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=tr("Only admins can do this."))


__all__ = [
    "SCOPE_ALL",
    "SCOPE_MINE",
    "cycle_clause",
    "cycle_editable",
    "cycle_owned",
    "cycle_visible",
    "idea_clause",
    "idea_visible",
    "is_admin",
    "not_found",
    "planning_visible",
    "require_admin",
    "sees_everything",
    "visible_to_account",
]

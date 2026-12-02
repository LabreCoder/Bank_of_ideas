"""Quem vê o quê (fase 1B do login). Único lugar com as regras de visibilidade.

docs/auth/CASOS_DE_USO.md: UC-15 (member vê o que é seu), UC-16 (admin vê tudo),
UC-19 (ciclos por pessoa), seção 5 (tabela de visibilidade).

- "Minha" ideia = criei (created_by_user_id) OU o owner é o meu (app_user.owner_id).
- Planning e checklist herdam a visibilidade da ideia.
- Ciclo: o dono (owner_user_id) e os admins; o member também vê, só para leitura,
  ciclo de outra pessoa que contenha planning seu ("Cycles with your plannings").
- Admin vê tudo; com scope="mine" as listas mostram só o que é dele (sem perder poderes).
Grupos/times (futuro) entram como mais um OR aqui.
"""
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from models.cycle import Cycle
from models.idea import Idea
from models.planning import Planning
from models.user import AppUser

SCOPE_ALL = "all"
SCOPE_MINE = "mine"


def is_admin(user: AppUser) -> bool:
    return user.role == "admin"


def sees_everything(user: AppUser, scope: Optional[str] = None) -> bool:
    """Admin vê tudo, a não ser que peça "Only mine" (?scope=mine). Member nunca."""
    return is_admin(user) and scope != SCOPE_MINE


def mine_idea_clause(user: AppUser):
    return or_(Idea.created_by_user_id == user.id, Idea.owner_id == user.owner_id)


def idea_clause(user: AppUser, scope: Optional[str] = None):
    """Filtro SQL de ideias visíveis (None = sem filtro)."""
    return None if sees_everything(user, scope) else mine_idea_clause(user)


def idea_visible(user: AppUser, idea: Idea) -> bool:
    if is_admin(user):
        return True
    return idea.created_by_user_id == user.id or idea.owner_id == user.owner_id


def planning_visible(user: AppUser, planning: Planning) -> bool:
    return idea_visible(user, planning.idea)


def visible_to_account(db: Session, user_id: Optional[int], planning: Planning) -> bool:
    """O planning é visível para a conta `user_id`? (regra do ciclo, UC-19)."""
    if user_id is None:
        return True  # ciclo sem dono: só admins mexem nele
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
    """Filtro SQL de ciclos para a lista. Member: os próprios + os que têm planning dele."""
    if sees_everything(user, scope):
        return None
    with_my_plannings = Cycle.plannings.any(Planning.idea.has(mine_idea_clause(user)))
    return or_(Cycle.owner_user_id == user.id, with_my_plannings)


def not_found(entity: str) -> HTTPException:
    """Item fora do alcance: 404, igual a "não existe" (não confirma que existe)."""
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{entity} not found")


def require_admin(user: AppUser) -> None:
    if not is_admin(user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only admins can do this.")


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

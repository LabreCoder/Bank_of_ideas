"""Tour de boas-vindas (v1): progresso por conta e "fatos" calculados dos dados.

docs/onboarding/PLANO_TOUR.md e ESPECIFICACAO_TOUR.md (§3, §4). Regras da v1:
- os fatos olham só o que é da própria pessoa (mesmo admin com "Everyone");
- um passo visto feito pelos dados fica "done" para sempre (não reabre se a pessoa
  apagar o planning depois — achado RT-02 da revisão);
- passo que depende de outro aparece como "blocked" com o motivo, e pode ser pulado;
- o total conta só os passos que valem para a pessoa.
"""
from typing import Dict, List, Optional

from fastapi import HTTPException, status
from sqlalchemy import exists, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from models.category import Category
from models.checklist import PlanningChecklistItem
from models.cycle import Cycle, cycle_planning
from models.idea import Idea
from models.onboarding import UserOnboarding
from models.planning import Planning
from models.user import AppUser
from services import auth_service
from services import visibility as vis

# kind: "do" conclui por fato dos dados; "read" e "confirm" concluem por botão
# ("Got it" / "Keep as is"); "confirm" também pode concluir por fato (T-08).
STEPS: Dict[str, dict] = {
    "T-01": {"kind": "do", "fact": "has_idea"},
    "T-02": {"kind": "do", "fact": "has_planned_idea", "requires": ("has_idea", "Create an idea first.")},
    "T-03": {"kind": "do", "fact": "owns_cycle_with_planning", "requires": ("has_planning", "Create a planning first.")},
    "T-04": {"kind": "read"},
    "T-05": {
        "kind": "do",
        "fact": "has_categorized_idea",
        "requires": ("has_idea", "Create an idea first."),
        "applies": ("categories_exist", "No categories yet. Only admins can add them."),
    },
    "T-06": {"kind": "do", "fact": "categories_exist"},
    "T-07": {"kind": "confirm"},
    "T-08": {"kind": "confirm", "fact": "has_other_accounts"},
    "T-09": {"kind": "read"},
}
MEMBER_SEQUENCE = ["T-01", "T-02", "T-03", "T-04", "T-05", "T-07"]
ADMIN_SEQUENCE = ["T-01", "T-02", "T-03", "T-04", "T-06", "T-07", "T-08", "T-09"]
MARKS = ("done", "skipped")


def sequence_for(user: AppUser) -> List[str]:
    return ADMIN_SEQUENCE if vis.is_admin(user) else MEMBER_SEQUENCE


def compute_facts(db: Session, user: AppUser) -> Dict[str, bool]:
    """Consultas EXISTS sobre os dados da própria pessoa."""
    mine = vis.mine_idea_clause(user)
    my_plannings = select(Planning.id).join(Idea, Idea.id == Planning.idea_id).where(mine)

    def ask(stmt) -> bool:
        return bool(db.execute(select(stmt)).scalar())

    return {
        "has_idea": ask(exists().where(mine)),
        "has_planning": ask(my_plannings.exists()),
        "has_planned_idea": ask(
            exists().where(PlanningChecklistItem.planning_id.in_(my_plannings))
        ),
        "owns_cycle_with_planning": ask(
            select(cycle_planning.c.cycle_id)
            .join(Cycle, Cycle.id == cycle_planning.c.cycle_id)
            .where(Cycle.owner_user_id == user.id)
            .exists()
        ),
        "has_categorized_idea": ask(exists().where(mine, Idea.category_id.isnot(None))),
        "categories_exist": ask(select(Category.id).exists()),
        "has_other_accounts": ask(exists().where(AppUser.id != user.id)),
    }


def _row(db: Session, user: AppUser, lock: bool = False) -> Optional[UserOnboarding]:
    q = db.query(UserOnboarding).filter(UserOnboarding.user_id == user.id)
    if lock:
        # populate_existing: recarrega do banco (a cópia em memória pode estar velha — revisão, achado 7).
        q = q.with_for_update().populate_existing()
    return q.first()


def _ensure_row(db: Session, user: AppUser) -> UserOnboarding:
    """Cria a linha se não existir (duas abas ao mesmo tempo não colidem) e a trava."""
    db.execute(insert(UserOnboarding).values(user_id=user.id).on_conflict_do_nothing(index_elements=["user_id"]))
    db.flush()
    return _row(db, user, lock=True)


def _view(user: AppUser, row: Optional[UserOnboarding], facts: Dict[str, bool]) -> dict:
    marks = dict(row.steps) if row is not None else {}
    items = []
    for step_id in sequence_for(user):
        spec = STEPS[step_id]
        mark = marks.get(step_id)
        applies = spec.get("applies")
        requires = spec.get("requires")
        reason = None
        if mark in MARKS:
            state = mark
        elif applies and not facts.get(applies[0]):
            state, reason = "not_applicable", applies[1]
        elif requires and not facts.get(requires[0]):
            state, reason = "blocked", requires[1]
        else:
            state = "todo"
        items.append({"id": step_id, "kind": spec["kind"], "state": state, "reason": reason})
    counted = [i for i in items if i["state"] != "not_applicable"]
    resolved = [i for i in counted if i["state"] in MARKS]
    return {
        "status": row.status if row is not None else "new",
        "welcome_seen": bool(row is not None and row.welcome_seen_at is not None),
        "checklist_hidden": bool(row is not None and row.checklist_hidden),
        "role": user.role,
        "steps": items,
        "done": sum(1 for i in counted if i["state"] == "done"),
        "resolved": len(resolved),
        "total": len(counted),
        "all_resolved": len(counted) > 0 and len(resolved) == len(counted),
        "facts": facts,
    }


def _record_facts(db: Session, user: AppUser, facts: Dict[str, bool], row: Optional[UserOnboarding]) -> Optional[UserOnboarding]:
    """Grava "done" nos passos cujo fato acabou de ser visto (passo não reabre depois)."""
    marks = dict(row.steps) if row is not None else {}
    new_done = [
        step_id
        for step_id in sequence_for(user)
        if STEPS[step_id].get("fact") and facts.get(STEPS[step_id]["fact"]) and marks.get(step_id) != "done"
    ]
    if not new_done:
        return row
    row = _ensure_row(db, user)
    merged = dict(row.steps)
    for step_id in new_done:
        merged[step_id] = "done"
    row.steps = merged
    row.updated_at = auth_service.utcnow()
    db.commit()
    db.refresh(row)
    return row


def get_onboarding(db: Session, user: AppUser) -> dict:
    facts = compute_facts(db, user)
    row = _record_facts(db, user, facts, _row(db, user))
    return _view(user, row, facts)


def update_onboarding(
    db: Session,
    user: AppUser,
    status_value: Optional[str] = None,
    welcome_seen: Optional[bool] = None,
    checklist_hidden: Optional[bool] = None,
    steps: Optional[Dict[str, str]] = None,
    restart: bool = False,
) -> dict:
    """Mescla só o que veio (duas abas não apagam as marcas uma da outra)."""
    if steps:
        invalid = [k for k, v in steps.items() if k not in STEPS or v not in ("done", "skipped", "todo")]
        if invalid:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                                detail=f"Unknown tour step or value: {', '.join(sorted(invalid))}")
    row = _ensure_row(db, user)
    now = auth_service.utcnow()
    if restart:
        # Recomeça: limpa as marcas (os fatos são regravados na leitura), volta a mostrar a lista.
        row.steps = {}
        row.status = "running"
        row.checklist_hidden = False
    if status_value is not None:
        row.status = status_value
    if welcome_seen:
        row.welcome_seen_at = row.welcome_seen_at or now
    if checklist_hidden is not None:
        row.checklist_hidden = checklist_hidden
    if steps:
        merged = dict(row.steps)
        for step_id, value in steps.items():
            if value == "todo":
                merged.pop(step_id, None)
            else:
                merged[step_id] = value
        row.steps = merged
    row.updated_at = now
    db.commit()
    return get_onboarding(db, user)

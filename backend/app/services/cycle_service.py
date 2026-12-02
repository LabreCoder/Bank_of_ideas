from collections import Counter
from typing import Dict, List, Optional, Tuple
from datetime import date
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from services._loading import planning_load_options
from services import visibility as vis

from models.cycle import Cycle
from models.planning import Planning
from models.user import AppUser
from schemas.planning import PlanningResponse, PlanningStatus, TERMINAL_PLANNING_STATUSES
from schemas.cycle import (
    AssignUnownedResult,
    CycleCreate,
    CycleResponse,
    CycleUpdate,
    CycleDueDateUpdate,
    CyclePlanningBind,
    PlanningDateValidationResult,
    DateCandidateOrigin,
)

# Login (1B, UC-19): mensagens de interface.
HIDDEN_PLANNING = "A planning you can't see"
MSG_NOT_VISIBLE_TO_OWNER = "This planning isn't visible to the cycle owner."


def _msg_read_only(owner_name: Optional[str]) -> str:
    who = owner_name or "another person"
    return f"This cycle belongs to {who}. You can only remove your own plannings from it."


def _compute_cycle_status(plannings: List[Planning]) -> str:
    """
    Derived, never stored — same pattern as Idea.execution_status.
    - "Waiting Start": no plannings bound yet, or all of them are
      still "Not Started".
    - "Finished": every bound planning reached a terminal state
      (Completed or Cancelled).
    - "In Progress": anything in between.
    """
    if not plannings:
        return "Waiting Start"

    statuses = [p.status for p in plannings]

    if all(s in TERMINAL_PLANNING_STATUSES for s in statuses):
        return "Finished"

    if all(s == PlanningStatus.not_started.value for s in statuses):
        return "Waiting Start"

    return "In Progress"


def _compute_progress(plannings: List[Planning]) -> Tuple[int, int, float]:
    """
    completed_plannings, total_plannings, progress_percentage.

    progress_percentage = completed / (total - cancelled) * 100.
    Cancelled plannings are removed from the denominator entirely (they
    neither help nor hurt progress). When the denominator is 0 — no
    plannings bound yet, or every bound planning was cancelled — progress
    is 0.0. Both cases already fall under (or keep) "Waiting Start"-like
    conditions, so 0% is an accurate reading, not a placeholder.
    """
    total = len(plannings)
    completed = sum(1 for p in plannings if p.status == PlanningStatus.completed.value)
    cancelled = sum(1 for p in plannings if p.status == PlanningStatus.cancelled.value)

    denominator = total - cancelled
    progress_percentage = round((completed / denominator) * 100, 1) if denominator > 0 else 0.0

    return completed, total, progress_percentage


def _owner_name(db: Session, cycle: Cycle, cache: Optional[Dict[int, Optional[str]]] = None) -> Optional[str]:
    if cycle.owner_user_id is None:
        return None
    if cache is not None and cycle.owner_user_id in cache:
        return cache[cycle.owner_user_id]
    account = db.get(AppUser, cycle.owner_user_id)
    name = account.owner.name if account is not None and account.owner is not None else None
    if cache is not None:
        cache[cycle.owner_user_id] = name
    return name


def _serialize_planning(planning: Planning) -> PlanningResponse:
    planning.checklist_items.sort(key=lambda item: item.position)
    return PlanningResponse.model_validate(planning)


def cycle_view(db: Session, user: AppUser, cycle: Cycle,
               owner_cache: Optional[Dict[int, Optional[str]]] = None) -> CycleResponse:
    """O ciclo como `user` pode vê-lo (UC-19): só os plannings visíveis, com status e
    progresso calculados sobre eles; os demais viram só uma contagem."""
    visible = [p for p in cycle.plannings if vis.planning_visible(user, p)]
    completed, total, progress = _compute_progress(visible)
    cycle_status = _compute_cycle_status(visible)
    return CycleResponse(
        id=cycle.id,
        name=cycle.name,
        description=cycle.description,
        start_date=cycle.start_date,
        due_date=cycle.due_date,
        status=cycle_status,
        # D09: o status continua vindo só dos plannings (3 valores); o atraso é
        # um indicador à parte.
        is_overdue=bool(cycle.due_date and cycle.due_date < date.today() and cycle_status != "Finished"),
        completed_plannings=completed,
        total_plannings=total,
        progress_percentage=progress,
        created_at=cycle.created_at,
        plannings=[_serialize_planning(p) for p in visible],
        owner_user_id=cycle.owner_user_id,
        owner_name=_owner_name(db, cycle, owner_cache),
        can_edit=vis.cycle_editable(user, cycle),
        hidden_plannings=len(cycle.plannings) - len(visible),
    )


def _load_cycle(db: Session, cycle_id: int) -> Optional[Cycle]:
    return (
        db.query(Cycle)
        .options(*planning_load_options(Cycle.plannings))
        .filter(Cycle.id == cycle_id)
        .first()
    )


def _get_cycle_or_404(db: Session, cycle_id: int, user: AppUser) -> Cycle:
    """Ciclo que a pessoa não vê responde 404, igual a um que não existe."""
    cycle = _load_cycle(db, cycle_id)
    if not cycle or not vis.cycle_visible(user, cycle):
        raise HTTPException(status_code=404, detail="Cycle not found")
    return cycle


def _get_editable_cycle(db: Session, cycle_id: int, user: AppUser) -> Cycle:
    """Só o dono do ciclo e os admins alteram o ciclo; quem só tem planning nele vê em modo leitura."""
    cycle = _get_cycle_or_404(db, cycle_id, user)
    if not vis.cycle_editable(user, cycle):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=_msg_read_only(_owner_name(db, cycle)))
    return cycle


def _get_planning_or_404(db: Session, planning_id: int, user: AppUser) -> Planning:
    planning = (
        db.query(Planning)
        .options(*planning_load_options())
        .filter(Planning.id == planning_id)
        .first()
    )
    if not planning or not vis.planning_visible(user, planning):
        raise HTTPException(status_code=404, detail="Planning not found")
    return planning


def _out_of_period(day: date, start_date: date, due_date: Optional[date]) -> bool:
    return day < start_date or (due_date is not None and day > due_date)


def _period_label(start_date: date, due_date: Optional[date]) -> str:
    return f"{start_date} to {due_date}" if due_date else f"from {start_date} (no due date)"


def find_planning_conflicts(
    plannings: List[Planning], start_date: date, due_date: Optional[date],
    user: Optional[AppUser] = None,
) -> List[PlanningDateValidationResult]:
    """Plannings vinculados cuja due_date cai fora do período [start_date, due_date] do ciclo.
    Com `user`, os que ele não vê aparecem sem nome nem id (UC-19)."""
    conflicts = []
    for planning in plannings:
        if not planning.due_date or not _out_of_period(planning.due_date, start_date, due_date):
            continue
        hidden = user is not None and not vis.planning_visible(user, planning)
        conflicts.append(
            PlanningDateValidationResult(
                planning_id=0 if hidden else planning.id,
                idea_name=HIDDEN_PLANNING if hidden else planning.idea.name,
                candidate_due_date=None if hidden else planning.due_date,
                origin=DateCandidateOrigin.planning,
                is_valid=False,
                requires_confirmation=False,
                message=(
                    f"{HIDDEN_PLANNING} has a due date outside the new cycle period "
                    f"({_period_label(start_date, due_date)})."
                    if hidden else
                    f"Planning due_date ({planning.due_date}) falls outside the "
                    f"new cycle period ({_period_label(start_date, due_date)})."
                ),
            )
        )
    return conflicts


def raise_planning_conflicts(message: str, conflicts: List[PlanningDateValidationResult]) -> None:
    # mode="json": datas e enums viram texto. Sem isso o 409 virava 500
    # ("Object of type date is not JSON serializable") — achado da Fase 0.
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={
            "message": message,
            "conflicts": [c.model_dump(mode="json") for c in conflicts],
        },
    )


def _raise_bind_conflict(
    planning: Planning, candidate: date, origin: DateCandidateOrigin, message: str
) -> None:
    """X01: bind fora do período usa o mesmo 409 com `conflicts` dos demais
    conflitos de data (antes era 400 com texto simples)."""
    raise_planning_conflicts(
        message,
        [
            PlanningDateValidationResult(
                planning_id=planning.id,
                idea_name=planning.idea.name,
                candidate_due_date=candidate,
                origin=origin,
                is_valid=False,
                requires_confirmation=False,
                message=message,
            )
        ],
    )


def find_cycle_conflicts_for_planning_due(planning: Planning, new_due_date: Optional[date]) -> List[dict]:
    """Ciclos aos quais o planning está vinculado cujo período não comporta new_due_date.
    O 409 cita o ciclo (mesmo de outra pessoa) para o member poder usar
    "Remove my planning from this cycle" (UC-19)."""
    if new_due_date is None:
        return []
    return [
        {
            "cycle_id": cycle.id,
            "cycle_name": cycle.name,
            "start_date": str(cycle.start_date),
            "due_date": str(cycle.due_date) if cycle.due_date else None,
            "message": (
                f"Due date {new_due_date} falls outside cycle '{cycle.name}' "
                f"({_period_label(cycle.start_date, cycle.due_date)})."
            ),
        }
        for cycle in planning.cycles
        if _out_of_period(new_due_date, cycle.start_date, cycle.due_date)
    ]


def calculate_planning_candidate_due_date(
    planning: Planning, cycle_due_date: Optional[date]
) -> Tuple[Optional[date], Optional[DateCandidateOrigin]]:
    """
    Fallback algorithm:
    1. Planning has due_date -> returns planning.due_date
    2. Checklist has due_date -> returns highest checklist due_date
    3. Neither -> returns cycle_due_date
    """
    if planning.due_date:
        return planning.due_date, DateCandidateOrigin.planning

    checklist_dates = [item.due_date for item in planning.checklist_items if item.due_date]
    if checklist_dates:
        return max(checklist_dates), DateCandidateOrigin.checklist

    if cycle_due_date:
        return cycle_due_date, DateCandidateOrigin.cycle

    return None, None


def create_cycle(db: Session, user: AppUser, payload: CycleCreate) -> CycleResponse:
    if payload.due_date and payload.due_date < payload.start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cycle due_date cannot be earlier than start_date.",
        )
    cycle = Cycle(
        name=payload.name,
        description=payload.description,
        start_date=payload.start_date,
        due_date=payload.due_date,
        owner_user_id=user.id,  # UC-19: cada ciclo tem dono
    )
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def list_cycles(db: Session, user: AppUser, scope: Optional[str] = None) -> List[CycleResponse]:
    query = db.query(Cycle).options(*planning_load_options(Cycle.plannings))
    clause = vis.cycle_clause(user, scope)
    if clause is not None:
        query = query.filter(clause)
    cycles = query.order_by(Cycle.created_at.desc()).all()
    # Nomes dos donos numa consulta só (sem N+1 na lista).
    owner_ids = {c.owner_user_id for c in cycles if c.owner_user_id is not None}
    cache: Dict[int, Optional[str]] = {}
    if owner_ids:
        from models.owner import Owner

        rows = (
            db.query(AppUser.id, Owner.name)
            .join(Owner, Owner.id == AppUser.owner_id)
            .filter(AppUser.id.in_(owner_ids))
            .all()
        )
        cache = {uid: name for uid, name in rows}
    return [cycle_view(db, user, c, cache) for c in cycles]


def get_cycle(db: Session, user: AppUser, cycle_id: int) -> CycleResponse:
    return cycle_view(db, user, _get_cycle_or_404(db, cycle_id, user))


def bind_planning_to_cycle(db: Session, user: AppUser, cycle_id: int, payload: CyclePlanningBind) -> CycleResponse:
    cycle = _get_editable_cycle(db, cycle_id, user)
    planning = _get_planning_or_404(db, payload.planning_id, user)

    if planning in cycle.plannings:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Planning is already bound to this cycle.",
        )

    # UC-19: o ciclo só aceita plannings que o dono dele enxerga (vale também para admin).
    if not vis.visible_to_account(db, cycle.owner_user_id, planning):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=MSG_NOT_VISIBLE_TO_OWNER)

    if not cycle.due_date:
        # Sem due_date no ciclo, ao menos o início precisa ser respeitado.
        if planning.due_date and planning.due_date < cycle.start_date:
            _raise_bind_conflict(
                planning,
                planning.due_date,
                DateCandidateOrigin.planning,
                f"Planning due_date ({planning.due_date}) is earlier than the "
                f"cycle start_date ({cycle.start_date}).",
            )
        cycle.plannings.append(planning)
        db.commit()
        db.refresh(cycle)
        return cycle_view(db, user, cycle)

    candidate_date, origin = calculate_planning_candidate_due_date(planning, cycle.due_date)

    if candidate_date:
        if candidate_date < cycle.start_date or candidate_date > cycle.due_date:
            _raise_bind_conflict(
                planning,
                candidate_date,
                origin,
                f"Calculated due_date ({candidate_date}) from origin '{origin.value}' "
                f"falls outside the cycle range ({cycle.start_date} to {cycle.due_date}).",
            )

        if not planning.due_date and not payload.confirm_candidate_due_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail={
                    "message": (
                        f"Planning does not have a due_date. Proposed date is "
                        f"{candidate_date} (from {origin.value}). Confirmation required."
                    ),
                    "candidate_due_date": str(candidate_date),
                    "origin": origin.value,
                    "requires_confirmation": True,
                },
            )

        if not planning.due_date and payload.confirm_candidate_due_date:
            planning.due_date = candidate_date

    cycle.plannings.append(planning)
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def unbind_planning_from_cycle(db: Session, user: AppUser, cycle_id: int, planning_id: int) -> CycleResponse:
    """Dono/admin desvinculam qualquer planning; quem só tem planning num ciclo alheio
    pode tirar o próprio ("Remove my planning from this cycle", UC-19)."""
    cycle = _get_cycle_or_404(db, cycle_id, user)
    planning = _get_planning_or_404(db, planning_id, user)

    if planning not in cycle.plannings:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Planning is not bound to this cycle.",
        )

    cycle.plannings.remove(planning)
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def remove_hidden_plannings(db: Session, user: AppUser, cycle_id: int) -> CycleResponse:
    """ "Remove plannings you can't see from this cycle": desvincula (não apaga)."""
    cycle = _get_editable_cycle(db, cycle_id, user)
    for planning in [p for p in cycle.plannings if not vis.planning_visible(user, p)]:
        cycle.plannings.remove(planning)
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def update_cycle_due_date(db: Session, user: AppUser, cycle_id: int, payload: CycleDueDateUpdate) -> CycleResponse:
    cycle = _get_editable_cycle(db, cycle_id, user)
    new_due_date = payload.due_date

    if new_due_date and new_due_date < cycle.start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cycle due_date cannot be earlier than start_date.",
        )

    if new_due_date:
        conflicts = find_planning_conflicts(cycle.plannings, cycle.start_date, new_due_date, user)
        if conflicts:
            raise_planning_conflicts(
                "Updating cycle due_date creates conflicts with bound plannings.", conflicts
            )

    cycle.due_date = new_due_date
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def update_cycle(db: Session, user: AppUser, cycle_id: int, payload: CycleUpdate) -> CycleResponse:
    cycle = _get_editable_cycle(db, cycle_id, user)
    updates = payload.model_dump(exclude_unset=True)

    # "Cycle owner": só admin troca o dono (null = "Unassigned").
    if "owner_user_id" in updates:
        new_owner = updates.pop("owner_user_id")
        if new_owner != cycle.owner_user_id:
            vis.require_admin(user)
            if new_owner is not None:
                account = db.get(AppUser, new_owner)
                if account is None or not account.is_active:
                    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                                        detail="Choose an active user as the cycle owner.")
            cycle.owner_user_id = new_owner

    # Período efetivo depois do update (payload ou valor gravado). D09: a
    # due_date pode vir junto, então início e fim são validados em conjunto e
    # nada é salvo se houver erro (o update é atômico).
    new_start = updates.get("start_date", cycle.start_date)
    new_due = updates["due_date"] if "due_date" in updates else cycle.due_date
    start_changed = new_start != cycle.start_date
    due_changed = new_due != cycle.due_date

    if start_changed or due_changed:
        if new_due and new_start > new_due:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cycle due_date cannot be earlier than start_date.",
            )
        conflicts = find_planning_conflicts(cycle.plannings, new_start, new_due, user)
        if conflicts:
            changed = " and ".join(
                name for name, flag in (("start_date", start_changed), ("due_date", due_changed)) if flag
            )
            raise_planning_conflicts(
                f"Updating cycle {changed} creates conflicts with bound plannings.", conflicts
            )

    for field, value in updates.items():
        setattr(cycle, field, value)

    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def delete_cycle(db: Session, user: AppUser, cycle_id: int) -> None:
    cycle = _get_editable_cycle(db, cycle_id, user)
    db.delete(cycle)
    db.commit()


def assign_unowned_cycles(db: Session, user: AppUser, meta=None) -> AssignUnownedResult:
    """UC-18 passo 5, "Assign old cycles" (admin): cada ciclo sem dono vai para a conta
    dona da MAIORIA dos plannings vinculados (dono do planning = conta do owner da
    ideia). Empate ou nenhum planning com conta → continua "Unassigned"."""
    vis.require_admin(user)
    from services import auth_service  # import local: evita ciclo de imports

    account_by_owner = {
        a.owner_id: a.id for a in db.query(AppUser).filter(AppUser.is_active.is_(True)).all()
    }
    cycles = (
        db.query(Cycle)
        .options(*planning_load_options(Cycle.plannings))
        .filter(Cycle.owner_user_id.is_(None))
        .all()
    )
    assigned = 0
    for cycle in cycles:
        votes = Counter(
            account_by_owner[p.idea.owner_id] for p in cycle.plannings if p.idea.owner_id in account_by_owner
        )
        ranked = votes.most_common(2)
        if not ranked or (len(ranked) == 2 and ranked[0][1] == ranked[1][1]):
            continue
        cycle.owner_user_id = ranked[0][0]
        assigned += 1
    auth_service.record_event(db, "cycles_assigned", meta, actor_user_id=user.id,
                              details={"assigned": assigned, "total_unassigned": len(cycles)})
    db.commit()
    return AssignUnownedResult(assigned=assigned, still_unassigned=len(cycles) - assigned)

from collections import Counter
from typing import Dict, List, Optional, Tuple
from datetime import date
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from i18n import tr
from services._loading import planning_load_options
from services import visibility as vis
from services import trash_service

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

# Login (1B, UC-19): interface messages. English msgids, translated by tr() where used.
# HIDDEN_PLANNING also goes out as the `idea_name` of a conflict with a planning the person
# can't see: it is a label the app writes on screen, not a name, so it is translated too.
HIDDEN_PLANNING = "A planning you can't see"
MSG_NOT_VISIBLE_TO_OWNER = "This planning isn't visible to the cycle owner."


def _msg_read_only(owner_name: Optional[str]) -> str:
    return tr(
        "This cycle belongs to {owner}. You can only remove your own plannings from it.",
        owner=owner_name or tr("another person"),
    )


def _origin_label(origin: DateCandidateOrigin) -> str:
    """Where a proposed due date came from, inside a message. In English it is the raw value
    (as before); the `origin` field of the response stays the raw value in every language."""
    if origin == DateCandidateOrigin.checklist:
        return tr("checklist")
    if origin == DateCandidateOrigin.cycle:
        return tr("cycle")
    return tr("planning")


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
    """The cycle as `user` can see it (UC-19): only the visible plannings, with status and
    progress computed over them; the others become just a count."""
    visible = [p for p in cycle.plannings if vis.planning_visible(user, p)]
    completed, total, progress = _compute_progress(visible)
    cycle_status = _compute_cycle_status(visible)
    can_edit = vis.cycle_editable(user, cycle)
    # UC-19, "the other side": in someone else's cycle, only name, period, owner and my
    # plannings. The description and the count of what I can't see stay with the owner.
    return CycleResponse(
        id=cycle.id,
        name=cycle.name,
        description=cycle.description if can_edit else None,
        start_date=cycle.start_date,
        due_date=cycle.due_date,
        status=cycle_status,
        # D09: the status still comes only from the plannings (3 values); being overdue is
        # a separate indicator.
        is_overdue=bool(cycle.due_date and cycle.due_date < date.today() and cycle_status != "Finished"),
        completed_plannings=completed,
        total_plannings=total,
        progress_percentage=progress,
        created_at=cycle.created_at,
        plannings=[_serialize_planning(p) for p in visible],
        owner_user_id=cycle.owner_user_id,
        owner_name=_owner_name(db, cycle, owner_cache),
        can_edit=can_edit,
        hidden_plannings=len(cycle.plannings) - len(visible) if can_edit else 0,
    )


def _load_cycle(db: Session, cycle_id: int) -> Optional[Cycle]:
    return (
        db.query(Cycle)
        .options(*planning_load_options(Cycle.plannings))
        .filter(Cycle.id == cycle_id)
        .first()
    )


def _get_cycle_or_404(db: Session, cycle_id: int, user: AppUser) -> Cycle:
    """A cycle the person can't see answers 404, just like one that doesn't exist."""
    cycle = _load_cycle(db, cycle_id)
    if not cycle or not vis.cycle_visible(user, cycle):
        raise HTTPException(status_code=404, detail=tr("Cycle not found"))
    return cycle


def _get_editable_cycle(db: Session, cycle_id: int, user: AppUser) -> Cycle:
    """Only the cycle owner and the admins change the cycle; whoever only has a planning in it sees it read-only."""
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
        raise HTTPException(status_code=404, detail=tr("Planning not found"))
    return planning


def _out_of_period(day: date, start_date: date, due_date: Optional[date]) -> bool:
    return day < start_date or (due_date is not None and day > due_date)


def _period_label(start_date: date, due_date: Optional[date]) -> str:
    # Dates stay ISO (2026-03-01) in every language: short and unambiguous inside a sentence.
    if due_date:
        return tr("{start_date} to {due_date}", start_date=start_date, due_date=due_date)
    return tr("from {start_date} (no due date)", start_date=start_date)


def find_planning_conflicts(
    plannings: List[Planning], start_date: date, due_date: Optional[date],
    user: Optional[AppUser] = None,
) -> List[PlanningDateValidationResult]:
    """Linked plannings whose due_date falls outside the cycle period [start_date, due_date].
    With `user`, those they can't see show up without name or id (UC-19)."""
    conflicts = []
    for planning in plannings:
        if not planning.due_date or not _out_of_period(planning.due_date, start_date, due_date):
            continue
        hidden = user is not None and not vis.planning_visible(user, planning)
        period = _period_label(start_date, due_date)
        conflicts.append(
            PlanningDateValidationResult(
                planning_id=0 if hidden else planning.id,
                idea_name=tr(HIDDEN_PLANNING) if hidden else planning.idea.name,
                candidate_due_date=None if hidden else planning.due_date,
                origin=DateCandidateOrigin.planning,
                is_valid=False,
                requires_confirmation=False,
                message=(
                    tr("A planning you can't see has a due date outside the new cycle period ({period}).",
                       period=period)
                    if hidden else
                    tr("Planning due_date ({due_date}) falls outside the new cycle period ({period}).",
                       due_date=planning.due_date, period=period)
                ),
            )
        )
    return conflicts


def raise_planning_conflicts(message: str, conflicts: List[PlanningDateValidationResult]) -> None:
    # mode="json": dates and enums become text. Without it the 409 became a 500
    # ("Object of type date is not JSON serializable") — Phase 0 finding.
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
    """X01: a bind outside the period uses the same 409 with `conflicts` as the other
    date conflicts (it used to be a 400 with plain text)."""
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
    """Cycles the planning is linked to whose period doesn't fit new_due_date.
    The 409 names the cycle (even someone else's) so the member can use
    "Remove my planning from this cycle" (UC-19)."""
    if new_due_date is None:
        return []
    return [
        {
            "cycle_id": cycle.id,
            "cycle_name": cycle.name,
            "start_date": str(cycle.start_date),
            "due_date": str(cycle.due_date) if cycle.due_date else None,
            "message": tr(
                "Due date {due_date} falls outside cycle '{cycle}' ({period}).",
                due_date=new_due_date,
                cycle=cycle.name,
                period=_period_label(cycle.start_date, cycle.due_date),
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
            detail=tr("Cycle due_date cannot be earlier than start_date."),
        )
    cycle = Cycle(
        name=payload.name,
        description=payload.description,
        start_date=payload.start_date,
        due_date=payload.due_date,
        owner_user_id=user.id,  # UC-19: every cycle has an owner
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
    # Owner names in a single query (no N+1 in the list).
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
            detail=tr("Planning is already bound to this cycle."),
        )

    # UC-19: the cycle only accepts plannings its owner can see (this applies to admins too).
    if not vis.visible_to_account(db, cycle.owner_user_id, planning):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=tr(MSG_NOT_VISIBLE_TO_OWNER))

    if not cycle.due_date:
        # Without a due_date on the cycle, at least the start must be respected.
        if planning.due_date and planning.due_date < cycle.start_date:
            _raise_bind_conflict(
                planning,
                planning.due_date,
                DateCandidateOrigin.planning,
                tr("Planning due_date ({due_date}) is earlier than the cycle start_date ({start_date}).",
                   due_date=planning.due_date, start_date=cycle.start_date),
            )
        cycle.plannings.append(planning)
        _commit_bind(db)
        db.refresh(cycle)
        return cycle_view(db, user, cycle)

    candidate_date, origin = calculate_planning_candidate_due_date(planning, cycle.due_date)

    if candidate_date:
        if candidate_date < cycle.start_date or candidate_date > cycle.due_date:
            _raise_bind_conflict(
                planning,
                candidate_date,
                origin,
                tr("Calculated due_date ({candidate}) from origin '{origin}' "
                   "falls outside the cycle range ({start_date} to {due_date}).",
                   candidate=candidate_date, origin=_origin_label(origin),
                   start_date=cycle.start_date, due_date=cycle.due_date),
            )

        if not planning.due_date:
            # The proposed due date will become the planning's due date: it must also
            # respect the planning's own start and the other cycles the planning
            # is already in. Without this the bind stored due < start (and then
            # any edit of the planning gave 422) or a due date outside another cycle.
            if planning.start_date and candidate_date < planning.start_date:
                _raise_bind_conflict(
                    planning,
                    candidate_date,
                    origin,
                    tr("Calculated due_date ({candidate}) from origin '{origin}' "
                       "is earlier than the planning start_date ({start_date}).",
                       candidate=candidate_date, origin=_origin_label(origin), start_date=planning.start_date),
                )
            other_cycles = find_cycle_conflicts_for_planning_due(planning, candidate_date)
            if other_cycles:
                _raise_bind_conflict(
                    planning,
                    candidate_date,
                    origin,
                    tr("Calculated due_date ({candidate}) from origin '{origin}' "
                       "doesn't fit another cycle this planning is in. {details}",
                       candidate=candidate_date, origin=_origin_label(origin),
                       details=" ".join(c["message"] for c in other_cycles)),
                )

        if not planning.due_date and not payload.confirm_candidate_due_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail={
                    "message": tr(
                        "Planning does not have a due_date. Proposed date is "
                        "{candidate} (from {origin}). Confirmation required.",
                        candidate=candidate_date, origin=_origin_label(origin),
                    ),
                    "candidate_due_date": str(candidate_date),
                    "origin": origin.value,
                    "requires_confirmation": True,
                },
            )

        if not planning.due_date and payload.confirm_candidate_due_date:
            planning.due_date = candidate_date

    cycle.plannings.append(planning)
    _commit_bind(db)
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def _commit_bind(db: Session) -> None:
    """Two identical binds at the same time (double click, two tabs): both pass
    the "already bound" check and the second one hits the primary key of
    cycle_planning. Answers like the normal case (400), instead of 500."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == "cycle_planning_pkey":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=tr("Planning is already bound to this cycle."),
            ) from exc
        raise


def unbind_planning_from_cycle(db: Session, user: AppUser, cycle_id: int, planning_id: int) -> CycleResponse:
    """Owner/admin unlink any planning; whoever only has a planning in someone else's cycle
    can take their own out ("Remove my planning from this cycle", UC-19)."""
    cycle = _get_cycle_or_404(db, cycle_id, user)
    planning = _get_planning_or_404(db, planning_id, user)

    if planning not in cycle.plannings:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=tr("Planning is not bound to this cycle."),
        )

    cycle.plannings.remove(planning)
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def remove_hidden_plannings(db: Session, user: AppUser, cycle_id: int) -> CycleResponse:
    """ "Remove plannings you can't see from this cycle": unlinks (doesn't delete)."""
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
            detail=tr("Cycle due_date cannot be earlier than start_date."),
        )

    if new_due_date:
        conflicts = find_planning_conflicts(cycle.plannings, cycle.start_date, new_due_date, user)
        if conflicts:
            raise_planning_conflicts(
                tr("Updating cycle due_date creates conflicts with bound plannings."), conflicts
            )

    cycle.due_date = new_due_date
    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def update_cycle(db: Session, user: AppUser, cycle_id: int, payload: CycleUpdate) -> CycleResponse:
    cycle = _get_editable_cycle(db, cycle_id, user)
    updates = payload.model_dump(exclude_unset=True)

    # "Cycle owner": only an admin changes the owner (null = "Unassigned").
    if "owner_user_id" in updates:
        new_owner = updates.pop("owner_user_id")
        if new_owner != cycle.owner_user_id:
            vis.require_admin(user)
            if new_owner is not None:
                account = db.get(AppUser, new_owner)
                if account is None or not account.is_active:
                    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                                        detail=tr("Choose an active user as the cycle owner."))
            cycle.owner_user_id = new_owner

    # Effective period after the update (payload or stored value). D09: the
    # due_date may come along, so start and end are validated together and
    # nothing is saved if there is an error (the update is atomic).
    new_start = updates.get("start_date", cycle.start_date)
    new_due = updates["due_date"] if "due_date" in updates else cycle.due_date
    start_changed = new_start != cycle.start_date
    due_changed = new_due != cycle.due_date

    if start_changed or due_changed:
        if new_due and new_start > new_due:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=tr("Cycle due_date cannot be earlier than start_date."),
            )
        conflicts = find_planning_conflicts(cycle.plannings, new_start, new_due, user)
        if conflicts:
            # One whole sentence per case (not "start_date and due_date" glued together), so
            # each one can be translated as a sentence.
            if start_changed and due_changed:
                message = tr("Updating cycle start_date and due_date creates conflicts with bound plannings.")
            elif start_changed:
                message = tr("Updating cycle start_date creates conflicts with bound plannings.")
            else:
                message = tr("Updating cycle due_date creates conflicts with bound plannings.")
            raise_planning_conflicts(message, conflicts)

    for field, value in updates.items():
        setattr(cycle, field, value)

    db.commit()
    db.refresh(cycle)
    return cycle_view(db, user, cycle)


def delete_cycle(db: Session, user: AppUser, cycle_id: int) -> None:
    cycle = _get_editable_cycle(db, cycle_id, user)
    # UX review Phase 3: a copy goes to the trash (30 days, restorable) in the same transaction.
    trash_service.snapshot_cycle(db, user, cycle)
    db.delete(cycle)
    db.commit()


def assign_unowned_cycles(db: Session, user: AppUser, meta=None) -> AssignUnownedResult:
    """UC-18 step 5, "Assign old cycles" (admin): each cycle without an owner goes to the account
    that owns the MAJORITY of the linked plannings (planning owner = account of the idea's
    owner). A tie or no planning with an account → stays "Unassigned"."""
    vis.require_admin(user)
    from services import auth_service  # local import: avoids an import cycle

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

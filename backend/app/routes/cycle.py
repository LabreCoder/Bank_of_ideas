from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from auth_deps import current_user, request_meta
from database.connection import get_db
from models.user import AppUser
from schemas.cycle import (
    AssignUnownedResult,
    CycleCreate,
    CycleUpdate,
    CycleDueDateUpdate,
    CyclePlanningBind,
    CycleResponse,
)
from services import cycle_service

router = APIRouter(prefix="/cycle", tags=["Cycle"])

@router.post("/", response_model=CycleResponse, status_code=status.HTTP_201_CREATED)
def create_cycle(payload: CycleCreate, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return cycle_service.create_cycle(db, user, payload)

@router.get("/", response_model=List[CycleResponse])
def list_cycles(
    scope: Optional[Literal["all", "mine"]] = Query(default=None, description="Admins only: 'mine' shows only your own items"),
    user: AppUser = Depends(current_user),
    db: Session = Depends(get_db),
):
    return cycle_service.list_cycles(db, user, scope=scope)

# Before "/{cycle_id}" so it isn't read as an id.
@router.post("/assign-unowned", response_model=AssignUnownedResult)
def assign_unowned_cycles(request: Request, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    """ "Assign old cycles" (admin): cycles without an owner go to whoever has most of the plannings."""
    return cycle_service.assign_unowned_cycles(db, user, request_meta(request))

@router.get("/{cycle_id}", response_model=CycleResponse)
def get_cycle(cycle_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return cycle_service.get_cycle(db, user, cycle_id)

@router.put("/{cycle_id}", response_model=CycleResponse)
def update_cycle(cycle_id: int, payload: CycleUpdate, user: AppUser = Depends(current_user),
                 db: Session = Depends(get_db)):
    return cycle_service.update_cycle(db, user, cycle_id, payload)

@router.patch("/{cycle_id}/due-date", response_model=CycleResponse)
def update_cycle_due_date(
    cycle_id: int, payload: CycleDueDateUpdate, user: AppUser = Depends(current_user), db: Session = Depends(get_db)
):
    return cycle_service.update_cycle_due_date(db, user, cycle_id, payload)

@router.post("/{cycle_id}/bind", response_model=CycleResponse)
def bind_planning(
    cycle_id: int, payload: CyclePlanningBind, user: AppUser = Depends(current_user), db: Session = Depends(get_db)
):
    return cycle_service.bind_planning_to_cycle(db, user, cycle_id, payload)

@router.delete("/{cycle_id}/unbind/{planning_id}", response_model=CycleResponse)
def unbind_planning(cycle_id: int, planning_id: int, user: AppUser = Depends(current_user),
                    db: Session = Depends(get_db)):
    return cycle_service.unbind_planning_from_cycle(db, user, cycle_id, planning_id)

@router.delete("/{cycle_id}/hidden-plannings", response_model=CycleResponse)
def remove_hidden_plannings(cycle_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    """ "Remove plannings you can't see from this cycle" (cycle owner)."""
    return cycle_service.remove_hidden_plannings(db, user, cycle_id)

@router.delete("/{cycle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cycle(cycle_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    cycle_service.delete_cycle(db, user, cycle_id)

# Cria os caminhos de URL (endpoints) que o frontend vai acessar para gerenciar plannings e checklists.
from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from auth_deps import current_user
from database.connection import get_db
from models.user import AppUser
from schemas.planning import PlanningCreate, PlanningUpdate, PlanningResponse
from schemas.checklist import ChecklistItemCreate, ChecklistItemUpdate
from services import planning_service

router = APIRouter(prefix="/planning", tags=["Planning"])


@router.get("/", response_model=List[PlanningResponse])
@router.get("/plannings", response_model=List[PlanningResponse], deprecated=True)  # alias antigo (B09)
def list_planning(
    scope: Optional[Literal["all", "mine"]] = Query(default=None, description="Admins only: 'mine' shows only your own items"),
    user: AppUser = Depends(current_user),
    db: Session = Depends(get_db),
):
    return planning_service.list_plannings(db, user, scope=scope)


@router.get("/{planning_id}", response_model=PlanningResponse)
def get_planning_info(planning_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return planning_service.get_planning(db, user, planning_id)


@router.post("/", response_model=PlanningResponse, status_code=status.HTTP_201_CREATED)
def create_planning(payload: PlanningCreate, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return planning_service.create_planning(db, user, payload)


@router.put("/{planning_id}", response_model=PlanningResponse)
def update_planning_info(
    planning_id: int, payload: PlanningUpdate, user: AppUser = Depends(current_user), db: Session = Depends(get_db)
):
    return planning_service.update_planning(db, user, planning_id, payload)


@router.delete("/{planning_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_planning(planning_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    planning_service.delete_planning(db, user, planning_id)

# Cria os caminhos de URL (endpoints) que o frontend vai acessar para enviar ou pedir dados.
# Login (1B): todas as rotas exigem sessão (registrado em main.py) e só mostram
# as ideias que a pessoa pode ver (services/visibility.py).
from typing import List, Literal, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from auth_deps import current_user
from database.connection import get_db
from models.user import AppUser
from schemas.idea import IdeaCreate, IdeaUpdate, IdeaResponse
from services import idea_services

router = APIRouter(prefix="/ideas", tags=["Ideas"])

ScopeParam = Query(default=None, description="Admins only: 'mine' shows only your own items")


@router.get("/", response_model=List[IdeaResponse])
@router.get("/list", response_model=List[IdeaResponse], deprecated=True)  # alias antigo (B09)
def list_ideas(
    active: Optional[bool] = Query(default=None, description="Filter by active status"),
    scope: Optional[Literal["all", "mine"]] = ScopeParam,
    user: AppUser = Depends(current_user),
    db: Session = Depends(get_db),
):
    return idea_services.list_ideas(db, user, active=active, scope=scope)


@router.get("/{idea_id}", response_model=IdeaResponse)
def get_idea(idea_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return idea_services.get_idea(db, user, idea_id)


@router.post("/", response_model=IdeaResponse, status_code=201)
def create_idea(payload: IdeaCreate, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return idea_services.create_idea(db, user, payload)


@router.put("/{idea_id}", response_model=IdeaResponse)
def update_idea(idea_id: int, payload: IdeaUpdate, user: AppUser = Depends(current_user),
                db: Session = Depends(get_db)):
    return idea_services.update_idea(db, user, idea_id, payload)


@router.patch("/{idea_id}/toggle-active", response_model=IdeaResponse)
def toggle_idea_active(idea_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return idea_services.toggle_active(db, user, idea_id)

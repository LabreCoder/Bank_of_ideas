# Cria os caminhos de URL (endpoints) que o frontend vai acessar para listar e adicionar owners.
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from auth_deps import current_user, require_admin
from database.connection import get_db
from models.user import AppUser
from schemas.owner import OwnerCreate, OwnerUpdate, OwnerResponse, OwnerListItem
from services import owner_service

router = APIRouter(prefix="/owner", tags=["Owner"])


# Login (1B, UC-21): todos veem os nomes (campo de owner da ideia); só admin cria,
# renomeia e exclui owners (member → 403). O member muda o próprio nome em "Profile".
@router.get("/", response_model=List[OwnerListItem])
@router.get("/owners", response_model=List[OwnerListItem], deprecated=True)  # alias antigo (B09)
def list_owner(user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return owner_service.list_owners(db, include_emails=user.role == "admin")


@router.get("/{owner_id}", response_model=OwnerResponse)
def get_owner_info(owner_id: int, db: Session = Depends(get_db)):
    return owner_service.get_owner(db, owner_id)


@router.post("/", response_model=OwnerResponse, status_code=status.HTTP_201_CREATED)
def create_owner(payload: OwnerCreate, admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)):
    return owner_service.create_owner(db, payload)

@router.put("/{owner_id}", response_model=OwnerResponse)
def update_owner_info(
    owner_id: int, payload: OwnerUpdate, admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)
):
    return owner_service.update_owner(db, owner_id, payload)


@router.delete("/{owner_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_owner(owner_id: int, admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)):
    owner_service.delete_owner(db, owner_id)
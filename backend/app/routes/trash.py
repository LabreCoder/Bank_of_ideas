# Trash (UX review Phase 3, docs/ux-review/01-analysis-plan-and-execution.md): deleted plannings and
# cycles for 30 days. Everyone sees what they deleted; admins see everything.
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from auth_deps import current_user
from database.connection import get_db
from models.user import AppUser
from schemas.trash import TrashItemResponse, TrashRestoreResult
from services import trash_service

router = APIRouter(prefix="/trash", tags=["Trash"])


@router.get("/", response_model=List[TrashItemResponse])
def list_trash(user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return trash_service.list_items(db, user)


@router.post("/{item_id}/restore", response_model=TrashRestoreResult)
def restore_item(item_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    return trash_service.restore(db, user, item_id)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item_forever(item_id: int, user: AppUser = Depends(current_user), db: Session = Depends(get_db)):
    trash_service.delete_forever(db, user, item_id)

# Creates the URL paths (endpoints) the frontend calls to send or request data.
# Login (1B, UC-21): everyone sees the categories; only an admin creates, edits and removes them (member → 403).
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from auth_deps import require_admin
from database.connection import get_db
from models.user import AppUser
from schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse
from services import category_service

router = APIRouter(prefix="/category", tags=["Category"])


@router.get("/", response_model=List[CategoryResponse])
def list_category(db: Session = Depends(get_db)):
    return category_service.list_categories(db)


@router.get("/{category_id}", response_model=CategoryResponse)
def get_category_info(category_id: int, db: Session = Depends(get_db)):
    return category_service.get_category(db, category_id)


@router.post("/", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryCreate, admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)):
    return category_service.create_category(db, payload)


@router.put("/{category_id}", response_model=CategoryResponse)
def update_category_info(
    category_id: int, payload: CategoryUpdate, admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)
):
    return category_service.update_category(db, category_id, payload)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int, admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)):
    category_service.delete_category(db, category_id)
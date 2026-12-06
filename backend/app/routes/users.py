"""Account management by the admin (/users) and security log (/auth-events).

UC-02, UC-11, UC-12, UC-13, UC-14, UC-20 and SEC-10 in docs/accounts-and-login/01-use-case-specification.md.
Every route requires an admin session (member → 403).
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from auth_deps import csrf_protect, request_meta, require_admin
from database.connection import get_db
from models.user import AppUser
from schemas.auth import (
    AuthEventResponse,
    InviteResponse,
    LinkResponse,
    UserInvite,
    UserResponse,
    UserUpdate,
)
from services import user_service

router = APIRouter(tags=["Users"], dependencies=[Depends(csrf_protect)])


@router.get("/users/", response_model=List[UserResponse])
def list_users(admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)):
    return user_service.list_users(db)


@router.post("/users/", response_model=InviteResponse, status_code=status.HTTP_201_CREATED)
def invite_user(payload: UserInvite, request: Request, admin: AppUser = Depends(require_admin),
                db: Session = Depends(get_db)):
    user, link = user_service.invite_user(db, admin, payload.email, payload.role, payload.owner_id,
                                          payload.owner_name, request_meta(request))
    return InviteResponse(user=user_service.user_view(db, user), link=link)


@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(user_id: int, payload: UserUpdate, request: Request,
                admin: AppUser = Depends(require_admin), db: Session = Depends(get_db)):
    user = user_service.admin_update_user(db, admin, user_id, payload.name, payload.email, payload.role,
                                          payload.owner_id, request_meta(request))
    return user_service.user_view(db, user)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                db: Session = Depends(get_db)):
    user_service.delete_user(db, admin, user_id, request_meta(request))


@router.post("/users/{user_id}/deactivate", response_model=UserResponse)
def deactivate_user(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                    db: Session = Depends(get_db)):
    return user_service.user_view(db, user_service.deactivate(db, admin, user_id, request_meta(request)))


@router.post("/users/{user_id}/reactivate", response_model=UserResponse)
def reactivate_user(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                    db: Session = Depends(get_db)):
    return user_service.user_view(db, user_service.reactivate(db, admin, user_id, request_meta(request)))


@router.post("/users/{user_id}/anonymize", status_code=status.HTTP_204_NO_CONTENT)
def anonymize_user(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                   db: Session = Depends(get_db)):
    user_service.anonymize(db, admin, user_id, request_meta(request))


@router.post("/users/{user_id}/reset-link", response_model=LinkResponse)
def create_reset_link(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                      db: Session = Depends(get_db)):
    user = user_service.get_user(db, user_id)
    return LinkResponse(link=user_service.new_reset_link(db, user, admin, request_meta(request)))


@router.post("/users/{user_id}/invite-link", response_model=LinkResponse)
def create_invite_link(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                       db: Session = Depends(get_db)):
    return LinkResponse(link=user_service.new_invite_link(db, admin, user_id, request_meta(request)))


@router.post("/users/{user_id}/unlock", response_model=UserResponse)
def unlock_user(user_id: int, request: Request, admin: AppUser = Depends(require_admin),
                db: Session = Depends(get_db)):
    user = user_service.get_user(db, user_id)
    user_service.unlock(db, user, user.email, admin, request_meta(request))
    return user_service.user_view(db, user)


@router.get("/auth-events/", response_model=List[AuthEventResponse])
def list_auth_events(
    limit: int = Query(100, ge=1, le=500),
    before_id: Optional[int] = Query(None),
    admin: AppUser = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Read-only: the log has no editing or deletion (US-17)."""
    return user_service.list_events(db, limit=limit, before_id=before_id)

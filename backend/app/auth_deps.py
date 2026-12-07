"""FastAPI login dependencies: current session, admin and CSRF protection.

Phase 1A: used only on the /auth and /users routes. The old routes stay open;
in phase 1B the session becomes required across the whole app (SEC-12).
"""
from typing import Optional, Tuple

from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

import auth_config as cfg
from database.connection import get_db
from i18n import tr
from models.user import AppUser, UserSession
from services import auth_service as auth

# English msgids, translated by tr() where raised (i18n).
MSG_ADMIN_ONLY = "Only admins can do this."
MSG_BAD_ORIGIN = "Request blocked: unexpected origin."


def request_meta(request: Request) -> auth.RequestMeta:
    return auth.RequestMeta(
        ip=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )


def session_cookie(request: Request) -> Optional[str]:
    return request.cookies.get(cfg.SESSION_COOKIE_NAME)


def set_session_cookie(response: Response, raw: str, persistent: bool) -> None:
    response.set_cookie(
        key=cfg.SESSION_COOKIE_NAME,
        value=raw,
        httponly=True,
        secure=cfg.SESSION_COOKIE_SECURE,
        samesite="lax",
        path="/",
        # No max_age = browser session cookie; with "Keep me signed in", 30 days.
        max_age=int(cfg.SESSION_PERSISTENT_ABSOLUTE.total_seconds()) if persistent else None,
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=cfg.SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=cfg.SESSION_COOKIE_SECURE,
        samesite="lax",
    )


def csrf_protect(request: Request) -> None:
    """SEC-05: on POST/PUT/PATCH/DELETE, Origin (or Referer) must be APP_ORIGIN and the
    X-Requested-With: BankOfIdeas header must be present."""
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    origin = request.headers.get("origin")
    referer = request.headers.get("referer")
    if origin:
        ok_origin = origin.rstrip("/") == cfg.APP_ORIGIN
    elif referer:
        ok_origin = referer == cfg.APP_ORIGIN or referer.startswith(cfg.APP_ORIGIN + "/")
    else:
        ok_origin = False
    ok_header = request.headers.get(cfg.CSRF_HEADER) == cfg.CSRF_HEADER_VALUE
    if not (ok_origin and ok_header):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=tr(MSG_BAD_ORIGIN))


def current_session(request: Request, db: Session = Depends(get_db)) -> Tuple[UserSession, AppUser]:
    found = auth.resolve_session(db, session_cookie(request))
    if found is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=tr(auth.MSG_NOT_SIGNED_IN))
    return found


def current_user(found: Tuple[UserSession, AppUser] = Depends(current_session)) -> AppUser:
    return found[1]


def require_admin(user: AppUser = Depends(current_user)) -> AppUser:
    # The role is read from the database on every request: a role change takes effect immediately.
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=tr(MSG_ADMIN_ONLY))
    return user

"""Account management by the admin and from the command line.

UC-01, UC-02, UC-10, UC-11, UC-12, UC-13, UC-17, UC-20 in docs/accounts-and-login/01-use-case-specification.md.
"""
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import auth_config as cfg
from models.cycle import Cycle
from models.idea import Idea
from models.owner import Owner
from i18n import tr
from models.user import AppUser, AuthEvent, AuthToken
from services import auth_service as auth
from services import security

# English msgids, translated by tr() where raised (the CLI shows them in English).
MSG_EMAIL_EXISTS = "An account with this email already exists."
MSG_EMAIL_DEACTIVATED = "This email belongs to a deactivated account. Reactivate it instead."
MSG_EMAIL_IN_USE = "This email is already in use."
MSG_LAST_ADMIN = "There must be at least one active admin."
MSG_SELF = "You can't do this to your own account. Ask another admin."
MSG_HAS_DATA = (
    "This user still has ideas or cycles. Deactivate the account, "
    "or anonymize it if their personal data must be removed."
)
MSG_OWNER_TAKEN = "This owner is already linked to another account."
MSG_NAME_REQUIRED = "Name is required."
MSG_NOT_INVITED = "This account is already active. Create a reset link instead."
MSG_STILL_INVITED = "This user hasn't accepted the invitation yet. Create a new invitation link instead."
MSG_USER_NOT_FOUND = "User not found"
MSG_INVALID_EMAIL = "Enter a valid email address."
MSG_OWN_EMAIL = "Change your own email in Profile, with your current password."
MSG_LINK_HAS_IDEAS = "This account already has ideas. Change its owner in Settings → Users instead."


def _err(code: int, detail: str) -> HTTPException:
    return HTTPException(status_code=code, detail=detail)


def _validate_email(email: str) -> str:
    email_n = security.normalize_email(email)
    local, _, domain = email_n.partition("@")
    if not local or "." not in domain or " " in email_n or len(email_n) > 254:
        raise _err(status.HTTP_422_UNPROCESSABLE_CONTENT, tr(MSG_INVALID_EMAIL))
    return email_n


def get_user(db: Session, user_id: int) -> AppUser:
    user = db.get(AppUser, user_id)
    if user is None:
        raise _err(status.HTTP_404_NOT_FOUND, tr(MSG_USER_NOT_FOUND))
    return user


# --------------------------------------------------------------- status (UC-11)

def user_status(db: Session, user: AppUser) -> str:
    if not user.is_active:
        return "Deactivated"
    if user.password_hash is None:
        valid_invite = (
            db.query(AuthToken.id)
            .filter(
                AuthToken.user_id == user.id,
                AuthToken.purpose == "invite",
                AuthToken.used_at.is_(None),
                AuthToken.expires_at > auth.utcnow(),
            )
            .first()
        )
        return "Invited" if valid_invite else "Invitation expired"
    if auth.is_locked(db, user.email):
        return "Locked"
    return "Active"


def user_view(db: Session, user: AppUser) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "name": auth.owner_name(db, user),
        "role": user.role,
        "is_active": user.is_active,
        "status": user_status(db, user),
        "owner_id": user.owner_id,
        "created_at": user.created_at,
        "last_login_at": user.last_login_at,
        "has_data": _has_data(db, user),
    }


def list_users(db: Session) -> List[dict]:
    users = db.query(AppUser).order_by(func.lower(AppUser.email)).all()
    return [user_view(db, u) for u in users]


# ------------------------------------------------------ last-admin lock

def _lock_admins(db: Session) -> List[AppUser]:
    """Locks the active admin accounts until the end of the transaction (R-11): two
    simultaneous demote/deactivate actions can't bring the admins down to zero. An admin
    who is only invited (no password) doesn't count: they can't sign in yet."""
    return (
        db.query(AppUser)
        .filter(AppUser.role == "admin", AppUser.is_active.is_(True), AppUser.password_hash.isnot(None))
        .order_by(AppUser.id)
        .with_for_update()
        .all()
    )


def _ensure_not_last_admin(db: Session, user: AppUser) -> None:
    if user.role != "admin" or not user.is_active or user.password_hash is None:
        return
    admins = _lock_admins(db)
    if len([a for a in admins if a.id != user.id]) == 0:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_LAST_ADMIN))


def _ensure_not_self(actor: AppUser, target: AppUser) -> None:
    if actor.id == target.id:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_SELF))


# ---------------------------------------------------------- account owner

def _owner_has_account(db: Session, owner_id: int, except_user_id: Optional[int] = None) -> bool:
    q = db.query(AppUser.id).filter(AppUser.owner_id == owner_id)
    if except_user_id is not None:
        q = q.filter(AppUser.id != except_user_id)
    return q.first() is not None


def _resolve_owner(db: Session, owner_id: Optional[int], owner_name: Optional[str]) -> Owner:
    """Existing owner WITHOUT an account, or a new one with the given name."""
    if owner_id is not None:
        owner = db.get(Owner, owner_id)
        if owner is None:
            raise _err(status.HTTP_404_NOT_FOUND, tr("Owner not found"))
        if _owner_has_account(db, owner_id):
            raise _err(status.HTTP_409_CONFLICT, tr(MSG_OWNER_TAKEN))
        return owner
    name = (owner_name or "").strip()
    if not name:
        raise _err(status.HTTP_422_UNPROCESSABLE_CONTENT, tr(MSG_NAME_REQUIRED))
    owner = Owner(name=name)
    db.add(owner)
    db.flush()
    return owner


def owners_without_account(db: Session) -> List[Owner]:
    return (
        db.query(Owner)
        .outerjoin(AppUser, AppUser.owner_id == Owner.id)
        .filter(AppUser.id.is_(None))
        .order_by(Owner.name, Owner.id)
        .all()
    )


def _check_email_free(db: Session, email_n: str, except_user_id: Optional[int] = None, for_invite: bool = False) -> None:
    existing = auth.find_user_by_email(db, email_n)
    if existing is None or existing.id == except_user_id:
        return
    if for_invite and not existing.is_active:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_EMAIL_DEACTIVATED))
    raise _err(status.HTTP_409_CONFLICT, tr(MSG_EMAIL_EXISTS) if for_invite else tr(MSG_EMAIL_IN_USE))


# ------------------------------------------------------------ create accounts

def create_admin(
    db: Session,
    email: str,
    password: str,
    name: Optional[str] = None,
    owner_id: Optional[int] = None,
) -> AppUser:
    """UC-01 (command line). Also used to create other admins later."""
    email_n = _validate_email(email)
    _check_email_free(db, email_n, for_invite=True)
    owner = _resolve_owner(db, owner_id, name)
    auth.require_valid_password(password, None, email_n, owner.name)
    now = auth.utcnow()
    user = AppUser(
        email=email_n,
        password_hash=security.hash_password(password),
        role="admin",
        is_active=True,
        owner_id=owner.id,
        password_changed_at=now,
        notices_seen_at=now,
    )
    db.add(user)
    db.flush()
    auth.record_event(db, "admin_created", auth.CLI, target_user_id=user.id, actor_kind="cli")
    db.commit()
    db.refresh(user)
    return user


def invite_user(
    db: Session,
    actor: AppUser,
    email: str,
    role: str,
    owner_id: Optional[int],
    owner_name: Optional[str],
    meta: auth.RequestMeta,
):
    """UC-02. Account without a password + 72 h invite. Returns (account, link)."""
    email_n = _validate_email(email)
    _check_email_free(db, email_n, for_invite=True)
    owner = _resolve_owner(db, owner_id, owner_name)
    user = AppUser(email=email_n, password_hash=None, role=role, is_active=True, owner_id=owner.id)
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_EMAIL_EXISTS))
    raw = auth.create_token(db, user.id, "invite", cfg.INVITE_TTL, created_by_user_id=actor.id)
    auth.record_event(db, "invite_created", meta, actor_user_id=actor.id, target_user_id=user.id,
                      details={"role": role})
    db.commit()
    db.refresh(user)
    return user, auth.invite_link(raw)


def new_invite_link(db: Session, actor: AppUser, user_id: int, meta: auth.RequestMeta) -> str:
    user = get_user(db, user_id)
    if not user.is_active:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_EMAIL_DEACTIVATED))
    if user.password_hash is not None:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_NOT_INVITED))
    raw = auth.create_token(db, user.id, "invite", cfg.INVITE_TTL, created_by_user_id=actor.id)
    auth.record_event(db, "invite_created", meta, actor_user_id=actor.id, target_user_id=user.id,
                      details={"renewed": True})
    db.commit()
    return auth.invite_link(raw)


def new_reset_link(db: Session, user: AppUser, actor: Optional[AppUser], meta: auth.RequestMeta) -> str:
    """UC-13 (admin, 24 h) and UC-17 (command line, 1 h)."""
    if not user.is_active:
        raise _err(status.HTTP_409_CONFLICT, tr("This account is deactivated. Reactivate it first."))
    if user.password_hash is None:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_STILL_INVITED))
    ttl = cfg.RESET_TTL_ADMIN if actor is not None else cfg.RESET_TTL_CLI
    raw = auth.create_token(db, user.id, "reset", ttl, created_by_user_id=actor.id if actor else None)
    auth.record_event(db, "reset_link_created", meta, actor_user_id=actor.id if actor else None,
                      target_user_id=user.id)
    db.commit()
    return auth.reset_link(raw)


# --------------------------------------------------------- edit accounts

def update_profile(db: Session, user: AppUser, name: Optional[str], email: Optional[str],
                   current_password: Optional[str], meta: auth.RequestMeta) -> AppUser:
    """UC-10: the person changes their own name and e-mail (e-mail requires the current password).
    Everything is validated before any change: a wrong current password records the failure
    (it counts toward the lockout) without also saving a name change."""
    if name is not None and not name.strip():
        raise _err(status.HTTP_422_UNPROCESSABLE_CONTENT, tr(MSG_NAME_REQUIRED))
    email_n = _validate_email(email) if email is not None else None
    if email_n is not None and email_n != user.email:
        auth.verify_current_password(db, user, current_password, meta, where="change_email")
        _check_email_free(db, email_n, except_user_id=user.id)
        _change_email(db, user, email_n, actor=user, meta=meta)
    if name is not None:
        db.get(Owner, user.owner_id).name = name.strip()
    user.updated_at = auth.utcnow()
    auth.record_event(db, "user_updated", meta, actor_user_id=user.id, target_user_id=user.id)
    db.commit()
    db.refresh(user)
    return user


def set_language(db: Session, user: AppUser, language: str) -> AppUser:
    """The person's interface language ("en" or "pt-BR"), kept in the account so it follows them
    to any computer (decision L-1 in docs/translation/01-analysis-plan-and-execution.md).
    A preference, not a security change: nothing goes to the security log."""
    user.language = language
    user.updated_at = auth.utcnow()
    db.commit()
    db.refresh(user)
    return user


def _change_email(db: Session, user: AppUser, email_n: str, actor: AppUser, meta: auth.RequestMeta) -> None:
    before = user.email
    user.email = email_n
    auth.revoke_tokens(db, user.id)
    auth.record_event(db, "email_changed", meta, actor_user_id=actor.id, target_user_id=user.id,
                      details={"from": security.mask_email(before), "to": security.mask_email(email_n)})


def admin_update_user(db: Session, actor: AppUser, user_id: int, name: Optional[str], email: Optional[str],
                      role: Optional[str], owner_id: Optional[int], meta: auth.RequestMeta) -> AppUser:
    """UC-11: name, e-mail, role and linked owner."""
    user = get_user(db, user_id)
    if actor.id == user.id and email is not None and security.normalize_email(email) != user.email:
        # One's own e-mail only changes in "Profile", with the current password (UC-10; 1A review, finding 6).
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_OWN_EMAIL))
    if role is not None and role != user.role:
        _ensure_not_self(actor, user)
        if role != "admin":
            _ensure_not_last_admin(db, user)
        auth.record_event(db, "user_role_changed", meta, actor_user_id=actor.id, target_user_id=user.id,
                          details={"from": user.role, "to": role})
        user.role = role
    if owner_id is not None and owner_id != user.owner_id:
        new_owner = db.get(Owner, owner_id)
        if new_owner is None:
            raise _err(status.HTTP_404_NOT_FOUND, tr("Owner not found"))
        if _owner_has_account(db, owner_id, except_user_id=user.id):
            raise _err(status.HTTP_409_CONFLICT, tr(MSG_OWNER_TAKEN))
        auth.record_event(db, "owner_linked", meta, actor_user_id=actor.id, target_user_id=user.id,
                          details={"from_owner_id": user.owner_id, "to_owner_id": owner_id})
        user.owner_id = owner_id
        db.flush()
    if name is not None:
        if not name.strip():
            raise _err(status.HTTP_422_UNPROCESSABLE_CONTENT, tr(MSG_NAME_REQUIRED))
        db.get(Owner, user.owner_id).name = name.strip()
    if email is not None:
        email_n = _validate_email(email)
        if email_n != user.email:
            _check_email_free(db, email_n, except_user_id=user.id)
            _change_email(db, user, email_n, actor=actor, meta=meta)
    user.updated_at = auth.utcnow()
    auth.record_event(db, "user_updated", meta, actor_user_id=actor.id, target_user_id=user.id)
    db.commit()
    db.refresh(user)
    return user


# ------------------------------------------- deactivate, reactivate, delete (UC-12)

def deactivate(db: Session, actor: AppUser, user_id: int, meta: auth.RequestMeta) -> AppUser:
    user = get_user(db, user_id)
    _ensure_not_self(actor, user)
    if not user.is_active:
        return user
    _ensure_not_last_admin(db, user)
    user.is_active = False
    user.updated_at = auth.utcnow()
    auth.revoke_all_sessions(db, user.id)
    auth.revoke_tokens(db, user.id)
    auth.record_event(db, "user_deactivated", meta, actor_user_id=actor.id, target_user_id=user.id)
    db.commit()
    db.refresh(user)
    return user


def reactivate(db: Session, actor: AppUser, user_id: int, meta: auth.RequestMeta) -> AppUser:
    user = get_user(db, user_id)
    if user.is_active:
        return user
    user.is_active = True
    user.updated_at = auth.utcnow()
    auth.record_event(db, "user_reactivated", meta, actor_user_id=actor.id, target_user_id=user.id)
    db.commit()
    db.refresh(user)
    return user


def _has_data(db: Session, user: AppUser) -> bool:
    ideas = (
        db.query(Idea.id)
        .filter((Idea.created_by_user_id == user.id) | (Idea.owner_id == user.owner_id))
        .first()
    )
    cycles = db.query(Cycle.id).filter(Cycle.owner_user_id == user.id).first()
    return ideas is not None or cycles is not None


def delete_user(db: Session, actor: AppUser, user_id: int, meta: auth.RequestMeta) -> None:
    """Only an account without data; the owner is left without an account."""
    user = get_user(db, user_id)
    _ensure_not_self(actor, user)
    _ensure_not_last_admin(db, user)
    if _has_data(db, user):
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_HAS_DATA))
    auth.record_event(db, "user_deleted", meta, actor_user_id=actor.id, target_user_id=None,
                      details={"user_id": user.id})
    db.delete(user)
    db.commit()


def anonymize(db: Session, actor: AppUser, user_id: int, meta: auth.RequestMeta) -> None:
    """UC-20: deletes the account, sessions and tokens; the owner becomes "Former user #id"; ideas stay;
    cycles are left without an owner; the log about the person loses IP, browser and e-mails."""
    user = get_user(db, user_id)
    _ensure_not_self(actor, user)
    _ensure_not_last_admin(db, user)
    owner = db.get(Owner, user.owner_id)
    if owner is not None:
        owner.name = f"Former user #{owner.id}"
    db.query(Cycle).filter(Cycle.owner_user_id == user.id).update({Cycle.owner_user_id: None})
    events = (
        db.query(AuthEvent)
        .filter((AuthEvent.target_user_id == user.id) | (AuthEvent.actor_user_id == user.id))
        .all()
    )
    for ev in events:
        ev.ip = None
        ev.user_agent = None
        if ev.details:
            ev.details = {k: v for k, v in ev.details.items() if k not in ("from", "to")}
    auth.record_event(db, "user_anonymized", meta, actor_user_id=actor.id, target_user_id=None)
    db.delete(user)
    db.commit()


def unlock(db: Session, user: Optional[AppUser], email: str, actor: Optional[AppUser],
           meta: auth.RequestMeta) -> None:
    """UC-14: clears the e-mail's failures (admin "Unlock" or `cli unlock --email`)."""
    auth.clear_failures(db, email)
    auth.record_event(db, "account_unlocked", meta, actor_user_id=actor.id if actor else None,
                      target_user_id=user.id if user else None)
    db.commit()


def link_owner(db: Session, owner_id: int, email: str) -> AppUser:
    """UC-17 `cli link-owner`: links an owner without an account to an account that has no ideas yet."""
    user = auth.find_user_by_email(db, email)
    if user is None:
        raise _err(status.HTTP_404_NOT_FOUND, tr(MSG_USER_NOT_FOUND))
    owner = db.get(Owner, owner_id)
    if owner is None:
        raise _err(status.HTTP_404_NOT_FOUND, tr("Owner not found"))
    if _owner_has_account(db, owner_id, except_user_id=user.id):
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_OWNER_TAKEN))
    has_ideas = (
        db.query(Idea.id)
        .filter((Idea.created_by_user_id == user.id) | (Idea.owner_id == user.owner_id))
        .first()
    )
    if has_ideas is not None:
        raise _err(status.HTTP_409_CONFLICT, tr(MSG_LINK_HAS_IDEAS))
    before = user.owner_id
    user.owner_id = owner_id
    user.updated_at = auth.utcnow()
    auth.record_event(db, "owner_linked", auth.CLI, target_user_id=user.id, actor_kind="cli",
                      details={"from_owner_id": before, "to_owner_id": owner_id})
    db.commit()
    db.refresh(user)
    return user


def list_events(db: Session, limit: int = 100, before_id: Optional[int] = None) -> List[dict]:
    q = db.query(AuthEvent)
    if before_id is not None:
        q = q.filter(AuthEvent.id < before_id)
    events = q.order_by(AuthEvent.id.desc()).limit(max(1, min(limit, 500))).all()
    ids = {e.actor_user_id for e in events} | {e.target_user_id for e in events}
    ids.discard(None)
    emails = {u.id: u.email for u in db.query(AppUser).filter(AppUser.id.in_(ids)).all()} if ids else {}
    return [
        {
            "id": e.id,
            "at": e.at,
            "event": e.event,
            "actor": "cli" if e.actor_kind == "cli" else emails.get(e.actor_user_id),
            "target": emails.get(e.target_user_id),
            "ip": e.ip,
            "user_agent": e.user_agent,
            "details": e.details,
        }
        for e in events
    ]

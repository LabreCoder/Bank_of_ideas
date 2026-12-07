"""Authentication flows: sessions, tokens, attempt limits, log and login.

Specification: docs/accounts-and-login/01-use-case-specification.md (UC-03..UC-09, UC-14, SEC-04..SEC-10).
Everything that must hold across the 2 production processes lives in PostgreSQL.
"""
import threading
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, text, update
from sqlalchemy.orm import Session

import auth_config as cfg
from i18n import format_date, tr
from models.owner import Owner
from models.user import AppUser, AuthEvent, AuthToken, LoginAttempt, UserSession
from services import security

# Interface messages (English, defined once — docs/accounts-and-login/01-use-case-specification.md).
# They are the msgids of the translation: tr() where raised (the CLI prints them in English).
MSG_BAD_CREDENTIALS = "Incorrect email or password."
MSG_LOCKED = "Too many failed attempts. Try again later, or ask an admin to unlock your account."
MSG_IP_LIMIT = "Too many attempts from this network. Try again in a few minutes."
MSG_INVITE_INVALID = "This invitation link is no longer valid. Ask an admin for a new one."
MSG_RESET_INVALID = "This reset link is no longer valid. Ask an admin for a new one."
MSG_NOT_SIGNED_IN = "Not signed in."
MSG_CURRENT_PASSWORD = "Current password is incorrect."
MSG_SAME_PASSWORD = "Choose a password different from the current one."
MSG_PASSWORDS_DONT_MATCH = "Passwords don't match."


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class RequestMeta:
    ip: Optional[str] = None
    user_agent: Optional[str] = None

    @property
    def short_agent(self) -> Optional[str]:
        return self.user_agent[:255] if self.user_agent else None


CLI = RequestMeta(ip=None, user_agent="cli")


# ---------------------------------------------------------------- log (SEC-10)

def record_event(
    db: Session,
    event: str,
    meta: Optional[RequestMeta] = None,
    actor_user_id: Optional[int] = None,
    target_user_id: Optional[int] = None,
    actor_kind: Optional[str] = None,
    details: Optional[dict] = None,
) -> None:
    """Records a security event. Never receives a password, token or hash. Doesn't commit."""
    meta = meta or RequestMeta()
    db.add(
        AuthEvent(
            event=event,
            actor_user_id=actor_user_id,
            actor_kind=actor_kind or ("cli" if meta is CLI else None),
            target_user_id=target_user_id,
            ip=meta.ip,
            user_agent=meta.short_agent if meta is not CLI else None,
            details=details,
        )
    )


# ---------------------------------------------------- attempts (UC-14, SEC-06)

def record_attempt(db: Session, success: bool, meta: RequestMeta, email: Optional[str] = None) -> None:
    db.add(
        LoginAttempt(
            identifier_key=security.email_key(email) if email else None,
            ip=meta.ip,
            success=success,
        )
    )


def is_locked(db: Session, email: str) -> bool:
    """5 consecutive failures for the same e-mail, within 15 min of each other, and the last one less than 15 min ago."""
    key = security.email_key(email)
    recent = (
        db.query(LoginAttempt)
        .filter(LoginAttempt.identifier_key == key)
        .order_by(LoginAttempt.at.desc(), LoginAttempt.id.desc())
        .limit(cfg.LOCKOUT_FAILURES)
        .all()
    )
    if len(recent) < cfg.LOCKOUT_FAILURES or any(a.success for a in recent):
        return False
    newest, oldest = recent[0].at, recent[-1].at
    return (newest - oldest) <= cfg.LOCKOUT_WINDOW and (utcnow() - newest) < cfg.LOCKOUT_WINDOW


def lock_email(db: Session, email: str) -> None:
    """Serializes attempts for the same e-mail until the end of the transaction (PostgreSQL
    advisory lock, holds across the 2 processes). Without it, parallel logins would all pass
    the lockout check before any failure was recorded (1A review, finding 1)."""
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:k))"), {"k": security.email_key(email)})


def verify_current_password(db: Session, user: AppUser, password: Optional[str], meta: RequestMeta,
                            where: str) -> None:
    """"Current password" (UC-09, UC-10): counts toward the lockout like a failed login.
    Locked account → 429 (not 401: the session stays valid)."""
    check_ip_limit(db, meta)
    lock_email(db, user.email)
    if is_locked(db, user.email):
        db.rollback()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=tr(MSG_LOCKED))
    if not security.verify_password(user.password_hash, password or ""):
        record_attempt(db, success=False, meta=meta, email=user.email)
        record_event(db, "login_failure", meta, actor_user_id=user.id, target_user_id=user.id,
                     details={"where": where})
        db.flush()
        if is_locked(db, user.email):
            record_event(db, "lockout", meta, target_user_id=user.id)
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=tr(MSG_CURRENT_PASSWORD))


def clear_failures(db: Session, email: str) -> None:
    db.execute(
        delete(LoginAttempt).where(
            LoginAttempt.identifier_key == security.email_key(email),
            LoginAttempt.success.is_(False),
        )
    )


def check_ip_limit(db: Session, meta: RequestMeta) -> None:
    """100 failures per IP in 15 min on the public auth routes → 429."""
    if not meta.ip:
        return
    since = utcnow() - cfg.IP_WINDOW
    failures = (
        db.query(func.count(LoginAttempt.id))
        .filter(LoginAttempt.ip == meta.ip, LoginAttempt.success.is_(False), LoginAttempt.at >= since)
        .scalar()
    )
    if failures >= cfg.IP_FAILURES:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=tr(MSG_IP_LIMIT))


def _ip_failure(db: Session, meta: RequestMeta) -> None:
    """A failure that counts only per IP (invalid token etc.). Immediate commit, since the response is an error."""
    record_attempt(db, success=False, meta=meta)
    db.commit()


# ------------------------------------------------------------ sessions (SEC-04)

def create_session(db: Session, user: AppUser, persistent: bool, meta: RequestMeta) -> str:
    raw = security.new_token()
    now = utcnow()
    absolute = cfg.SESSION_PERSISTENT_ABSOLUTE if persistent else cfg.SESSION_ABSOLUTE
    db.add(
        UserSession(
            user_id=user.id,
            token_hash=security.sha256_hex(raw),
            created_at=now,
            last_seen_at=now,
            expires_at=now + absolute,
            persistent=persistent,
            ip=meta.ip,
            user_agent=meta.short_agent,
        )
    )
    return raw


def resolve_session(db: Session, raw: Optional[str]) -> Optional[Tuple[UserSession, AppUser]]:
    """Valid session → (session, account); otherwise None. Updates last_seen_at every 5 min."""
    if not raw:
        return None
    session = (
        db.query(UserSession)
        .filter(UserSession.token_hash == security.sha256_hex(raw), UserSession.revoked_at.is_(None))
        .first()
    )
    if session is None:
        return None
    now = utcnow()
    idle = cfg.SESSION_PERSISTENT_IDLE if session.persistent else cfg.SESSION_IDLE
    if now >= session.expires_at or now - session.last_seen_at >= idle:
        return None
    user = db.get(AppUser, session.user_id)
    if user is None or not user.is_active or user.password_hash is None:
        return None
    if now - session.last_seen_at >= cfg.SESSION_TOUCH_INTERVAL:
        session.last_seen_at = now
        db.commit()
    return session, user


def revoke_session(db: Session, raw: Optional[str]) -> Optional[UserSession]:
    if not raw:
        return None
    session = (
        db.query(UserSession)
        .filter(UserSession.token_hash == security.sha256_hex(raw), UserSession.revoked_at.is_(None))
        .first()
    )
    if session is not None:
        session.revoked_at = utcnow()
    return session


def revoke_all_sessions(db: Session, user_id: int, except_session_id: Optional[int] = None) -> None:
    stmt = update(UserSession).where(UserSession.user_id == user_id, UserSession.revoked_at.is_(None))
    if except_session_id is not None:
        stmt = stmt.where(UserSession.id != except_session_id)
    db.execute(stmt.values(revoked_at=utcnow()))


# ------------------------------------------------------------ tokens (SEC-07)

def create_token(
    db: Session,
    user_id: int,
    purpose: str,
    ttl: timedelta,
    created_by_user_id: Optional[int] = None,
) -> str:
    """New invite/reset token; the previous one with the same purpose stops working.
    Locks the account row: two simultaneous clicks wait for each other instead of
    colliding on the "one active token" index (1A review, finding 7)."""
    db.query(AppUser.id).filter(AppUser.id == user_id).with_for_update().first()
    revoke_tokens(db, user_id, purpose)
    raw = security.new_token()
    db.add(
        AuthToken(
            user_id=user_id,
            purpose=purpose,
            token_hash=security.sha256_hex(raw),
            created_by_user_id=created_by_user_id,
            expires_at=utcnow() + ttl,
        )
    )
    return raw


def revoke_tokens(db: Session, user_id: int, purpose: Optional[str] = None) -> None:
    stmt = delete(AuthToken).where(AuthToken.user_id == user_id, AuthToken.used_at.is_(None))
    if purpose:
        stmt = stmt.where(AuthToken.purpose == purpose)
    db.execute(stmt)
    db.flush()


def _token_is_usable(token: AuthToken, user: Optional[AppUser]) -> bool:
    if user is None or not user.is_active:
        return False
    if token.purpose == "invite":
        return user.password_hash is None
    return user.password_hash is not None


def find_valid_token(db: Session, raw: str, purpose: str) -> Optional[Tuple[AuthToken, AppUser]]:
    """Validates without consuming (POST /auth/token/check never consumes)."""
    if not raw:
        return None
    token = (
        db.query(AuthToken)
        .filter(
            AuthToken.token_hash == security.sha256_hex(raw),
            AuthToken.purpose == purpose,
            AuthToken.used_at.is_(None),
            AuthToken.expires_at > utcnow(),
        )
        .first()
    )
    if token is None:
        return None
    user = db.get(AppUser, token.user_id)
    return (token, user) if _token_is_usable(token, user) else None


def consume_token(db: Session, raw: str, purpose: str) -> Optional[AuthToken]:
    """Atomic consumption: two simultaneous submissions of the same token → only one wins."""
    if not raw:
        return None
    row = db.execute(
        update(AuthToken)
        .where(
            AuthToken.token_hash == security.sha256_hex(raw),
            AuthToken.purpose == purpose,
            AuthToken.used_at.is_(None),
            AuthToken.expires_at > utcnow(),
        )
        .values(used_at=utcnow())
        .returning(AuthToken.id)
    ).first()
    if row is None:
        return None
    token = db.get(AuthToken, row[0])
    if not _token_is_usable(token, db.get(AppUser, token.user_id)):
        return None
    return token


def app_link(path: str, raw_token: str) -> str:
    """Links always built from APP_ORIGIN; token in the fragment (#token=), which isn't sent to the server."""
    return f"{cfg.APP_ORIGIN}{path}#token={raw_token}"


def invite_link(raw: str) -> str:
    return app_link("/accept-invite", raw)


def reset_link(raw: str) -> str:
    return app_link("/reset-password", raw)


# -------------------------------------------------------------- utilities

def find_user_by_email(db: Session, email: str) -> Optional[AppUser]:
    return db.query(AppUser).filter(func.lower(AppUser.email) == security.normalize_email(email)).first()


def require_valid_password(password: str, confirm: Optional[str], email: str, name: Optional[str]) -> None:
    if confirm is not None and password != confirm:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=tr(MSG_PASSWORDS_DONT_MATCH))
    problems = security.password_problems(password, email=email, name=name)
    if problems:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=tr(problems[0]))


def owner_name(db: Session, user: AppUser) -> Optional[str]:
    owner = db.get(Owner, user.owner_id)
    return owner.name if owner else None


def admin_exists(db: Session) -> bool:
    return (
        db.query(AppUser.id)
        .filter(AppUser.role == "admin", AppUser.is_active.is_(True), AppUser.password_hash.isnot(None))
        .first()
        is not None
    )


# --------------------------------------------------- account notices (UC-04)

def pending_notices(db: Session, user: AppUser) -> List[str]:
    """Notices about what someone else did to the account since the last time they were shown."""
    since = user.notices_seen_at or user.created_at
    events = (
        db.query(AuthEvent)
        .filter(
            AuthEvent.target_user_id == user.id,
            AuthEvent.at > since,
            AuthEvent.event.in_(["password_reset_completed", "email_changed"]),
        )
        .order_by(AuthEvent.at)
        .all()
    )
    notices = []
    for ev in events:
        when = format_date(ev.at)  # "Dec 7, 2026" / "7 de dez. de 2026"
        details = ev.details or {}
        if ev.event == "password_reset_completed" and details.get("by_someone_else"):
            notices.append(tr("Your password was reset by an admin on {date}.", date=when))
        elif ev.event == "email_changed" and ev.actor_user_id != user.id:
            notices.append(tr("Your email was changed by an admin on {date}.", date=when))
    return notices


# ------------------------------------------------------------- cleanup

_cleanup_lock = threading.Lock()
_last_cleanup: Optional[datetime] = None


def cleanup(db: Session, force: bool = False) -> dict:
    """Deletes expired/revoked sessions, expired or used tokens, attempts older
    than 24 h and log entries beyond retention. No scheduler: runs at most once per hour per process,
    on login, and through the `cli cleanup` command (force=True)."""
    global _last_cleanup
    now = utcnow()
    with _cleanup_lock:
        if not force and _last_cleanup and now - _last_cleanup < cfg.CLEANUP_INTERVAL:
            return {}
        _last_cleanup = now

    idle_cutoff = now - max(cfg.SESSION_PERSISTENT_IDLE, cfg.SESSION_IDLE)
    counts = {
        "sessions": db.execute(
            delete(UserSession).where(
                or_(
                    UserSession.expires_at <= now,
                    UserSession.revoked_at.isnot(None),
                    UserSession.last_seen_at <= idle_cutoff,
                )
            )
        ).rowcount,
        "tokens": db.execute(
            delete(AuthToken).where(or_(AuthToken.expires_at <= now, AuthToken.used_at.isnot(None)))
        ).rowcount,
        "login_attempts": db.execute(
            delete(LoginAttempt).where(LoginAttempt.at <= now - cfg.LOGIN_ATTEMPT_RETENTION)
        ).rowcount,
        "auth_events": db.execute(
            delete(AuthEvent).where(AuthEvent.at <= now - timedelta(days=cfg.AUTH_LOG_RETENTION_DAYS))
        ).rowcount,
    }
    db.commit()
    return counts


# ---------------------------------------------------------------- flows

def login(db: Session, email: str, password: str, persistent: bool, meta: RequestMeta):
    """UC-04. Returns (account, session token, notices). Same messages for a nonexistent,
    deactivated or only-invited account or a wrong password (SEC-09)."""
    check_ip_limit(db, meta)
    cleanup(db)
    email_n = security.normalize_email(email)
    lock_email(db, email_n)

    if is_locked(db, email_n):
        record_attempt(db, success=False, meta=meta, email=email_n)
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=tr(MSG_LOCKED))

    user = find_user_by_email(db, email_n)
    if user is None:
        security.burn_dummy_hash(password)
        ok = False
    else:
        ok = security.verify_password(user.password_hash, password) and user.is_active

    if not ok:
        record_attempt(db, success=False, meta=meta, email=email_n)
        record_event(db, "login_failure", meta, target_user_id=user.id if user else None)
        db.flush()
        if is_locked(db, email_n):
            record_event(db, "lockout", meta, target_user_id=user.id if user else None)
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=tr(MSG_BAD_CREDENTIALS))

    if security.needs_rehash(user.password_hash):
        user.password_hash = security.hash_password(password)
    record_attempt(db, success=True, meta=meta, email=email_n)
    notices = pending_notices(db, user)
    now = utcnow()
    user.last_login_at = now
    user.notices_seen_at = now
    raw = create_session(db, user, persistent, meta)
    record_event(db, "login_success", meta, actor_user_id=user.id, target_user_id=user.id)
    db.commit()
    db.refresh(user)
    return user, raw, notices


def logout(db: Session, raw: Optional[str], meta: RequestMeta) -> None:
    """UC-05. Always succeeds (204), even with an already expired session."""
    session = revoke_session(db, raw)
    if session is not None:
        record_event(db, "logout", meta, actor_user_id=session.user_id, target_user_id=session.user_id)
    db.commit()


def logout_all(db: Session, user: AppUser, meta: RequestMeta) -> None:
    revoke_all_sessions(db, user.id)
    record_event(db, "logout_all", meta, actor_user_id=user.id, target_user_id=user.id)
    db.commit()


def check_token(db: Session, raw: str, purpose: str, meta: RequestMeta) -> AppUser:
    check_ip_limit(db, meta)
    found = find_valid_token(db, raw, purpose)
    if found is None:
        _ip_failure(db, meta)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=tr(MSG_INVITE_INVALID) if purpose == "invite" else tr(MSG_RESET_INVALID),
        )
    return found[1]


def accept_invite(
    db: Session,
    raw: str,
    password: str,
    confirm: Optional[str],
    name: Optional[str],
    meta: RequestMeta,
    current_raw_session: Optional[str] = None,
):
    """UC-03. Ends another account's session in this browser, saves the password and signs in."""
    check_ip_limit(db, meta)
    found = find_valid_token(db, raw, "invite")
    if found is None:
        _ip_failure(db, meta)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=tr(MSG_INVITE_INVALID))
    user = found[1]
    owner = db.get(Owner, user.owner_id)
    new_name = (name or "").strip() or (owner.name if owner else None)
    require_valid_password(password, confirm, user.email, new_name)

    token = consume_token(db, raw, "invite")
    if token is None:
        db.rollback()
        _ip_failure(db, meta)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=tr(MSG_INVITE_INVALID))

    revoke_session(db, current_raw_session)
    if owner is not None and new_name:
        owner.name = new_name
    now = utcnow()
    user.password_hash = security.hash_password(password)
    user.password_changed_at = now
    user.last_login_at = now
    user.notices_seen_at = now
    user.updated_at = now
    raw_session = create_session(db, user, persistent=False, meta=meta)
    record_event(db, "invite_accepted", meta, actor_user_id=user.id, target_user_id=user.id)
    db.commit()
    db.refresh(user)
    return user, raw_session


def reset_password(
    db: Session,
    raw: str,
    password: str,
    confirm: Optional[str],
    meta: RequestMeta,
    current_raw_session: Optional[str] = None,
):
    """UC-08. Consumes the token, changes the password, drops every session, clears failures and signs in."""
    check_ip_limit(db, meta)
    found = find_valid_token(db, raw, "reset")
    if found is None:
        _ip_failure(db, meta)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=tr(MSG_RESET_INVALID))
    user = found[1]
    require_valid_password(password, confirm, user.email, owner_name(db, user))

    token = consume_token(db, raw, "reset")
    if token is None:
        db.rollback()
        _ip_failure(db, meta)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=tr(MSG_RESET_INVALID))

    revoke_session(db, current_raw_session)
    revoke_all_sessions(db, user.id)
    revoke_tokens(db, user.id)
    clear_failures(db, user.email)
    now = utcnow()
    user.password_hash = security.hash_password(password)
    user.password_changed_at = now
    user.updated_at = now
    raw_session = create_session(db, user, persistent=False, meta=meta)
    by_someone_else = token.created_by_user_id != user.id
    record_event(
        db,
        "password_reset_completed",
        meta,
        actor_user_id=user.id,
        target_user_id=user.id,
        details={"by_someone_else": by_someone_else, "link_created_by_user_id": token.created_by_user_id},
    )
    db.commit()
    db.refresh(user)
    return user, raw_session


def change_password(
    db: Session,
    user: AppUser,
    session: UserSession,
    current: str,
    new: str,
    confirm: Optional[str],
    meta: RequestMeta,
) -> None:
    """UC-09. A wrong current password counts toward the lockout; success drops the OTHER sessions."""
    verify_current_password(db, user, current, meta, where="change_password")
    if new == current:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=tr(MSG_SAME_PASSWORD))
    require_valid_password(new, confirm, user.email, owner_name(db, user))

    now = utcnow()
    user.password_hash = security.hash_password(new)
    user.password_changed_at = now
    user.updated_at = now
    revoke_all_sessions(db, user.id, except_session_id=session.id)
    revoke_tokens(db, user.id, "reset")
    record_event(db, "password_changed", meta, actor_user_id=user.id, target_user_id=user.id)
    db.commit()

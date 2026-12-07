# Accounts, sessions, tokens, login attempts and security log (login phase 1A).
# Specification: docs/accounts-and-login/01-use-case-specification.md (section 2 and SEC-01..SEC-12).
#
# "app_user" and not "user": "user" is a reserved word in PostgreSQL.
# Every account IS an owner (app_user.owner_id, unique): the person's name lives only
# in owner.name, and owners without an account keep existing as they do today.
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from database.connection import Base

ROLES = ("admin", "member")
TOKEN_PURPOSES = ("invite", "reset")


class AppUser(Base):
    __tablename__ = "app_user"

    id = Column(Integer, primary_key=True)
    email = Column(String(254), nullable=False)
    # Null until the person accepts the invite (UC-03).
    password_hash = Column(String(255), nullable=True)
    role = Column(String(10), nullable=False, server_default="member")
    is_active = Column(Boolean, nullable=False, server_default=text("true"))
    owner_id = Column(Integer, ForeignKey("owner.id"), nullable=False, unique=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    last_login_at = Column(DateTime(timezone=True), nullable=True)
    password_changed_at = Column(DateTime(timezone=True), nullable=True)
    # Up to when the "account notices" (UC-04) have already been shown. Separate from
    # last_login_at because a reset by link also starts a session and must not
    # "consume" the notice that an admin generated that link.
    notices_seen_at = Column(DateTime(timezone=True), nullable=True)
    # 0010_user_language: interface language chosen by the person ("en" or "pt-BR"); null = not
    # chosen yet (the screen then follows the browser). docs/translation/01-analysis-plan-and-execution.md.
    language = Column(String(8), nullable=True)

    owner = relationship("Owner")

    __table_args__ = (
        CheckConstraint("role IN ('admin', 'member')", name="app_user_role_check"),
        CheckConstraint("language IS NULL OR language IN ('en', 'pt-BR')", name="app_user_language_valid"),
        Index("app_user_email_lower_key", func.lower(email), unique=True),
    )


class UserSession(Base):
    __tablename__ = "user_session"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False, index=True)
    # SHA-256 (hex) of the cookie value; the value itself is never stored.
    token_hash = Column(String(64), nullable=False, unique=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    last_seen_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # Absolute limit (24 h for a regular session, 30 days with "Keep me signed in").
    expires_at = Column(DateTime(timezone=True), nullable=False)
    persistent = Column(Boolean, nullable=False, server_default=text("false"))
    ip = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)


class AuthToken(Base):
    __tablename__ = "auth_token"

    id = Column(Integer, primary_key=True)
    # index=True (0008): the partial index auth_token_one_active doesn't serve the FK.
    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False, index=True)
    purpose = Column(String(10), nullable=False)
    token_hash = Column(String(64), nullable=False, unique=True)
    # Who generated it: null = command line (or the user themselves, in 1.1).
    created_by_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint("purpose IN ('invite', 'reset')", name="auth_token_purpose_check"),
        # One active token per user and purpose.
        Index(
            "auth_token_one_active",
            "user_id",
            "purpose",
            unique=True,
            postgresql_where=text("used_at IS NULL"),
        ),
    )


class LoginAttempt(Base):
    __tablename__ = "login_attempt"

    id = Column(Integer, primary_key=True)
    # HMAC-SHA-256 of the normalized e-mail with AUTH_SECRET_KEY; null for failures
    # that only count per IP (invalid token etc.).
    identifier_key = Column(String(64), nullable=True)
    ip = Column(String(45), nullable=True)
    at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    success = Column(Boolean, nullable=False)

    __table_args__ = (
        Index("login_attempt_key_at", "identifier_key", "at"),
        Index("login_attempt_ip_at", "ip", "at"),
    )


class AuthEvent(Base):
    __tablename__ = "auth_event"

    id = Column(Integer, primary_key=True)
    at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), index=True)
    event = Column(String(40), nullable=False)
    actor_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True, index=True)  # 0007_fk_indexes
    # "cli" when the action came from the command line; null = the user themselves/the system.
    actor_kind = Column(String(10), nullable=True)
    # Composite index (target_user_id, at) in __table_args__ (0008): serves the FK and
    # the account-notices query (pending_notices filters by account and date).
    target_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True)
    ip = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    # none_as_null (0008): Python None stores a real NULL, not the JSON `null`.
    details = Column(JSONB(none_as_null=True), nullable=True)

    __table_args__ = (
        CheckConstraint("actor_kind IS NULL OR actor_kind = 'cli'", name="auth_event_actor_kind_check"),
        Index("ix_auth_event_target_user_id_at", "target_user_id", "at"),
    )

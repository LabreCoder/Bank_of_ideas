# Contas, sessões, tokens, tentativas de login e log de segurança (fase 1A do login).
# Especificação: docs/auth/CASOS_DE_USO.md (seção 2 e SEC-01..SEC-12).
#
# "app_user" e não "user": "user" é palavra reservada no PostgreSQL.
# Toda conta É um owner (app_user.owner_id, único): o nome da pessoa mora só
# em owner.name, e owners sem conta continuam existindo como hoje.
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
    # Nulo até a pessoa aceitar o convite (UC-03).
    password_hash = Column(String(255), nullable=True)
    role = Column(String(10), nullable=False, server_default="member")
    is_active = Column(Boolean, nullable=False, server_default=text("true"))
    owner_id = Column(Integer, ForeignKey("owner.id"), nullable=False, unique=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    last_login_at = Column(DateTime(timezone=True), nullable=True)
    password_changed_at = Column(DateTime(timezone=True), nullable=True)
    # Até quando os "avisos de conta" (UC-04) já foram mostrados. Separado de
    # last_login_at porque o reset por link também inicia sessão e não pode
    # "consumir" o aviso de que um admin gerou aquele link.
    notices_seen_at = Column(DateTime(timezone=True), nullable=True)

    owner = relationship("Owner")

    __table_args__ = (
        CheckConstraint("role IN ('admin', 'member')", name="app_user_role_check"),
        Index("app_user_email_lower_key", func.lower(email), unique=True),
    )


class UserSession(Base):
    __tablename__ = "user_session"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False, index=True)
    # SHA-256 (hex) do valor do cookie; o valor em si nunca é guardado.
    token_hash = Column(String(64), nullable=False, unique=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    last_seen_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # Limite absoluto (24 h na sessão comum, 30 dias com "Keep me signed in").
    expires_at = Column(DateTime(timezone=True), nullable=False)
    persistent = Column(Boolean, nullable=False, server_default=text("false"))
    ip = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)


class AuthToken(Base):
    __tablename__ = "auth_token"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False)
    purpose = Column(String(10), nullable=False)
    token_hash = Column(String(64), nullable=False, unique=True)
    # Quem gerou: nulo = linha de comando (ou o próprio usuário, na 1.1).
    created_by_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint("purpose IN ('invite', 'reset')", name="auth_token_purpose_check"),
        # Um token ativo por usuário e propósito.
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
    # HMAC-SHA-256 do e-mail normalizado com AUTH_SECRET_KEY; nulo nas falhas
    # que só contam por IP (token inválido etc.).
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
    actor_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True)
    # "cli" quando a ação veio da linha de comando; nulo = o próprio usuário/sistema.
    actor_kind = Column(String(10), nullable=True)
    target_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True, index=True)
    ip = Column(String(45), nullable=True)
    user_agent = Column(String(255), nullable=True)
    details = Column(JSONB, nullable=True)

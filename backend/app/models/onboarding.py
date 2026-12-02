# Progresso do tour de boas-vindas, por conta (docs/onboarding/PLANO_TOUR.md, v1).
# Tabela própria 1:1 com app_user: apagada junto com a conta (exclusão ou anonimização).
from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Integer, String, func, text
from sqlalchemy.dialects.postgresql import JSONB

from database.connection import Base

ONBOARDING_STATUSES = ("new", "running", "paused", "completed")


class UserOnboarding(Base):
    __tablename__ = "user_onboarding"

    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True)
    # new → (boas-vindas) running | paused → completed ("You're all set" + Dismiss).
    status = Column(String(10), nullable=False, server_default="new")
    welcome_seen_at = Column(DateTime(timezone=True), nullable=True)
    checklist_hidden = Column(Boolean, nullable=False, server_default=text("false"))
    # Marcas por passo: {"T-04": "done", "T-02": "skipped"}. "done" também é gravado
    # quando o fato do passo é visto pela primeira vez (o passo não "reabre" depois).
    steps = Column(JSONB, nullable=False, server_default=text("'{}'::jsonb"))
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    __table_args__ = (
        CheckConstraint("status IN ('new', 'running', 'paused', 'completed')", name="user_onboarding_status_check"),
    )

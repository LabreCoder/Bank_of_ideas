"""onboarding: progresso do tour de boas-vindas por conta

docs/onboarding/PLANO_TOUR.md (v1). Só cria a tabela user_onboarding; nenhuma
linha é preenchida (conta sem linha = tour "new"). downgrade() apaga só o
progresso do tour.

Revision ID: 0005_onboarding
Revises: 0004_auth
Create Date: 2026-12-01
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0005_onboarding"
down_revision = "0004_auth"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_onboarding",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("status", sa.String(10), nullable=False, server_default="new"),
        sa.Column("welcome_seen_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("checklist_hidden", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("steps", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("status IN ('new', 'running', 'paused', 'completed')", name="user_onboarding_status_check"),
    )


def downgrade() -> None:
    op.drop_table("user_onboarding")

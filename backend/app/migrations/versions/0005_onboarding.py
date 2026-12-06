"""onboarding: welcome tour progress per account

docs/tours-and-help/04-plan-and-execution.md (v2, guided step-by-step). Only creates the
user_onboarding table; no row is filled in (account without a row = welcome not yet
seen, tour closed). downgrade() deletes only the tour progress.

Revision ID: 0005_onboarding
Revises: 0004_auth
Create Date: 2026-12-01 (redone on 2026-12-05 for tour v2, before being applied
to the main database)
"""
from alembic import op
import sqlalchemy as sa

revision = "0005_onboarding"
down_revision = "0004_auth"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_onboarding",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("welcome_seen_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("current_step", sa.String(8), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("user_onboarding")

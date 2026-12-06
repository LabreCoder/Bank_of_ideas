"""onboarding: several tours (platform + one per area)

docs/tours-and-help/04-plan-and-execution.md §9. Adds the current_tour column to
user_onboarding: the stored step (current_step) now belongs to a specific tour.
Existing rows get a null current_tour (the API treats it as "no tour in
progress"); no user data is touched. downgrade() only removes the column.

Revision ID: 0006_onboarding_tours
Revises: 0005_onboarding
Create Date: 2026-12-05
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_onboarding_tours"
down_revision = "0005_onboarding"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user_onboarding", sa.Column("current_tour", sa.String(16), nullable=True))


def downgrade() -> None:
    op.drop_column("user_onboarding", "current_tour")

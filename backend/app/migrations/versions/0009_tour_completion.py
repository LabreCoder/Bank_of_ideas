"""tour upgrade: completion per tour version and the "learn by doing" mode

docs/tours-and-help/05-upgrade-analysis-plan-and-execution.md Part 2 (decisions U-1 to U-3).
- user_onboarding.mode: "read" (press Next, the default) or "practice" (learn by doing).
  Existing rows get "read", the behavior they already had.
- user_tour_completion: one row per (account, tour) with the version of the tour the
  person completed. The frontend owns the catalog and the versions; when a tour's
  version goes up, the tour shows as "Updated" until it is completed again.
  Deleted together with the account (ON DELETE CASCADE).
No existing data is changed. downgrade() removes the table and the column.

Revision ID: 0009_tour_completion
Revises: 0008_integrity_checks
Create Date: 2026-12-06
"""
from alembic import op
import sqlalchemy as sa

revision = "0009_tour_completion"
down_revision = "0008_integrity_checks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "user_onboarding",
        sa.Column("mode", sa.String(8), nullable=False, server_default=sa.text("'read'")),
    )
    op.create_check_constraint("user_onboarding_mode_valid", "user_onboarding", "mode IN ('read', 'practice')")

    op.create_table(
        "user_tour_completion",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("tour_id", sa.String(16), primary_key=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("version >= 1", name="user_tour_completion_version_positive"),
    )


def downgrade() -> None:
    op.drop_table("user_tour_completion")
    op.drop_constraint("user_onboarding_mode_valid", "user_onboarding", type_="check")
    op.drop_column("user_onboarding", "mode")

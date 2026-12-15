"""trash: deleted plannings and cycles kept for 30 days

docs/ux-review/01-analysis-plan-and-execution.md, Phase 3 (chosen by the user on 2026-12-14).
- trash_item: one row per deleted planning or cycle, with a JSON snapshot of what was deleted
  (fields, checklist items, cycle links), who deleted it and when.
- Restoring re-creates the rows from the snapshot; rows older than 30 days are purged by the API.
No existing data is changed. downgrade() drops the table (and whatever is in the trash).

Revision ID: 0011_trash
Revises: 0010_user_language
Create Date: 2026-12-14
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0011_trash"
down_revision = "0010_user_language"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "trash_item",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("original_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column(
            "deleted_by_user_id",
            sa.Integer(),
            sa.ForeignKey("app_user.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("kind IN ('planning', 'cycle')", name="trash_item_kind_valid"),
    )
    op.create_index("ix_trash_item_deleted_by_user_id", "trash_item", ["deleted_by_user_id"])
    op.create_index("ix_trash_item_deleted_at", "trash_item", ["deleted_at"])


def downgrade() -> None:
    op.drop_index("ix_trash_item_deleted_at", table_name="trash_item")
    op.drop_index("ix_trash_item_deleted_by_user_id", table_name="trash_item")
    op.drop_table("trash_item")

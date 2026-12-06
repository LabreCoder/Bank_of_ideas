"""idea.name limited to 200 characters (user's decision on B02)

Before: VARCHAR with no limit. The existing data fits (longest name: 25 characters
on the date of the migration). If any name has more than 200, the ALTER fails and nothing
is changed (transaction).

Revision ID: 0002_idea_name_varchar_200
Revises: 0001_baseline
Create Date: 2026-11-07
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_idea_name_varchar_200"
down_revision = "0001_baseline"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        "idea", "name", existing_type=sa.String(), type_=sa.String(200), existing_nullable=False
    )


def downgrade() -> None:
    op.alter_column(
        "idea", "name", existing_type=sa.String(200), type_=sa.String(), existing_nullable=False
    )

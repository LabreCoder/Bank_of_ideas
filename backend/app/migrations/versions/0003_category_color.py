"""category.color: color chosen by the user (optional)

Before, the category color was automatic (palette by position) and the user could
not choose it. Now there is an optional "#RRGGBB" field; NULL = automatic color,
so existing categories stay exactly as they were.

Revision ID: 0003_category_color
Revises: 0002_idea_name_varchar_200
Create Date: 2026-11-28
"""
from alembic import op
import sqlalchemy as sa

revision = "0003_category_color"
down_revision = "0002_idea_name_varchar_200"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("category", sa.Column("color", sa.String(7), nullable=True))


def downgrade() -> None:
    op.drop_column("category", "color")

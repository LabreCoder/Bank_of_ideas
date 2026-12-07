"""interface language per account (English / Brazilian Portuguese)

docs/translation/01-analysis-plan-and-execution.md, Part 2 (decision L-1): the language choice
lives in the account, so it follows the person to any computer.
- app_user.language: "en" or "pt-BR"; NULL = not chosen yet (the screen then uses the
  language of the browser, and saves it to the account at the first sign-in).
- The CHECK keeps any other value out of the database, whatever path writes it.
No existing data is changed (every account starts with NULL). downgrade() removes the
constraint and the column.

Revision ID: 0010_user_language
Revises: 0009_tour_completion
Create Date: 2026-12-06
"""
from alembic import op
import sqlalchemy as sa

revision = "0010_user_language"
down_revision = "0009_tour_completion"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("app_user", sa.Column("language", sa.String(8), nullable=True))
    op.create_check_constraint(
        "app_user_language_valid", "app_user", "language IS NULL OR language IN ('en', 'pt-BR')"
    )


def downgrade() -> None:
    op.drop_constraint("app_user_language_valid", "app_user", type_="check")
    op.drop_column("app_user", "language")

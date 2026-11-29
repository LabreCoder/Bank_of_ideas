"""category.color: cor escolhida pelo usuário (opcional)

Antes a cor da categoria era automática (paleta por posição) e o usuário não
podia escolher. Agora há um campo opcional "#RRGGBB"; NULL = cor automática,
então as categorias existentes continuam exatamente como estavam.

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

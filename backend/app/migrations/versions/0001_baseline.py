"""baseline: state of database/schema.sql (includes the manual migration 001_timestamptz)

Starting point for Alembic (X03). It runs nothing:
- new databases are created by database/schema.sql (docker-entrypoint-initdb.d);
- existing databases are already in this same state.
In both cases, `alembic upgrade head` records this revision and applies only the
following ones. From here on, every database change becomes a new revision
(database/schema.sql stays as the snapshot of the baseline).

Revision ID: 0001_baseline
Revises:
Create Date: 2026-11-07
"""

revision = "0001_baseline"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass

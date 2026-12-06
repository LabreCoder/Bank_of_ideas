"""indexes on the foreign keys that had none

docs/performance/2026-12-06-page-switch-slowness-analysis.md §3.3. PostgreSQL doesn't create an index for a
foreign key on its own. Without one, two things read the whole table:
- the list joins (idea -> category/owner, planning -> checklist,
  cycle <-> planning, looked up from the planning side);
- the check when deleting the "parent" (e.g. deleting a category looks for ideas with
  that category; deleting an account looks for what it did in auth_event).
Today, with few rows, nothing measurable changes; it avoids slowness when there are
thousands. Only creates indexes: no data is touched. downgrade() removes the same ones.

Revision ID: 0007_fk_indexes
Revises: 0006_onboarding_tours
Create Date: 2026-12-06
"""
from alembic import op

revision = "0007_fk_indexes"
down_revision = "0006_onboarding_tours"
branch_labels = None
depends_on = None

# Same names SQLAlchemy gives to Column(..., index=True) in the models
# (ix_<table>_<column>), so the test database (create_all) ends up identical.
_INDEXES = [
    ("ix_idea_category_id", "idea", ["category_id"]),
    ("ix_idea_owner_id", "idea", ["owner_id"]),
    ("ix_idea_created_by", "idea", ["created_by"]),
    ("ix_checklist_planning_id", "checklist", ["planning_id"]),
    # The primary key (cycle_id, planning_id) only helps to look up by cycle.
    ("ix_cycle_planning_planning_id", "cycle_planning", ["planning_id"]),
    ("ix_auth_event_actor_user_id", "auth_event", ["actor_user_id"]),
]


def upgrade() -> None:
    for name, table, columns in _INDEXES:
        op.create_index(name, table, columns)


def downgrade() -> None:
    for name, table, _ in reversed(_INDEXES):
        op.drop_index(name, table_name=table)

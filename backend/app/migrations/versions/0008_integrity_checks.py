"""integrity rules in the database (review of 2026-12-06)

Database review done by agents (docs/reviews/2026-12-06-database-backend-frontend-review.md). The
rules that until now only the code enforced also apply in the database, so that
a path forgotten in the code can't store impossible data:
- dates: planning and cycle due date never before the start (the cycle bind
  once stored due < start; the code was fixed along with this);
- planning status only with the app's 6 values;
- checklist position >= 0; category color in the #RRGGBB format;
- tour step only with a tour; log actor_kind only 'cli' or empty;
- cycle.created_at NOT NULL (it was the only created_at that accepted empty).
Indexes: auth_token.user_id and created_by_user_id (the two FKs without an index that
were left) and (target_user_id, at) in place of target_user_id in auth_event, which
serves the same FK and also the account-notices query.
Data: only auth_event.details, where the JSON `null` becomes a real NULL (same
meaning; the model now stores NULL). Before applying, no row
violated the new rules (checked on the local database).

Revision ID: 0008_integrity_checks
Revises: 0007_fk_indexes
Create Date: 2026-12-06
"""
from alembic import op

revision = "0008_integrity_checks"
down_revision = "0007_fk_indexes"
branch_labels = None
depends_on = None

PLANNING_STATUSES = "'Not Started', 'Under Review', 'Started', 'In Development', 'Completed', 'Cancelled'"

_CHECKS = [
    ("planning_dates_check", "planning", "start_date IS NULL OR due_date IS NULL OR due_date >= start_date"),
    ("planning_status_check", "planning", f"status IN ({PLANNING_STATUSES})"),
    ("cycle_dates_check", "cycle", "due_date IS NULL OR due_date >= start_date"),
    ("checklist_position_check", "checklist", "position >= 0"),
    ("category_color_check", "category", "color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$'"),
    ("user_onboarding_step_needs_tour", "user_onboarding", "current_step IS NULL OR current_tour IS NOT NULL"),
    ("auth_event_actor_kind_check", "auth_event", "actor_kind IS NULL OR actor_kind = 'cli'"),
]


def upgrade() -> None:
    for name, table, condition in _CHECKS:
        op.create_check_constraint(name, table, condition)
    op.alter_column("cycle", "created_at", nullable=False)

    op.create_index("ix_auth_token_user_id", "auth_token", ["user_id"])
    op.create_index("ix_auth_token_created_by_user_id", "auth_token", ["created_by_user_id"])
    op.create_index("ix_auth_event_target_user_id_at", "auth_event", ["target_user_id", "at"])
    op.drop_index("ix_auth_event_target_user_id", table_name="auth_event")

    op.execute("UPDATE auth_event SET details = NULL WHERE details = 'null'::jsonb")


def downgrade() -> None:
    # The JSON `null` doesn't come back: NULL and `null` mean the same to the app.
    op.create_index("ix_auth_event_target_user_id", "auth_event", ["target_user_id"])
    op.drop_index("ix_auth_event_target_user_id_at", table_name="auth_event")
    op.drop_index("ix_auth_token_created_by_user_id", table_name="auth_token")
    op.drop_index("ix_auth_token_user_id", table_name="auth_token")

    op.alter_column("cycle", "created_at", nullable=True)
    for name, table, _ in reversed(_CHECKS):
        op.drop_constraint(name, table, type_="check")

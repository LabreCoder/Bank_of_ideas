"""auth: accounts, sessions, tokens, login attempts and security log

Login phase 1A (docs/accounts-and-login/03-phased-plan-and-decisions.md, docs/accounts-and-login/01-use-case-specification.md section 2).

Only creates new structure and does NOT change any existing data:
- tables app_user, user_session, auth_token, login_attempt, auth_event;
- idea.created_by_user_id and cycle.owner_user_id (nullable: old data is left
  "without creator" and old cycles are left "Unassigned");
- the old FK idea.created_by -> owner becomes ON DELETE SET NULL, so it doesn't
  block deleting old owners (finding R-03).

downgrade() deletes accounts, sessions and the security log.

Revision ID: 0004_auth
Revises: 0003_category_color
Create Date: 2026-11-30
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0004_auth"
down_revision = "0003_category_color"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "app_user",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=True),
        sa.Column("role", sa.String(10), nullable=False, server_default="member"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("owner.id"), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notices_seen_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("role IN ('admin', 'member')", name="app_user_role_check"),
    )
    op.create_index("app_user_email_lower_key", "app_user", [sa.text("lower(email)")], unique=True)

    op.create_table(
        "user_session",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("persistent", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("ip", sa.String(45), nullable=True),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_user_session_user_id", "user_session", ["user_id"])

    op.create_table(
        "auth_token",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("purpose", sa.String(10), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("purpose IN ('invite', 'reset')", name="auth_token_purpose_check"),
    )
    op.create_index(
        "auth_token_one_active",
        "auth_token",
        ["user_id", "purpose"],
        unique=True,
        postgresql_where=sa.text("used_at IS NULL"),
    )

    op.create_table(
        "login_attempt",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("identifier_key", sa.String(64), nullable=True),
        sa.Column("ip", sa.String(45), nullable=True),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("success", sa.Boolean(), nullable=False),
    )
    op.create_index("login_attempt_key_at", "login_attempt", ["identifier_key", "at"])
    op.create_index("login_attempt_ip_at", "login_attempt", ["ip", "at"])

    op.create_table(
        "auth_event",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("event", sa.String(40), nullable=False),
        sa.Column("actor_user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True),
        sa.Column("actor_kind", sa.String(10), nullable=True),
        sa.Column("target_user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True),
        sa.Column("ip", sa.String(45), nullable=True),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column("details", postgresql.JSONB(), nullable=True),
    )
    op.create_index("ix_auth_event_at", "auth_event", ["at"])
    op.create_index("ix_auth_event_target_user_id", "auth_event", ["target_user_id"])

    op.add_column(
        "idea",
        sa.Column("created_by_user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_idea_created_by_user_id", "idea", ["created_by_user_id"])
    op.add_column(
        "cycle",
        sa.Column("owner_user_id", sa.Integer(), sa.ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_cycle_owner_user_id", "cycle", ["owner_user_id"])

    # R-03: the old FK can no longer block deleting owners.
    op.drop_constraint("idea_created_by_fkey", "idea", type_="foreignkey")
    op.create_foreign_key("idea_created_by_fkey", "idea", "owner", ["created_by"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_constraint("idea_created_by_fkey", "idea", type_="foreignkey")
    op.create_foreign_key("idea_created_by_fkey", "idea", "owner", ["created_by"], ["id"])

    op.drop_index("ix_cycle_owner_user_id", table_name="cycle")
    op.drop_column("cycle", "owner_user_id")
    op.drop_index("ix_idea_created_by_user_id", table_name="idea")
    op.drop_column("idea", "created_by_user_id")

    op.drop_table("auth_event")
    op.drop_table("login_attempt")
    op.drop_table("auth_token")
    op.drop_table("user_session")
    op.drop_table("app_user")

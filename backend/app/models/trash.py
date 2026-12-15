# Trash (UX review Phase 3, chosen by the user on 2026-12-14;
# docs/ux-review/01-analysis-plan-and-execution.md). A deleted planning or cycle is kept here as a
# snapshot for 30 days, so it can be restored. Keeping a snapshot (instead of a "deleted" flag on
# the planning and cycle tables) leaves every other query untouched: deleted rows are really gone
# from those tables. services/trash_service.py writes, lists, restores and purges.
from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from database.connection import Base


class TrashItem(Base):
    __tablename__ = "trash_item"
    __table_args__ = (CheckConstraint("kind IN ('planning', 'cycle')", name="trash_item_kind_valid"),)

    id = Column(Integer, primary_key=True)
    kind = Column(String(16), nullable=False)
    # Id the planning / cycle had; restore reuses it when it is still free.
    original_id = Column(Integer, nullable=False)
    # What the list shows: the idea's name (planning) or the cycle's name.
    title = Column(String(255), nullable=False)
    payload = Column(JSONB, nullable=False)
    # Who deleted it: they see it in their trash (admins see everyone's).
    deleted_by_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True, index=True)
    deleted_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now(), index=True)

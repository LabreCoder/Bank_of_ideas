# SQLAlchemy ORM model — maps directly to the "idea" table.
#
# NOTE: this replaces the old plain-Python `Idea` class. Field validation
# (like the old VALID_STATUS check) now belongs in the Pydantic schemas
# (see schemas/idea.py), since that's what FastAPI actually uses to
# validate incoming requests. This class's only job is persistence.
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class Idea(Base):
    __tablename__ = "idea"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)  # VARCHAR(200) — Alembic migration 0002
    description = Column(String(200), nullable=True)
    # index=True on the foreign keys: migration 0007_fk_indexes.
    category_id = Column(Integer, ForeignKey("category.id"), nullable=True, index=True)
    owner_id = Column(Integer, ForeignKey("owner.id"), nullable=False, index=True)
    is_active = Column(Boolean, nullable=False, default=True, server_default=text("true"))
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # Legacy: only copies owner_id on creation. Kept unused until phase 1.1;
    # ON DELETE SET NULL (0004_auth) so it doesn't block deleting old owners.
    created_by = Column(Integer, ForeignKey("owner.id", ondelete="SET NULL"), nullable=True, index=True)
    # Login (0004_auth): account that created the idea. Null in data from before accounts.
    created_by_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True, index=True)

    # relationships give convenient Python-side access, e.g. idea.category.name
    category = relationship("Category")
    owner = relationship("Owner", foreign_keys=[owner_id])

    # uselist=False => at most one Planning row per idea (see schema.sql UNIQUE
    # constraint). This is what lets us derive "Free" vs "In Planning"
    # without storing that status anywhere.
    planning = relationship("Planning", uselist=False, back_populates="idea")

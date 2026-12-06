from sqlalchemy import CheckConstraint, Column, Integer, String, Text, Date, DateTime, ForeignKey, Table
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base

# Association Table for Many-to-Many relationship between Cycle and Planning
cycle_planning = Table(
    "cycle_planning",
    Base.metadata,
    Column("cycle_id", Integer, ForeignKey("cycle.id", ondelete="CASCADE"), primary_key=True),
    # index=True (0007_fk_indexes): the primary key starts with cycle_id and
    # doesn't help to look up "which cycles is this planning in".
    Column("planning_id", Integer, ForeignKey("planning.id", ondelete="CASCADE"), primary_key=True, index=True),
)

class Cycle(Base):
    __tablename__ = "cycle"
    # 0008_integrity_checks: due date never before the start, in the database too.
    __table_args__ = (CheckConstraint("due_date IS NULL OR due_date >= start_date", name="cycle_dates_check"),)

    id = Column(Integer, primary_key=True)
    name = Column(String(255), nullable=False)  # VARCHAR(255) in schema.sql (X02)
    description = Column(Text, nullable=True)
    start_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)  # Optional due_date
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())  # NOT NULL: 0008
    # Login (0004_auth): owner of the cycle. Null = cycle without an owner ("Unassigned"),
    # which in phase 1B is left to the admins only (docs/accounts-and-login/01-use-case-specification.md, UC-19).
    owner_user_id = Column(Integer, ForeignKey("app_user.id", ondelete="SET NULL"), nullable=True, index=True)

    plannings = relationship("Planning", secondary=cycle_planning, back_populates="cycles")
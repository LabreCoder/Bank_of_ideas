# SQLAlchemy ORM models for Planning.
# NOTE: only the model is being introduced in this step, so `Idea.planning`
# resolves correctly. The services/routes for Planning itself come in the
# next step of our plan.
from sqlalchemy import CheckConstraint, Column, Integer, String, Text, Date, DateTime, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base
from models.checklist import PlanningChecklistItem


class Planning(Base):
    __tablename__ = "planning"
    # Migration 0008_integrity_checks: the database also rejects a due date before the start
    # and a status outside the 6 values of schemas/planning.py (PlanningStatus).
    __table_args__ = (
        CheckConstraint(
            "start_date IS NULL OR due_date IS NULL OR due_date >= start_date", name="planning_dates_check"
        ),
        CheckConstraint(
            "status IN ('Not Started', 'Under Review', 'Started', 'In Development', 'Completed', 'Cancelled')",
            name="planning_status_check",
        ),
    )

    id = Column(Integer, primary_key=True)
    idea_id = Column(Integer, ForeignKey("idea.id"), nullable=False, unique=True)
    details = Column(Text, nullable=True)
    start_date = Column(Date, nullable=True)
    due_date = Column(Date, nullable=True)
    status = Column(String, nullable=False, default="Not Started", server_default="Not Started")
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    idea = relationship("Idea", back_populates="planning")
    checklist_items = relationship(
        "PlanningChecklistItem",
        back_populates="planning",
        cascade="all, delete-orphan",
    )
    # N:N with Cycle (cycle_planning table). The string "cycle_planning" is resolved
    # by the table name in the metadata; Cycle is registered in models/__init__.py.
    cycles = relationship(
        "Cycle", secondary="cycle_planning", back_populates="plannings"
    )
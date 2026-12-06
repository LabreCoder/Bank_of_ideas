# Guided tour progress, per account (docs/tours-and-help/04-plan-and-execution.md §9 and
# 05-upgrade-analysis-plan-and-execution.md Part 2).
# Own tables, 1:1 and 1:N with app_user: deleted together with the account (deletion or anonymization).
# The tour catalog (tours, steps, texts) lives in the frontend (decision U-1); the database only
# stores where the person is, how they take the tours, and which tour versions they completed.
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    func,
    text,
)

from database.connection import Base


class UserOnboarding(Base):
    __tablename__ = "user_onboarding"
    __table_args__ = (
        # 0008_integrity_checks: a step only exists inside a tour.
        CheckConstraint("current_step IS NULL OR current_tour IS NOT NULL", name="user_onboarding_step_needs_tour"),
        # 0009_tour_completion: "read" (press Next) or "practice" (learn by doing).
        CheckConstraint("mode IN ('read', 'practice')", name="user_onboarding_mode_valid"),
    )

    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True)
    # First-access welcome already answered ("Show me around", "Let me try" or "Skip for now").
    welcome_seen_at = Column(DateTime(timezone=True), nullable=True)
    # Tour open right now (the balloon shows).
    active = Column(Boolean, nullable=False, server_default=text("false"))
    # Tour in progress or where the person stopped ("platform", "dashboard", "ideas"…).
    current_tour = Column(String(16), nullable=True)
    # Step of that tour where the person is or stopped ("Resume tour" goes back to it).
    current_step = Column(String(8), nullable=True)
    # How the person takes the tours: "read" (default) or "practice" (learn by doing).
    mode = Column(String(8), nullable=False, server_default=text("'read'"))
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class UserTourCompletion(Base):
    """One row per tour the person finished, with the version of the tour they saw.

    When the frontend raises a tour's version (its content changed), the tour shows as
    "Updated" until it is completed again (decision U-2)."""

    __tablename__ = "user_tour_completion"
    __table_args__ = (CheckConstraint("version >= 1", name="user_tour_completion_version_positive"),)

    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True)
    tour_id = Column(String(16), primary_key=True)
    version = Column(Integer, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

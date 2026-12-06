# Welcome tour progress, per account (docs/tours-and-help/04-plan-and-execution.md, v2).
# Its own 1:1 table with app_user: deleted together with the account (deletion or anonymization).
# The tour is a guided step-by-step: it doesn't look at the person's data and no step
# "completes itself". It only stores where the person is and whether the tour is open.
from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Integer, String, func, text

from database.connection import Base


class UserOnboarding(Base):
    __tablename__ = "user_onboarding"
    # 0008_integrity_checks: a step only exists inside a tour.
    __table_args__ = (
        CheckConstraint("current_step IS NULL OR current_tour IS NOT NULL", name="user_onboarding_step_needs_tour"),
    )

    user_id = Column(Integer, ForeignKey("app_user.id", ondelete="CASCADE"), primary_key=True)
    # First-access welcome already answered ("Take the tour" or "Skip for now").
    welcome_seen_at = Column(DateTime(timezone=True), nullable=True)
    # Tour open right now (the balloon shows).
    active = Column(Boolean, nullable=False, server_default=text("false"))
    # Tour in progress or where the person stopped (§9: "platform", "dashboard", "ideas"…).
    current_tour = Column(String(16), nullable=True)
    # Step of that tour where the person is or stopped ("Resume tour" goes back to it).
    current_step = Column(String(8), nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

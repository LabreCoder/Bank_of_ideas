# SQLAlchemy ORM model — maps directly to the "category" table.
from sqlalchemy import CheckConstraint, Column, Integer, String
from database.connection import Base


class Category(Base):
    __tablename__ = "category"
    # 0008_integrity_checks: same format as schemas/category.py (COLOR_PATTERN).
    __table_args__ = (CheckConstraint("color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$'", name="category_color_check"),)

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    description = Column(String(200), nullable=True)
    # "#RRGGBB" chosen by the user; NULL = automatic color (app palette).
    color = Column(String(7), nullable=True)
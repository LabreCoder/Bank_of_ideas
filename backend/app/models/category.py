# SQLAlchemy ORM model — maps directly to the "category" table.
from sqlalchemy import Column, Integer, String
from database.connection import Base


class Category(Base):
    __tablename__ = "category"

    id = Column(Integer, primary_key=True)
    name = Column(String, nullable=False)
    description = Column(String(200), nullable=True)
    # "#RRGGBB" escolhida pelo usuário; NULL = cor automática (paleta do app).
    color = Column(String(7), nullable=True)
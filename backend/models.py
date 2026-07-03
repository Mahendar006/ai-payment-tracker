from sqlalchemy import Column, Integer, String, Float, Date, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(String, nullable=True)

    transactions = relationship("Transaction", back_populates="category", cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False)
    amount = Column(Float, nullable=False)  # Float representation for simple JSON conversions
    currency = Column(String, default="USD", nullable=False)
    date = Column(Date, nullable=False)
    description = Column(String, nullable=True)
    status = Column(String, default="Completed", nullable=False)  # Pending, Completed, Failed

    category = relationship("Category", back_populates="transactions")

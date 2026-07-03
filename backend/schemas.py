from pydantic import BaseModel, Field
from datetime import date
from typing import Optional, List

# Category Schemas
class CategoryBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    description: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class Category(CategoryBase):
    id: int

    class Config:
        from_attributes = True

# Transaction Schemas
class TransactionBase(BaseModel):
    category_id: int
    amount: float = Field(..., gt=0)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    date: date
    description: Optional[str] = None
    status: str = Field(default="Completed", pattern="^(Pending|Completed|Failed)$")

class TransactionCreate(TransactionBase):
    pass

class TransactionUpdate(BaseModel):
    category_id: Optional[int] = None
    amount: Optional[float] = Field(None, gt=0)
    currency: Optional[str] = Field(None, min_length=3, max_length=3)
    date: Optional[date] = None
    description: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(Pending|Completed|Failed)$")

class TransactionResponse(BaseModel):
    id: int
    category_id: int
    category: Optional[Category] = None
    amount: float
    currency: str
    date: date
    description: Optional[str] = None
    status: str

    class Config:
        from_attributes = True

# AI Chat Interface Schemas
class AIQueryRequest(BaseModel):
    query: str = Field(..., min_length=1)

class AIQueryResponse(BaseModel):
    query: str
    response: str
    tool_calls: Optional[List[dict]] = None

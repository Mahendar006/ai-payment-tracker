import os
import logging
from datetime import date, timedelta
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List, Optional

import models
import schemas
import crud
import ai
import tools
from database import engine, Base, get_db

# Configure logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("payment_tracker")

# Create Database tables
try:
    logger.info("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
except Exception as e:
    logger.error(f"Error creating database tables: {e}")

app = FastAPI(
    title="AI-Powered Payment Tracker API",
    description="Backend API for managing financial transactions with integrated Claude tool calling features.",
    version="1.0.0"
)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify frontend domain e.g., ["http://localhost:3000"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Startup Seed Data Logic ---
def seed_database(db: Session):
    # Check if categories table is empty
    if db.query(models.Category).count() > 0:
        logger.info("Database already seeded. Skipping...")
        return

    logger.info("Seeding database with default categories and mock transactions...")
    
    # 1. Add Categories
    categories_data = [
        {"name": "AWS Spend", "description": "Cloud hosting, EC2 instances, S3 storage bills"},
        {"name": "SaaS Subscriptions", "description": "Slack, GitHub, Zoom, Figma, and productivity tools"},
        {"name": "Marketing & Ads", "description": "Google Ads, Facebook Ads, and newsletter sponsorships"},
        {"name": "Office Supplies", "description": "Hardware, desks, chairs, notebooks, monitors"},
        {"name": "Meals & Entertainment", "description": "Team lunches, client dinners, refreshments"},
        {"name": "Travel & Lodging", "description": "Flights, Uber rides, hotels, conference tickets"}
    ]
    
    categories_map = {}
    for cat in categories_data:
        db_cat = models.Category(name=cat["name"], description=cat["description"])
        db.add(db_cat)
        db.flush()  # Populates id
        categories_map[cat["name"]] = db_cat.id

    # 2. Add Transactions (spanning last 90 days)
    today = date.today()
    
    transactions_data = [
        # AWS (Monthly)
        {"category_id": categories_map["AWS Spend"], "amount": 420.50, "date": today - timedelta(days=2), "description": "Monthly AWS infrastructure invoice", "status": "Completed"},
        {"category_id": categories_map["AWS Spend"], "amount": 389.10, "date": today - timedelta(days=32), "description": "Monthly AWS infrastructure invoice", "status": "Completed"},
        {"category_id": categories_map["AWS Spend"], "amount": 412.00, "date": today - timedelta(days=62), "description": "Monthly AWS infrastructure invoice", "status": "Completed"},
        
        # SaaS Subscriptions
        {"category_id": categories_map["SaaS Subscriptions"], "amount": 49.00, "date": today - timedelta(days=5), "description": "GitHub Team subscription", "status": "Completed"},
        {"category_id": categories_map["SaaS Subscriptions"], "amount": 150.00, "date": today - timedelta(days=10), "description": "Slack Pro annual billing", "status": "Completed"},
        {"category_id": categories_map["SaaS Subscriptions"], "amount": 20.00, "date": today - timedelta(days=20), "description": "Figma Professional seat license", "status": "Completed"},
        {"category_id": categories_map["SaaS Subscriptions"], "amount": 49.00, "date": today - timedelta(days=35), "description": "GitHub Team subscription", "status": "Completed"},
        {"category_id": categories_map["SaaS Subscriptions"], "amount": 20.00, "date": today - timedelta(days=50), "description": "Figma Professional seat license", "status": "Completed"},
        
        # Marketing & Ads
        {"category_id": categories_map["Marketing & Ads"], "amount": 1250.00, "date": today - timedelta(days=12), "description": "Google Search Ads campaign", "status": "Completed"},
        {"category_id": categories_map["Marketing & Ads"], "amount": 800.00, "date": today - timedelta(days=18), "description": "Facebook Retargeting Ads", "status": "Completed"},
        {"category_id": categories_map["Marketing & Ads"], "amount": 1500.00, "date": today - timedelta(days=42), "description": "Google Search Ads campaign", "status": "Completed"},
        {"category_id": categories_map["Marketing & Ads"], "amount": 600.00, "date": today - timedelta(days=48), "description": "Sponsorship on TechNewsletter", "status": "Completed"},
        
        # Office Supplies
        {"category_id": categories_map["Office Supplies"], "amount": 349.99, "date": today - timedelta(days=8), "description": "Autonomous standing desk for engineer room", "status": "Completed"},
        {"category_id": categories_map["Office Supplies"], "amount": 189.50, "date": today - timedelta(days=25), "description": "Dell 27-inch UltraSharp monitor", "status": "Completed"},
        {"category_id": categories_map["Office Supplies"], "amount": 45.00, "date": today - timedelta(days=70), "description": "Wireless keyboards and mice", "status": "Completed"},
        
        # Meals & Entertainment
        {"category_id": categories_map["Meals & Entertainment"], "amount": 84.60, "date": today - timedelta(days=3), "description": "Team lunch at Pizzeria", "status": "Completed"},
        {"category_id": categories_map["Meals & Entertainment"], "amount": 210.00, "date": today - timedelta(days=15), "description": "Client dinner with potential partner", "status": "Completed"},
        {"category_id": categories_map["Meals & Entertainment"], "amount": 32.40, "date": today - timedelta(days=22), "description": "Starbucks catering for project sprint review", "status": "Completed"},
        {"category_id": categories_map["Meals & Entertainment"], "amount": 95.00, "date": today - timedelta(days=65), "description": "Team lunch celebrating project deployment", "status": "Completed"},
        
        # Travel & Lodging
        {"category_id": categories_map["Travel & Lodging"], "amount": 620.00, "date": today - timedelta(days=28), "description": "Flights to annual tech conference", "status": "Completed"},
        {"category_id": categories_map["Travel & Lodging"], "amount": 340.00, "date": today - timedelta(days=30), "description": "Hotel accommodation (2 nights)", "status": "Completed"},
        {"category_id": categories_map["Travel & Lodging"], "amount": 42.50, "date": today - timedelta(days=31), "description": "Uber rides to and from airport", "status": "Completed"}
    ]

    for tx in transactions_data:
        db_tx = models.Transaction(
            category_id=tx["category_id"],
            amount=tx["amount"],
            date=tx["date"],
            description=tx["description"],
            status=tx["status"],
            currency="USD"
        )
        db.add(db_tx)
        
    db.commit()
    logger.info("Database seeding successfully completed!")

@app.on_event("startup")
def startup_event():
    db = next(get_db())
    try:
        seed_database(db)
    except Exception as e:
        logger.error(f"Error seeding database on startup: {e}")

# --- API Endpoints ---

# 1. Categories
@app.get("/api/categories", response_model=List[schemas.Category])
def read_categories(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_categories(db, skip=skip, limit=limit)

@app.post("/api/categories", response_model=schemas.Category)
def create_category(category: schemas.CategoryCreate, db: Session = Depends(get_db)):
    db_cat = crud.get_category_by_name(db, name=category.name)
    if db_cat:
        raise HTTPException(status_code=400, detail="Category name already exists")
    return crud.create_category(db, category=category)

# 2. Transactions
@app.get("/api/transactions", response_model=List[schemas.TransactionResponse])
def read_transactions(
    skip: int = 0,
    limit: int = 100,
    category_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    db: Session = Depends(get_db)
):
    return crud.get_transactions(db, skip=skip, limit=limit, category_id=category_id, start_date=start_date, end_date=end_date)

@app.post("/api/transactions", response_model=schemas.TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(transaction: schemas.TransactionCreate, db: Session = Depends(get_db)):
    # Validate category exists
    db_cat = crud.get_category(db, category_id=transaction.category_id)
    if not db_cat:
        raise HTTPException(status_code=404, detail="Category not found")
    return crud.create_transaction(db, transaction=transaction)

@app.put("/api/transactions/{id}", response_model=schemas.TransactionResponse)
def update_transaction(id: int, transaction_update: schemas.TransactionUpdate, db: Session = Depends(get_db)):
    if transaction_update.category_id is not None:
        db_cat = crud.get_category(db, category_id=transaction_update.category_id)
        if not db_cat:
            raise HTTPException(status_code=404, detail="Category not found")
    
    db_tx = crud.update_transaction(db, transaction_id=id, transaction_update=transaction_update)
    if not db_tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return db_tx

@app.delete("/api/transactions/{id}", response_model=schemas.TransactionResponse)
def delete_transaction(id: int, db: Session = Depends(get_db)):
    db_tx = crud.delete_transaction(db, transaction_id=id)
    if not db_tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return db_tx

# 3. AI Copilot Integration
@app.post("/api/ai/query", response_model=schemas.AIQueryResponse)
def ai_query(request: schemas.AIQueryRequest, db: Session = Depends(get_db)):
    result = ai.query_claude(request.query, db)
    return result

# 4. Serve Generated PDF/CSV Reports
@app.get("/api/reports/download/{file_name}")
def download_report(file_name: str):
    file_path = os.path.join(tools.REPORTS_DIR, file_name)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Report file not found")
    
    media_type = "application/pdf" if file_name.endswith(".pdf") else "text/csv"
    return FileResponse(path=file_path, filename=file_name, media_type=media_type)

# 5. Dashboard Aggregated Stats
@app.get("/api/dashboard/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    """
    Returns high-level statistics, category breakdown, and monthly trends for dashboard charts.
    """
    # Total overall spend
    total_spend = db.query(models.Transaction.amount).scalar() or 0.0
    
    # Active categories count
    categories_count = db.query(models.Category).count()
    
    # Transactions count
    transactions_count = db.query(models.Transaction).count()

    # Category spend breakdown
    categories_breakdown = tools.get_top_categories(db, limit=10)

    # Monthly trends (aggregate by year-month)
    # Using python/SQL extraction for SQLite compatibility in testing, and standard database fallback
    all_txs = db.query(models.Transaction.amount, models.Transaction.date).all()
    monthly_data = {}
    for amount, tx_date in all_txs:
        month_str = tx_date.strftime("%Y-%m")
        monthly_data[month_str] = monthly_data.get(month_str, 0.0) + amount
        
    trends = []
    # Sort monthly trends chronologically
    for m in sorted(monthly_data.keys()):
        trends.append({
            "month": m,
            "total": round(monthly_data[m], 2)
        })

    # Fetch 5 most recent transactions
    recent_transactions = (
        db.query(models.Transaction)
        .order_by(models.Transaction.date.desc())
        .limit(5)
        .all()
    )
    
    recent_list = [
        {
            "id": tx.id,
            "category": tx.category.name,
            "amount": tx.amount,
            "currency": tx.currency,
            "date": tx.date.strftime("%Y-%m-%d"),
            "description": tx.description,
            "status": tx.status
        }
        for tx in recent_transactions
    ]

    return {
        "total_spend": round(total_spend, 2),
        "categories_count": categories_count,
        "transactions_count": transactions_count,
        "category_breakdown": categories_breakdown,
        "trends": trends,
        "recent_transactions": recent_list
    }

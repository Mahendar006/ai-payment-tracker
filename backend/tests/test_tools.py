import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import date
import sys

# Ensure backend directory is in the path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from database import Base
import models
import tools

# Setup isolated testing DB file
TEST_DB_FILE = "./test_app.db"
SQLALCHEMY_DATABASE_URL = f"sqlite:///{TEST_DB_FILE}"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="function")
def db_session():
    # Setup schemas
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    
    try:
        # 1. Seed Categories
        aws_cat = models.Category(name="AWS Spend", description="AWS hosting costs")
        saas_cat = models.Category(name="SaaS Subscriptions", description="Software subscriptions")
        db.add(aws_cat)
        db.add(saas_cat)
        db.flush()

        # 2. Seed Transactions
        tx1 = models.Transaction(category_id=aws_cat.id, amount=120.0, date=date(2026, 6, 1), description="Monthly AWS", status="Completed", currency="USD")
        tx2 = models.Transaction(category_id=aws_cat.id, amount=80.0, date=date(2026, 6, 10), description="AWS Dev environment", status="Completed", currency="USD")
        tx3 = models.Transaction(category_id=saas_cat.id, amount=50.0, date=date(2026, 6, 12), description="Figma SaaS seat", status="Completed", currency="USD")
        db.add_all([tx1, tx2, tx3])
        db.commit()

        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)
        if os.path.exists(TEST_DB_FILE):
            try:
                os.remove(TEST_DB_FILE)
            except PermissionError:
                pass

def test_get_total_expenses(db_session):
    # Test total without filters
    res = tools.get_total_expenses(db_session)
    assert res["total"] == 250.0
    assert res["category"] == "All Categories"

    # Test total with category filter
    res_aws = tools.get_total_expenses(db_session, category="AWS Spend")
    assert res_aws["total"] == 200.0
    assert res_aws["category"] == "AWS Spend"

    # Test total with non-existent category
    res_fake = tools.get_total_expenses(db_session, category="Travel & Food")
    assert res_fake["total"] == 0.0
    assert "not found" in res_fake["message"].lower()

    # Test with date filters
    res_dates = tools.get_total_expenses(db_session, start_date="2026-06-05", end_date="2026-06-15")
    assert res_dates["total"] == 130.0  # 80.0 (AWS) + 50.0 (SaaS)

def test_get_top_categories(db_session):
    res = tools.get_top_categories(db_session, limit=2)
    assert len(res) == 2
    # AWS Spend should be first
    assert res[0]["category"] == "AWS Spend"
    assert res[0]["total"] == 200.0
    assert res[0]["percentage"] == 80.0  # 200 / 250 * 100

    assert res[1]["category"] == "SaaS Subscriptions"
    assert res[1]["total"] == 50.0
    assert res[1]["percentage"] == 20.0

def test_get_transactions(db_session):
    # Test limit and sorting
    res = tools.get_transactions(db_session, limit=2)
    assert len(res) == 2
    # Date sorting should be descending, so tx3 (June 12) is first, then tx2 (June 10)
    assert res[0]["category"] == "SaaS Subscriptions"
    assert res[0]["amount"] == 50.0
    
    # Test filter by category
    res_aws = tools.get_transactions(db_session, category="AWS Spend")
    assert len(res_aws) == 2
    for tx in res_aws:
         assert tx["category"] == "AWS Spend"

def test_generate_report(db_session):
    # Test CSV report
    csv_res = tools.generate_report(db_session, type="csv", period="all")
    assert csv_res["status"] == "success"
    assert csv_res["file_name"].endswith(".csv")
    assert "download_url" in csv_res
    assert csv_res["transaction_count"] == 3
    assert csv_res["total_spend"] == 250.0
    
    # Verify file was written
    csv_path = os.path.join(tools.REPORTS_DIR, csv_res["file_name"])
    assert os.path.exists(csv_path)
    os.remove(csv_path)

    # Test PDF report
    pdf_res = tools.generate_report(db_session, type="pdf", period="all")
    assert pdf_res["status"] == "success"
    assert pdf_res["file_name"].endswith(".pdf")
    
    # Verify file was written
    pdf_path = os.path.join(tools.REPORTS_DIR, pdf_res["file_name"])
    assert os.path.exists(pdf_path)
    os.remove(pdf_path)

def test_send_alert():
    msg = "Monthly budget exceeded $1000!"
    res = tools.send_alert(None, message=msg)
    assert res["status"] == "success"
    assert res["message"] == msg
    assert "timestamp" in res

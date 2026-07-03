import os
import csv
from datetime import datetime, date, timedelta
from sqlalchemy import func, and_
from sqlalchemy.orm import Session
from typing import Optional, List, Dict, Any
import models
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

# Ensure reports directory exists
REPORTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reports")
os.makedirs(REPORTS_DIR, exist_ok=True)

# Helper to resolve dates from periods
def get_date_range_for_period(period: str) -> tuple[date, date]:
    today = date.today()
    if period == "this_month":
        start_date = today.replace(day=1)
        end_date = today
    elif period == "last_month":
        first_day_this_month = today.replace(day=1)
        end_date = first_day_this_month - timedelta(days=1)
        start_date = end_date.replace(day=1)
    elif period == "this_quarter":
        quarter = (today.month - 1) // 3 + 1
        start_date = date(today.year, 3 * quarter - 2, 1)
        end_date = today
    elif period == "last_quarter":
        quarter = (today.month - 1) // 3 + 1
        if quarter == 1:
            start_date = date(today.year - 1, 10, 1)
            end_date = date(today.year - 1, 12, 31)
        else:
            start_date = date(today.year, 3 * (quarter - 1) - 2, 1)
            end_date = date(today.year, 3 * (quarter - 1), 30)  # rough end date, we will just use datetime calculation for accuracy
            # better way to get last day of month:
            next_quarter_start = date(today.year, 3 * quarter - 2, 1)
            end_date = next_quarter_start - timedelta(days=1)
    elif period == "this_year":
        start_date = date(today.year, 1, 1)
        end_date = today
    else:  # all or fallback
        start_date = date(2000, 1, 1)
        end_date = today
    return start_date, end_date

# 1. get_total_expenses
def get_total_expenses(db: Session, category: Optional[str] = None, start_date: Optional[str] = None, end_date: Optional[str] = None) -> Dict[str, Any]:
    filters = []
    
    # Resolve category if provided
    category_id = None
    resolved_category_name = "All Categories"
    if category:
        cat = db.query(models.Category).filter(models.Category.name.ilike(category.strip())).first()
        if cat:
            category_id = cat.id
            resolved_category_name = cat.name
            filters.append(models.Transaction.category_id == category_id)
        else:
            return {"total": 0.0, "currency": "USD", "category": category, "message": "Category not found"}

    # Resolve date filters
    if start_date:
        try:
            filters.append(models.Transaction.date >= datetime.strptime(start_date, "%Y-%m-%d").date())
        except ValueError:
            pass
    if end_date:
        try:
            filters.append(models.Transaction.date <= datetime.strptime(end_date, "%Y-%m-%d").date())
        except ValueError:
            pass

    # Query Sum
    total = db.query(func.sum(models.Transaction.amount)).filter(and_(*filters)).scalar() or 0.0
    return {
        "total": float(total),
        "currency": "USD",
        "category": resolved_category_name,
        "start_date": start_date,
        "end_date": end_date
    }

# 2. get_top_categories
def get_top_categories(db: Session, limit: int = 5) -> List[Dict[str, Any]]:
    # Sum grouped by category_id
    results = (
        db.query(models.Category.name, func.sum(models.Transaction.amount))
        .join(models.Transaction, models.Category.id == models.Transaction.category_id)
        .group_by(models.Category.name)
        .order_by(func.sum(models.Transaction.amount).desc())
        .limit(limit)
        .all()
    )
    
    # Calculate overall total spend to get percentages
    overall_total = db.query(func.sum(models.Transaction.amount)).scalar() or 1.0
    
    output = []
    for cat_name, cat_total in results:
        percentage = (cat_total / overall_total) * 100 if overall_total else 0.0
        output.append({
            "category": cat_name,
            "total": float(cat_total),
            "percentage": round(percentage, 2)
        })
    return output

# 3. get_transactions
def get_transactions(
    db: Session,
    category: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    limit: int = 20
) -> List[Dict[str, Any]]:
    query = db.query(models.Transaction).join(models.Category)
    filters = []
    
    if category:
        filters.append(models.Category.name.ilike(category.strip()))
    if start_date:
        try:
            filters.append(models.Transaction.date >= datetime.strptime(start_date, "%Y-%m-%d").date())
        except ValueError:
            pass
    if end_date:
        try:
            filters.append(models.Transaction.date <= datetime.strptime(end_date, "%Y-%m-%d").date())
        except ValueError:
            pass
    if min_amount is not None:
        filters.append(models.Transaction.amount >= min_amount)
    if max_amount is not None:
        filters.append(models.Transaction.amount <= max_amount)
        
    if filters:
        query = query.filter(and_(*filters))
        
    transactions = query.order_by(models.Transaction.date.desc()).limit(limit).all()
    
    return [
        {
            "id": tx.id,
            "category": tx.category.name,
            "amount": tx.amount,
            "currency": tx.currency,
            "date": tx.date.strftime("%Y-%m-%d"),
            "description": tx.description,
            "status": tx.status
        }
        for tx in transactions
    ]

# 4. generate_report
def generate_report(db: Session, type: str, period: str) -> Dict[str, Any]:
    type = type.lower().strip()
    start_date, end_date = get_date_range_for_period(period)
    
    # Query transactions in that period
    txs = (
        db.query(models.Transaction)
        .join(models.Category)
        .filter(and_(models.Transaction.date >= start_date, models.Transaction.date <= end_date))
        .order_by(models.Transaction.date.desc())
        .all()
    )
    
    total_spend = sum(tx.amount for tx in txs)
    tx_count = len(txs)
    
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    file_name = f"report_{period}_{timestamp}.{type}"
    file_path = os.path.join(REPORTS_DIR, file_name)
    
    if type == "csv":
        with open(file_path, "w", newline="", encoding="utf-8") as csvfile:
            writer = csv.writer(csvfile)
            writer.writerow(["ID", "Category", "Amount", "Currency", "Date", "Description", "Status"])
            for tx in txs:
                writer.writerow([
                    tx.id,
                    tx.category.name,
                    tx.amount,
                    tx.currency,
                    tx.date.strftime("%Y-%m-%d"),
                    tx.description or "",
                    tx.status
                ])
                
    elif type == "pdf":
        doc = SimpleDocTemplate(file_path, pagesize=letter)
        styles = getSampleStyleSheet()
        
        # Custom styles
        title_style = ParagraphStyle(
            'ReportTitle',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#0F172A'),
            spaceAfter=15
        )
        subtitle_style = ParagraphStyle(
            'ReportSubtitle',
            parent=styles['Normal'],
            fontSize=11,
            textColor=colors.HexColor('#64748B'),
            spaceAfter=30
        )
        summary_title_style = ParagraphStyle(
            'SummaryTitle',
            parent=styles['Heading2'],
            fontSize=14,
            textColor=colors.HexColor('#1E293B'),
            spaceBefore=10,
            spaceAfter=10
        )
        
        story = []
        
        # Title & Subtitle
        story.append(Paragraph(f"AI-Powered Payment Tracker Report", title_style))
        story.append(Paragraph(f"Period: {period.replace('_', ' ').title()} ({start_date} to {end_date})", subtitle_style))
        story.append(Spacer(1, 10))
        
        # Summary Box Table
        summary_data = [
            ["Metric", "Value"],
            ["Total Spend", f"${total_spend:,.2f} USD"],
            ["Transaction Count", str(tx_count)],
            ["Generated At", datetime.now().strftime("%Y-%m-%d %H:%M:%S")]
        ]
        summary_table = Table(summary_data, colWidths=[200, 200])
        summary_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F1F5F9')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.HexColor('#1E293B')),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 10),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
            ('TOPPADDING', (0,0), (-1,-1), 8),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ]))
        
        story.append(Paragraph("Executive Summary", summary_title_style))
        story.append(summary_table)
        story.append(Spacer(1, 25))
        
        # Detailed Table
        story.append(Paragraph("Detailed Transactions", summary_title_style))
        
        table_data = [["Date", "Category", "Description", "Amount", "Status"]]
        for tx in txs:
            table_data.append([
                tx.date.strftime("%Y-%m-%d"),
                tx.category.name,
                tx.description or "-",
                f"${tx.amount:,.2f}",
                tx.status
            ])
            
        tx_table = Table(table_data, colWidths=[80, 100, 180, 80, 60])
        tx_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0F172A')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('ALIGN', (0,0), (-1,-1), 'LEFT'),
            ('ALIGN', (3,0), (3,-1), 'RIGHT'),  # align amount right
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 9),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')])
        ]))
        
        story.append(tx_table)
        doc.build(story)
        
    else:
        return {"status": "error", "message": f"Unsupported format: {type}. Use PDF or CSV."}
        
    return {
        "status": "success",
        "file_name": file_name,
        "download_url": f"/api/reports/download/{file_name}",
        "total_spend": total_spend,
        "transaction_count": tx_count,
        "summary": f"Report contains {tx_count} transactions totaling ${total_spend:,.2f} USD for the {period} period."
    }

# 5. send_alert
def send_alert(db: Session, message: str) -> Dict[str, Any]:
    # In a production app, this would send an SMS, email, Slack, or insert to a notification table.
    # We will log it and return success.
    print(f"[ALERT TRIGGERED]: {message}")
    # Let's save it to a list/logger or stdout
    return {
        "status": "success",
        "message": message,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }

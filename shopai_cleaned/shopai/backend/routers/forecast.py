from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from models.database import get_db, Product, Sale, Shop
from models.ml_engine import forecast_demand
from routers.auth import get_current_shop
from datetime import datetime, timedelta

router = APIRouter()

@router.get("/product/{product_id}")
def forecast_product(product_id: int, days: int = 30, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    product = db.query(Product).filter(Product.id == product_id, Product.shop_id == current_shop.id).first()
    if not product:
        return {"error": "Product not found"}
    sales = db.query(Sale).filter(Sale.product_id == product_id).order_by(Sale.sale_date).all()
    sales_data = [{"quantity": s.quantity, "date": s.sale_date.isoformat()} for s in sales]
    result = forecast_demand(sales_data, product.name, product.category or "general", days)
    result["product_name"] = product.name
    return result

@router.get("/summary")
def forecast_summary(db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    products = db.query(Product).filter(Product.shop_id == current_shop.id).all()
    total_predicted_spend = 0
    top_items = []
    overstock_count = 0
    reorder_count = 0
    for p in products:
        sales = db.query(Sale).filter(Sale.product_id == p.id).order_by(Sale.sale_date.desc()).limit(60).all()
        sales_data = [{"quantity": s.quantity} for s in sales]
        fc = forecast_demand(sales_data, p.name, p.category or "general")
        daily = fc.get("base_daily_demand", 0)
        if daily > 0:
            days_left = p.current_stock / daily
            if days_left > 45:
                overstock_count += 1
            elif days_left <= 14:
                reorder_count += 1
                spend = daily * 30 * p.purchase_price
                total_predicted_spend += spend
                top_items.append({"name": p.name, "predicted_30d": round(daily * 30, 1), "spend": round(spend, 2)})
    top_items.sort(key=lambda x: x["spend"], reverse=True)
    today = datetime.utcnow()
    week_sales = []
    for i in range(7):
        day = today - timedelta(days=6 - i)
        day_start = day.replace(hour=0, minute=0, second=0, microsecond=0)
        day_end = day.replace(hour=23, minute=59, second=59)
        count = db.query(Sale).filter(
            Sale.shop_id == current_shop.id,
            Sale.sale_date >= day_start,
            Sale.sale_date <= day_end
        ).count()
        week_sales.append({"day": day.strftime("%a"), "sales": count})
    return {
        "total_skus": len(products),
        "overstock_count": overstock_count,
        "reorder_count": reorder_count,
        "predicted_monthly_spend": round(total_predicted_spend, 2),
        "top_reorder_items": top_items[:5],
        "weekly_sales_activity": week_sales
    }

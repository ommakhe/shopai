from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from models.database import get_db, Product, Sale, Shop
from models.ml_engine import forecast_demand, detect_overstock
from routers.auth import get_current_shop
from datetime import datetime, timedelta
import csv, io

router = APIRouter()

class ProductCreate(BaseModel):
    name: str
    category: str
    current_stock: float
    unit: str = "pcs"
    purchase_price: float = 0
    selling_price: float = 0
    reorder_level: float = 10

class SaleCreate(BaseModel):
    product_id: int
    quantity: float
    sale_date: Optional[str] = None

@router.get("/products")
def get_products(db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    products = db.query(Product).filter(Product.shop_id == current_shop.id).all()
    result = []
    for p in products:
        sales = db.query(Sale).filter(Sale.product_id == p.id).order_by(Sale.sale_date.desc()).limit(60).all()
        sales_data = [{"quantity": s.quantity, "date": s.sale_date.isoformat()} for s in sales]
        fc = forecast_demand(sales_data, p.name, p.category or "general")
        stock_status = detect_overstock(p.current_stock, fc.get("base_daily_demand", 0), p.reorder_level)
        result.append({
            "id": p.id, "name": p.name, "category": p.category,
            "current_stock": p.current_stock, "unit": p.unit,
            "purchase_price": p.purchase_price, "selling_price": p.selling_price,
            "reorder_level": p.reorder_level,
            "days_left": stock_status["days_left"],
            "verdict": stock_status["verdict"],
            "badge": stock_status["badge"],
            "reorder_qty": stock_status["reorder_qty"],
            "daily_demand": fc.get("base_daily_demand", 0),
            "festival_active": fc.get("festival_active", False)
        })
    return result

@router.post("/products")
def create_product(data: ProductCreate, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    product = Product(shop_id=current_shop.id, **data.dict())
    db.add(product)
    db.commit()
    db.refresh(product)
    return {"id": product.id, "name": product.name}

@router.put("/products/{product_id}/stock")
def update_stock(product_id: int, stock: float, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    product = db.query(Product).filter(Product.id == product_id, Product.shop_id == current_shop.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    product.current_stock = stock
    db.commit()
    return {"updated": True}

@router.post("/sales")
def add_sale(data: SaleCreate, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    product = db.query(Product).filter(Product.id == data.product_id, Product.shop_id == current_shop.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    sale_date = datetime.fromisoformat(data.sale_date) if data.sale_date else datetime.utcnow()
    sale = Sale(shop_id=current_shop.id, product_id=data.product_id, quantity=data.quantity, sale_date=sale_date)
    db.add(sale)
    product.current_stock = max(0, product.current_stock - data.quantity)
    db.commit()
    return {"recorded": True}

@router.post("/upload-csv")
async def upload_csv(file: UploadFile = File(...), db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files accepted")
    content = await file.read()
    reader = csv.DictReader(io.StringIO(content.decode("utf-8")))
    added, errors = 0, []
    for row in reader:
        try:
            name = row.get("product_name", "").strip()
            if not name:
                continue
            product = db.query(Product).filter(Product.shop_id == current_shop.id, Product.name == name).first()
            if not product:
                product = Product(shop_id=current_shop.id, name=name, category=row.get("category", "general"), current_stock=0, unit=row.get("unit", "pcs"))
                db.add(product)
                db.flush()
            qty = float(row.get("quantity_sold", 0))
            sale_date_str = row.get("date", "")
            sale_date = datetime.strptime(sale_date_str, "%Y-%m-%d") if sale_date_str else datetime.utcnow()
            sale = Sale(shop_id=current_shop.id, product_id=product.id, quantity=qty, sale_date=sale_date)
            db.add(sale)
            added += 1
        except Exception as e:
            errors.append(str(e))
    db.commit()
    return {"imported": added, "errors": errors[:5]}

@router.get("/alerts")
def get_alerts(db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    products = db.query(Product).filter(Product.shop_id == current_shop.id).all()
    alerts = []
    for p in products:
        sales = db.query(Sale).filter(Sale.product_id == p.id).order_by(Sale.sale_date.desc()).limit(30).all()
        sales_data = [{"quantity": s.quantity} for s in sales]
        fc = forecast_demand(sales_data, p.name, p.category or "general")
        status = detect_overstock(p.current_stock, fc.get("base_daily_demand", 0), p.reorder_level)
        if status["verdict"] != "healthy":
            alerts.append({
                "product": p.name,
                "verdict": status["verdict"],
                "days_left": status["days_left"],
                "badge": status["badge"],
                "reorder_qty": status["reorder_qty"],
                "festival_active": fc.get("festival_active", False),
                "message": f"{p.name} — {status['verdict'].replace('_', ' ')} ({status['days_left']} days left)"
            })
    return sorted(alerts, key=lambda x: (x["verdict"] != "reorder_now", x.get("days_left") or 999))

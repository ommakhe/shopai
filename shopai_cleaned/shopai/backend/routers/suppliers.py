from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from models.database import get_db, Supplier, SupplierProduct, Order, Shop
from models.ml_engine import score_supplier
from routers.auth import get_current_shop
from datetime import datetime

router = APIRouter()

class OrderCreate(BaseModel):
    supplier_id: int
    product_name: str
    quantity: float
    unit_price: float

@router.get("/")
def get_suppliers(category: Optional[str] = None, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    query = db.query(Supplier)
    if category and category != "all":
        query = query.filter(Supplier.category.ilike(f"%{category}%"))
    suppliers = query.all()
    result = []
    for s in suppliers:
        products = db.query(SupplierProduct).filter(SupplierProduct.supplier_id == s.id).all()
        s_dict = {
            "id": s.id, "name": s.name, "category": s.category,
            "city": s.city, "contact": s.contact, "email": s.email,
            "rating": s.rating, "min_order_qty": s.min_order_qty,
            "delivery_days": s.delivery_days,
            "products": [{"name": p.product_name, "price": p.price_per_unit, "unit": p.unit} for p in products],
            "ml_score": score_supplier({"rating": s.rating, "delivery_days": s.delivery_days, "min_order_qty": s.min_order_qty, "category": s.category}, category or "general", 20)
        }
        result.append(s_dict)
    result.sort(key=lambda x: x["ml_score"], reverse=True)
    return result

@router.post("/orders")
def create_order(data: OrderCreate, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    supplier = db.query(Supplier).filter(Supplier.id == data.supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    order = Order(
        shop_id=current_shop.id,
        supplier_id=data.supplier_id,
        product_name=data.product_name,
        quantity=data.quantity,
        total_amount=round(data.quantity * data.unit_price, 2),
        status="confirmed"
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return {"order_id": order.id, "status": order.status, "total": order.total_amount}

@router.get("/orders")
def get_orders(db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    orders = db.query(Order).filter(Order.shop_id == current_shop.id).order_by(Order.created_at.desc()).limit(20).all()
    result = []
    for o in orders:
        supplier = db.query(Supplier).filter(Supplier.id == o.supplier_id).first()
        result.append({
            "id": o.id, "supplier_name": supplier.name if supplier else "Unknown",
            "product_name": o.product_name, "quantity": o.quantity,
            "total_amount": o.total_amount, "status": o.status,
            "created_at": o.created_at.isoformat()
        })
    return result

@router.post("/seed")
def seed_suppliers(db: Session = Depends(get_db)):
    if db.query(Supplier).count() > 0:
        return {"message": "Already seeded"}
    sample = [
        {"name": "Shree Krishna Traders", "category": "Grains & Pulses", "city": "Pune", "contact": "+91 98765 43210", "email": "sk.traders@email.com", "rating": 4.8, "min_order_qty": 10, "delivery_days": 1,
         "products": [("Toor Dal", 92, "kg"), ("Chana Dal", 78, "kg"), ("Rice", 42, "kg")]},
        {"name": "Agarwal Merchants", "category": "Grains & Pulses", "city": "Pune", "contact": "+91 98765 43211", "email": "agarwal@email.com", "rating": 4.2, "min_order_qty": 25, "delivery_days": 2,
         "products": [("Toor Dal", 88, "kg"), ("Moong Dal", 95, "kg")]},
        {"name": "Reliance Oils Distributor", "category": "Oils & Ghee", "city": "Pune", "contact": "+91 98765 43212", "email": "reliance.oils@email.com", "rating": 4.9, "min_order_qty": 12, "delivery_days": 1,
         "products": [("Sunflower Oil", 134, "litre"), ("Mustard Oil", 148, "litre")]},
        {"name": "Mother Dairy Depot", "category": "Dairy", "city": "Pune", "contact": "+91 98765 43213", "email": "mdairy@email.com", "rating": 4.7, "min_order_qty": 6, "delivery_days": 1,
         "products": [("Amul Butter 500g", 238, "pcs"), ("Amul Milk 1L", 28, "pcs")]},
        {"name": "National FMCG Hub", "category": "FMCG", "city": "Pune", "contact": "+91 98765 43214", "email": "nfmcg@email.com", "rating": 4.1, "min_order_qty": 24, "delivery_days": 2,
         "products": [("Parle-G 800g", 9.8, "pcs"), ("Surf Excel 1kg", 118, "pcs"), ("Colgate 200g", 82, "pcs")]},
    ]
    for s in sample:
        supplier = Supplier(name=s["name"], category=s["category"], city=s["city"], contact=s["contact"], email=s["email"], rating=s["rating"], min_order_qty=s["min_order_qty"], delivery_days=s["delivery_days"])
        db.add(supplier)
        db.flush()
        for name, price, unit in s["products"]:
            db.add(SupplierProduct(supplier_id=supplier.id, product_name=name, price_per_unit=price, unit=unit))
    db.commit()
    return {"seeded": len(sample)}

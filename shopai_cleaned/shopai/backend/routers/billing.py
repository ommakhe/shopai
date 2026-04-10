from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from pydantic import BaseModel
from models.database import get_db, Shop
from routers.auth import get_current_shop
import os, hmac, hashlib, json

router = APIRouter()

RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "rzp_test_your_key_here")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "your_secret_here")

PLANS = {
    "starter": {"name": "Starter", "price_inr": 499, "skus": 50, "razorpay_plan_id": os.getenv("RAZORPAY_PLAN_STARTER", "")},
    "pro":     {"name": "Pro",     "price_inr": 1199, "skus": 200, "razorpay_plan_id": os.getenv("RAZORPAY_PLAN_PRO", "")},
    "business":{"name": "Business","price_inr": 2499, "skus": 999, "razorpay_plan_id": os.getenv("RAZORPAY_PLAN_BUSINESS", "")},
}

class SubscribeRequest(BaseModel):
    plan: str

class WebhookPayload(BaseModel):
    razorpay_payment_id: str = ""
    razorpay_subscription_id: str = ""
    razorpay_signature: str = ""

@router.get("/plans")
def get_plans():
    return PLANS

@router.get("/current")
def current_plan(current_shop: Shop = Depends(get_current_shop)):
    plan_info = PLANS.get(current_shop.plan, PLANS["starter"])
    return {
        "plan": current_shop.plan,
        "plan_name": plan_info["name"],
        "price": plan_info["price_inr"],
        "sku_limit": plan_info["skus"],
        "razorpay_key": RAZORPAY_KEY_ID,
        "subscription_id": current_shop.razorpay_subscription_id
    }

@router.post("/create-subscription")
def create_subscription(data: SubscribeRequest, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    if data.plan not in PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan")
    try:
        import razorpay
        client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))
        plan_id = PLANS[data.plan]["razorpay_plan_id"]
        if not plan_id:
            return {
                "message": "Razorpay plan IDs not configured. Add RAZORPAY_PLAN_* env variables.",
                "razorpay_key": RAZORPAY_KEY_ID,
                "plan": data.plan
            }
        subscription = client.subscription.create({
            "plan_id": plan_id,
            "customer_notify": 1,
            "total_count": 12,
            "notes": {"shop_id": str(current_shop.id), "shop_name": current_shop.name}
        })
        current_shop.razorpay_subscription_id = subscription["id"]
        db.commit()
        return {"subscription_id": subscription["id"], "razorpay_key": RAZORPAY_KEY_ID}
    except ImportError:
        return {"message": "Install razorpay: pip install razorpay", "razorpay_key": RAZORPAY_KEY_ID}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/webhook")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")
    expected = hmac.new(RAZORPAY_KEY_SECRET.encode(), body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise HTTPException(status_code=400, detail="Invalid signature")
    payload = json.loads(body)
    event = payload.get("event", "")
    if event == "subscription.activated":
        sub = payload["payload"]["subscription"]["entity"]
        notes = sub.get("notes", {})
        shop_id = notes.get("shop_id")
        plan_id = sub.get("plan_id", "")
        if shop_id:
            shop = db.query(Shop).filter(Shop.id == int(shop_id)).first()
            if shop:
                for plan_key, plan_val in PLANS.items():
                    if plan_val["razorpay_plan_id"] == plan_id:
                        shop.plan = plan_key
                        break
                db.commit()
    return {"status": "ok"}

@router.post("/upgrade-plan")
def upgrade_plan(data: SubscribeRequest, db: Session = Depends(get_db), current_shop: Shop = Depends(get_current_shop)):
    if data.plan not in PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan")
    current_shop.plan = data.plan
    db.commit()
    return {"plan": current_shop.plan, "message": f"Plan updated to {data.plan}"}

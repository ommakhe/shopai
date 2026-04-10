# ShopAI — AI Demand Prediction & Supplier Recommendation

Full-stack SaaS for local shops. Predicts demand, prevents overstocking, recommends suppliers.

---

## Project structure

```
shopai/
├── backend/          FastAPI + Python ML engine
│   ├── main.py
│   ├── requirements.txt
│   ├── models/
│   │   ├── database.py     SQLAlchemy models
│   │   └── ml_engine.py    Demand forecasting + supplier scoring
│   └── routers/
│       ├── auth.py         JWT auth
│       ├── inventory.py    Products, sales, CSV upload
│       ├── forecast.py     ML predictions
│       ├── suppliers.py    Supplier matching + orders
│       └── billing.py      Razorpay subscriptions
└── frontend/         Next.js 14 + TypeScript + Tailwind
    └── src/app/
        ├── page.tsx               Landing page
        ├── login/page.tsx
        ├── register/page.tsx
        └── dashboard/
            ├── layout.tsx         Sidebar nav
            ├── page.tsx           Overview + charts
            ├── inventory/page.tsx Products + CSV upload
            ├── forecast/page.tsx  30-day AI forecast charts
            ├── suppliers/page.tsx Ranked suppliers + ordering
            └── billing/page.tsx   Razorpay subscription plans
```

---

## Quick start

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
python main.py
# API runs at http://localhost:8000
# Swagger docs at http://localhost:8000/docs
```

**Environment variables (create `.env` in backend/):**
```
SECRET_KEY=your-random-secret-key-here
DATABASE_URL=sqlite:///./shopai.db
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxx
RAZORPAY_KEY_SECRET=your_secret
RAZORPAY_PLAN_STARTER=plan_xxxxxxxx
RAZORPAY_PLAN_PRO=plan_xxxxxxxx
RAZORPAY_PLAN_BUSINESS=plan_xxxxxxxx
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# App runs at http://localhost:3000
```

**Environment variables (create `.env.local` in frontend/):**
```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## First-time setup

1. Register a shop at `/register`
2. Go to Suppliers → click "Load sample suppliers" to seed the database
3. Go to Inventory → Add products or upload a CSV
4. CSV format: `date,product_name,quantity_sold,category,unit`
5. Once sales data is entered, Forecasts and Alerts become active

---

## Razorpay setup (payments)

1. Create account at https://dashboard.razorpay.com
2. Go to Products → Subscriptions → Plans
3. Create 3 monthly plans (₹499, ₹1199, ₹2499)
4. Copy plan IDs into `.env`
5. Set webhook URL: `https://yourdomain.com/api/billing/webhook`
6. Webhook event to enable: `subscription.activated`

---

## Deploying to production

**Backend — Railway:**
```bash
railway login
railway init
railway add --database postgresql
railway up
```
Set env vars in Railway dashboard. Change DATABASE_URL to the PostgreSQL URL Railway provides.

**Frontend — Vercel:**
```bash
vercel
```
Set `NEXT_PUBLIC_API_URL` to your Railway backend URL.

---

## CSV template

```csv
date,product_name,quantity_sold,category,unit
2024-04-01,Toor Dal,2.5,Grains & Pulses,kg
2024-04-01,Rice 25kg,1,Grains & Pulses,bag
2024-04-02,Amul Butter 500g,3,Dairy,pcs
2024-04-02,Sunflower Oil 1L,4,Oils & Ghee,bottle
```

---

## ML model details

- **Algorithm:** Exponential smoothing + moving average (no training data required)
- **Trend detection:** Linear regression on recent sales velocity  
- **Festival multiplier:** Rule-based calendar (Diwali, Holi, Eid, Christmas) — applies 1.2–1.5× to relevant categories within 14 days of festival
- **Supplier scoring:** Weighted formula — rating (40%), delivery speed (30%), MOQ fit (20%), category match (10%)
- **Upgrade path:** Once you have 60+ days of data per product, swap `forecast_demand()` in `ml_engine.py` with Prophet or XGBoost for higher accuracy

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, Recharts |
| Backend | FastAPI, Python 3.11 |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Auth | JWT (python-jose) + bcrypt |
| ML | NumPy, custom exponential smoothing |
| Payments | Razorpay Subscriptions |
| Deploy | Vercel (frontend) + Railway (backend) |

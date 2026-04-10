import numpy as np
from datetime import datetime, timedelta
from typing import List, Dict
import json

FESTIVAL_CALENDAR = {
    "diwali": {"month": 10, "demand_multiplier": 1.5, "categories": ["oils", "sweets", "personal care"]},
    "holi": {"month": 3, "demand_multiplier": 1.3, "categories": ["colors", "sweets", "beverages"]},
    "eid": {"month": 4, "demand_multiplier": 1.4, "categories": ["grains", "dairy", "sweets"]},
    "christmas": {"month": 12, "demand_multiplier": 1.2, "categories": ["beverages", "biscuits", "personal care"]},
}

def get_festival_multiplier(category: str, target_date: datetime) -> float:
    multiplier = 1.0
    for festival, info in FESTIVAL_CALENDAR.items():
        days_to_festival = abs((datetime(target_date.year, info["month"], 15) - target_date).days)
        if days_to_festival <= 14 and category.lower() in [c.lower() for c in info["categories"]]:
            proximity_factor = max(0, 1 - days_to_festival / 14)
            multiplier += (info["demand_multiplier"] - 1) * proximity_factor
    return round(multiplier, 3)

def moving_average(values: List[float], window: int = 7) -> float:
    if not values:
        return 0.0
    recent = values[-window:] if len(values) >= window else values
    return round(sum(recent) / len(recent), 2)

def exponential_smoothing(values: List[float], alpha: float = 0.3) -> List[float]:
    if not values:
        return []
    smoothed = [values[0]]
    for v in values[1:]:
        smoothed.append(round(alpha * v + (1 - alpha) * smoothed[-1], 2))
    return smoothed

def forecast_demand(
    historical_sales: List[Dict],
    product_name: str,
    category: str,
    days_ahead: int = 30
) -> Dict:
    if not historical_sales:
        return {"daily_forecast": [0] * days_ahead, "weekly_totals": [0] * (days_ahead // 7), "confidence": 0.5}

    daily_qty = [s.get("quantity", 0) for s in historical_sales[-60:]]
    smoothed = exponential_smoothing(daily_qty)
    base_demand = moving_average(smoothed, 7)

    if len(daily_qty) > 1:
        changes = [daily_qty[i] - daily_qty[i-1] for i in range(1, len(daily_qty))]
        trend = sum(changes) / len(changes) * 0.1
    else:
        trend = 0

    forecast = []
    today = datetime.utcnow()
    for day in range(days_ahead):
        target = today + timedelta(days=day)
        festival_mult = get_festival_multiplier(category, target)
        weekday_mult = 1.1 if target.weekday() in [5, 6] else 1.0
        predicted = max(0, (base_demand + trend * day) * festival_mult * weekday_mult)
        forecast.append(round(predicted, 2))

    weekly_totals = []
    for w in range(days_ahead // 7):
        weekly_totals.append(round(sum(forecast[w*7:(w+1)*7]), 2))

    confidence = min(0.95, 0.5 + 0.05 * min(len(daily_qty), 9))

    return {
        "daily_forecast": forecast,
        "weekly_totals": weekly_totals,
        "base_daily_demand": base_demand,
        "trend_direction": "up" if trend > 0 else "down" if trend < 0 else "stable",
        "confidence": round(confidence, 2),
        "festival_active": any(get_festival_multiplier(category, today + timedelta(days=d)) > 1.05 for d in range(14))
    }

def detect_overstock(current_stock: float, daily_demand: float, reorder_level: float) -> Dict:
    if daily_demand <= 0:
        return {"status": "unknown", "days_left": None, "verdict": "No sales data"}
    days_left = current_stock / daily_demand
    overstock_threshold = reorder_level * 4
    if days_left > 45:
        verdict = "overstock"
        badge = "danger"
    elif days_left <= 7:
        verdict = "reorder_now"
        badge = "warn"
    elif days_left <= 14:
        verdict = "reorder_soon"
        badge = "warn"
    else:
        verdict = "healthy"
        badge = "ok"
    return {
        "days_left": round(days_left, 1),
        "verdict": verdict,
        "badge": badge,
        "reorder_qty": round(daily_demand * 30, 1) if verdict in ["reorder_now", "reorder_soon"] else 0
    }

def recommend_reorder_quantity(daily_demand: float, lead_time_days: int = 2, safety_stock_days: int = 7) -> float:
    return round(daily_demand * (30 + lead_time_days + safety_stock_days), 1)

def score_supplier(supplier: Dict, product_category: str, required_qty: float) -> float:
    score = 0.0
    score += min(supplier.get("rating", 3) / 5, 1.0) * 40
    score += max(0, 1 - supplier.get("delivery_days", 5) / 7) * 30
    if supplier.get("min_order_qty", 0) <= required_qty:
        score += 20
    if supplier.get("category", "").lower() == product_category.lower():
        score += 10
    return round(score, 1)

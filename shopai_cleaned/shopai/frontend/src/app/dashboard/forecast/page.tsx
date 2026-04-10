"use client";
import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import { inventoryApi, forecastApi } from "@/lib/api";

export default function ForecastPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [forecast, setForecast] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);

  useEffect(() => {
    inventoryApi.getProducts()
      .then(r => { setProducts(r.data); if (r.data.length > 0) setSelectedId(r.data[0].id); })
      .finally(() => setProductsLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    forecastApi.getProductForecast(selectedId, 30)
      .then(r => setForecast(r.data))
      .catch(() => setForecast(null))
      .finally(() => setLoading(false));
  }, [selectedId]);

  const chartData = forecast?.daily_forecast?.map((val: number, i: number) => ({
    day: `Day ${i + 1}`,
    forecast: parseFloat(val.toFixed(2)),
  })) || [];

  const selected = products.find(p => p.id === selectedId);

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Demand forecasts</h1>
        <p className="text-sm text-gray-500 mt-0.5">30-day AI prediction per product</p>
      </div>

      {productsLoading ? (
        <div className="text-sm text-gray-400">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-400 text-sm">Add products and sales data to see forecasts.</p>
        </div>
      ) : (
        <>
          <div>
            <label className="label">Select product</label>
            <select className="input max-w-sm" value={selectedId ?? ""} onChange={e => setSelectedId(Number(e.target.value))}>
              {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          {selected && forecast && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card">
                <p className="text-xs text-gray-500 mb-1">Base daily demand</p>
                <p className="text-2xl font-semibold text-gray-900">{forecast.base_daily_demand} <span className="text-sm font-normal text-gray-400">{selected.unit}</span></p>
              </div>
              <div className="card">
                <p className="text-xs text-gray-500 mb-1">Trend</p>
                <p className={`text-2xl font-semibold capitalize ${forecast.trend_direction === "up" ? "text-green-600" : forecast.trend_direction === "down" ? "text-red-600" : "text-gray-900"}`}>
                  {forecast.trend_direction === "up" ? "↑ " : forecast.trend_direction === "down" ? "↓ " : "→ "}{forecast.trend_direction}
                </p>
              </div>
              <div className="card">
                <p className="text-xs text-gray-500 mb-1">30-day predicted total</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {forecast.weekly_totals?.reduce((a: number, b: number) => a + b, 0).toFixed(1)} <span className="text-sm font-normal text-gray-400">{selected.unit}</span>
                </p>
              </div>
              <div className="card">
                <p className="text-xs text-gray-500 mb-1">Model confidence</p>
                <p className="text-2xl font-semibold text-gray-900">{Math.round(forecast.confidence * 100)}%</p>
              </div>
            </div>
          )}

          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-gray-900">30-day daily demand forecast</h2>
              {forecast?.festival_active && (
                <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded-lg">Festival spike included</span>
              )}
            </div>
            {loading ? (
              <div className="flex items-center justify-center h-56 text-gray-400 text-sm">Running forecast model...</div>
            ) : chartData.length === 0 ? (
              <div className="flex items-center justify-center h-56 text-gray-400 text-sm">No forecast data available — add sales records first</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} interval={6} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v: any) => [`${v} ${selected?.unit}`, "Forecast"]} />
                  <Line type="monotone" dataKey="forecast" stroke="#6366f1" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {forecast?.weekly_totals && forecast.weekly_totals.length > 0 && (
            <div className="card">
              <h2 className="text-sm font-medium text-gray-900 mb-4">Weekly breakdown</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {forecast.weekly_totals.map((total: number, i: number) => (
                  <div key={i} className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">Week {i + 1}</p>
                    <p className="text-lg font-semibold text-gray-900 mt-1">{total.toFixed(1)} <span className="text-xs font-normal text-gray-400">{selected?.unit}</span></p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

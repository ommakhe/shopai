"use client";
import { useEffect, useState } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { forecastApi, inventoryApi } from "@/lib/api";

function MetricCard({ label, value, sub, color = "text-gray-900" }: any) {
  return (
    <div className="card">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-2xl font-semibold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([forecastApi.getSummary(), inventoryApi.getAlerts()])
      .then(([s, a]) => { setSummary(s.data); setAlerts(a.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const weekData = summary?.weekly_sales_activity || [
    { day: "Mon", sales: 0 }, { day: "Tue", sales: 0 }, { day: "Wed", sales: 0 },
    { day: "Thu", sales: 0 }, { day: "Fri", sales: 0 }, { day: "Sat", sales: 0 }, { day: "Sun", sales: 0 }
  ];

  const topItems = summary?.top_reorder_items || [];

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400 text-sm">Loading dashboard...</div>;

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Overview</h1>
        <p className="text-sm text-gray-500 mt-0.5">AI-powered insights for your shop</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Total SKUs tracked" value={summary?.total_skus ?? 0} sub="Products in system" />
        <MetricCard label="Overstock alerts" value={summary?.overstock_count ?? 0} sub="Need attention" color={summary?.overstock_count > 0 ? "text-red-600" : "text-gray-900"} />
        <MetricCard label="Reorder needed" value={summary?.reorder_count ?? 0} sub="Act this week" color={summary?.reorder_count > 0 ? "text-amber-600" : "text-gray-900"} />
        <MetricCard label="Predicted monthly spend" value={`₹${(summary?.predicted_monthly_spend ?? 0).toLocaleString("en-IN")}`} sub="Based on forecasts" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card">
          <h2 className="text-sm font-medium text-gray-900 mb-4">Sales activity — last 7 days</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weekData}>
              <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Bar dataKey="sales" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h2 className="text-sm font-medium text-gray-900 mb-4">Top reorder items by predicted spend</h2>
          {topItems.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">Add products and sales data to see predictions</div>
          ) : (
            <div className="space-y-3">
              {topItems.map((item: any) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.name}</p>
                    <p className="text-xs text-gray-500">Predicted 30d: {item.predicted_30d} units</p>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">₹{item.spend.toLocaleString("en-IN")}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="text-sm font-medium text-gray-900 mb-4">AI alerts</h2>
        {alerts.length === 0 ? (
          <p className="text-sm text-gray-400">No alerts — your inventory looks healthy.</p>
        ) : (
          <div className="divide-y divide-gray-50">
            {alerts.slice(0, 6).map((alert: any, i: number) => (
              <div key={i} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${alert.badge === "danger" ? "bg-red-500" : alert.badge === "warn" ? "bg-amber-500" : "bg-green-500"}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-900">{alert.message}</p>
                  {alert.festival_active && <p className="text-xs text-indigo-600 mt-0.5">Festival demand spike expected</p>}
                  {alert.reorder_qty > 0 && <p className="text-xs text-gray-500 mt-0.5">Suggested order: {alert.reorder_qty} units</p>}
                </div>
                <span className={`badge-${alert.badge} flex-shrink-0`}>{alert.verdict?.replace(/_/g, " ")}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

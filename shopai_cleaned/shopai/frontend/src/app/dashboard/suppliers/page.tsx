"use client";
import { useEffect, useState } from "react";
import { supplierApi } from "@/lib/api";

const CATEGORIES = ["all", "Grains & Pulses", "Dairy", "Oils & Ghee", "FMCG", "Personal Care"];

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} className={`w-3 h-3 ${i <= Math.round(rating) ? "text-amber-400" : "text-gray-200"}`} viewBox="0 0 20 20" fill="currentColor">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
      <span className="text-xs text-gray-500 ml-1">{rating.toFixed(1)}</span>
    </div>
  );
}

function OrderModal({ supplier, onClose, onOrdered }: any) {
  const [product, setProduct] = useState(supplier.products[0]?.name || "");
  const [qty, setQty] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const unitPrice = supplier.products.find((p: any) => p.name === product)?.price || 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError("");
    try {
      await supplierApi.createOrder({ supplier_id: supplier.id, product_name: product, quantity: parseFloat(qty), unit_price: unitPrice });
      onOrdered();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Order failed");
    } finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-gray-900">Place order — {supplier.name}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
        {error && <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded-lg mb-4">{error}</div>}
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Product</label>
            <select className="input" value={product} onChange={e => setProduct(e.target.value)}>
              {supplier.products.map((p: any) => <option key={p.name}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Quantity</label>
            <input className="input" type="number" min="0.1" step="0.1" value={qty} onChange={e => setQty(e.target.value)} required placeholder={`Min. ${supplier.min_order_qty}`} />
          </div>
          {qty && unitPrice > 0 && (
            <div className="bg-gray-50 rounded-lg px-3 py-2 text-sm">
              Total: <span className="font-semibold">₹{(parseFloat(qty) * unitPrice).toLocaleString("en-IN")}</span>
            </div>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? "Placing..." : "Confirm order"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [ordering, setOrdering] = useState<any>(null);
  const [seeding, setSeeding] = useState(false);
  const [tab, setTab] = useState<"suppliers" | "orders">("suppliers");

  async function load() {
    setLoading(true);
    try {
      const [s, o] = await Promise.all([supplierApi.getSuppliers(category !== "all" ? category : undefined), supplierApi.getOrders()]);
      setSuppliers(s.data); setOrders(o.data);
    } catch {} finally { setLoading(false); }
  }

  async function seedAndLoad() {
    setSeeding(true);
    await supplierApi.seedSuppliers();
    await load();
    setSeeding(false);
  }

  useEffect(() => { load(); }, [category]);

  const STATUS_BADGE: Record<string, string> = { confirmed: "badge-warn", dispatched: "badge-ok", delivered: "badge-ok", pending: "badge-warn", cancelled: "badge-danger" };

  return (
    <div className="space-y-5 max-w-5xl">
      {ordering && <OrderModal supplier={ordering} onClose={() => setOrdering(null)} onOrdered={() => { setOrdering(null); load(); }} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Suppliers</h1>
          <p className="text-sm text-gray-500 mt-0.5">AI-ranked by reliability, price and delivery</p>
        </div>
        {suppliers.length === 0 && (
          <button onClick={seedAndLoad} disabled={seeding} className="btn-secondary text-sm">{seeding ? "Loading..." : "Load sample suppliers"}</button>
        )}
      </div>

      <div className="flex gap-2 border-b border-gray-100 pb-0">
        {(["suppliers", "orders"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors capitalize ${tab === t ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>{t}</button>
        ))}
      </div>

      {tab === "suppliers" && (
        <>
          <div className="flex gap-3 flex-wrap">
            {CATEGORIES.map(c => (
              <button key={c} onClick={() => setCategory(c)} className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${category === c ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                {c === "all" ? "All categories" : c}
              </button>
            ))}
          </div>
          {loading ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">Loading suppliers...</div>
          ) : suppliers.length === 0 ? (
            <div className="card text-center py-12">
              <p className="text-gray-400 text-sm">No suppliers found. Click "Load sample suppliers" to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {suppliers.map((s: any) => (
                <div key={s.id} className="card flex items-start gap-4 flex-wrap">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-700 font-semibold text-sm flex-shrink-0">
                    {s.name.split(" ").map((w: string) => w[0]).slice(0, 2).join("")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-gray-900 text-sm">{s.name}</p>
                      <span className="text-xs bg-gray-50 text-gray-500 px-2 py-0.5 rounded">{s.category}</span>
                      <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">AI score: {s.ml_score}</span>
                    </div>
                    <Stars rating={s.rating} />
                    <p className="text-xs text-gray-500 mt-1">{s.city} · MOQ: {s.min_order_qty} units · Delivery: {s.delivery_days} day{s.delivery_days !== 1 ? "s" : ""}</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {s.products.map((p: any) => (
                        <span key={p.name} className="text-xs bg-gray-50 border border-gray-100 px-2 py-1 rounded text-gray-700">
                          {p.name} — ₹{p.price}/{p.unit}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button onClick={() => setOrdering(s)} disabled={s.products.length === 0} className="btn-primary text-xs px-3 py-1.5 flex-shrink-0">
                    Order
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === "orders" && (
        <div className="card p-0 overflow-hidden">
          {orders.length === 0 ? (
            <div className="text-center py-12 text-gray-400 text-sm">No orders placed yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {["Supplier", "Product", "Qty", "Amount", "Status", "Date"].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {orders.map((o: any) => (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{o.supplier_name}</td>
                      <td className="px-4 py-3 text-gray-700">{o.product_name}</td>
                      <td className="px-4 py-3 text-gray-700">{o.quantity}</td>
                      <td className="px-4 py-3 text-gray-900 font-medium">₹{o.total_amount.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3"><span className={STATUS_BADGE[o.status] || "badge-warn"}>{o.status}</span></td>
                      <td className="px-4 py-3 text-gray-500">{new Date(o.created_at).toLocaleDateString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

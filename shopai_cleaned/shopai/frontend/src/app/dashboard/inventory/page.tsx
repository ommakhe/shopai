"use client";
import { useEffect, useState, useRef } from "react";
import { inventoryApi } from "@/lib/api";

const CATEGORIES = ["Grains & Pulses", "Dairy", "Oils & Ghee", "FMCG", "Beverages", "Personal Care", "Biscuits", "Snacks", "Other"];

function AddProductModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: "", category: "Grains & Pulses", current_stock: "", unit: "kg", purchase_price: "", selling_price: "", reorder_level: "10" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  function set(k: string) { return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value })); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError("");
    try {
      await inventoryApi.createProduct({
        ...form,
        current_stock: parseFloat(form.current_stock) || 0,
        purchase_price: parseFloat(form.purchase_price) || 0,
        selling_price: parseFloat(form.selling_price) || 0,
        reorder_level: parseFloat(form.reorder_level) || 10,
      });
      onSaved();
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to add product");
    } finally { setLoading(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-gray-900">Add product</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
        {error && <div className="bg-red-50 text-red-700 text-sm px-3 py-2 rounded-lg mb-4">{error}</div>}
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><label className="label">Product name</label><input className="input" value={form.name} onChange={set("name")} required placeholder="Toor Dal" /></div>
            <div><label className="label">Category</label>
              <select className="input" value={form.category} onChange={set("category")}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div><label className="label">Unit</label>
              <select className="input" value={form.unit} onChange={set("unit")}>
                {["kg", "g", "litre", "ml", "pcs", "box", "bag", "bottle"].map(u => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div><label className="label">Current stock</label><input className="input" type="number" min="0" step="0.1" value={form.current_stock} onChange={set("current_stock")} required placeholder="0" /></div>
            <div><label className="label">Reorder level</label><input className="input" type="number" min="0" step="0.1" value={form.reorder_level} onChange={set("reorder_level")} placeholder="10" /></div>
            <div><label className="label">Purchase price (₹)</label><input className="input" type="number" min="0" step="0.01" value={form.purchase_price} onChange={set("purchase_price")} placeholder="0" /></div>
            <div><label className="label">Selling price (₹)</label><input className="input" type="number" min="0" step="0.01" value={form.selling_price} onChange={set("selling_price")} placeholder="0" /></div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? "Saving..." : "Add product"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const VERDICT_LABELS: Record<string, string> = { overstock: "Overstock", reorder_now: "Reorder now", reorder_soon: "Reorder soon", healthy: "Healthy", unknown: "No data" };

export default function InventoryPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    try { const r = await inventoryApi.getProducts(); setProducts(r.data); }
    catch {}
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true); setUploadMsg("");
    try {
      const r = await inventoryApi.uploadCsv(file);
      setUploadMsg(`Imported ${r.data.imported} rows.`);
      load();
    } catch { setUploadMsg("Upload failed."); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  const cats = ["All", ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];
  const filtered = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === "All" || p.category === catFilter;
    return matchSearch && matchCat;
  });

  return (
    <div className="space-y-5 max-w-6xl">
      {showAdd && <AddProductModal onClose={() => setShowAdd(false)} onSaved={() => { setShowAdd(false); load(); }} />}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Inventory</h1>
          <p className="text-sm text-gray-500 mt-0.5">{products.length} products tracked</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setShowAdd(true)} className="btn-primary">+ Add product</button>
          <button onClick={() => fileRef.current?.click()} disabled={uploading} className="btn-secondary">
            {uploading ? "Uploading..." : "Upload CSV"}
          </button>
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleUpload} />
        </div>
      </div>

      {uploadMsg && <div className="bg-green-50 text-green-700 text-sm px-4 py-2 rounded-lg">{uploadMsg}</div>}

      <div className="card p-3">
        <p className="text-xs text-gray-500 mb-1 font-medium">CSV format</p>
        <p className="text-xs text-gray-400 font-mono">date,product_name,quantity_sold,category,unit</p>
        <p className="text-xs text-gray-400 font-mono">2024-04-01,Toor Dal,2.5,Grains & Pulses,kg</p>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input className="input max-w-xs" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
        <select className="input w-auto" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
          {cats.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 text-gray-400 text-sm">Loading products...</div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-400 text-sm">No products found. Add your first product or upload a CSV.</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["Product", "Category", "Stock", "Daily demand", "Days left", "Reorder qty", "Status"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((p: any) => (
                  <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                    <td className="px-4 py-3 text-gray-500">{p.category}</td>
                    <td className="px-4 py-3 text-gray-900">{p.current_stock} {p.unit}</td>
                    <td className="px-4 py-3 text-gray-500">{p.daily_demand > 0 ? `${p.daily_demand} ${p.unit}` : "—"}</td>
                    <td className="px-4 py-3 text-gray-900">{p.days_left != null ? `${p.days_left}d` : "—"}</td>
                    <td className="px-4 py-3 text-gray-900">{p.reorder_qty > 0 ? `${p.reorder_qty} ${p.unit}` : "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`badge-${p.badge}`}>{VERDICT_LABELS[p.verdict] || p.verdict}</span>
                      {p.festival_active && <span className="ml-1 badge-ok">Festival</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

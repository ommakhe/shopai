"use client";
import { useEffect, useState } from "react";
import { billingApi } from "@/lib/api";

const PLAN_FEATURES: Record<string, string[]> = {
  starter:  ["Up to 50 SKUs", "Basic demand alerts", "3 supplier matches", "Email support"],
  pro:      ["Up to 200 SKUs", "Festival & seasonal AI", "10 supplier matches", "Priority support", "CSV upload"],
  business: ["Unlimited SKUs", "Multi-shop support", "Custom ML model", "Dedicated manager", "API access"],
};

declare global { interface Window { Razorpay: any; } }

export default function BillingPage() {
  const [current, setCurrent] = useState<any>(null);
  const [plans, setPlans] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState("");

  useEffect(() => {
    Promise.all([billingApi.getCurrent(), billingApi.getPlans()])
      .then(([c, p]) => { setCurrent(c.data); setPlans(p.data); })
      .finally(() => setLoading(false));
  }, []);

  function loadRazorpay(): Promise<boolean> {
    return new Promise(resolve => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handleUpgrade(plan: string) {
    if (plan === current?.plan) return;
    setUpgrading(plan);
    try {
      const res = await billingApi.createSubscription(plan);
      const subId = res.data.subscription_id;
      const key = res.data.razorpay_key;
      if (!subId || subId === undefined) {
        await billingApi.upgradePlan(plan);
        const updated = await billingApi.getCurrent();
        setCurrent(updated.data);
        setUpgrading("");
        return;
      }
      const loaded = await loadRazorpay();
      if (!loaded) { alert("Razorpay failed to load. Please try again."); setUpgrading(""); return; }
      const options = {
        key,
        subscription_id: subId,
        name: "ShopAI",
        description: `${plan.charAt(0).toUpperCase() + plan.slice(1)} plan subscription`,
        handler: async (_response: any) => {
          await billingApi.upgradePlan(plan);
          const updated = await billingApi.getCurrent();
          setCurrent(updated.data);
        },
        theme: { color: "#6366f1" },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Upgrade failed");
    } finally {
      setUpgrading("");
    }
  }

  if (loading) return <div className="flex items-center justify-center h-48 text-gray-400 text-sm">Loading billing...</div>;

  const PLAN_ORDER = ["starter", "pro", "business"];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Billing</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your subscription</p>
      </div>

      {current && (
        <div className="card flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-sm text-gray-500">Current plan</p>
            <p className="text-lg font-semibold text-gray-900 capitalize">{current.plan_name}</p>
            <p className="text-sm text-gray-500 mt-0.5">₹{current.price}/month · {current.sku_limit === 999 ? "Unlimited" : current.sku_limit} SKUs</p>
          </div>
          {current.subscription_id && (
            <div className="text-sm text-gray-500">
              <p>Subscription ID</p>
              <p className="font-mono text-xs text-gray-400 mt-0.5">{current.subscription_id}</p>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLAN_ORDER.map(planKey => {
          const plan = plans[planKey];
          if (!plan) return null;
          const isCurrent = current?.plan === planKey;
          const features = PLAN_FEATURES[planKey] || [];
          return (
            <div key={planKey} className={`card flex flex-col ${isCurrent ? "border-indigo-300 border-2 ring-1 ring-indigo-100" : ""}`}>
              {isCurrent && (
                <span className="self-start text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded mb-3">Current plan</span>
              )}
              {planKey === "pro" && !isCurrent && (
                <span className="self-start text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded mb-3">Most popular</span>
              )}
              <p className="font-semibold text-gray-900 text-base">{plan.name}</p>
              <div className="my-3">
                <span className="text-3xl font-bold text-gray-900">₹{plan.price_inr}</span>
                <span className="text-sm text-gray-400">/month</span>
              </div>
              <ul className="space-y-2 flex-1 mb-5">
                {features.map(f => (
                  <li key={f} className="flex items-center gap-2 text-sm text-gray-600">
                    <svg className="w-4 h-4 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => handleUpgrade(planKey)}
                disabled={isCurrent || upgrading === planKey}
                className={isCurrent ? "btn-secondary w-full opacity-60 cursor-default" : "btn-primary w-full"}>
                {upgrading === planKey ? "Processing..." : isCurrent ? "Active" : planKey === "starter" ? "Downgrade" : "Upgrade"}
              </button>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h2 className="text-sm font-medium text-gray-900 mb-1">Payment setup</h2>
        <p className="text-sm text-gray-500 mb-3">To enable real payments, set these environment variables in your backend:</p>
        <div className="bg-gray-50 rounded-lg p-3 font-mono text-xs text-gray-700 space-y-1">
          <p>RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxx</p>
          <p>RAZORPAY_KEY_SECRET=your_secret_key</p>
          <p>RAZORPAY_PLAN_STARTER=plan_xxxxxxxx</p>
          <p>RAZORPAY_PLAN_PRO=plan_xxxxxxxx</p>
          <p>RAZORPAY_PLAN_BUSINESS=plan_xxxxxxxx</p>
        </div>
        <p className="text-xs text-gray-400 mt-3">Create plans at <a href="https://dashboard.razorpay.com" target="_blank" rel="noopener noreferrer" className="text-indigo-600">dashboard.razorpay.com</a> → Products → Subscriptions → Plans</p>
      </div>
    </div>
  );
}

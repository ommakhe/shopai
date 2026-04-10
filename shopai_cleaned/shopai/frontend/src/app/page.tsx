"use client";
import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-white">
      <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <span className="font-semibold text-gray-900">ShopAI</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="text-sm text-gray-600 hover:text-gray-900">Sign in</Link>
          <Link href="/register" className="btn-primary text-sm">Get started free</Link>
        </div>
      </header>

      <main className="px-6 py-20 text-center max-w-3xl mx-auto">
        <span className="inline-block text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full mb-6">AI-powered for local shops</span>
        <h1 className="text-4xl font-bold text-gray-900 leading-tight mb-4">
          Stop overstocking.<br />Never run out.
        </h1>
        <p className="text-lg text-gray-500 mb-10 max-w-xl mx-auto">
          ShopAI predicts what your customers will buy next week — and tells you exactly which supplier to order from, at the best price.
        </p>
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <Link href="/register" className="btn-primary text-base px-6 py-3">Start free trial</Link>
          <Link href="/login" className="btn-secondary text-base px-6 py-3">Sign in</Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20 text-left">
          {[
            { title: "Demand prediction", desc: "ML models forecast your next 30 days of sales per product. Festival spikes included." },
            { title: "Supplier matching", desc: "AI ranks local suppliers by price, reliability and delivery speed. Order in one click." },
            { title: "Overstock prevention", desc: "Get alerts before you over-buy. Save warehouse space and working capital." },
          ].map(f => (
            <div key={f.title} className="card">
              <div className="w-8 h-8 bg-indigo-50 rounded-lg mb-3 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-indigo-600" />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

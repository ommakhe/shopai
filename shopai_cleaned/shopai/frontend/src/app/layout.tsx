import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShopAI — Demand Prediction & Supplier Recommendation",
  description: "AI-powered inventory management for local shops",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 text-gray-900 antialiased">{children}</body>
    </html>
  );
}

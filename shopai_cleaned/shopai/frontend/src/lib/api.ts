import axios from "axios";
import Cookies from "js-cookie";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const api = axios.create({ baseURL: BASE });

api.interceptors.request.use((config) => {
  const token = Cookies.get("shopai_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
      Cookies.remove("shopai_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (email: string, password: string) =>
    api.post("/api/auth/login", { email, password }),
  register: (shop_name: string, owner_name: string, email: string, password: string) =>
    api.post("/api/auth/register", { shop_name, owner_name, email, password }),
  me: () => api.get("/api/auth/me"),
};

export const inventoryApi = {
  getProducts: () => api.get("/api/inventory/products"),
  createProduct: (data: any) => api.post("/api/inventory/products", data),
  updateStock: (id: number, stock: number) =>
    api.put(`/api/inventory/products/${id}/stock?stock=${stock}`),
  addSale: (data: any) => api.post("/api/inventory/sales", data),
  uploadCsv: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api.post("/api/inventory/upload-csv", form, { headers: { "Content-Type": "multipart/form-data" } });
  },
  getAlerts: () => api.get("/api/inventory/alerts"),
};

export const forecastApi = {
  getSummary: () => api.get("/api/forecast/summary"),
  getProductForecast: (id: number, days = 30) =>
    api.get(`/api/forecast/product/${id}?days=${days}`),
};

export const supplierApi = {
  getSuppliers: (category?: string) =>
    api.get(`/api/suppliers/${category ? `?category=${category}` : ""}`),
  createOrder: (data: any) => api.post("/api/suppliers/orders", data),
  getOrders: () => api.get("/api/suppliers/orders"),
  seedSuppliers: () => api.post("/api/suppliers/seed"),
};

export const billingApi = {
  getPlans: () => api.get("/api/billing/plans"),
  getCurrent: () => api.get("/api/billing/current"),
  createSubscription: (plan: string) =>
    api.post("/api/billing/create-subscription", { plan }),
  upgradePlan: (plan: string) =>
    api.post("/api/billing/upgrade-plan", { plan }),
};

export default api;

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  DollarSign,
  PackageCheck,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { AdminDashboardData, Category, Product } from '../types';

export const AdminDashboardPage: React.FC = () => {
  const { showToast } = useApp();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [showNewForm, setShowNewForm] = useState(false);

  const [newProd, setNewProd] = useState({
    title: '',
    description: '',
    categoryId: 'cat_workspace',
    brand: '',
    price: 2999,
    stock: 25,
    imageUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80',
    tags: 'smart, tech, featured',
  });

  const loadAll = useCallback(async () => {
    try {
      const [dash, prodRes, catRes] = await Promise.all([
        apiRequest<AdminDashboardData>('/api/admin/dashboard'),
        apiRequest<{ products: Product[] }>('/api/products'),
        apiRequest<{ categories: Category[] }>('/api/products/categories'),
      ]);
      setData(dash);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const applySuggestedPrice = async (productId: string, price: number) => {
    try {
      await apiRequest(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ price }),
      });
      showToast(`Price updated to ₹${price.toLocaleString()} & Redis cache refreshed!`, 'success');
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const updateProductStock = async (productId: string, stock: number) => {
    try {
      await apiRequest(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ stock }),
      });
      showToast('Stock updated in PostgreSQL', 'success');
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Order status changed to ${status}`, 'success');
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          title: newProd.title,
          description: newProd.description,
          categoryId: newProd.categoryId,
          brand: newProd.brand,
          price: Number(newProd.price),
          stock: Number(newProd.stock),
          imageUrl: newProd.imageUrl,
          tags: newProd.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          featured: true,
        }),
      });
      showToast('New product added to catalog!', 'success');
      setShowNewForm(false);
      await loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-400">
        Loading Admin Studio analytics...
      </div>
    );
  }

  const maxCatRev = Math.max(...data.categoryBreakdown.map((c) => c.revenue), 1);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Admin Studio & AI Merchandising</h1>
          <p className="text-xs text-slate-400">
            Live PostgreSQL analytics, Redis cache telemetry, and Python FastAPI pricing intelligence
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-emerald-300">
            <Database className="h-3.5 w-3.5" />
            DB: {data.infra.database} • Cache: {data.infra.cache.mode} ({data.infra.cache.keys} keys)
          </span>
          <button
            onClick={() => setShowNewForm(!showNewForm)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Confirmed Revenue', val: `₹${data.kpis.totalRevenue.toLocaleString()}`, icon: DollarSign, color: 'text-emerald-400' },
          { label: 'Paid Orders', val: `${data.kpis.paidOrders} / ${data.kpis.totalOrders}`, icon: PackageCheck, color: 'text-indigo-400' },
          { label: 'Customers', val: String(data.kpis.totalCustomers), icon: Users, color: 'text-cyan-400' },
          { label: 'Low Stock Alerts', val: String(data.kpis.lowStockCount), icon: AlertTriangle, color: 'text-amber-400' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
              <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
            </div>
            <p className="text-2xl font-extrabold text-white">{kpi.val}</p>
          </div>
        ))}
      </div>

      {/* Add Product Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreateProduct}
          className="grid gap-3 rounded-2xl border border-indigo-500/40 bg-slate-900 p-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            required
            placeholder="Product Title"
            value={newProd.title}
            onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <input
            required
            placeholder="Brand"
            value={newProd.brand}
            onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <select
            value={newProd.categoryId}
            onChange={(e) => setNewProd({ ...newProd, categoryId: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            placeholder="Price (INR)"
            value={newProd.price}
            onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <input
            required
            type="number"
            placeholder="Stock"
            value={newProd.stock}
            onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <input
            required
            placeholder="Image URL"
            value={newProd.imageUrl}
            onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <input
            required
            placeholder="Description (min 10 chars)"
            value={newProd.description}
            onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
          >
            Save to PostgreSQL
          </button>
        </form>
      )}

      {/* Analytics + AI Dynamic Pricing */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category Revenue */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
            <TrendingUp className="h-4 w-4 text-cyan-400" /> Category Revenue Performance
          </h2>
          <div className="space-y-3.5">
            {data.categoryBreakdown.map((cat) => (
              <div key={cat.category}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold text-slate-200">{cat.category}</span>
                  <span className="text-slate-400">
                    ₹{cat.revenue.toLocaleString()} ({cat.units} sold)
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                    style={{ width: `${Math.max(6, (cat.revenue / maxCatRev) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Dynamic Pricing Insights */}
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 to-indigo-950/40 p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-white">
            <Sparkles className="h-4 w-4 text-cyan-400" /> Python AI Dynamic Pricing Advisor
          </h2>
          <p className="mb-4 text-xs text-slate-400">
            Real-time stock velocity & margin recommendations with 1-click apply
          </p>
          <div className="space-y-3">
            {data.aiPricingInsights.length === 0 ? (
              <p className="text-xs text-slate-400">Start Python AI service to compute dynamic pricing insights.</p>
            ) : (
              data.aiPricingInsights.map((ins) => (
                <div
                  key={ins.product_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-xs font-bold text-white">{ins.title}</span>
                      <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                        {ins.action}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{ins.rationale}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right text-xs">
                      <span className="text-slate-500 line-through">₹{ins.current_price}</span>
                      <span className="ml-1.5 font-extrabold text-emerald-400">₹{ins.suggested_price}</span>
                    </div>
                    {ins.suggested_price !== ins.current_price && (
                      <button
                        onClick={() => applySuggestedPrice(ins.product_id, ins.suggested_price)}
                        className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-slate-950"
                      >
                        Apply
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Orders Management */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <h2 className="mb-4 text-base font-bold text-white">Recent Orders Fulfillment</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-3 pr-4">Order</th>
                <th className="pb-3 pr-4">Customer</th>
                <th className="pb-3 pr-4">Payment</th>
                <th className="pb-3 pr-4">Total</th>
                <th className="pb-3">Fulfillment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.recentOrders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 pr-4 font-bold text-white">{o.order_number}</td>
                  <td className="py-3 pr-4 text-slate-300">{o.customer_name}</td>
                  <td className="py-3 pr-4">
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      {o.payment_status}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-bold text-white">₹{o.totalAmount.toLocaleString()}</td>
                  <td className="py-3">
                    <select
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      {['pending_payment', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <h2 className="mb-4 text-base font-bold text-white">Live Inventory Controls</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-3 pr-4">Product</th>
                <th className="pb-3 pr-4">Category</th>
                <th className="pb-3 pr-4">Price</th>
                <th className="pb-3 pr-4">Sales</th>
                <th className="pb-3">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 font-semibold text-white">{p.title}</td>
                  <td className="py-2.5 pr-4 text-slate-400">{p.category}</td>
                  <td className="py-2.5 pr-4 font-bold text-indigo-300">₹{p.price.toLocaleString()}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{p.salesCount}</td>
                  <td className="flex items-center gap-2 py-2.5">
                    <span className={`font-bold ${p.stock <= 5 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {p.stock}
                    </span>
                    <button
                      onClick={() => updateProductStock(p.id, p.stock + 10)}
                      className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 hover:border-indigo-500 hover:text-white"
                    >
                      +10 Restock
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Package, ShieldCheck, Truck } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { Order } from '../types';

interface OrdersPageProps {
  onRequireAuth: () => void;
}

const STEPS = ['confirmed', 'packed', 'shipped', 'delivered'];

export const OrdersPage: React.FC<OrdersPageProps> = ({ onRequireAuth }) => {
  const { user } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiRequest<{ orders: Order[] }>('/api/orders')
      .then((res) => setOrders(res.orders))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Package className="mx-auto mb-3 h-12 w-12 text-indigo-400" />
        <h2 className="mb-2 text-2xl font-extrabold text-white">Sign in to view your orders</h2>
        <p className="mb-6 text-sm text-slate-400">
          Track live fulfillment milestones and inspect verified Razorpay payment receipts.
        </p>
        <button
          onClick={onRequireAuth}
          className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-500"
        >
          Sign In / Demo Account
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-extrabold text-white">My Orders & Tracking</h1>
      <p className="mb-6 text-xs text-slate-400">
        Signed in as <span className="font-semibold text-indigo-300">{user.email}</span>
      </p>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-16 text-center text-sm text-slate-400">
          You haven&apos;t placed an order yet. Add items from the storefront and complete checkout!
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const stepIndex = Math.max(0, STEPS.indexOf(order.status));
            return (
              <div key={order.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-white">{order.orderNumber}</span>
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-300">
                        {order.paymentStatus}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Placed {new Date(order.createdAt).toLocaleString()}
                      {order.razorpayPaymentId && ` • Razorpay ID: ${order.razorpayPaymentId}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Total Paid</p>
                    <p className="text-lg font-extrabold text-white">₹{order.totalAmount.toLocaleString()}</p>
                  </div>
                </div>

                {/* Progress Tracker */}
                {order.status !== 'cancelled' && order.status !== 'payment_failed' && (
                  <div className="mb-5 grid grid-cols-4 gap-2">
                    {[
                      { key: 'confirmed', label: 'Confirmed', icon: ShieldCheck },
                      { key: 'packed', label: 'Packed', icon: Package },
                      { key: 'shipped', label: 'Shipped', icon: Truck },
                      { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
                    ].map((s, idx) => {
                      const done = idx <= stepIndex && order.paymentStatus === 'paid';
                      return (
                        <div
                          key={s.key}
                          className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-semibold ${
                            done
                              ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                              : 'border-slate-800 bg-slate-950/50 text-slate-500'
                          }`}
                        >
                          {done ? <s.icon className="h-4 w-4 text-cyan-400" /> : <Clock className="h-4 w-4" />}
                          <span className="truncate">{s.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                    >
                      <img src={item.imageUrl} alt={item.title} className="h-12 w-12 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-white">{item.title}</p>
                        <p className="text-[11px] text-slate-400">
                          Qty {item.quantity} × ₹{item.unitPrice.toLocaleString()}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-white">₹{item.lineTotal.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

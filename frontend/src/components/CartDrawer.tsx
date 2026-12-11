import React, { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { Product } from '../types';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onProceedCheckout: () => void;
  onRequireAuth: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  onProceedCheckout,
  onRequireAuth,
}) => {
  const { user, cart, updateCartItem, removeCartItem, applyCoupon, addToCart } = useApp();
  const [couponInput, setCouponInput] = useState('');
  const [crossSell, setCrossSell] = useState<Product[]>([]);

  useEffect(() => {
    if (!open) return;
    const cartIds = cart?.items.map((i) => i.productId) || [];
    apiRequest<{ recommendations: Product[] }>('/api/ai/recommend', {
      method: 'POST',
      body: JSON.stringify({ cartProductIds: cartIds, limit: 2 }),
    })
      .then((res) => setCrossSell(res.recommendations || []))
      .catch(() => {});
  }, [open, cart?.items]);

  if (!open) return null;

  const handleCheckoutClick = () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    onProceedCheckout();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-extrabold text-white">
              Your Cart ({cart?.itemCount || 0})
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!cart || cart.items.length === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 text-center">
              <ShoppingBag className="mb-2 h-9 w-9 text-slate-600" />
              <p className="text-sm font-semibold text-slate-300">Your cart is empty</p>
              <p className="mt-1 text-xs text-slate-500">Add items or ask Nova AI for recommendations.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-3"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="truncate text-xs font-bold text-white">{item.title}</h4>
                      <button
                        onClick={() => removeCartItem(item.productId)}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">₹{item.price.toLocaleString()} each</p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-0.5">
                        <button
                          onClick={() => updateCartItem(item.productId, item.quantity - 1)}
                          className="rounded p-1 text-slate-300 hover:bg-slate-800"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[20px] text-center text-xs font-bold text-white">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartItem(item.productId, item.quantity + 1)}
                          className="rounded p-1 text-slate-300 hover:bg-slate-800"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-xs font-extrabold text-white">
                        ₹{item.lineTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Promo Code */}
          {cart && cart.items.length > 0 && (
            <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/50 p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Tag className="h-3.5 w-3.5 text-emerald-400" /> Promo Code
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter code (e.g. NOVA15)"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs uppercase text-white outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => applyCoupon(couponInput)}
                  className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-600"
                >
                  Apply
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['AI10', 'NOVA15', 'WELCOME20'].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setCouponInput(code);
                      applyCoupon(code);
                    }}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                      cart.appliedCoupon?.code === code
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
                {cart.appliedCoupon && (
                  <button
                    type="button"
                    onClick={() => applyCoupon('')}
                    className="ml-auto text-[10px] text-rose-400 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}

          {/* AI Cross-Sell Recommendations */}
          {crossSell.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" /> AI Pairs Well With Your Cart
              </h3>
              <div className="space-y-2">
                {crossSell.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img src={p.imageUrl} alt={p.title} className="h-10 w-10 rounded-lg object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{p.title}</p>
                        <p className="text-[11px] text-indigo-400">₹{p.price.toLocaleString()}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => addToCart(p.id, 1)}
                      className="shrink-0 rounded-lg bg-indigo-600/20 px-2.5 py-1.5 text-[11px] font-bold text-indigo-300 hover:bg-indigo-600 hover:text-white"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Summary Footer */}
        {cart && cart.items.length > 0 && (
          <div className="border-t border-slate-800 bg-slate-950/80 p-5">
            <div className="mb-4 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span>₹{cart.subtotal.toLocaleString()}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Promo ({cart.appliedCoupon?.code})</span>
                  <span>-₹{cart.discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-400">
                <span>Shipping</span>
                <span>{cart.shippingAmount === 0 ? 'FREE' : `₹${cart.shippingAmount}`}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Estimated GST (18%)</span>
                <span>₹{cart.taxAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-2 text-base font-extrabold text-white">
                <span>Total</span>
                <span>₹{cart.totalAmount.toLocaleString()}</span>
              </div>
            </div>

            <button
              onClick={handleCheckoutClick}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95"
            >
              {user ? 'Proceed to Razorpay Checkout' : 'Sign In to Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

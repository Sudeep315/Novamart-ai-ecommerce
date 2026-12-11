import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Landmark, ShieldCheck, Smartphone, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

interface RazorpayCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (orderNumber: string) => void;
}

export const RazorpayCheckoutModal: React.FC<RazorpayCheckoutModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const { user, cart, refreshCart, showToast } = useApp();
  const [step, setStep] = useState<'address' | 'sandbox_gateway' | 'confirmed'>('address');
  const [busy, setBusy] = useState(false);

  const [fullName, setFullName] = useState(user?.name || 'Priya Sharma');
  const [phone, setPhone] = useState('+91 98765 43210');
  const [line1, setLine1] = useState('402 Skyline Residency, Indiranagar');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [postalCode, setPostalCode] = useState('560038');

  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    orderNumber: string;
    razorpayOrderId: string;
    amount: number;
  } | null>(null);
  const [payMethod, setPayMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [confirmedNum, setConfirmedNum] = useState('');

  if (!open || !cart) return null;

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await apiRequest<{
        mode: 'razorpay_live' | 'razorpay_sandbox';
        keyId: string;
        orderId: string;
        orderNumber: string;
        razorpayOrderId: string;
        amount: number;
        currency: string;
        prefill: { name: string; email: string; contact: string };
      }>('/api/payments/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress: {
            fullName,
            phone,
            line1,
            city,
            state: stateName,
            postalCode,
            country: 'India',
          },
        }),
      });

      if (data.mode === 'razorpay_live' && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: data.keyId,
          amount: data.amount,
          currency: data.currency,
          name: 'NovaMart AI',
          description: `Order ${data.orderNumber}`,
          order_id: data.razorpayOrderId,
          prefill: data.prefill,
          theme: { color: '#4f46e5' },
          handler: async (response: any) => {
            await apiRequest('/api/payments/razorpay/verify', {
              method: 'POST',
              body: JSON.stringify({
                orderId: data.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            await refreshCart();
            setConfirmedNum(data.orderNumber);
            setStep('confirmed');
          },
        });
        rzp.open();
      } else {
        setPendingOrder({
          orderId: data.orderId,
          orderNumber: data.orderNumber,
          razorpayOrderId: data.razorpayOrderId,
          amount: data.amount,
        });
        setStep('sandbox_gateway');
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSandboxPay = async (succeed: boolean) => {
    if (!pendingOrder) return;
    setBusy(true);
    try {
      if (!succeed) {
        await apiRequest('/api/payments/razorpay/verify', {
          method: 'POST',
          body: JSON.stringify({
            orderId: pendingOrder.orderId,
            razorpay_order_id: pendingOrder.razorpayOrderId,
            razorpay_payment_id: `pay_fail_${Date.now()}`,
            razorpay_signature: 'tampered_or_cancelled_sig',
          }),
        });
        return;
      }

      const payId = `pay_rzp_${Math.random().toString(36).slice(2, 10)}`;
      const res = await apiRequest<{ verified: boolean; orderNumber: string }>(
        '/api/payments/razorpay/verify',
        {
          method: 'POST',
          body: JSON.stringify({
            orderId: pendingOrder.orderId,
            razorpay_order_id: pendingOrder.razorpayOrderId,
            razorpay_payment_id: payId,
            simulateSandboxSuccess: true,
          }),
        }
      );

      if (res.verified) {
        await refreshCart();
        setConfirmedNum(res.orderNumber);
        setStep('confirmed');
        showToast(`Order ${res.orderNumber} confirmed via Razorpay!`, 'success');
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'confirmed') {
      onSuccess(confirmedNum);
    }
    setStep('address');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl">
        <button
          onClick={resetAndClose}
          className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {step === 'address' && (
          <form onSubmit={handleCreateOrder} className="p-6">
            <h2 className="mb-1 text-xl font-extrabold text-white">Shipping & Razorpay Checkout</h2>
            <p className="mb-5 text-xs text-slate-400">
              Total payable: <strong className="text-white">₹{cart.totalAmount.toLocaleString()}</strong> (incl. GST)
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone Number"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
              />
              <input
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="Street Address"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500 sm:col-span-2"
              />
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
              />
              <input
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
              />
              <input
                required
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="PIN / Postal Code"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500 sm:col-span-2"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? 'Creating Razorpay Order...' : `Pay ₹${cart.totalAmount.toLocaleString()} via Razorpay`}
            </button>
          </form>
        )}

        {step === 'sandbox_gateway' && pendingOrder && (
          <div>
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-800 px-6 py-5 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                    Razorpay Trusted Test Gateway
                  </p>
                  <h3 className="text-lg font-extrabold">NovaMart AI Store</h3>
                </div>
                <div className="text-right">
                  <p className="text-xs text-blue-200">Order {pendingOrder.orderNumber}</p>
                  <p className="text-xl font-extrabold">₹{(pendingOrder.amount / 100).toLocaleString()}</p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <div className="mb-4 grid grid-cols-3 gap-2">
                {[
                  { id: 'upi', label: 'UPI / QR', icon: Smartphone },
                  { id: 'card', label: 'Card', icon: CreditCard },
                  { id: 'netbanking', label: 'NetBanking', icon: Landmark },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPayMethod(m.id as typeof payMethod)}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs font-semibold transition ${
                      payMethod === m.id
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <m.icon className="h-4 w-4" />
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="mb-5 rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-xs text-slate-300">
                {payMethod === 'upi' && 'Instant UPI Test ID: success@razorpay (HMAC-SHA256 verified on backend)'}
                {payMethod === 'card' && 'Test Visa •••• 1111 | Exp 12/29 | CVV 123 (HMAC-SHA256 verified)'}
                {payMethod === 'netbanking' && 'HDFC / ICICI / SBI Sandbox Bank Authorization'}
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSandboxPay(true)}
                  className="flex-1 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {busy ? 'Verifying Signature...' : 'Complete Payment (Success)'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSandboxPay(false)}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                >
                  Simulate Fail
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 'confirmed' && (
          <div className="p-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="mb-1 text-2xl font-extrabold text-white">Payment Confirmed!</h3>
            <p className="mb-4 text-sm text-slate-400">
              Order <strong className="text-indigo-300">{confirmedNum}</strong> has been placed and verified via
              HMAC-SHA256 signature.
            </p>
            <button
              onClick={resetAndClose}
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-500"
            >
              Track My Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

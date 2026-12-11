import React, { useState } from 'react';
import { Lock, Mail, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const { login, register, showToast } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPassword: string) => {
    setBusy(true);
    try {
      await login(demoEmail, demoPassword);
      onClose();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="mb-1 text-xl font-extrabold text-white">
          {mode === 'login' ? 'Sign in to NovaMart AI' : 'Create your account'}
        </h2>
        <p className="mb-5 text-xs text-slate-400">
          JWT-authenticated sessions with PostgreSQL persistence & Razorpay checkout.
        </p>

        {/* Instant Demo Account Buttons */}
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-indigo-500/25 bg-indigo-950/30 p-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => quickLogin('priya@novamart.ai', 'customer123')}
            className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900/90 p-2.5 text-left transition hover:border-cyan-400"
          >
            <span className="text-[11px] font-bold text-cyan-300">Demo Customer</span>
            <span className="text-[10px] text-slate-400">priya@novamart.ai</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => quickLogin('admin@novamart.ai', 'admin123')}
            className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900/90 p-2.5 text-left transition hover:border-indigo-400"
          >
            <span className="flex items-center gap-1 text-[11px] font-bold text-indigo-300">
              <ShieldCheck className="h-3 w-3" /> Demo Admin
            </span>
            <span className="text-[10px] text-slate-400">admin@novamart.ai</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div className="relative">
              <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 py-3 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-400">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
            className="font-semibold text-indigo-400 hover:underline"
          >
            {mode === 'login' ? 'Register' : 'Sign In'}
          </button>
        </p>
      </div>
    </div>
  );
};

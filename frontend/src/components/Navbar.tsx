import React, { useState } from 'react';
import {
  Bot,
  LayoutDashboard,
  LogOut,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface NavbarProps {
  activePage: 'store' | 'orders' | 'admin';
  onNavigate: (page: 'store' | 'orders' | 'admin') => void;
  searchQuery: string;
  onSearchSubmit: (query: string) => void;
  onClearSearch: () => void;
  onOpenCart: () => void;
  onOpenAI: () => void;
  onOpenAuth: () => void;
  aiSearching: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  searchQuery,
  onSearchSubmit,
  onClearSearch,
  onOpenCart,
  onOpenAI,
  onOpenAuth,
  aiSearching,
}) => {
  const { user, cart, logout } = useApp();
  const [input, setInput] = useState(searchQuery);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate('store');
    onSearchSubmit(input);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <button
          onClick={() => onNavigate('store')}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-cyan-400 shadow-lg shadow-indigo-500/25">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-white">
              NovaMart <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-300">AI</span>
            </div>
            <p className="hidden text-[11px] text-slate-400 sm:block">Smart Commerce Platform</p>
          </div>
        </button>

        {/* AI Semantic Search Bar */}
        <form onSubmit={handleSubmit} className="order-3 w-full md:order-2 md:max-w-md lg:max-w-lg">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-indigo-400" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Try AI search: "wireless headphones under 5000"'
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pl-10 pr-24 text-sm text-slate-100 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
            {input && (
              <button
                type="button"
                onClick={() => {
                  setInput('');
                  onClearSearch();
                }}
                className="absolute right-20 rounded-md p-1 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={aiSearching}
              className="absolute right-1.5 flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              <Sparkles className="h-3 w-3" />
              {aiSearching ? 'Thinking...' : 'AI Find'}
            </button>
          </div>
        </form>

        {/* Navigation & Actions */}
        <div className="order-2 flex items-center gap-2 md:order-3">
          <nav className="hidden items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1 lg:flex">
            <button
              onClick={() => onNavigate('store')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activePage === 'store' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Store className="h-3.5 w-3.5" /> Store
            </button>
            <button
              onClick={() => onNavigate('orders')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activePage === 'orders' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Package className="h-3.5 w-3.5" /> Orders
            </button>
            {user?.role === 'admin' && (
              <button
                onClick={() => onNavigate('admin')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activePage === 'admin' ? 'bg-indigo-600 text-white shadow-sm' : 'text-indigo-300 hover:bg-slate-800'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" /> Admin
              </button>
            )}
          </nav>

          {/* AI Assistant Button */}
          <button
            onClick={onOpenAI}
            className="flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
            title="Ask Nova AI Shopping Concierge"
          >
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">Ask Nova AI</span>
          </button>

          {/* Cart Button */}
          <button
            onClick={onOpenCart}
            className="relative flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-500 hover:text-white"
          >
            <ShoppingBag className="h-4 w-4 text-indigo-400" />
            <span className="hidden sm:inline">Cart</span>
            {(cart?.itemCount ?? 0) > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-500 px-1.5 text-[11px] font-bold text-white">
                {cart?.itemCount}
              </span>
            )}
          </button>

          {/* User Account */}
          {user ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onNavigate(user.role === 'admin' ? 'admin' : 'orders')}
                className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600"
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: user.avatarColor || '#6366f1' }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[90px] truncate sm:inline">{user.name.split(' ')[0]}</span>
              </button>
              <button
                onClick={logout}
                className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-400 transition hover:text-rose-400"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-slate-200"
            >
              <UserIcon className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile quick nav */}
      <div className="flex items-center justify-center gap-2 border-t border-slate-800/70 px-4 py-1.5 lg:hidden">
        <button
          onClick={() => onNavigate('store')}
          className={`rounded-lg px-3 py-1 text-xs font-medium ${activePage === 'store' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
        >
          Store
        </button>
        <button
          onClick={() => onNavigate('orders')}
          className={`rounded-lg px-3 py-1 text-xs font-medium ${activePage === 'orders' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
        >
          My Orders
        </button>
        {user?.role === 'admin' && (
          <button
            onClick={() => onNavigate('admin')}
            className={`rounded-lg px-3 py-1 text-xs font-medium ${activePage === 'admin' ? 'bg-indigo-600 text-white' : 'text-indigo-300'}`}
          >
            Admin Studio
          </button>
        )}
      </div>
    </header>
  );
};

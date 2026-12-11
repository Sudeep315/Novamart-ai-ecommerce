import React, { useState } from 'react';
import { apiRequest } from './api/client';
import { AppProvider, useApp } from './context/AppContext';
import { Product } from './types';
import { Navbar } from './components/Navbar';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { RazorpayCheckoutModal } from './components/RazorpayCheckoutModal';
import { AIChatDrawer } from './components/AIChatDrawer';
import { AuthModal } from './components/AuthModal';
import { StorefrontPage } from './pages/StorefrontPage';
import { OrdersPage } from './pages/OrdersPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const AppShell: React.FC = () => {
  const { user, toasts, showToast } = useApp();
  const [activePage, setActivePage] = useState<'store' | 'orders' | 'admin'>('store');

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [aiSearching, setAiSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Product[] | null>(null);
  const [searchMeta, setSearchMeta] = useState<{
    query: string;
    filters: Record<string, unknown>;
    engine: string;
  } | null>(null);

  const handleAISearch = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      setSearchMeta(null);
      return;
    }
    setSearchQuery(trimmed);
    setActivePage('store');
    setAiSearching(true);
    try {
      const res = await apiRequest<{
        engine: string;
        results: Product[];
        extractedFilters: Record<string, unknown>;
      }>('/api/ai/search', {
        method: 'POST',
        body: JSON.stringify({ query: trimmed, limit: 12 }),
      });
      setSearchResults(res.results);
      setSearchMeta({
        query: trimmed,
        filters: res.extractedFilters || {},
        engine: res.engine,
      });
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setAiSearching(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResults(null);
    setSearchMeta(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        activePage={activePage}
        onNavigate={(p) => {
          if (p === 'admin' && user?.role !== 'admin') {
            setAuthOpen(true);
            return;
          }
          setActivePage(p);
        }}
        searchQuery={searchQuery}
        onSearchSubmit={handleAISearch}
        onClearSearch={clearSearch}
        onOpenCart={() => setCartOpen(true)}
        onOpenAI={() => setAiOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        aiSearching={aiSearching}
      />

      <main className="pb-16">
        {activePage === 'store' && (
          <StorefrontPage
            searchResults={searchResults}
            searchMeta={searchMeta}
            onClearSearch={clearSearch}
            onSelectProduct={(id) => setSelectedProductId(id)}
            onQuickAISearch={handleAISearch}
            onOpenAI={() => setAiOpen(true)}
          />
        )}
        {activePage === 'orders' && <OrdersPage onRequireAuth={() => setAuthOpen(true)} />}
        {activePage === 'admin' && user?.role === 'admin' && <AdminDashboardPage />}
      </main>

      <ProductDetailModal
        productId={selectedProductId}
        onClose={() => setSelectedProductId(null)}
        onSwitchProduct={(id) => setSelectedProductId(id)}
        onRequireAuth={() => setAuthOpen(true)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onProceedCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
        onRequireAuth={() => {
          setCartOpen(false);
          setAuthOpen(true);
        }}
      />

      <RazorpayCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={() => setActivePage('orders')}
      />

      <AIChatDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onSelectProduct={(id) => setSelectedProductId(id)}
      />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur ${
              t.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                : t.type === 'error'
                  ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                  : 'border-slate-700 bg-slate-900/95 text-slate-200'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

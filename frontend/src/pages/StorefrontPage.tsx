import React, { useEffect, useState } from 'react';
import { ArrowRight, Bot, Flame, Layers, ShieldCheck, Sparkles, SlidersHorizontal, Zap } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { Category, Product } from '../types';
import { ProductCard } from '../components/ProductCard';

interface StorefrontPageProps {
  searchResults: Product[] | null;
  searchMeta: { query: string; filters: Record<string, unknown>; engine: string } | null;
  onClearSearch: () => void;
  onSelectProduct: (id: string) => void;
  onQuickAISearch: (query: string) => void;
  onOpenAI: () => void;
}

export const StorefrontPage: React.FC<StorefrontPageProps> = ({
  searchResults,
  searchMeta,
  onClearSearch,
  onSelectProduct,
  onQuickAISearch,
  onOpenAI,
}) => {
  const { cart, viewedIds } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [recommended, setRecommended] = useState<Product[]>([]);
  const [recStrategy, setRecStrategy] = useState('');

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [maxPrice, setMaxPrice] = useState(12000);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/api/products/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (sortBy !== 'featured') params.set('sort', sortBy);
    if (maxPrice < 12000) params.set('maxPrice', String(maxPrice));

    apiRequest<{ products: Product[] }>(`/api/products?${params.toString()}`)
      .then((res) => setProducts(res.products))
      .finally(() => setLoading(false));
  }, [selectedCategory, sortBy, maxPrice]);

  useEffect(() => {
    const cartIds = cart?.items.map((i) => i.productId) || [];
    apiRequest<{ recommendations: Product[]; strategy: string }>('/api/ai/recommend', {
      method: 'POST',
      body: JSON.stringify({
        cartProductIds: cartIds,
        viewedProductIds: viewedIds,
        limit: 4,
      }),
    })
      .then((res) => {
        setRecommended(res.recommendations || []);
        setRecStrategy(res.strategy || '');
      })
      .catch(() => {});
  }, [cart?.items, viewedIds]);

  const displayedProducts = searchResults ?? products;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      {/* Dynamic Hero */}
      {!searchResults && (
        <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-900 p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-indigo-600/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />

          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                React + Node.js + PostgreSQL + Python AI + Redis + Razorpay
              </div>

              <h1 className="mb-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                Shop Smarter with{' '}
                <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-300 bg-clip-text text-transparent">
                  Real-Time AI Intelligence
                </span>
              </h1>

              <p className="mb-6 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Describe what you need in plain English, get personalized ML recommendations powered by our Python
                FastAPI engine, and check out seamlessly with HMAC-verified Razorpay payments.
              </p>

              {/* Quick Natural Language AI Queries */}
              <div className="mb-6 flex flex-wrap gap-2">
                {[
                  'wireless headphones under 5000',
                  'minimalist desk setup',
                  'fitness smartwatch for running',
                  'travel charger and backpack',
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => onQuickAISearch(q)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-indigo-400 hover:text-white"
                  >
                    <Sparkles className="h-3 w-3 text-cyan-400" />
                    &ldquo;{q}&rdquo;
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={onOpenAI}
                  className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-slate-200"
                >
                  <Bot className="h-4 w-4 text-indigo-600" />
                  Chat with Nova AI
                  <ArrowRight className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-4 px-2 text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 text-amber-400" /> Redis Cached
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Razorpay Secured
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              {[
                { label: 'Semantic Search', val: 'TF-IDF NLP', sub: 'Auto budget & intent parsing' },
                { label: 'Promo Codes', val: 'NOVA15', sub: '15% off orders ₹3,000+' },
                { label: 'Recommendations', val: 'Hybrid ML', sub: 'Adapts live to your cart' },
                { label: 'Checkout', val: 'Razorpay', sub: 'HMAC-SHA256 verified' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-800/80 bg-slate-950/60 p-4 backdrop-blur"
                >
                  <p className="text-[11px] font-medium text-slate-400">{stat.label}</p>
                  <p className="mt-1 text-lg font-extrabold text-white">{stat.val}</p>
                  <p className="mt-0.5 text-[11px] text-indigo-300">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Search Results Banner */}
      {searchResults && searchMeta && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-500/40 bg-indigo-950/40 p-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              AI Semantic Search Results for &ldquo;{searchMeta.query}&rdquo;
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>{searchResults.length} match(es) found</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-cyan-300">
                Engine: {searchMeta.engine}
              </span>
              {Object.entries(searchMeta.filters).map(([k, v]) => (
                <span key={k} className="rounded bg-indigo-500/20 px-2 py-0.5 text-[11px] text-indigo-200">
                  {k}: {String(v)}
                </span>
              ))}
            </div>
          </div>
          <button
            onClick={onClearSearch}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:border-indigo-400"
          >
            Clear AI Search
          </button>
        </div>
      )}

      {/* AI Personalized Recommendations */}
      {!searchResults && recommended.length > 0 && (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-white">
                <Flame className="h-5 w-5 text-amber-400" /> AI Curated For You
              </h2>
              <p className="text-xs text-slate-400">
                Dynamic Python ML recommendations ({recStrategy.replace(/-/g, ' ')}) — updates as you browse or add to cart
              </p>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onSelect={(prod) => onSelectProduct(prod.id)}
                badgeText={p.reason}
              />
            ))}
          </div>
        </section>
      )}

      {/* Catalog Controls & Grid */}
      <section>
        {!searchResults && (
          <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Categories */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  selectedCategory === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" /> All Products
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.slug)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    selectedCategory === c.slug
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {/* Price & Sort */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-400" />
                <span>Max: ₹{maxPrice.toLocaleString()}</span>
                <input
                  type="range"
                  min={1500}
                  max={12000}
                  step={500}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="accent-indigo-500"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 outline-none focus:border-indigo-500"
              >
                <option value="featured">Sort: Featured</option>
                <option value="bestselling">Sort: Bestselling</option>
                <option value="rating">Sort: Highest Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        )}

        {loading && !searchResults ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
            ))}
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 py-16 text-center">
            <p className="text-base font-bold text-slate-300">No products match your current filters.</p>
            <button
              onClick={() => {
                setSelectedCategory('all');
                setMaxPrice(12000);
                onClearSearch();
              }}
              className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {displayedProducts.map((p) => (
              <ProductCard key={p.id} product={p} onSelect={(prod) => onSelectProduct(prod.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

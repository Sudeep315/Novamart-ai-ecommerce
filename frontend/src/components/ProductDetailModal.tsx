import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShoppingBag, Sparkles, Star, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useApp } from '../context/AppContext';
import { AISentiment, Product, Review } from '../types';

interface ProductDetailModalProps {
  productId: string | null;
  onClose: () => void;
  onSwitchProduct: (productId: string) => void;
  onRequireAuth: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  productId,
  onClose,
  onSwitchProduct,
  onRequireAuth,
}) => {
  const { user, addToCart, showToast, trackViewed } = useApp();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [sentiment, setSentiment] = useState<AISentiment | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    setLoading(true);
    trackViewed(productId);

    Promise.all([
      apiRequest<{ product: Product; reviews: Review[]; aiSentiment: AISentiment | null }>(
        `/api/products/${productId}`
      ),
      apiRequest<{ recommendations: Product[] }>('/api/ai/recommend', {
        method: 'POST',
        body: JSON.stringify({ anchorProductId: productId, limit: 3 }),
      }),
    ])
      .then(([detail, recData]) => {
        if (cancelled) return;
        setProduct(detail.product);
        setReviews(detail.reviews);
        setSentiment(detail.aiSentiment);
        setRelated(recData.recommendations || []);
      })
      .catch((err) => showToast((err as Error).message, 'error'))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [productId, showToast, trackViewed]);

  if (!productId) return null;

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ review: Review }>(`/api/products/${productId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: revRating, title: revTitle, comment: revComment }),
      });
      setReviews((prev) => [res.review, ...prev]);
      setRevTitle('');
      setRevComment('');
      showToast('Review published! Thank you for the feedback.', 'success');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl">
        <button
          onClick={onClose}
          className="sticky right-4 top-4 float-right z-10 m-4 rounded-full border border-slate-700 bg-slate-900/90 p-2 text-slate-300 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {loading || !product ? (
          <div className="flex h-80 items-center justify-center text-sm text-slate-400">
            Loading product intelligence...
          </div>
        ) : (
          <div className="p-6 sm:p-8">
            <div className="grid gap-8 md:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                <img src={product.imageUrl} alt={product.title} className="h-80 w-full object-cover" />
              </div>

              <div className="flex flex-col">
                <div className="mb-2 flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-1 font-semibold text-indigo-300">
                    {product.category}
                  </span>
                  <span className="text-slate-400">by {product.brand}</span>
                </div>

                <h2 className="mb-2 text-2xl font-extrabold text-white">{product.title}</h2>

                <div className="mb-4 flex items-center gap-3 text-sm">
                  <span className="flex items-center gap-1 font-semibold text-amber-400">
                    <Star className="h-4 w-4 fill-amber-400" />
                    {product.rating.toFixed(1)}
                  </span>
                  <span className="text-slate-400">{reviews.length} verified reviews</span>
                  <span className="text-emerald-400">• {product.stock} in stock</span>
                </div>

                <p className="mb-5 text-sm leading-relaxed text-slate-300">{product.description}</p>

                <div className="mb-5 flex items-baseline gap-3">
                  <span className="text-3xl font-extrabold text-white">₹{product.price.toLocaleString()}</span>
                  {product.originalPrice && product.originalPrice > product.price && (
                    <span className="text-base text-slate-500 line-through">
                      ₹{product.originalPrice.toLocaleString()}
                    </span>
                  )}
                </div>

                {/* Specs */}
                {Object.keys(product.specs).length > 0 && (
                  <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                    {Object.entries(product.specs).map(([k, v]) => (
                      <div key={k}>
                        <span className="text-slate-500">{k}: </span>
                        <span className="font-semibold text-slate-200">{v}</span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  disabled={product.stock === 0}
                  onClick={() => addToCart(product.id, 1)}
                  className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 transition hover:opacity-95 disabled:opacity-50"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Add to Cart — ₹{product.price.toLocaleString()}
                </button>
              </div>
            </div>

            {/* AI Review Sentiment Insight */}
            {sentiment && (
              <div className="mt-8 rounded-2xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/60 to-cyan-950/40 p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-indigo-200">
                    <Sparkles className="h-4 w-4 text-cyan-400" />
                    AI Review Sentiment Summary
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-3 py-0.5 text-xs font-bold text-emerald-300">
                    {sentiment.sentiment_label} ({Math.round(sentiment.sentiment_score * 100)}%)
                  </span>
                </div>
                <p className="mb-3 text-sm text-slate-300">{sentiment.summary}</p>
                <div className="flex flex-wrap gap-2">
                  {sentiment.highlights.map((h) => (
                    <span
                      key={h}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300"
                    >
                      + {h}
                    </span>
                  ))}
                  {sentiment.concerns.map((c) => (
                    <span
                      key={c}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300"
                    >
                      ! {c}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* AI Related Recommendations */}
            {related.length > 0 && (
              <div className="mt-8">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-300">
                  <Sparkles className="h-4 w-4 text-indigo-400" /> AI Recommends With This
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {related.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => onSwitchProduct(item.id)}
                      className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-left transition hover:border-indigo-500/50"
                    >
                      <img src={item.imageUrl} alt={item.title} className="h-14 w-14 rounded-lg object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">{item.title}</p>
                        <p className="text-xs font-semibold text-indigo-400">₹{item.price.toLocaleString()}</p>
                        <p className="truncate text-[10px] text-slate-400">{item.reason}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews + Form */}
            <div className="mt-8 grid gap-6 border-t border-slate-800 pt-6 md:grid-cols-2">
              <div>
                <h3 className="mb-4 text-base font-bold text-white">Customer Reviews</h3>
                <div className="space-y-3">
                  {reviews.map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                          {r.author_name}
                          {r.verified_purchase && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                        </span>
                        <span className="text-amber-400">{'★'.repeat(r.rating)}</span>
                      </div>
                      {r.title && <p className="mb-1 text-xs font-bold text-white">{r.title}</p>}
                      <p className="text-xs leading-relaxed text-slate-400">{r.comment}</p>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmitReview} className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <h4 className="mb-3 text-sm font-bold text-white">Write a Review</h4>
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-xs text-slate-400">Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRevRating(star)}
                      className={`text-lg ${star <= revRating ? 'text-amber-400' : 'text-slate-600'}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Headline (e.g., Amazing build quality)"
                  className="mb-2.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
                <textarea
                  required
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share what you liked or disliked..."
                  className="mb-3 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-600"
                >
                  {submitting ? 'Submitting...' : user ? 'Publish Review' : 'Sign In to Review'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

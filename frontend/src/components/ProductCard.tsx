import React, { useState } from 'react';
import { Plus, Sparkles, Star } from 'lucide-react';
import { Product } from '../types';
import { useApp } from '../context/AppContext';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  badgeText?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect, badgeText }) => {
  const { addToCart } = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 transition-all duration-300 hover:-translate-y-1 hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-500/10">
      <div
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-slate-800"
      >
        {!imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.title}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 p-4 text-center">
            <Sparkles className="mb-2 h-8 w-8 text-indigo-400" />
            <span className="text-xs font-semibold text-slate-300">{product.brand}</span>
            <span className="text-[11px] text-slate-400">{product.category}</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {discountPct > 0 && (
            <span className="rounded-lg bg-emerald-500/90 px-2 py-0.5 text-[11px] font-bold text-slate-950 backdrop-blur">
              {discountPct}% OFF
            </span>
          )}
          {product.stock <= 5 && product.stock > 0 && (
            <span className="rounded-lg bg-amber-500/90 px-2 py-0.5 text-[11px] font-bold text-slate-950">
              Only {product.stock} left
            </span>
          )}
          {product.stock === 0 && (
            <span className="rounded-lg bg-rose-600/90 px-2 py-0.5 text-[11px] font-bold text-white">
              Out of Stock
            </span>
          )}
        </div>

        {(badgeText || product.matchReason || product.reason) && (
          <div className="absolute bottom-2.5 left-3 right-3">
            <div className="inline-flex max-w-full items-center gap-1 truncate rounded-lg border border-indigo-400/30 bg-slate-950/85 px-2.5 py-1 text-[11px] font-medium text-indigo-200 backdrop-blur">
              <Sparkles className="h-3 w-3 shrink-0 text-cyan-400" />
              <span className="truncate">{badgeText || product.matchReason || product.reason}</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
          <span className="font-medium text-indigo-400">{product.category}</span>
          <span className="flex items-center gap-1 font-medium text-amber-400">
            <Star className="h-3.5 w-3.5 fill-amber-400" />
            {product.rating.toFixed(1)}
            <span className="text-slate-500">({product.reviewCount})</span>
          </span>
        </div>

        <h3
          onClick={() => onSelect(product)}
          className="mb-1.5 cursor-pointer text-base font-bold leading-snug text-white transition group-hover:text-indigo-300"
        >
          {product.title}
        </h3>

        <p className="mb-4 line-clamp-2 text-xs leading-relaxed text-slate-400">{product.description}</p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-white">₹{product.price.toLocaleString()}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-slate-500 line-through">
                  ₹{product.originalPrice.toLocaleString()}
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-500">{product.brand}</span>
          </div>

          <button
            disabled={product.stock === 0}
            onClick={() => addToCart(product.id, 1)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
};

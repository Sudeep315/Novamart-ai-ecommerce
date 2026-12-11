import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env';
import { getCache } from '../../config/redis';
import { fetchAllProductsNormalized, NormalizedProduct } from '../products/products.routes';

const router = Router();

function toAiProductPayload(products: NormalizedProduct[]) {
  return products.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    category: p.category,
    brand: p.brand,
    price: p.price,
    original_price: p.originalPrice,
    rating: p.rating,
    review_count: p.reviewCount,
    stock: p.stock,
    tags: p.tags,
    specs: p.specs,
    sales_count: p.salesCount,
  }));
}

async function callAiService<T>(endpoint: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(`${env.aiServiceUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

router.post('/search', async (req, res, next) => {
  try {
    const { query, limit = 12 } = z
      .object({ query: z.string().min(1), limit: z.number().int().min(1).max(30).optional() })
      .parse(req.body);

    const cache = getCache();
    const cacheKey = `ai:search:${query.toLowerCase().trim()}`;
    const cached = await cache.getJson(cacheKey);
    if (cached) return res.json(cached);

    const products = await fetchAllProductsNormalized();
    const productMap = new Map(products.map((p) => [p.id, p]));

    const aiRes = await callAiService<{
      results: { product_id: string; score: number; match_reason: string }[];
      extracted_filters: Record<string, unknown>;
      interpreted_query: string;
    }>('/ai/search', {
      query,
      products: toAiProductPayload(products),
      limit,
    });

    if (aiRes) {
      const enriched = aiRes.results
        .map((r) => {
          const p = productMap.get(r.product_id);
          return p ? { ...p, aiScore: r.score, matchReason: r.match_reason } : null;
        })
        .filter(Boolean);

      const payload = {
        engine: 'python-fastapi-tfidf',
        results: enriched,
        extractedFilters: aiRes.extracted_filters,
        interpretedQuery: aiRes.interpreted_query,
      };
      await cache.setJson(cacheKey, payload, 60);
      return res.json(payload);
    }

    // Graceful keyword fallback if Python AI microservice is restarting
    const q = query.toLowerCase();
    const fallback = products
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, limit)
      .map((p) => ({ ...p, aiScore: 0.5, matchReason: 'Keyword fallback match' }));

    return res.json({
      engine: 'node-fallback',
      results: fallback,
      extractedFilters: {},
      interpretedQuery: q,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/recommend', async (req, res, next) => {
  try {
    const body = z
      .object({
        anchorProductId: z.string().optional(),
        cartProductIds: z.array(z.string()).default([]),
        viewedProductIds: z.array(z.string()).default([]),
        limit: z.number().int().min(1).max(12).default(4),
      })
      .parse(req.body);

    const products = await fetchAllProductsNormalized();
    const productMap = new Map(products.map((p) => [p.id, p]));

    const aiRes = await callAiService<{
      recommendations: { product_id: string; score: number; reason: string }[];
      strategy: string;
    }>('/ai/recommend', {
      products: toAiProductPayload(products),
      anchor_product_id: body.anchorProductId || null,
      cart_product_ids: body.cartProductIds,
      viewed_product_ids: body.viewedProductIds,
      limit: body.limit,
    });

    if (aiRes) {
      const recommendations = aiRes.recommendations
        .map((r) => {
          const p = productMap.get(r.product_id);
          return p ? { ...p, aiScore: r.score, reason: r.reason } : null;
        })
        .filter(Boolean);

      return res.json({
        engine: 'python-fastapi-hybrid',
        strategy: aiRes.strategy,
        recommendations,
      });
    }

    const exclude = new Set([...body.cartProductIds, ...(body.anchorProductId ? [body.anchorProductId] : [])]);
    const fallback = products
      .filter((p) => !exclude.has(p.id) && p.stock > 0)
      .slice(0, body.limit)
      .map((p) => ({ ...p, aiScore: 0.7, reason: 'Trending in store' }));

    return res.json({ engine: 'node-fallback', strategy: 'bestsellers', recommendations: fallback });
  } catch (err) {
    return next(err);
  }
});

router.post('/chat', async (req, res, next) => {
  try {
    const body = z
      .object({
        message: z.string().min(1).max(600),
        cartProductIds: z.array(z.string()).default([]),
      })
      .parse(req.body);

    const products = await fetchAllProductsNormalized();
    const productMap = new Map(products.map((p) => [p.id, p]));

    const aiRes = await callAiService<{
      reply: string;
      recommended_product_ids: string[];
      suggested_prompts: string[];
      intent: string;
    }>('/ai/chat', {
      message: body.message,
      products: toAiProductPayload(products),
      cart_product_ids: body.cartProductIds,
    });

    if (aiRes) {
      return res.json({
        engine: 'python-fastapi-concierge',
        reply: aiRes.reply,
        recommendedProducts: aiRes.recommended_product_ids
          .map((id) => productMap.get(id))
          .filter(Boolean),
        suggestedPrompts: aiRes.suggested_prompts,
        intent: aiRes.intent,
      });
    }

    return res.json({
      engine: 'node-fallback',
      reply: 'Here are our top-rated products right now! Try using promo code AI10 at checkout for 10% off.',
      recommendedProducts: products.slice(0, 3),
      suggestedPrompts: ['Show audio gear', 'Check promo codes'],
      intent: 'fallback',
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

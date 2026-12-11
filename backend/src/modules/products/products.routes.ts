import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../../config/db';
import { getCache } from '../../config/redis';
import { optionalAuth, requireAuth } from '../../middleware/auth';
import { env } from '../../config/env';

const router = Router();

export interface NormalizedProduct {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  categorySlug: string;
  categoryId: string;
  brand: string;
  price: number;
  originalPrice: number | null;
  stock: number;
  imageUrl: string;
  gallery: string[];
  tags: string[];
  specs: Record<string, string>;
  rating: number;
  reviewCount: number;
  salesCount: number;
  featured: boolean;
}

export function mapProductRow(row: any): NormalizedProduct {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    category: row.category_name || row.category || '',
    categorySlug: row.category_slug || '',
    categoryId: row.category_id,
    brand: row.brand,
    price: Number(row.price),
    originalPrice: row.original_price !== null ? Number(row.original_price) : null,
    stock: Number(row.stock),
    imageUrl: row.image_url,
    gallery: Array.isArray(row.gallery) ? row.gallery : JSON.parse(row.gallery || '[]'),
    tags: Array.isArray(row.tags) ? row.tags : JSON.parse(row.tags || '[]'),
    specs: typeof row.specs === 'object' && row.specs !== null ? row.specs : JSON.parse(row.specs || '{}'),
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    salesCount: Number(row.sales_count),
    featured: Boolean(row.featured),
  };
}

export async function fetchAllProductsNormalized(): Promise<NormalizedProduct[]> {
  const cache = getCache();
  const cached = await cache.getJson<NormalizedProduct[]>('products:all');
  if (cached) return cached;

  const db = getDb();
  const result = await db.query(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug
     FROM products p
     JOIN categories c ON p.category_id = c.id
     ORDER BY p.featured DESC, p.sales_count DESC`
  );
  const items = result.rows.map(mapProductRow);
  await cache.setJson('products:all', items, 90);
  return items;
}

router.get('/categories', async (_req, res, next) => {
  try {
    const cache = getCache();
    const cached = await cache.getJson('categories:all');
    if (cached) return res.json({ categories: cached, cached: true });

    const db = getDb();
    const result = await db.query(
      `SELECT c.*, COUNT(p.id)::int AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`
    );
    await cache.setJson('categories:all', result.rows, 180);
    return res.json({ categories: result.rows, cached: false });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { category, search, minPrice, maxPrice, sort, featured } = req.query;
    let items = await fetchAllProductsNormalized();

    if (category && category !== 'all') {
      const cat = String(category).toLowerCase();
      items = items.filter((p) => p.categorySlug.toLowerCase() === cat || p.category.toLowerCase() === cat);
    }

    if (featured === 'true') {
      items = items.filter((p) => p.featured);
    }

    if (minPrice) {
      items = items.filter((p) => p.price >= Number(minPrice));
    }

    if (maxPrice) {
      items = items.filter((p) => p.price <= Number(maxPrice));
    }

    if (search && String(search).trim()) {
      const q = String(search).toLowerCase().trim();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (sort === 'price_asc') items = [...items].sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') items = [...items].sort((a, b) => b.price - a.price);
    else if (sort === 'rating') items = [...items].sort((a, b) => b.rating - a.rating);
    else if (sort === 'bestselling') items = [...items].sort((a, b) => b.salesCount - a.salesCount);

    return res.json({ products: items, total: items.length });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const prodRes = await db.query(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = $1 OR p.slug = $1`,
      [id]
    );
    if (prodRes.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const product = mapProductRow(prodRes.rows[0]);

    const reviewsRes = await db.query(
      `SELECT id, author_name, rating, title, comment, verified_purchase, created_at
       FROM reviews
       WHERE product_id = $1
       ORDER BY created_at DESC`,
      [product.id]
    );

    // Record view event asynchronously
    const sessionId = String(req.headers['x-session-id'] || 'anon');
    db.query(
      `INSERT INTO user_events (id, user_id, session_id, product_id, event_type)
       VALUES ($1, $2, $3, $4, 'view')`,
      [`evt_${crypto.randomUUID().slice(0, 12)}`, req.user?.id || null, sessionId, product.id]
    ).catch(() => {});

    // Fetch AI review sentiment summary if available
    let sentiment = null;
    try {
      const aiRes = await fetch(`${env.aiServiceUrl}/ai/review-sentiment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_title: product.title,
          reviews: reviewsRes.rows.map((r) => ({ rating: Number(r.rating), comment: r.comment })),
        }),
        signal: AbortSignal.timeout(2000),
      });
      if (aiRes.ok) {
        sentiment = await aiRes.json();
      }
    } catch {
      // AI sentiment optional fallback
    }

    return res.json({
      product,
      reviews: reviewsRes.rows,
      aiSentiment: sentiment,
    });
  } catch (err) {
    return next(err);
  }
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().min(2).max(120),
  comment: z.string().min(5).max(1000),
});

router.post('/:id/reviews', requireAuth, async (req, res, next) => {
  try {
    const body = reviewSchema.parse(req.body);
    const db = getDb();
    const cache = getCache();
    const { id } = req.params;

    const prod = await db.query('SELECT id FROM products WHERE id = $1', [id]);
    if (prod.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const reviewId = `rev_${crypto.randomUUID().slice(0, 10)}`;
    await db.query(
      `INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, comment, verified_purchase)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
      [reviewId, id, req.user!.id, req.user!.name, body.rating, body.title, body.comment]
    );

    const stats = await db.query<{ avg_rating: string; total: string }>(
      `SELECT ROUND(AVG(rating)::numeric, 2)::text AS avg_rating, COUNT(*)::text AS total
       FROM reviews WHERE product_id = $1`,
      [id]
    );
    await db.query(
      `UPDATE products SET rating = $1, review_count = $2, updated_at = NOW() WHERE id = $3`,
      [Number(stats.rows[0].avg_rating), Number(stats.rows[0].total), id]
    );

    await cache.del('products:all');

    return res.status(201).json({
      message: 'Review submitted successfully.',
      review: {
        id: reviewId,
        author_name: req.user!.name,
        rating: body.rating,
        title: body.title,
        comment: body.comment,
        verified_purchase: true,
        created_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../../config/db';
import { getCache } from '../../config/redis';
import { env } from '../../config/env';
import { requireAdmin, requireAuth } from '../../middleware/auth';
import { fetchAllProductsNormalized } from '../products/products.routes';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/dashboard', async (_req, res, next) => {
  try {
    const db = getDb();
    const cache = getCache();

    const kpiRes = await db.query<{
      total_revenue: string;
      total_orders: string;
      paid_orders: string;
      total_customers: string;
    }>(`
      SELECT
        COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total_amount ELSE 0 END), 0)::text AS total_revenue,
        COUNT(*)::text AS total_orders,
        COUNT(*) FILTER (WHERE payment_status = 'paid')::text AS paid_orders,
        (SELECT COUNT(*) FROM users WHERE role = 'customer')::text AS total_customers
      FROM orders
    `);

    const categorySales = await db.query(
      `SELECT c.name AS category, COALESCE(SUM(p.sales_count * p.price), 0)::numeric(12,2) AS revenue, SUM(p.sales_count)::int AS units
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`
    );

    const recentOrders = await db.query(
      `SELECT o.id, o.order_number, o.status, o.payment_status, o.total_amount, o.created_at, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON o.user_id = u.id
       ORDER BY o.created_at DESC
       LIMIT 15`
    );

    const products = await fetchAllProductsNormalized();
    const lowStock = products.filter((p) => p.stock <= 10);

    let pricingInsights = [];
    try {
      const aiRes = await fetch(`${env.aiServiceUrl}/ai/pricing-insights`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          products: products.map((p) => ({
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
          })),
        }),
        signal: AbortSignal.timeout(3000),
      });
      if (aiRes.ok) {
        const data = (await aiRes.json()) as { insights: any[] };
        pricingInsights = data.insights || [];
      }
    } catch {
      // Optional AI service
    }

    const cacheStats = await cache.stats();

    return res.json({
      kpis: {
        totalRevenue: Number(kpiRes.rows[0]?.total_revenue || 0),
        totalOrders: Number(kpiRes.rows[0]?.total_orders || 0),
        paidOrders: Number(kpiRes.rows[0]?.paid_orders || 0),
        totalCustomers: Number(kpiRes.rows[0]?.total_customers || 0),
        lowStockCount: lowStock.length,
        totalProducts: products.length,
      },
      infra: {
        database: db.mode,
        cache: cacheStats,
      },
      categoryBreakdown: categorySales.rows.map((r) => ({
        category: r.category,
        revenue: Number(r.revenue),
        units: Number(r.units || 0),
      })),
      lowStockProducts: lowStock,
      recentOrders: recentOrders.rows.map((o) => ({
        ...o,
        totalAmount: Number(o.total_amount),
      })),
      aiPricingInsights: pricingInsights,
    });
  } catch (err) {
    return next(err);
  }
});

const productInputSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  categoryId: z.string().min(1),
  brand: z.string().min(2),
  price: z.number().positive(),
  originalPrice: z.number().positive().nullable().optional(),
  stock: z.number().int().min(0),
  imageUrl: z.string().url(),
  tags: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
});

router.post('/products', async (req, res, next) => {
  try {
    const body = productInputSchema.parse(req.body);
    const db = getDb();
    const cache = getCache();

    const id = `prod_${crypto.randomUUID().slice(0, 8)}`;
    const slug =
      body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '-' +
      id.slice(-4);

    await db.query(
      `INSERT INTO products (
        id, title, slug, description, category_id, brand, price, original_price,
        stock, image_url, gallery, tags, specs, featured
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,'{}'::jsonb,$13)`,
      [
        id,
        body.title,
        slug,
        body.description,
        body.categoryId,
        body.brand,
        body.price,
        body.originalPrice ?? null,
        body.stock,
        body.imageUrl,
        JSON.stringify([body.imageUrl]),
        JSON.stringify(body.tags),
        body.featured,
      ]
    );

    await cache.del('products:all');
    await cache.del('categories:all');
    return res.status(201).json({ id, slug, message: 'Product created.' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/products/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        price: z.number().positive().optional(),
        stock: z.number().int().min(0).optional(),
        featured: z.boolean().optional(),
      })
      .parse(req.body);

    const db = getDb();
    const cache = getCache();

    const existing = await db.query('SELECT * FROM products WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const current = existing.rows[0];
    await db.query(
      `UPDATE products SET price = $1, stock = $2, featured = $3, updated_at = NOW() WHERE id = $4`,
      [
        body.price ?? Number(current.price),
        body.stock ?? Number(current.stock),
        body.featured ?? Boolean(current.featured),
        req.params.id,
      ]
    );
    await cache.del('products:all');
    return res.json({ message: 'Product updated.' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/orders/:id/status', async (req, res, next) => {
  try {
    const { status } = z
      .object({
        status: z.enum(['pending_payment', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled']),
      })
      .parse(req.body);

    const db = getDb();
    const result = await db.query(
      'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status',
      [status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    return res.json({ order: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

export default router;

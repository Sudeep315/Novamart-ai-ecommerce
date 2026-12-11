import { Request, Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../../config/db';
import { optionalAuth } from '../../middleware/auth';

const router = Router();

function getCartIdentity(req: Request) {
  const sessionId = String(req.headers['x-session-id'] || 'guest-default');
  return { userId: req.user?.id || null, sessionId };
}

async function getOrCreateCart(userId: string | null, sessionId: string) {
  const db = getDb();

  if (userId) {
    const existingUserCart = await db.query<{ id: string; coupon_code: string | null }>(
      'SELECT id, coupon_code FROM carts WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    if (existingUserCart.rows[0]) {
      return existingUserCart.rows[0];
    }
    // Check if guest cart exists for this session and claim it
    const guestCart = await db.query<{ id: string; coupon_code: string | null }>(
      'SELECT id, coupon_code FROM carts WHERE session_id = $1 AND user_id IS NULL LIMIT 1',
      [sessionId]
    );
    if (guestCart.rows[0]) {
      await db.query('UPDATE carts SET user_id = $1, updated_at = NOW() WHERE id = $2', [
        userId,
        guestCart.rows[0].id,
      ]);
      return guestCart.rows[0];
    }
  } else {
    const existingGuest = await db.query<{ id: string; coupon_code: string | null }>(
      'SELECT id, coupon_code FROM carts WHERE session_id = $1 LIMIT 1',
      [sessionId]
    );
    if (existingGuest.rows[0]) {
      return existingGuest.rows[0];
    }
  }

  const cartId = `cart_${crypto.randomUUID().slice(0, 12)}`;
  const uniqueSession = userId ? `user_${userId}_${crypto.randomUUID().slice(0, 6)}` : sessionId;
  await db.query(
    'INSERT INTO carts (id, user_id, session_id) VALUES ($1, $2, $3)',
    [cartId, userId, uniqueSession]
  );
  return { id: cartId, coupon_code: null };
}

export async function buildCartSummary(cartId: string, couponCode: string | null) {
  const db = getDb();
  const itemsRes = await db.query(
    `SELECT ci.id, ci.product_id, ci.quantity, p.title, p.price, p.original_price, p.image_url, p.stock, p.brand, c.name AS category
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     JOIN categories c ON p.category_id = c.id
     WHERE ci.cart_id = $1
     ORDER BY ci.created_at ASC`,
    [cartId]
  );

  const items = itemsRes.rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    title: row.title,
    brand: row.brand,
    category: row.category,
    price: Number(row.price),
    originalPrice: row.original_price !== null ? Number(row.original_price) : null,
    imageUrl: row.image_url,
    stock: Number(row.stock),
    quantity: Number(row.quantity),
    lineTotal: Number((Number(row.price) * Number(row.quantity)).toFixed(2)),
  }));

  const subtotal = Number(items.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2));

  let discountAmount = 0;
  let appliedCoupon: { code: string; discountPercent: number } | null = null;

  if (couponCode && subtotal > 0) {
    const couponRes = await db.query<{
      code: string;
      discount_percent: string;
      min_order_amount: string;
      max_discount: string;
      active: boolean;
    }>('SELECT * FROM coupons WHERE code = $1 AND active = TRUE', [couponCode.toUpperCase()]);

    const c = couponRes.rows[0];
    if (c && subtotal >= Number(c.min_order_amount)) {
      const pct = Number(c.discount_percent);
      const rawDiscount = (subtotal * pct) / 100;
      discountAmount = Number(Math.min(rawDiscount, Number(c.max_discount)).toFixed(2));
      appliedCoupon = { code: c.code, discountPercent: pct };
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const shippingAmount = subtotal === 0 || discountedSubtotal >= 1999 ? 0 : 99;
  const taxAmount = Number((discountedSubtotal * 0.18).toFixed(2)); // 18% GST
  const totalAmount = Number((discountedSubtotal + shippingAmount + taxAmount).toFixed(2));

  return {
    cartId,
    items,
    itemCount: items.reduce((acc, i) => acc + i.quantity, 0),
    subtotal,
    discountAmount,
    shippingAmount,
    taxAmount,
    totalAmount,
    appliedCoupon,
  };
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { userId, sessionId } = getCartIdentity(req);
    const cart = await getOrCreateCart(userId, sessionId);
    const summary = await buildCartSummary(cart.id, cart.coupon_code);
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

const addItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
});

router.post('/items', optionalAuth, async (req, res, next) => {
  try {
    const body = addItemSchema.parse(req.body);
    const db = getDb();
    const { userId, sessionId } = getCartIdentity(req);
    const cart = await getOrCreateCart(userId, sessionId);

    const prodRes = await db.query<{ id: string; stock: number }>(
      'SELECT id, stock FROM products WHERE id = $1',
      [body.productId]
    );
    if (prodRes.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const product = prodRes.rows[0];
    if (Number(product.stock) < body.quantity) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock.' });
    }

    const existing = await db.query<{ id: string; quantity: number }>(
      'SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND product_id = $2',
      [cart.id, body.productId]
    );

    if (existing.rows[0]) {
      const nextQty = Math.min(Number(product.stock), Number(existing.rows[0].quantity) + body.quantity);
      await db.query('UPDATE cart_items SET quantity = $1 WHERE id = $2', [nextQty, existing.rows[0].id]);
    } else {
      await db.query(
        'INSERT INTO cart_items (id, cart_id, product_id, quantity) VALUES ($1, $2, $3, $4)',
        [`ci_${crypto.randomUUID().slice(0, 12)}`, cart.id, body.productId, body.quantity]
      );
    }

    db.query(
      `INSERT INTO user_events (id, user_id, session_id, product_id, event_type)
       VALUES ($1, $2, $3, $4, 'cart_add')`,
      [`evt_${crypto.randomUUID().slice(0, 12)}`, userId, sessionId, body.productId]
    ).catch(() => {});

    const summary = await buildCartSummary(cart.id, cart.coupon_code);
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.patch('/items/:productId', optionalAuth, async (req, res, next) => {
  try {
    const { quantity } = z.object({ quantity: z.number().int().min(0).max(20) }).parse(req.body);
    const db = getDb();
    const { userId, sessionId } = getCartIdentity(req);
    const cart = await getOrCreateCart(userId, sessionId);

    if (quantity === 0) {
      await db.query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [
        cart.id,
        req.params.productId,
      ]);
    } else {
      const prod = await db.query<{ stock: number }>('SELECT stock FROM products WHERE id = $1', [
        req.params.productId,
      ]);
      const maxStock = Number(prod.rows[0]?.stock ?? 0);
      if (quantity > maxStock) {
        return res.status(400).json({ error: `Only ${maxStock} unit(s) available in stock.` });
      }
      await db.query('UPDATE cart_items SET quantity = $1 WHERE cart_id = $2 AND product_id = $3', [
        quantity,
        cart.id,
        req.params.productId,
      ]);
    }

    const summary = await buildCartSummary(cart.id, cart.coupon_code);
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.delete('/items/:productId', optionalAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const { userId, sessionId } = getCartIdentity(req);
    const cart = await getOrCreateCart(userId, sessionId);

    await db.query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [
      cart.id,
      req.params.productId,
    ]);
    const summary = await buildCartSummary(cart.id, cart.coupon_code);
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

router.post('/coupon', optionalAuth, async (req, res, next) => {
  try {
    const { code } = z.object({ code: z.string().trim() }).parse(req.body);
    const db = getDb();
    const { userId, sessionId } = getCartIdentity(req);
    const cart = await getOrCreateCart(userId, sessionId);

    if (!code) {
      await db.query('UPDATE carts SET coupon_code = NULL WHERE id = $1', [cart.id]);
      return res.json(await buildCartSummary(cart.id, null));
    }

    const couponRes = await db.query<{ code: string; min_order_amount: string }>(
      'SELECT code, min_order_amount FROM coupons WHERE code = $1 AND active = TRUE',
      [code.toUpperCase()]
    );
    const coupon = couponRes.rows[0];
    if (!coupon) {
      return res.status(404).json({ error: 'Invalid or expired promo code. Try AI10 or NOVA15.' });
    }

    const current = await buildCartSummary(cart.id, null);
    if (current.subtotal < Number(coupon.min_order_amount)) {
      return res.status(400).json({
        error: `Minimum order of ₹${Number(coupon.min_order_amount).toLocaleString()} required for ${coupon.code}.`,
      });
    }

    await db.query('UPDATE carts SET coupon_code = $1, updated_at = NOW() WHERE id = $2', [
      coupon.code,
      cart.id,
    ]);
    return res.json(await buildCartSummary(cart.id, coupon.code));
  } catch (err) {
    return next(err);
  }
});

export { getOrCreateCart };
export default router;

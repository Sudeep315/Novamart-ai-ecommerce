import { Router } from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { z } from 'zod';
import { getDb } from '../../config/db';
import { getCache } from '../../config/redis';
import { env } from '../../config/env';
import { requireAuth } from '../../middleware/auth';
import { buildCartSummary, getOrCreateCart } from '../cart/cart.routes';

const router = Router();

const hasLiveRazorpayKeys = () => Boolean(env.razorpayKeyId && env.razorpayKeySecret);
const getSigningSecret = () => env.razorpayKeySecret || 'novamart_razorpay_sandbox_secret';

const checkoutSchema = z.object({
  shippingAddress: z.object({
    fullName: z.string().min(2),
    phone: z.string().min(8),
    line1: z.string().min(4),
    city: z.string().min(2),
    state: z.string().min(2),
    postalCode: z.string().min(4),
    country: z.string().default('India'),
  }),
});

export function computeRazorpaySignature(razorpayOrderId: string, razorpayPaymentId: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

router.post('/razorpay/create-order', requireAuth, async (req, res, next) => {
  try {
    const body = checkoutSchema.parse(req.body);
    const db = getDb();
    const sessionId = String(req.headers['x-session-id'] || 'guest-default');
    const cart = await getOrCreateCart(req.user!.id, sessionId);
    const summary = await buildCartSummary(cart.id, cart.coupon_code);

    if (summary.items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    for (const item of summary.items) {
      if (item.quantity > item.stock) {
        return res.status(400).json({ error: `${item.title} has only ${item.stock} unit(s) left.` });
      }
    }

    const amountPaise = Math.round(summary.totalAmount * 100);
    const orderId = `ord_${crypto.randomUUID().slice(0, 12)}`;
    const orderNumber = `NM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    let razorpayOrderId: string;
    let mode: 'razorpay_live' | 'razorpay_sandbox' = 'razorpay_sandbox';

    if (hasLiveRazorpayKeys()) {
      const rzp = new Razorpay({
        key_id: env.razorpayKeyId,
        key_secret: env.razorpayKeySecret,
      });
      const rzpOrder = await rzp.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: { appOrderId: orderId, userId: req.user!.id },
      });
      razorpayOrderId = rzpOrder.id;
      mode = 'razorpay_live';
    } else {
      razorpayOrderId = `order_sim_${crypto.randomBytes(6).toString('hex')}`;
    }

    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO orders (
          id, order_number, user_id, status, payment_status, payment_method,
          subtotal, discount_amount, shipping_amount, tax_amount, total_amount,
          coupon_code, shipping_address, razorpay_order_id
        ) VALUES ($1,$2,$3,'pending_payment','pending','razorpay',$4,$5,$6,$7,$8,$9,$10::jsonb,$11)`,
        [
          orderId,
          orderNumber,
          req.user!.id,
          summary.subtotal,
          summary.discountAmount,
          summary.shippingAmount,
          summary.taxAmount,
          summary.totalAmount,
          summary.appliedCoupon?.code || null,
          JSON.stringify(body.shippingAddress),
          razorpayOrderId,
        ]
      );

      for (const item of summary.items) {
        await tx.query(
          `INSERT INTO order_items (id, order_id, product_id, title, image_url, unit_price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            `oi_${crypto.randomUUID().slice(0, 10)}`,
            orderId,
            item.productId,
            item.title,
            item.imageUrl,
            item.price,
            item.quantity,
            item.lineTotal,
          ]
        );
      }
    });

    return res.status(201).json({
      mode,
      keyId: env.razorpayKeyId || 'rzp_test_NovaMartSandbox',
      orderId,
      orderNumber,
      razorpayOrderId,
      amount: amountPaise,
      currency: 'INR',
      prefill: {
        name: body.shippingAddress.fullName,
        email: req.user!.email,
        contact: body.shippingAddress.phone,
      },
    });
  } catch (err) {
    return next(err);
  }
});

const verifySchema = z.object({
  orderId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().optional(),
  simulateSandboxSuccess: z.boolean().optional(),
});

router.post('/razorpay/verify', requireAuth, async (req, res, next) => {
  try {
    const body = verifySchema.parse(req.body);
    const db = getDb();
    const cache = getCache();

    const orderRes = await db.query(
      'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
      [body.orderId, req.user!.id]
    );
    const order = orderRes.rows[0];
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (order.razorpay_order_id !== body.razorpay_order_id) {
      return res.status(400).json({ error: 'Mismatched Razorpay order ID.' });
    }

    // In sandbox mode without live keys, compute server-side HMAC when user completes sandbox modal
    const signatureToVerify =
      !hasLiveRazorpayKeys() && body.simulateSandboxSuccess
        ? computeRazorpaySignature(body.razorpay_order_id, body.razorpay_payment_id, getSigningSecret())
        : body.razorpay_signature || '';

    const expectedSignature = computeRazorpaySignature(
      body.razorpay_order_id,
      body.razorpay_payment_id,
      getSigningSecret()
    );

    const isValid =
      signatureToVerify.length === expectedSignature.length &&
      crypto.timingSafeEqual(Buffer.from(signatureToVerify), Buffer.from(expectedSignature));

    if (!isValid) {
      await db.query(
        `UPDATE orders SET payment_status = 'failed', status = 'payment_failed', updated_at = NOW() WHERE id = $1`,
        [order.id]
      );
      return res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
    }

    await db.transaction(async (tx) => {
      await tx.query(
        `UPDATE orders
         SET status = 'confirmed',
             payment_status = 'paid',
             razorpay_payment_id = $1,
             razorpay_signature = $2,
             updated_at = NOW()
         WHERE id = $3`,
        [body.razorpay_payment_id, signatureToVerify, order.id]
      );

      const itemsRes = await tx.query<{ product_id: string; quantity: number }>(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
        [order.id]
      );

      for (const item of itemsRes.rows) {
        await tx.query(
          `UPDATE products
           SET stock = GREATEST(0, stock - $1),
               sales_count = sales_count + $1,
               updated_at = NOW()
           WHERE id = $2`,
          [item.quantity, item.product_id]
        );
        await tx.query(
          `INSERT INTO user_events (id, user_id, product_id, event_type)
           VALUES ($1, $2, $3, 'purchase')`,
          [`evt_${crypto.randomUUID().slice(0, 12)}`, req.user!.id, item.product_id]
        );
      }

      // Clear customer cart after confirmed payment
      const cartRes = await tx.query<{ id: string }>('SELECT id FROM carts WHERE user_id = $1', [
        req.user!.id,
      ]);
      if (cartRes.rows[0]) {
        await tx.query('DELETE FROM cart_items WHERE cart_id = $1', [cartRes.rows[0].id]);
        await tx.query('UPDATE carts SET coupon_code = NULL WHERE id = $1', [cartRes.rows[0].id]);
      }
    });

    await cache.del('products:all');

    return res.json({
      verified: true,
      orderId: order.id,
      orderNumber: order.order_number,
      paymentId: body.razorpay_payment_id,
      status: 'confirmed',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/razorpay/webhook', async (req, res) => {
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const expected = crypto
    .createHmac('sha256', env.razorpayWebhookSecret)
    .update(JSON.stringify(req.body))
    .digest('hex');

  if (!signature || signature !== expected) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }
  return res.json({ received: true });
});

export default router;

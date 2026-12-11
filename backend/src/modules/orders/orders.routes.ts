import { Router } from 'express';
import { getDb } from '../../config/db';
import { requireAuth } from '../../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const ordersRes = await db.query(
      `SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user!.id]
    );

    const orders = [];
    for (const o of ordersRes.rows) {
      const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = $1', [o.id]);
      orders.push({
        id: o.id,
        orderNumber: o.order_number,
        status: o.status,
        paymentStatus: o.payment_status,
        paymentMethod: o.payment_method,
        subtotal: Number(o.subtotal),
        discountAmount: Number(o.discount_amount),
        shippingAmount: Number(o.shipping_amount),
        taxAmount: Number(o.tax_amount),
        totalAmount: Number(o.total_amount),
        couponCode: o.coupon_code,
        shippingAddress: typeof o.shipping_address === 'string' ? JSON.parse(o.shipping_address) : o.shipping_address,
        razorpayOrderId: o.razorpay_order_id,
        razorpayPaymentId: o.razorpay_payment_id,
        createdAt: o.created_at,
        items: itemsRes.rows.map((item) => ({
          id: item.id,
          productId: item.product_id,
          title: item.title,
          imageUrl: item.image_url,
          unitPrice: Number(item.unit_price),
          quantity: Number(item.quantity),
          lineTotal: Number(item.line_total),
        })),
      });
    }

    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const orderRes = await db.query(
      'SELECT * FROM orders WHERE (id = $1 OR order_number = $1) AND (user_id = $2 OR $3 = $4)',
      [req.params.id, req.user!.id, req.user!.role, 'admin']
    );
    const o = orderRes.rows[0];
    if (!o) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = $1', [o.id]);
    return res.json({
      order: {
        ...o,
        subtotal: Number(o.subtotal),
        discountAmount: Number(o.discount_amount),
        shippingAmount: Number(o.shipping_amount),
        taxAmount: Number(o.tax_amount),
        totalAmount: Number(o.total_amount),
        shippingAddress: typeof o.shipping_address === 'string' ? JSON.parse(o.shipping_address) : o.shipping_address,
        items: itemsRes.rows,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

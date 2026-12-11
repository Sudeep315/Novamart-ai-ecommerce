import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { bootstrapInfrastructure } from '../src/db/init';
import { createApp } from '../src/app';
import { computeRazorpaySignature } from '../src/modules/payments/payments.routes';

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await bootstrapInfrastructure(true);
  app = createApp();
});

describe('NovaMart E-Commerce Backend API', () => {
  it('returns seeded products and categories', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.products.length).toBeGreaterThanOrEqual(12);

    const cats = await request(app).get('/api/products/categories');
    expect(cats.status).toBe(200);
    expect(cats.body.categories.length).toBeGreaterThanOrEqual(5);
  });

  it('registers a new customer, adds cart item, applies coupon, and verifies Razorpay HMAC payment', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Test Buyer',
      email: 'buyer@example.com',
      password: 'password123',
    });
    expect(reg.status).toBe(201);
    const token = reg.body.token;
    expect(token).toBeTruthy();

    // Add item to cart
    const cartAdd = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 'prod_01', quantity: 1 });
    expect(cartAdd.status).toBe(200);
    expect(cartAdd.body.itemCount).toBe(1);

    // Apply NOVA15 coupon (order is 4999 >= 3000)
    const couponRes = await request(app)
      .post('/api/cart/coupon')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'NOVA15' });
    expect(couponRes.status).toBe(200);
    expect(couponRes.body.discountAmount).toBeGreaterThan(0);

    // Create Razorpay order
    const rzpCreate = await request(app)
      .post('/api/payments/razorpay/create-order')
      .set('Authorization', `Bearer ${token}`)
      .send({
        shippingAddress: {
          fullName: 'Test Buyer',
          phone: '9876543210',
          line1: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560001',
        },
      });
    expect(rzpCreate.status).toBe(201);
    const { orderId, razorpayOrderId } = rzpCreate.body;

    // Tampered signature must fail
    const badVerify = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderId,
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: 'pay_test_123',
        razorpay_signature: 'invalid_signature',
      });
    expect(badVerify.status).toBe(400);

    // Valid HMAC signature passes
    const validSig = computeRazorpaySignature(
      razorpayOrderId,
      'pay_test_123',
      'novamart_razorpay_sandbox_secret'
    );
    const okVerify = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderId,
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: 'pay_test_123',
        razorpay_signature: validSig,
      });
    expect(okVerify.status).toBe(200);
    expect(okVerify.body.verified).toBe(true);
    expect(okVerify.body.status).toBe('confirmed');
  });

  it('allows admin login and protects admin dashboard from customers', async () => {
    const custLogin = await request(app).post('/api/auth/login').send({
      email: 'priya@novamart.ai',
      password: 'customer123',
    });
    expect(custLogin.status).toBe(200);

    const denied = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${custLogin.body.token}`);
    expect(denied.status).toBe(403);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@novamart.ai',
      password: 'admin123',
    });
    expect(adminLogin.status).toBe(200);

    const dash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.kpis.totalProducts).toBeGreaterThanOrEqual(12);
  });
});

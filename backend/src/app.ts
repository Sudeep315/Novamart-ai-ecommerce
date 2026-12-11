import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { getDb } from './config/db';
import { getCache } from './config/redis';
import { redisRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './modules/auth/auth.routes';
import productRoutes from './modules/products/products.routes';
import cartRoutes from './modules/cart/cart.routes';
import orderRoutes from './modules/orders/orders.routes';
import paymentRoutes from './modules/payments/payments.routes';
import aiRoutes from './modules/ai-proxy/ai.routes';
import adminRoutes from './modules/admin/admin.routes';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: env.frontendUrl === '*' ? true : [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }
  app.use('/api', redisRateLimiter(200, 60));

  app.get('/api/health', async (_req, res) => {
    const db = getDb();
    const cache = getCache();
    const cacheStats = await cache.stats();
    let aiOk = false;
    try {
      const r = await fetch(`${env.aiServiceUrl}/health`, { signal: AbortSignal.timeout(1000) });
      aiOk = r.ok;
    } catch {
      aiOk = false;
    }
    res.json({
      status: 'ok',
      service: 'novamart-backend',
      database: db.mode,
      cache: cacheStats,
      aiServiceConnected: aiOk,
      razorpayMode: env.razorpayKeyId ? 'live_or_test_key' : 'sandbox_simulator',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(errorHandler);
  return app;
}

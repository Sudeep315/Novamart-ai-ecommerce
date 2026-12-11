import { NextFunction, Request, Response } from 'express';
import { getCache } from '../config/redis';

export function redisRateLimiter(maxRequests = 120, windowSeconds = 60) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cache = getCache();
      const ip = req.ip || 'local';
      const key = `ratelimit:${ip}`;
      const count = await cache.incr(key, windowSeconds);
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - count)));
      if (count > maxRequests) {
        return res.status(429).json({ error: 'Too many requests. Please slow down.' });
      }
      return next();
    } catch {
      return next();
    }
  };
}

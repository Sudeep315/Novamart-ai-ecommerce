import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }

  const status = (err as { status?: number })?.status || 500;
  const message = (err as Error)?.message || 'Internal server error';
  if (status >= 500) {
    console.error('[API Error]', err);
  }
  return res.status(status).json({ error: message });
}

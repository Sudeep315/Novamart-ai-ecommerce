import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../../config/db';
import { requireAuth, signToken } from '../../middleware/auth';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const email = body.email.toLowerCase().trim();
    const db = getDb();

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
    const passwordHash = await bcrypt.hash(body.password, 10);
    const colors = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
    const avatarColor = colors[Math.floor(Math.random() * colors.length)];

    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, avatar_color)
       VALUES ($1, $2, $3, $4, 'customer', $5)`,
      [id, body.name.trim(), email, passwordHash, avatarColor]
    );

    const authUser = { id, email, name: body.name.trim(), role: 'customer' as const };
    const token = signToken(authUser);

    return res.status(201).json({
      token,
      user: { ...authUser, avatarColor },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const email = body.email.toLowerCase().trim();
    const db = getDb();

    const result = await db.query<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: 'customer' | 'admin';
      avatar_color: string;
    }>('SELECT id, name, email, password_hash, role, avatar_color FROM users WHERE email = $1', [email]);

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(body.password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
    const token = signToken(authUser);

    return res.json({
      token,
      user: { ...authUser, avatarColor: user.avatar_color },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const result = await db.query<{
      id: string;
      name: string;
      email: string;
      role: 'customer' | 'admin';
      avatar_color: string;
      created_at: string;
    }>('SELECT id, name, email, role, avatar_color, created_at FROM users WHERE id = $1', [req.user!.id]);

    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarColor: user.avatar_color,
        createdAt: user.created_at,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

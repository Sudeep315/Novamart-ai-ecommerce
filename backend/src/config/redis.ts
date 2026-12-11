import Redis from 'ioredis';
import { env } from './env';

interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

export interface CacheClient {
  mode: 'redis' | 'memory';
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  incr(key: string, ttlSeconds?: number): Promise<number>;
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, data: unknown, ttlSeconds?: number): Promise<void>;
  stats(): Promise<{ mode: string; keys: number }>;
}

class MemoryRedisFallback implements CacheClient {
  mode: 'memory' = 'memory';
  private store = new Map<string, CacheEntry>();

  private cleanup(key: string) {
    const entry = this.store.get(key);
    if (entry && entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry ?? null;
  }

  async get(key: string): Promise<string | null> {
    return this.cleanup(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const k of this.store.keys()) {
      if (k.startsWith(prefix)) this.store.delete(k);
    }
  }

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    const existing = this.cleanup(key);
    const next = existing ? Number(existing.value) + 1 : 1;
    await this.set(key, String(next), ttlSeconds);
    return next;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, data: unknown, ttlSeconds = 120): Promise<void> {
    await this.set(key, JSON.stringify(data), ttlSeconds);
  }

  async stats() {
    return { mode: this.mode, keys: this.store.size };
  }
}

let activeCache: CacheClient | null = null;

export async function initRedis(): Promise<CacheClient> {
  if (activeCache) return activeCache;

  if (env.redisUrl) {
    try {
      const client = new Redis(env.redisUrl, {
        maxRetriesPerRequest: 1,
        connectTimeout: 2500,
        lazyConnect: true,
      });
      await client.connect();
      await client.ping();

      activeCache = {
        mode: 'redis',
        async get(key) {
          return client.get(key);
        },
        async set(key, value, ttlSeconds) {
          if (ttlSeconds) {
            await client.set(key, value, 'EX', ttlSeconds);
          } else {
            await client.set(key, value);
          }
        },
        async del(key) {
          await client.del(key);
        },
        async delByPrefix(prefix) {
          const keys = await client.keys(`${prefix}*`);
          if (keys.length > 0) await client.del(...keys);
        },
        async incr(key, ttlSeconds) {
          const val = await client.incr(key);
          if (val === 1 && ttlSeconds) await client.expire(key, ttlSeconds);
          return val;
        },
        async getJson<T>(key: string) {
          const raw = await client.get(key);
          return raw ? (JSON.parse(raw) as T) : null;
        },
        async setJson(key, data, ttlSeconds = 120) {
          await client.set(key, JSON.stringify(data), 'EX', ttlSeconds);
        },
        async stats() {
          const dbsize = await client.dbsize();
          return { mode: 'redis', keys: dbsize };
        },
      };
      console.log('[Redis] Connected to Redis server');
      return activeCache;
    } catch (err) {
      console.warn('[Redis] External Redis unreachable, using in-memory Redis-compatible cache:', (err as Error).message);
    }
  }

  activeCache = new MemoryRedisFallback();
  console.log('[Redis] Running in-memory Redis-compatible cache adapter');
  return activeCache;
}

export function getCache(): CacheClient {
  if (!activeCache) {
    activeCache = new MemoryRedisFallback();
  }
  return activeCache;
}

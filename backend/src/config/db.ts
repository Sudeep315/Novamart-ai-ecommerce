import { Pool, PoolClient } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import path from 'path';
import fs from 'fs';
import { env } from './env';

export interface QueryResult<T = Record<string, any>> {
  rows: T[];
  rowCount: number;
}

export interface DbClient {
  query<T = Record<string, any>>(sql: string, params?: any[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  mode: 'postgres' | 'pglite';
}

let activeDb: DbClient | null = null;

function wrapPgPool(pool: Pool): DbClient {
  return {
    mode: 'postgres',
    async query<T = Record<string, any>>(sql: string, params: any[] = []): Promise<QueryResult<T>> {
      const res = await pool.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql);
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      const client: PoolClient = await pool.connect();
      try {
        await client.query('BEGIN');
        const txClient: DbClient = {
          mode: 'postgres',
          async query<R = Record<string, any>>(sql: string, params: any[] = []): Promise<QueryResult<R>> {
            const res = await client.query(sql, params);
            return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
          },
          async exec(sql: string) {
            await client.query(sql);
          },
          async transaction<R>(inner: (tx: DbClient) => Promise<R>): Promise<R> {
            return inner(txClient);
          },
        };
        const result = await fn(txClient);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

function wrapPGlite(pgLite: PGlite): DbClient {
  return {
    mode: 'pglite',
    async query<T = Record<string, any>>(sql: string, params: any[] = []): Promise<QueryResult<T>> {
      const res = await pgLite.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string): Promise<void> {
      await pgLite.exec(sql);
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      return pgLite.transaction(async (tx) => {
        const txClient: DbClient = {
          mode: 'pglite',
          async query<R = Record<string, any>>(sql: string, params: any[] = []): Promise<QueryResult<R>> {
            const res = await tx.query<R>(sql, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          async exec(sql: string) {
            await tx.exec(sql);
          },
          async transaction<R>(inner: (t: DbClient) => Promise<R>): Promise<R> {
            return inner(txClient);
          },
        };
        return fn(txClient);
      });
    },
  };
}

export async function initDatabase(inMemoryTest = false): Promise<DbClient> {
  if (activeDb && !inMemoryTest) return activeDb;

  if (!inMemoryTest && env.databaseUrl) {
    try {
      const pool = new Pool({ connectionString: env.databaseUrl });
      await pool.query('SELECT 1');
      activeDb = wrapPgPool(pool);
      console.log('[DB] Connected to external PostgreSQL instance');
      return activeDb;
    } catch (err) {
      console.warn('[DB] External PostgreSQL unreachable, falling back to embedded PGlite PostgreSQL:', (err as Error).message);
    }
  }

  let pgLite: PGlite;
  if (inMemoryTest) {
    pgLite = new PGlite();
  } else {
    const dataDir = path.resolve(process.cwd(), '.pgdata');
    fs.mkdirSync(dataDir, { recursive: true });
    pgLite = new PGlite(dataDir);
  }
  await pgLite.waitReady;
  activeDb = wrapPGlite(pgLite);
  console.log(`[DB] Running embedded PostgreSQL (${inMemoryTest ? 'in-memory test' : 'persistent .pgdata'})`);
  return activeDb;
}

export function getDb(): DbClient {
  if (!activeDb) {
    throw new Error('Database has not been initialized. Call initDatabase() first.');
  }
  return activeDb;
}

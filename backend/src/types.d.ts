declare module 'pg' {
  export interface PoolClient {
    query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[]; rowCount: number | null }>;
    release(): void;
  }
  export class Pool {
    constructor(config?: { connectionString?: string });
    query<T = any>(sql: string, params?: any[]): Promise<{ rows: T[]; rowCount: number | null }>;
    connect(): Promise<PoolClient>;
  }
}

declare module 'razorpay' {
  export default class Razorpay {
    constructor(opts: { key_id: string; key_secret: string });
    orders: {
      create(opts: Record<string, any>): Promise<{ id: string }>;
    };
  }
}

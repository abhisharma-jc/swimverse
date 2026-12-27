import { SCHEMA } from './schema';

export type Query = <T = any>(sql: string, params?: unknown[]) => Promise<T[]>;
type DB = { q: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T> };

async function connect(): Promise<DB> {
  if (process.env.DATABASE_URL) {
    const pg = (await import('pg')).default;
    pg.types.setTypeParser(1082, (v: string) => v); // dates stay as YYYY-MM-DD
    pg.types.setTypeParser(1700, Number);
    pg.types.setTypeParser(20, Number);
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    // Without this, a database restart that drops an idle connection would crash the server.
    pool.on('error', (e) => console.error('Database connection lost:', e.message));
    await pool.query(SCHEMA);
    return {
      q: async (s, p) => (await pool.query(s, p as any[])).rows,
      tx: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query('begin');
          const out = await fn(async (s, p) => (await c.query(s, p as any[])).rows);
          await c.query('commit');
          return out;
        } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
      },
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { mkdirSync } = await import('node:fs');
  mkdirSync('.data', { recursive: true });
  const db = await PGlite.create('.data/postgres', { parsers: { 1082: (v: string) => v, 1700: Number, 20: Number } });
  await db.exec(SCHEMA);
  return {
    q: async (s, p) => (await db.query(s, p as any[])).rows as any[],
    tx: (fn) => db.transaction((t) => fn(async (s, p) => (await t.query(s, p as any[])).rows as any[])) as any,
  };
}

const g = globalThis as unknown as { svdb?: Promise<DB> };
const get = () => (g.svdb ??= connect().catch((e) => { g.svdb = undefined; throw e; }));
export const q: Query = async (s, p) => (await get()).q(s, p);
export const one = async <T = any>(s: string, p?: unknown[]) => (await q<T>(s, p))[0] as T | undefined;
export const tx = async <T>(fn: (q: Query) => Promise<T>) => (await get()).tx(fn);

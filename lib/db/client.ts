import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { env } from '@/lib/env';
import * as schema from './schema';

export type Db = MySql2Database<typeof schema>;

// Survive hot reloads in dev so each reload doesn't open a new pool.
const globalForDb = globalThis as unknown as { __academyDb?: Db };

/**
 * Pooled singleton built from DATABASE_URL. Created on first call, never at import time,
 * so a missing or unreachable database can only break academy routes that actually use it.
 */
export function getDb(): Db {
  if (!globalForDb.__academyDb) {
    const pool = mysql.createPool({ uri: env.DATABASE_URL, connectionLimit: 10 });
    globalForDb.__academyDb = drizzle(pool, { schema, mode: 'default' });
  }
  return globalForDb.__academyDb;
}

import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDb } from '@/test/setup-db';
import * as schema from './schema';

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
}, 180_000);

afterAll(async () => {
  await pool?.end();
  await testDb?.stop();
}, 60_000);

describe('academy schema', () => {
  it('migrations apply to a fresh MySQL', async () => {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()',
    );
    const names = rows.map((r) => String(r.name).toLowerCase());
    for (const table of ['orders', 'enrollments', 'lesson_progress', 'exam_attempts', 'badges', 'stripe_events']) {
      expect(names).toContain(table);
    }
  });

  it('enrollment is unique per user and course', async () => {
    const db = drizzle(pool, { schema, mode: 'default' });
    const row = () => ({
      id: randomUUID(),
      userId: 'user-1',
      courseSlug: 'ai-essentials',
      orderId: randomUUID(),
      status: 'active' as const,
    });
    await db.insert(schema.enrollments).values(row());
    const err = await db.insert(schema.enrollments).values(row()).then(
      () => null,
      (e: unknown) => e as { code?: string; cause?: { code?: string } },
    );
    expect(err).not.toBeNull();
    expect(err?.code ?? err?.cause?.code).toBe('ER_DUP_ENTRY');
  });
});

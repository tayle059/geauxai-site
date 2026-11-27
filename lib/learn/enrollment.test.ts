import { randomUUID } from 'node:crypto';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let hasAccess: typeof import('./enrollment').hasAccess;

const viewer = (id: string, isAdmin = false): Viewer => ({
  id,
  email: `${id}@example.com`,
  name: id,
  emailVerified: true,
  isAdmin,
});

async function enroll(userId: string, courseSlug: string, status: 'active' | 'revoked') {
  await drizzle(pool, { schema, mode: 'default' })
    .insert(schema.enrollments)
    .values({ id: randomUUID(), userId, courseSlug, orderId: randomUUID(), status, createdAt: new Date() });
}

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  ({ hasAccess } = await import('./enrollment'));
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

describe('hasAccess', () => {
  it('no enrollment, no access', async () => {
    expect(await hasAccess(viewer('nobody'), 'ai-essentials')).toBe(false);
  });

  it('active enrollment grants access', async () => {
    await enroll('paid-user', 'ai-essentials', 'active');
    expect(await hasAccess(viewer('paid-user'), 'ai-essentials')).toBe(true);
    // Access is per course.
    expect(await hasAccess(viewer('paid-user'), 'another-course')).toBe(false);
  });

  it('revoked enrollment denies access', async () => {
    await enroll('refunded-user', 'ai-essentials', 'revoked');
    expect(await hasAccess(viewer('refunded-user'), 'ai-essentials')).toBe(false);
  });

  it('admin has access without enrollment', async () => {
    expect(await hasAccess(viewer('boss', true), 'ai-essentials')).toBe(true);
  });
});

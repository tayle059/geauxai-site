import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import type { DrawnQuestion } from '@/lib/db/schema';

/**
 * Opt-in R7 smoke check against a real database (the dev MariaDB), skipped unless MARIADB_SMOKE=1:
 *
 *   MARIADB_SMOKE=1 npx vitest run lib/learn/exam-store.mariadb.test.ts
 *
 * It uses DATABASE_URL and the other academy variables from the environment, loading .env.local when
 * DATABASE_URL is not already set (nothing is printed). It writes one exam attempt with drawn JSON, reads
 * it back through the same store functions the exam actions use (so MariaDB's string-typed JSON goes
 * through the R7 helper), submits it once (the conditional UPDATE), and deletes it again.
 */
const enabled = process.env.MARIADB_SMOKE === '1';

if (enabled && !process.env.DATABASE_URL) {
  const file = path.resolve(import.meta.dirname, '../../.env.local');
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

describe.skipIf(!enabled)('exam attempts on the configured database (R7 smoke check)', () => {
  const id = randomUUID();
  const userId = `smoke-${randomUUID().slice(0, 30)}`;
  let store: typeof import('./exam-store');

  afterAll(async () => {
    if (!store) return;
    await store.deleteAttempt(id);
    const { getDb } = await import('@/lib/db/client');
    await (getDb() as unknown as { $client?: { end?: () => Promise<void> } }).$client?.end?.(); // close the pool
  });

  it('round-trips drawn JSON and a submitted result through the app code path', async () => {
    store = await import('./exam-store');
    const drawn: DrawnQuestion[] = [
      { qid: 'smoke-1', order: [2, 0, 1, 3] },
      { qid: 'smoke-2', order: [1, 0] },
    ];
    await store.insertAttempt({ id, userId, courseSlug: 'smoke-course', drawn });

    const read = await store.findOwnedAttempt(id, userId);
    expect(read).not.toBeNull();
    expect(read!.drawn).toEqual(drawn);
    expect(read!.answers).toEqual({});
    expect(read!.submittedAt).toBeNull();
    expect(await store.findOwnedAttempt(id, 'someone-else')).toBeNull();

    expect(await store.markSubmitted(id, userId, { answers: { 'smoke-1': 1, 'smoke-2': 0 }, scorePct: 50, passed: false })).toBe(true);
    expect(await store.markSubmitted(id, userId, { answers: {}, scorePct: 100, passed: true })).toBe(false);

    const submitted = await store.findOwnedAttempt(id, userId);
    expect(submitted!.answers).toEqual({ 'smoke-1': 1, 'smoke-2': 0 });
    expect(submitted!.scorePct).toBe(50);
    expect(submitted!.passed).toBe(false);
    expect(submitted!.submittedAt).toBeInstanceOf(Date);
  });
});

import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// A published fixture course (the real registry only holds a draft sample).
vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, examSize: 5 };
  const modules = [{ slug: 'm1', title: 'M1', recap: [], lessons: [lesson] }];
  return {
    courses: [
      {
        ...base,
        modules,
        slug: 'fixture',
        title: 'AI for the Front Desk & Back Office',
        priceCents: 4900,
        skills: ['Write a clear request', 'Check a draft'],
        draft: false,
      },
    ],
  };
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let badges: typeof import('./badges');
const db = () => drizzle(pool, { schema, mode: 'default' });
const rowsFor = (userId: string) => db().select().from(schema.badges).where(eq(schema.badges.userId, userId));

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  badges = await import('./badges');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
}, 60_000);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('newBadgeId', () => {
  it('is 22 base62 chars and 1000 ids are unique', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = badges.newBadgeId();
      expect(id).toMatch(/^[0-9A-Za-z]{22}$/);
      ids.add(id);
    }
    expect(ids.size).toBe(1000);
  });

  it('rejects random bytes of 248 or more instead of using a modulo (no bias)', () => {
    // 248 = 4 * 62, the largest multiple of 62 that fits in a byte; anything at or above it must be discarded.
    let batches = 0;
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(((array: Uint8Array) => {
      const first = batches++ === 0;
      for (let i = 0; i < array.length; i++) array[i] = first ? 248 + (i % 8) : i % 62;
      return array;
    }) as typeof crypto.getRandomValues);
    const id = badges.newBadgeId();
    expect(id).toHaveLength(22);
    expect(batches).toBeGreaterThan(1); // the all-rejected first batch forced a redraw
    // Bytes 0..21 map straight to the first 22 alphabet characters.
    expect(id).toBe('0123456789ABCDEFGHIJKL');
  });
});

describe('issueBadge', () => {
  it('twice for the same user and course returns the same id', async () => {
    const userId = randomUUID();
    const first = await badges.issueBadge(userId, 'fixture', randomUUID(), 'Ada Lovelace');
    const second = await badges.issueBadge(userId, 'fixture', randomUUID(), 'Ada Lovelace');
    expect(second).toBe(first);
    expect(await rowsFor(userId)).toHaveLength(1);
  });

  it('is race-safe: concurrent issues create exactly one badge', async () => {
    const userId = randomUUID();
    const ids = await Promise.all(
      Array.from({ length: 8 }, () => badges.issueBadge(userId, 'fixture', randomUUID(), 'Grace Hopper')),
    );
    expect(new Set(ids).size).toBe(1);
    expect(await rowsFor(userId)).toHaveLength(1);
  });

  it('issues separate badges to different users and different courses', async () => {
    const a = await badges.issueBadge(randomUUID(), 'fixture', randomUUID(), 'A');
    const b = await badges.issueBadge(randomUUID(), 'fixture', randomUUID(), 'B');
    expect(a).not.toBe(b);
    const userId = randomUUID();
    const c = await badges.issueBadge(userId, 'fixture', randomUUID(), 'C');
    const d = await badges.issueBadge(userId, 'other-course', randomUUID(), 'C');
    expect(c).not.toBe(d);
  });

  it('returns the existing badge even after it was revoked', async () => {
    const userId = randomUUID();
    const id = await badges.issueBadge(userId, 'fixture', randomUUID(), 'Ada');
    await badges.revokeBadge(id, 'test');
    expect(await badges.issueBadge(userId, 'fixture', randomUUID(), 'Ada')).toBe(id);
    expect(await rowsFor(userId)).toHaveLength(1);
  });

  it("stores the display name at issue time; later name changes don't alter it", async () => {
    const userId = randomUUID();
    const id = await badges.issueBadge(userId, 'fixture', randomUUID(), '  Ada Lovelace  ');
    // The student renames their account afterwards; the next issue call carries the new name.
    await badges.issueBadge(userId, 'fixture', randomUUID(), 'Someone Else');
    const found = await badges.getBadge(id);
    expect(found?.badge.displayName).toBe('Ada Lovelace');
  });

  it('rejects a blank display name', async () => {
    await expect(badges.issueBadge(randomUUID(), 'fixture', randomUUID(), '   ')).rejects.toThrow(/display name/i);
  });
});

describe('getBadge and revokeBadge', () => {
  it('returns the badge with its course, and null for unknown or malformed ids', async () => {
    const id = await badges.issueBadge(randomUUID(), 'fixture', randomUUID(), 'Ada');
    const found = await badges.getBadge(id);
    expect(found?.badge.id).toBe(id);
    expect(found?.course.title).toBe('AI for the Front Desk & Back Office');
    expect(found?.badge.revokedAt).toBeNull();
    expect(await badges.getBadge('A'.repeat(22))).toBeNull();
    expect(await badges.getBadge('short')).toBeNull();
    expect(await badges.getBadge(`x' OR '1'='1`)).toBeNull();
    expect(await badges.getBadge('')).toBeNull();
  });

  it('returns null when the badge belongs to a course no longer in the catalog', async () => {
    const id = await badges.issueBadge(randomUUID(), 'removed-course', randomUUID(), 'Ada');
    expect(await badges.getBadge(id)).toBeNull();
  });

  it('a revoked badge reports revoked status and date', async () => {
    const id = await badges.issueBadge(randomUUID(), 'fixture', randomUUID(), 'Ada');
    const before = new Date();
    expect(await badges.revokeBadge(id, 'issued in error')).toBe(true);
    const found = await badges.getBadge(id);
    expect(found?.badge.revokedAt).toBeInstanceOf(Date);
    expect(found!.badge.revokedAt!.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
    expect(badges.isRevoked(found!.badge)).toBe(true);
    // The reason is stored for admins; the public page never shows it.
    expect(found?.badge.revokedReason).toBe('issued in error');
  });

  it('revoking twice keeps the first date and reason; unknown ids revoke nothing', async () => {
    const id = await badges.issueBadge(randomUUID(), 'fixture', randomUUID(), 'Ada');
    await badges.revokeBadge(id, 'first');
    const first = (await badges.getBadge(id))!.badge.revokedAt;
    expect(await badges.revokeBadge(id, 'second')).toBe(false);
    const again = (await badges.getBadge(id))!.badge;
    expect(again.revokedAt).toEqual(first);
    expect(again.revokedReason).toBe('first');
    expect(await badges.revokeBadge('B'.repeat(22), 'x')).toBe(false);
  });

  it('a live badge is not revoked', async () => {
    const id = await badges.issueBadge(randomUUID(), 'fixture', randomUUID(), 'Ada');
    expect(badges.isRevoked((await badges.getBadge(id))!.badge)).toBe(false);
  });
});

describe('linkedInAddUrl', () => {
  const course = { title: 'AI for the Front Desk & Back Office' };
  const id = 'AbCdEfGhIjKlMnOpQrStUv';

  it('encodes the title and contains certId and certUrl', () => {
    const url = badges.linkedInAddUrl({ id, issuedAt: new Date('2026-11-27T18:00:00Z') }, course);
    expect(url.startsWith('https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&')).toBe(true);
    const params = new URL(url).searchParams;
    expect(params.get('name')).toBe(course.title);
    expect(params.get('organizationName')).toBe('Geaux AI');
    expect(params.get('issueYear')).toBe('2026');
    expect(params.get('issueMonth')).toBe('11');
    expect(params.get('certUrl')).toBe(`https://geauxaiacademy.com/badges/${id}`);
    expect(params.get('certId')).toBe(id);
    // Encoded on the wire: spaces as %20 (never raw), ampersands as %26, the URL's slashes as %2F.
    expect(url).toContain('name=AI%20for%20the%20Front%20Desk%20%26%20Back%20Office');
    expect(url).toContain('organizationName=Geaux%20AI');
    expect(url).toContain(`certUrl=https%3A%2F%2Fgeauxaiacademy.com%2Fbadges%2F${id}`);
    expect(url).not.toContain(' ');
    expect(url).not.toContain('+');
  });

  it('takes the issue month and year in America/Chicago, not UTC', () => {
    // 03:00 UTC on Dec 1 is still the evening of Nov 30 in Chicago.
    const nov = new URL(badges.linkedInAddUrl({ id, issuedAt: new Date('2026-12-01T03:00:00Z') }, course)).searchParams;
    expect(nov.get('issueMonth')).toBe('11');
    expect(nov.get('issueYear')).toBe('2026');
    // 04:00 UTC on Jan 1 is still Dec 31 in Chicago.
    const dec = new URL(badges.linkedInAddUrl({ id, issuedAt: new Date('2027-01-01T04:00:00Z') }, course)).searchParams;
    expect(dec.get('issueMonth')).toBe('12');
    expect(dec.get('issueYear')).toBe('2026');
  });
});

describe('formatBadgeDate', () => {
  it('formats as "November 27, 2026" in America/Chicago', () => {
    expect(badges.formatBadgeDate(new Date('2026-11-27T18:00:00Z'))).toBe('November 27, 2026');
    expect(badges.formatBadgeDate(new Date('2026-12-01T03:00:00Z'))).toBe('November 30, 2026');
  });
});

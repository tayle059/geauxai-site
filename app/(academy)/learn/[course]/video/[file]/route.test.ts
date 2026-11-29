import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Viewer } from '@/lib/access';
import * as schema from '@/lib/db/schema';
import { startTestDb } from '@/test/setup-db';
import { stubAcademyEnv } from '@/test/stub-env';

// The session lookup is the only part of auth replaced: visibility, access and the database are real.
let currentViewer: Viewer | null = null;
vi.mock('@/lib/access', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/access')>()),
  getViewer: vi.fn(async () => currentViewer),
}));

vi.mock('@/content/courses', () => {
  const lesson = { slug: 'a', title: 'A', minutes: 5, file: 'a.mdx', load: async () => ({ default: () => null }) };
  const base = { subtitle: '', summary: '', level: 'Beginner', hours: 1, skills: [], examSize: 5, priceCents: 4900 };
  const modules = [{ slug: 'm1', title: 'M1', video: 'intro.mp4', recap: [], lessons: [lesson] }];
  return {
    courses: [
      { ...base, modules, slug: 'fixture', title: 'Fixture Course', draft: false },
      { ...base, modules, slug: 'draft-course', title: 'Draft Course', draft: true },
    ],
  };
});

const VIDEO = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251));

const viewer = (id: string, over: Partial<Viewer> = {}): Viewer => ({
  id,
  email: `${id}@example.com`,
  name: id,
  emailVerified: true,
  isAdmin: false,
  ...over,
});

let testDb: Awaited<ReturnType<typeof startTestDb>>;
let pool: mysql.Pool;
let dir: string;
let route: typeof import('./route');

const call = (course: string, file: string, init: { method?: 'GET' | 'HEAD' | 'POST'; range?: string } = {}) => {
  const method = init.method ?? 'GET';
  const request = new Request(`http://localhost/learn/${course}/video/${file}`, {
    method,
    headers: init.range ? { range: init.range } : {},
  });
  return route[method](request, { params: Promise.resolve({ course, file }) });
};

const publicAcademy = () => stubAcademyEnv({ DATABASE_URL: testDb.url, LEARN_PUBLIC: 'true' });

async function enroll(userId: string, courseSlug: string, status: 'active' | 'revoked' = 'active') {
  await drizzle(pool, { schema, mode: 'default' })
    .insert(schema.enrollments)
    .values({ id: randomUUID(), userId, courseSlug, orderId: randomUUID(), status, createdAt: new Date() });
}

beforeAll(async () => {
  testDb = await startTestDb();
  pool = mysql.createPool(testDb.url);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'route-videos-'));
  for (const slug of ['fixture', 'draft-course']) {
    fs.mkdirSync(path.join(dir, slug));
    fs.writeFileSync(path.join(dir, slug, 'intro.mp4'), VIDEO);
    fs.writeFileSync(path.join(dir, slug, 'unlisted.mp4'), VIDEO);
  }
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  route = await import('./route');
  await enroll('student', 'fixture');
  await enroll('refunded', 'fixture', 'revoked');
  await enroll('student', 'draft-course');
}, 180_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pool?.end();
  await testDb?.stop();
  fs.rmSync(dir, { recursive: true, force: true });
}, 60_000);

beforeEach(() => {
  currentViewer = null;
  stubAcademyEnv({ DATABASE_URL: testDb.url });
  vi.stubEnv('VIDEO_DIR', dir);
});

describe('GET /learn/[course]/video/[file]', () => {
  it('plays the whole video for an enrolled student', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    currentViewer = viewer('student');
    const res = await call('fixture', 'intro.mp4');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('video/mp4');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('content-length')).toBe('1000');
    expect(res.headers.get('cache-control')).toBe('private, max-age=3600');
    expect(Buffer.from(await res.arrayBuffer())).toEqual(VIDEO);
  });

  it('answers a range request with just those bytes', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    currentViewer = viewer('student');
    const res = await call('fixture', 'intro.mp4', { range: 'bytes=100-199' });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 100-199/1000');
    expect(res.headers.get('content-length')).toBe('100');
    expect(Buffer.from(await res.arrayBuffer())).toEqual(VIDEO.subarray(100, 200));

    const bad = await call('fixture', 'intro.mp4', { range: 'bytes=5000-' });
    expect(bad.status).toBe(416);
    expect(bad.headers.get('content-range')).toBe('bytes */1000');
  });

  it('HEAD gives the headers without the video', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    currentViewer = viewer('student');
    const res = await call('fixture', 'intro.mp4', { method: 'HEAD' });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-length')).toBe('1000');
    expect(res.body).toBeNull();
  });

  it('404s for anyone who cannot open the course', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    for (const who of [null, viewer('stranger'), viewer('refunded')]) {
      currentViewer = who;
      expect((await call('fixture', 'intro.mp4')).status, who?.id ?? 'signed out').toBe(404);
    }
  });

  it('404s for files the course does not list and for path tricks', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    currentViewer = viewer('student');
    for (const file of ['unlisted.mp4', 'missing.mp4', '..%2Fdraft-course%2Fintro.mp4', '..%5C..%5Cpackage.json', '%2E%2E%2Fintro.mp4']) {
      expect((await call('fixture', file)).status, file).toBe(404);
    }
    expect((await call('no-such-course', 'intro.mp4')).status).toBe(404);
  });

  it('404s for a draft course unless admin', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    currentViewer = viewer('student');
    expect((await call('draft-course', 'intro.mp4')).status).toBe(404);
    currentViewer = viewer('boss', { isAdmin: true });
    expect((await call('draft-course', 'intro.mp4')).status).toBe(200);
  });

  it('while hidden, only an admin gets the video', async () => {
    currentViewer = viewer('student');
    expect((await call('fixture', 'intro.mp4')).status).toBe(404);
    currentViewer = viewer('boss', { isAdmin: true });
    expect((await call('fixture', 'intro.mp4')).status).toBe(200);
  });

  it('404s for methods other than GET and HEAD', async () => {
    publicAcademy();
    vi.stubEnv('VIDEO_DIR', dir);
    currentViewer = viewer('student');
    expect((await call('fixture', 'intro.mp4', { method: 'POST' })).status).toBe(404);
  });
});

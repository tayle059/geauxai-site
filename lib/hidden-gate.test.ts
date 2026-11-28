import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GATE_HEADER, gateDecision, NOT_FOUND_PATH, PROXY_MATCHER, REWRITE_SOURCE, type GateEnv, type GateRequest } from './hidden-gate';
import { previewCookieFor } from './preview-cookie';

const SECRET = 'test-secret-test-secret-test-secret';
const KEY = 'preview-key-123';
const HIDDEN: GateEnv = { LEARN_PUBLIC: 'false', PREVIEW_KEY: KEY, BETTER_AUTH_SECRET: SECRET };
const COOKIE = previewCookieFor(KEY, SECRET);

const get = (pathname: string, extra: Partial<GateRequest> = {}): GateRequest => ({ method: 'GET', pathname, ...extra });

const ACADEMY_PATHS = [
  '/',
  '/privacy',
  '/nope',
  '/robots.txt',
  '/sitemap.xml',
  '/%6cearn',
  '/learn',
  '/learn/',
  '/learn/ai-basics-sample',
  '/learn/ai-basics-sample/what-ai-does',
  '/learn/ai-basics-sample/exam',
  '/account',
  '/account/sign-in',
  '/account/admin',
  '/badges/AAAAAAAAAAAAAAAAAAAAAA',
  '/badges/AAAAAAAAAAAAAAAAAAAAAA/opengraph-image',
  '/terms',
  '/api/auth/get-session',
  '/api/auth/sign-up/email',
];

describe('gateDecision while hidden', () => {
  it('rewrites every academy path for a visitor without the preview cookie', () => {
    for (const pathname of ACADEMY_PATHS) {
      expect(gateDecision(get(pathname), HIDDEN), pathname).toBe('not-found');
      expect(gateDecision({ method: 'POST', pathname }, HIDDEN), `POST ${pathname}`).toBe('not-found');
    }
    expect(gateDecision({ method: 'POST', pathname: '/learn/ai-basics-sample/buy' }, HIDDEN)).toBe('not-found');
  });

  it('passes a valid preview cookie and rewrites a wrong one', () => {
    for (const pathname of ACADEMY_PATHS) expect(gateDecision(get(pathname, { previewCookie: COOKIE }), HIDDEN), pathname).toBe('pass');
    for (const bad of ['', 'nope', KEY, COOKIE.slice(0, -1), `${COOKIE}0`, previewCookieFor(KEY, 'another-secret')]) {
      expect(gateDecision(get('/account/sign-in', { previewCookie: bad }), HIDDEN)).toBe('not-found');
    }
  });

  it('passes the email-link callbacks (GET only): their one-time tokens are the guard', () => {
    expect(gateDecision(get('/api/auth/verify-email'), HIDDEN)).toBe('pass');
    expect(gateDecision(get('/api/auth/reset-password/abc123'), HIDDEN)).toBe('pass');
    expect(gateDecision({ method: 'POST', pathname: '/api/auth/verify-email' }, HIDDEN)).toBe('not-found');
    expect(gateDecision({ method: 'POST', pathname: '/api/auth/reset-password/abc123' }, HIDDEN)).toBe('not-found');
    expect(gateDecision({ method: 'POST', pathname: '/api/auth/reset-password' }, HIDDEN)).toBe('not-found');
  });

  it('passes badge pages (and only badge pages) once LEARN_LAUNCHED is true', () => {
    const launched = { ...HIDDEN, LEARN_LAUNCHED: 'true' };
    expect(gateDecision(get('/badges/AAAAAAAAAAAAAAAAAAAAAA'), launched)).toBe('pass');
    expect(gateDecision(get('/badges/AAAAAAAAAAAAAAAAAAAAAA/opengraph-image'), launched)).toBe('pass');
    expect(gateDecision(get('/learn'), launched)).toBe('not-found');
    expect(gateDecision(get('/account/sign-in'), launched)).toBe('not-found');
    expect(gateDecision(get('/badgesx'), launched)).toBe('not-found');
    expect(gateDecision(get('/badges/AAAAAAAAAAAAAAAAAAAAAA'), { ...HIDDEN, LEARN_LAUNCHED: 'yes' })).toBe('not-found');
  });

  it('fails closed (rewrites) when PREVIEW_KEY or BETTER_AUTH_SECRET is missing or blank', () => {
    for (const env of [{ ...HIDDEN, PREVIEW_KEY: undefined }, { ...HIDDEN, BETTER_AUTH_SECRET: '' }, {}]) {
      expect(gateDecision(get('/account/sign-in', { previewCookie: COOKIE }), env)).toBe('not-found');
      expect(gateDecision(get('/learn'), env)).toBe('not-found');
    }
  });
});

describe('gateDecision once public', () => {
  it('passes everything when LEARN_PUBLIC is exactly "true"', () => {
    for (const pathname of ACADEMY_PATHS) expect(gateDecision(get(pathname), { ...HIDDEN, LEARN_PUBLIC: 'true' })).toBe('pass');
    expect(gateDecision(get('/learn'), { LEARN_PUBLIC: 'true' })).toBe('pass');
    expect(gateDecision(get('/learn'), { ...HIDDEN, LEARN_PUBLIC: 'TRUE' })).toBe('not-found');
  });
});

describe('endpoints that answer like an unknown route (hidden or public)', () => {
  for (const env of [HIDDEN, { ...HIDDEN, LEARN_PUBLIC: 'true' }]) {
    it(`the Stripe webhook passes POST only (LEARN_PUBLIC=${env.LEARN_PUBLIC})`, () => {
      expect(gateDecision({ method: 'POST', pathname: '/api/stripe/webhook' }, env)).toBe('pass');
      for (const method of ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']) {
        expect(gateDecision({ method, pathname: '/api/stripe/webhook' }, env)).toBe('not-found');
      }
    });

    it(`/api/preview passes only a GET with the exact key (LEARN_PUBLIC=${env.LEARN_PUBLIC})`, () => {
      expect(gateDecision(get('/api/preview', { previewKeyParam: KEY }), env)).toBe('pass');
      for (const key of [null, '', 'preview-key-12', `${KEY}x`]) {
        expect(gateDecision(get('/api/preview', { previewKeyParam: key }), env)).toBe('not-found');
      }
      expect(gateDecision({ method: 'POST', pathname: '/api/preview', previewKeyParam: KEY }, env)).toBe('not-found');
      // The cookie alone does not open the preview route.
      expect(gateDecision(get('/api/preview', { previewCookie: COOKIE }), env)).toBe('not-found');
    });
  }

  it('/api/preview fails closed without PREVIEW_KEY', () => {
    expect(gateDecision(get('/api/preview', { previewKeyParam: 'x' }), { LEARN_PUBLIC: 'false' })).toBe('not-found');
  });
});

describe('proxy.ts and next.config.mjs together', () => {
  const ROOT = path.resolve(import.meta.dirname, '..');
  const source = fs.readFileSync(path.join(ROOT, 'proxy.ts'), 'utf8');

  it('the proxy runs on every path except the files the 404 page needs', async () => {
    const { config } = await import('@/proxy');
    expect(config.matcher).toEqual([PROXY_MATCHER]);
    expect(source).toMatch(/export\s+function\s+proxy\s*\(/);
    // The matcher is "/" plus a regular expression: everything is covered except build output and the icons.
    const re = new RegExp(`^/${PROXY_MATCHER.slice(1)}$`);
    for (const p of ['/', '/learn', '/privacy', '/nope', '/robots.txt', '/%6cearn', '/badges/x/opengraph-image', '/api/stripe/webhook']) expect(re.test(p), p).toBe(true);
    for (const p of ['/_next/static/chunks/a.js', '/favicon.ico', '/apple-icon.png', '/logo-mark.svg']) expect(re.test(p), p).toBe(false);
  });

  it('next.config.mjs rewrites marked requests on any path to a path no route matches', async () => {
    // @ts-expect-error next.config.mjs is plain JavaScript, with no type declarations.
    const { default: nextConfig } = (await import('@/next.config.mjs')) as { default: { rewrites: () => Promise<{ beforeFiles: unknown[] }> } };
    const rewrites = await nextConfig.rewrites();
    expect(rewrites.beforeFiles).toEqual([
      { source: REWRITE_SOURCE, has: [{ type: 'header', key: GATE_HEADER, value: 'closed' }], destination: NOT_FOUND_PATH },
    ]);
    expect(fs.existsSync(path.join(ROOT, 'app', NOT_FOUND_PATH.slice(1)))).toBe(false);
  });

  it('www goes to the main academy address', async () => {
    // @ts-expect-error next.config.mjs is plain JavaScript, with no type declarations.
    const { default: nextConfig } = (await import('@/next.config.mjs')) as { default: { redirects: () => Promise<unknown[]> } };
    expect(await nextConfig.redirects()).toEqual([
      { source: '/:path*', has: [{ type: 'host', value: 'www.geauxaiacademy.com' }], destination: 'https://geauxaiacademy.com/:path*', permanent: true },
    ]);
  });
});

describe('proxy', () => {
  const ORIGIN = 'http://localhost:3000';
  const request = (pathname: string, init: { method?: string; headers?: Record<string, string> } = {}) =>
    new NextRequest(new URL(pathname, ORIGIN), { method: init.method ?? 'GET', headers: init.headers });

  beforeEach(() => {
    vi.stubEnv('LEARN_PUBLIC', 'false');
    vi.stubEnv('LEARN_LAUNCHED', '');
    vi.stubEnv('PREVIEW_KEY', KEY);
    vi.stubEnv('BETTER_AUTH_SECRET', SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  /** The request headers the proxy hands on to the rest of Next, or null when it passes the request untouched. */
  function forwarded(response: Response): Record<string, string> | null {
    const names = response.headers.get('x-middleware-override-headers');
    if (!names) return null;
    return Object.fromEntries(names.split(',').map((name) => [name, response.headers.get(`x-middleware-request-${name}`) ?? '']));
  }

  it('marks a refused request with the gate header and never rewrites (no x-middleware-rewrite)', async () => {
    const { proxy } = await import('@/proxy');
    const response = proxy(request('/learn', { headers: { accept: 'text/html' } }));
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(forwarded(response)).toMatchObject({ [GATE_HEADER]: 'closed', accept: 'text/html' });
  });

  it('passes a cookie holder untouched, and strips a gate header a visitor sent themselves', async () => {
    const { proxy } = await import('@/proxy');
    const cookie = `geaux_preview=${COOKIE}`;
    const clean = proxy(request('/account/sign-in', { headers: { cookie } }));
    expect(clean.headers.get('x-middleware-next')).toBe('1');
    expect(forwarded(clean)).toBeNull();

    const spoofed = proxy(request('/account/sign-in', { headers: { cookie, [GATE_HEADER]: 'closed' } }));
    expect(forwarded(spoofed)).not.toBeNull();
    expect(forwarded(spoofed)).not.toHaveProperty(GATE_HEADER);
  });

  it('passes everything once public', async () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    const { proxy } = await import('@/proxy');
    const response = proxy(request('/learn'));
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(forwarded(response)).toBeNull();
  });

  it('marks a GET to the webhook even once public', async () => {
    vi.stubEnv('LEARN_PUBLIC', 'true');
    const { proxy } = await import('@/proxy');
    expect(forwarded(proxy(request('/api/stripe/webhook')))).toMatchObject({ [GATE_HEADER]: 'closed' });
    expect(forwarded(proxy(request('/api/stripe/webhook', { method: 'POST' })))).toBeNull();
  });
});

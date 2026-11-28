import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { gateDecision, GATED_PREFIXES, type GateEnv, type GateRequest } from './hidden-gate';
import { previewCookieFor } from './preview-cookie';

const SECRET = 'test-secret-test-secret-test-secret';
const KEY = 'preview-key-123';
const HIDDEN: GateEnv = { LEARN_PUBLIC: 'false', PREVIEW_KEY: KEY, BETTER_AUTH_SECRET: SECRET };
const COOKIE = previewCookieFor(KEY, SECRET);

const get = (pathname: string, extra: Partial<GateRequest> = {}): GateRequest => ({ method: 'GET', pathname, ...extra });

const ACADEMY_PATHS = [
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

describe('proxy.ts', () => {
  const source = fs.readFileSync(path.resolve(import.meta.dirname, '..', 'proxy.ts'), 'utf8');

  it('exports the proxy function Next 16 runs, and a matcher for every gated path', () => {
    expect(source).toMatch(/export\s+function\s+proxy\s*\(/);
    for (const prefix of GATED_PREFIXES) {
      const wildcard = prefix === '/terms' || prefix === '/api/preview' || prefix === '/api/stripe/webhook' ? `'${prefix}'` : `'${prefix}/:path*'`;
      expect(source, prefix).toContain(wildcard);
    }
  });

  it('rewrites refused requests to a path that does not exist', () => {
    expect(source).toContain("NextResponse.rewrite(new URL('/__not-found', request.url))");
    expect(fs.existsSync(path.resolve(import.meta.dirname, '..', 'app', '__not-found'))).toBe(false);
  });
});

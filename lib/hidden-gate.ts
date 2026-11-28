import { isPreviewCookieValid, previewKeyMatches } from '@/lib/preview-cookie';

// The request-level gate that proxy.ts applies before any academy route renders. It is pure (the
// caller passes the request facts and process.env) and imports nothing from lib/auth, lib/db,
// lib/access, lib/env or lib/visibility, so the proxy never touches the database or the full
// environment contract. The page guards in lib/visibility.ts stay as the second layer.

/** The variables the gate reads. Anything missing fails closed. */
export type GateEnv = {
  LEARN_PUBLIC?: string;
  LEARN_LAUNCHED?: string;
  PREVIEW_KEY?: string;
  BETTER_AUTH_SECRET?: string;
};

export type GateRequest = {
  method: string;
  pathname: string;
  /** The `key` query parameter, for /api/preview. */
  previewKeyParam?: string | null;
  /** The geaux_preview cookie, if sent. */
  previewCookie?: string;
};

/** `pass` lets the request through; `not-found` rewrites it to a path that does not exist. */
export type GateDecision = 'pass' | 'not-found';

/**
 * The academy has its own domain, so the gate covers every path on it. The proxy runs on everything
 * except the files the 404 page itself needs (Next's build output, the icon and the logo); next.config.mjs
 * spells the same pattern out (it cannot import TypeScript) and a test keeps the two in step.
 */
export const PROXY_MATCHER = '/((?!_next/static|_next/image|favicon.ico|apple-icon.png|logo-mark.svg).*)';

/** The rewrite source for refused requests: every path, so no spelling of a path can slip past it. */
export const REWRITE_SOURCE = '/:path*';

/**
 * Request header the proxy sets on a refused request ("closed"). next.config.mjs rewrites any request
 * to a gated path that carries it to NOT_FOUND_PATH. The same names are spelled out there, because
 * next.config.mjs cannot import TypeScript; a test keeps the two in step.
 */
export const GATE_HEADER = 'x-geaux-gate';

/** A path no route matches, so Next answers it with the site's normal 404. */
export const NOT_FOUND_PATH = '/__not-found';

const normalise = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname);

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * Email-link callbacks stay reachable while the academy is hidden: the one-time token in the link
 * is the guard (the same rule the auth route applies).
 */
function isEmailLinkCallback(method: string, path: string): boolean {
  if (method !== 'GET') return false;
  return path === '/api/auth/verify-email' || path.startsWith('/api/auth/reset-password/');
}

/**
 * What the proxy does with one request.
 *
 * Always (hidden or public), so these endpoints answer an unknown request exactly like an unknown
 * route: the Stripe webhook only exists for POST, and /api/preview only for GET with the right key.
 *
 * While LEARN_PUBLIC is not exactly "true": badge pages pass once LEARN_LAUNCHED is "true", the
 * email-link callbacks pass, and everything else needs a valid preview cookie (admins always hold
 * one, since it is how they reach sign-in). Missing PREVIEW_KEY or BETTER_AUTH_SECRET fails closed.
 */
export function gateDecision(request: GateRequest, env: GateEnv): GateDecision {
  const path = normalise(request.pathname);
  const method = request.method.toUpperCase();

  if (path === '/api/stripe/webhook') return method === 'POST' ? 'pass' : 'not-found';
  if (path === '/api/preview') {
    return method === 'GET' && previewKeyMatches(request.previewKeyParam, env.PREVIEW_KEY) ? 'pass' : 'not-found';
  }

  if (env.LEARN_PUBLIC === 'true') return 'pass';
  if (under(path, '/badges') && env.LEARN_LAUNCHED === 'true') return 'pass';
  if (isEmailLinkCallback(method, path)) return 'pass';
  try {
    return isPreviewCookieValid(request.previewCookie, env.PREVIEW_KEY, env.BETTER_AUTH_SECRET) ? 'pass' : 'not-found';
  } catch {
    return 'not-found';
  }
}

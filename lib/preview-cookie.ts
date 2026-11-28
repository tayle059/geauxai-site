import { createHmac, timingSafeEqual } from 'node:crypto';

// Pure helpers shared by the page guards (lib/visibility.ts) and the request proxy (proxy.ts), so
// the two can never disagree about what a valid preview cookie is. No environment access and no
// app imports here: callers pass the values in.

/** Name of the http-only cookie that lets a holder of the preview key reach the sign-in pages. */
export const PREVIEW_COOKIE = 'geaux_preview';

/** Constant-time string comparison (equal-length buffers, as timingSafeEqual requires). */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** The preview cookie's value: HMAC-SHA256 of the preview key, keyed with the auth secret, in hex. */
export function previewCookieFor(previewKey: string, secret: string): string {
  if (!previewKey || !secret) throw new Error('preview cookie needs PREVIEW_KEY and BETTER_AUTH_SECRET');
  return createHmac('sha256', secret).update(previewKey).digest('hex');
}

/** True when `cookie` is the preview cookie for this key and secret. False (never a throw) when either is unset. */
export function isPreviewCookieValid(cookie: string | null | undefined, previewKey: string | undefined, secret: string | undefined): boolean {
  if (!cookie || !previewKey || !secret) return false;
  return safeEqual(cookie, previewCookieFor(previewKey, secret));
}

/** True when `given` is exactly `expected`. Compared in constant time via equal-length digests. */
export function previewKeyMatches(given: string | null | undefined, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const digest = (value: string) => createHmac('sha256', 'preview-key-compare').update(value).digest('hex');
  return safeEqual(digest(given), digest(expected));
}

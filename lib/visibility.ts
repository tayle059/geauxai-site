import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { getViewer, isLearnPublic, type Viewer } from '@/lib/access';

/** Name of the http-only cookie that lets a holder of the preview key reach the sign-in pages. */
export const PREVIEW_COOKIE = 'geaux_preview';

/** 30 days, in seconds. */
export const PREVIEW_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/** Constant-time string comparison (equal-length buffers, as timingSafeEqual requires). */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Who may see the academy itself: everyone once public, otherwise only a verified admin. */
export function canSeeAcademy(viewer: Viewer | null): boolean {
  try {
    return isLearnPublic() || viewer?.isAdmin === true;
  } catch (error) {
    return failClosed('canSeeAcademy', error);
  }
}

/**
 * Who may see the sign-in, sign-up and reset pages (and the auth API behind them): anyone who
 * can see the academy, plus visitors holding a valid preview cookie.
 */
export function canSeeAuthPages(viewer: Viewer | null, previewCookie?: string): boolean {
  if (canSeeAcademy(viewer)) return true;
  if (!previewCookie) return false;
  try {
    return safeEqual(previewCookie, previewCookieValue());
  } catch (error) {
    return failClosed('canSeeAuthPages', error);
  }
}

/**
 * A hidden area must never reveal itself through an error page: when the environment or the
 * session store cannot be read, the answer is "not visible". Logs the error (never a secret).
 */
export function failClosed(where: string, error: unknown): false {
  console.error(`[academy gate] ${where} failed closed:`, error instanceof Error ? error.message : 'unknown error');
  return false;
}

/** The current viewer, or null when signed out or when the session cannot be read (fails closed). */
export async function getViewerOrNull(): Promise<Viewer | null> {
  try {
    return await getViewer();
  } catch (error) {
    failClosed('getViewer', error);
    return null;
  }
}

/** The preview cookie's value: HMAC-SHA256 of PREVIEW_KEY, keyed with BETTER_AUTH_SECRET, in hex. */
export function previewCookieValue(): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET).update(env.PREVIEW_KEY).digest('hex');
}

/** True when `key` is exactly PREVIEW_KEY. Compared in constant time via equal-length digests. */
export function isPreviewKeyValid(key: string | null | undefined): boolean {
  if (!key) return false;
  try {
    const digest = (value: string) => createHmac('sha256', 'preview-key-compare').update(value).digest('hex');
    return safeEqual(digest(key), digest(env.PREVIEW_KEY));
  } catch (error) {
    return failClosed('isPreviewKeyValid', error);
  }
}

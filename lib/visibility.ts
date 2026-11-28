import { cache } from 'react';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { env } from '@/lib/env';
import { getViewer, isLearnLaunched, isLearnPublic, type Viewer } from '@/lib/access';
import { PREVIEW_COOKIE, previewCookieFor, previewKeyMatches, safeEqual } from '@/lib/preview-cookie';

export { PREVIEW_COOKIE };

/** 30 days, in seconds. */
export const PREVIEW_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/** Who may see the academy itself: everyone once public, otherwise only a verified admin. */
export function canSeeAcademy(viewer: Viewer | null): boolean {
  try {
    return isLearnPublic() || viewer?.isAdmin === true;
  } catch (error) {
    return failClosed('canSeeAcademy', error);
  }
}

/**
 * Who may see a badge's verification page and share image: everyone once the academy is public or has
 * ever launched (LEARN_LAUNCHED), otherwise only a verified admin. Badges are the one academy surface
 * that must keep working if LEARN_PUBLIC is switched off after launch.
 */
export function canSeeBadges(viewer: Viewer | null): boolean {
  return badgesOpenToAll() || (viewer?.isAdmin === true && canSeeAcademy(viewer));
}

/** True when badge pages are open to everyone, with no session needed. Fails closed. */
function badgesOpenToAll(): boolean {
  try {
    return isLearnPublic() || isLearnLaunched();
  } catch (error) {
    return failClosed('canSeeBadges', error);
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

/** The same failure is logged at most once per minute per process, so a missing variable can't flood the log. */
const FAIL_LOG_INTERVAL_MS = 60_000;
const lastFailLog = new Map<string, number>();

/**
 * A loggable description of a gate failure. Drizzle wraps a database error in one whose message
 * repeats the query and its parameters (emails, ids), so the underlying cause is used instead, as
 * the webhook does, and anything from "params:" on is dropped in any case.
 */
export function gateErrorMessage(error: unknown): string {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  if (!(cause instanceof Error)) return 'unknown error';
  const text = cause.message.split(/\bparams:/i)[0].replace(/\s+/g, ' ').trim();
  return (text || cause.name || 'unknown error').slice(0, 200);
}

/**
 * A hidden area must never reveal itself through an error page: when the environment or the
 * session store cannot be read, the answer is "not visible". Logs a sanitised message (never a
 * secret, a query parameter or an email), at most once a minute for the same failure.
 */
export function failClosed(where: string, error: unknown): false {
  const message = gateErrorMessage(error);
  const now = Date.now();
  const last = lastFailLog.get(message);
  if (last === undefined || now - last >= FAIL_LOG_INTERVAL_MS || now < last) {
    if (lastFailLog.size >= 100) lastFailLog.clear();
    lastFailLog.set(message, now);
    console.error(`[academy gate] ${where} failed closed: ${message}`);
  }
  return false;
}

/** Forgets which failures were logged recently (tests only). */
export function resetFailClosedLog(): void {
  lastFailLog.clear();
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

/**
 * The preview cookie's value: HMAC-SHA256 of PREVIEW_KEY, keyed with BETTER_AUTH_SECRET, in hex. The
 * same helper backs proxy.ts, so the request gate and the page guards always agree.
 */
export function previewCookieValue(): string {
  return previewCookieFor(env.PREVIEW_KEY, env.BETTER_AUTH_SECRET);
}

/** True when `key` is exactly PREVIEW_KEY. Compared in constant time via equal-length digests. */
export function isPreviewKeyValid(key: string | null | undefined): boolean {
  if (!key) return false;
  try {
    return previewKeyMatches(key, env.PREVIEW_KEY);
  } catch (error) {
    return failClosed('isPreviewKeyValid', error);
  }
}

/**
 * Page-level guard for everything under app/(academy). Layout gates alone are not enough: a
 * forged RSC request can make Next render only the page segment and skip its layouts, so every
 * page.tsx calls this first. Returns the viewer (null when signed out). Calls notFound() (the
 * site's normal 404) when the visitor may not see the academy; that call sits outside any
 * try/catch on purpose, since notFound() works by throwing.
 */
export const requireAcademy = cache(async (): Promise<Viewer | null> => {
  const viewer = await getViewerOrNull();
  const allowed = canSeeAcademy(viewer);
  if (!allowed) notFound();
  return viewer;
});

/**
 * Page-level guard for app/(academy-badges): the badge verification page is public once the academy
 * is public or has launched, otherwise admins only. Anyone else gets the site's normal 404. When badges
 * are open to all, no session is read at all.
 */
export const requireBadgeVisibility = cache(async (): Promise<void> => {
  if (badgesOpenToAll()) return;
  const viewer = await getViewerOrNull();
  const allowed = canSeeBadges(viewer);
  if (!allowed) notFound();
});

/** Page-level guard for app/(academy-auth): admins, everyone once public, or a valid preview cookie. */
export const requireAuthPages = cache(async (): Promise<Viewer | null> => {
  const preview = (await cookies()).get(PREVIEW_COOKIE)?.value;
  const viewer = await getViewerOrNull();
  const allowed = canSeeAuthPages(viewer, preview);
  if (!allowed) notFound();
  return viewer;
});

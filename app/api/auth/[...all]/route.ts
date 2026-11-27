import { cookies } from 'next/headers';
import { getAuth } from '@/lib/auth';
import { canSeeAuthPages, failClosed, getViewerOrNull, PREVIEW_COOKIE } from '@/lib/visibility';

// Resolved per request (not at import) so `next build` needs no environment.
const notFound = () => new Response(null, { status: 404 });

/**
 * Email-link callbacks stay reachable while the academy is hidden: the one-time token in the
 * link is the guard. Everything else is gated, because even a refused sign-up reveals which
 * emails are admins.
 */
function isEmailLinkCallback(request: Request): boolean {
  if (request.method !== 'GET') return false;
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  return path === '/api/auth/verify-email' || path.startsWith('/api/auth/reset-password/');
}

async function allowed(request: Request): Promise<boolean> {
  if (isEmailLinkCallback(request)) return true;
  const preview = (await cookies()).get(PREVIEW_COOKIE)?.value;
  // The preview cookie is checked before the session so a visitor with it never needs the database.
  if (canSeeAuthPages(null, preview)) return true;
  return canSeeAuthPages(await getViewerOrNull(), preview); // an unreadable session means "not an admin"
}

async function handler(request: Request): Promise<Response> {
  try {
    if (!(await allowed(request))) return notFound();
    return await getAuth().handler(request);
  } catch (error) {
    // Fail closed: a broken environment must not turn the hidden auth surface into a 500.
    failClosed('auth handler', error);
    return notFound();
  }
}

export { handler as GET, handler as POST };

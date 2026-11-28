import { NextResponse, type NextRequest } from 'next/server';
import { gateDecision } from '@/lib/hidden-gate';
import { PREVIEW_COOKIE } from '@/lib/preview-cookie';

/**
 * Hidden-until-launch gate (Next 16's proxy, formerly middleware). A request the gate refuses is
 * rewritten to a path that does not exist, so the visitor gets exactly the 404 that /nope gets:
 * nothing from the academy's layouts, styles or route handlers is involved. Reads process.env
 * directly and imports nothing from lib/auth, lib/db, lib/access, lib/env or lib/visibility.
 */
export function proxy(request: NextRequest): NextResponse {
  const decision = gateDecision(
    {
      method: request.method,
      pathname: request.nextUrl.pathname,
      previewKeyParam: request.nextUrl.searchParams.get('key'),
      previewCookie: request.cookies.get(PREVIEW_COOKIE)?.value,
    },
    {
      LEARN_PUBLIC: process.env.LEARN_PUBLIC,
      LEARN_LAUNCHED: process.env.LEARN_LAUNCHED,
      PREVIEW_KEY: process.env.PREVIEW_KEY,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    },
  );
  if (decision === 'pass') return NextResponse.next();
  return NextResponse.rewrite(new URL('/__not-found', request.url));
}

export const config = {
  matcher: [
    '/learn/:path*',
    '/account/:path*',
    '/badges/:path*',
    '/terms',
    '/api/auth/:path*',
    '/api/preview',
    '/api/stripe/webhook',
  ],
};

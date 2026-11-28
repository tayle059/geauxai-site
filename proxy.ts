import { NextResponse, type NextRequest } from 'next/server';
import { GATE_HEADER, gateDecision } from '@/lib/hidden-gate';
import { PREVIEW_COOKIE } from '@/lib/preview-cookie';

/**
 * Hidden-until-launch gate (Next 16's proxy, formerly middleware). Reads process.env directly and
 * imports nothing from lib/auth, lib/db, lib/access, lib/env or lib/visibility.
 *
 * A refused request is not rewritten here: a proxy rewrite would add an x-middleware-rewrite header to
 * the response and so tell a visitor this path is special. Instead the proxy only marks the request
 * (GATE_HEADER: closed, a request header the visitor never sees) and lets it continue; next.config.mjs
 * then rewrites marked requests to a path no route matches. That is a plain config rewrite, so the
 * visitor gets exactly the response /nope gets: nothing from the academy's layouts, styles or route
 * handlers is involved.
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
  const marked = request.headers.get(GATE_HEADER) === 'closed';
  if (decision === 'pass' && !marked) return NextResponse.next();

  // Pass: drop a mark the visitor sent themselves. Refuse: set it.
  const headers = new Headers(request.headers);
  if (decision === 'pass') headers.delete(GATE_HEADER);
  else headers.set(GATE_HEADER, 'closed');
  return NextResponse.next({ request: { headers } });
}

// Every path except the files the 404 page needs. Must stay a literal: Next reads it at build time.
// lib/hidden-gate.ts (PROXY_MATCHER) holds the same pattern, and a test keeps the two equal.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|apple-icon.png|logo-mark.svg).*)'],
};

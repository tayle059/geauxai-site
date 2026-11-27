import { failClosed, isPreviewKeyValid, previewCookieValue, PREVIEW_COOKIE, PREVIEW_COOKIE_MAX_AGE } from '@/lib/visibility';

// Reads the request and the environment, so it can never be prerendered at build time.
export const dynamic = 'force-dynamic';

const notFound = () => new Response(null, { status: 404 });

/** Hands the owner the preview cookie that opens the sign-in pages while the academy is hidden. */
export function GET(request: Request) {
  const key = new URL(request.url).searchParams.get('key');
  if (!isPreviewKeyValid(key)) return notFound();
  let value: string;
  try {
    value = previewCookieValue();
  } catch (error) {
    failClosed('preview route', error);
    return notFound();
  }

  // Relative Location keeps the redirect on whatever host the browser used (behind a proxy too).
  const cookie = [
    `${PREVIEW_COOKIE}=${value}`,
    'Path=/',
    `Max-Age=${PREVIEW_COOKIE_MAX_AGE}`,
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
  ].join('; ');
  return new Response(null, {
    status: 303,
    headers: { Location: '/account/sign-in', 'Set-Cookie': cookie, 'Cache-Control': 'no-store' },
  });
}

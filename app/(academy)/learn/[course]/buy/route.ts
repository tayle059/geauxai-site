import { getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import { startCheckout } from '@/lib/learn/orders';
import { canSeeAcademy, failClosed, getViewerOrNull } from '@/lib/visibility';

// Route handlers are not wrapped by the (academy) layout (ruling R2): this one gates itself.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const notFound = () => new Response(null, { status: 404 });

/** 303 so the browser follows with a GET. Relative locations stay on the host the browser used. */
const seeOther = (location: string) =>
  new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } });

/**
 * "Buy course" form post. Hidden academy, unknown course, or a draft for a non-admin: the site's
 * normal 404. Signed out or unverified: sign in first. Already has access: straight to the course,
 * without touching Stripe. Otherwise: off to Stripe Checkout. An error in the gate or access checks
 * fails closed as a 404; once those passed, a Stripe error sends the buyer back to the course page
 * with a notice instead.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ course: string }> }): Promise<Response> {
  try {
    const viewer = await getViewerOrNull();
    if (!canSeeAcademy(viewer)) return notFound();
    const { course: slug } = await params;
    const course = getCourse(slug);
    if (!course || (course.draft && !viewer?.isAdmin)) return notFound();

    const coursePath = `/learn/${course.slug}`;
    if (!viewer || !viewer.emailVerified) return seeOther(`/account/sign-in?next=${coursePath}`);
    if (await hasAccess(viewer, course.slug)) return seeOther(coursePath);

    let checkoutUrl: string;
    try {
      checkoutUrl = await startCheckout(viewer, course);
    } catch (error) {
      // The visitor may see the course, so a 404 would mislead. Log the cause (Stripe SDK error
      // messages never include the API key) and let the course page explain.
      console.error(`[buy] checkout for ${course.slug} failed:`, error instanceof Error ? error.message : 'unknown error');
      return seeOther(`${coursePath}?checkout=unavailable`);
    }
    return seeOther(checkoutUrl);
  } catch (error) {
    failClosed('buy route', error);
    return notFound();
  }
}

/** Only POST means anything here. */
function refuse(): Response {
  return notFound();
}

export { refuse as GET, refuse as HEAD, refuse as PUT, refuse as PATCH, refuse as DELETE, refuse as OPTIONS };

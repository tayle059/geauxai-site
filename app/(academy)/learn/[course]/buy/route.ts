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
 * without touching Stripe. Otherwise: off to Stripe Checkout. Any error fails closed as a 404.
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
    return seeOther(await startCheckout(viewer, course));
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

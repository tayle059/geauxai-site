import fs from 'node:fs';
import { Readable } from 'node:stream';
import { getCourse } from '@/lib/learn/catalog';
import { hasAccess } from '@/lib/learn/enrollment';
import { findCourseVideo, parseRange } from '@/lib/learn/video';
import { canSeeAcademy, failClosed, getViewerOrNull } from '@/lib/visibility';

// Route handlers are not wrapped by the (academy) layout (ruling R2): this one gates itself.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const notFound = () => new Response(null, { status: 404 });

type Params = { params: Promise<{ course: string; file: string }> };

/**
 * A module video, for students who can open the course (and admins). Everyone else, an unknown course
 * or video, and a draft for a non-admin get the normal 404. Supports Range requests, so the player can
 * skip ahead without downloading the whole file.
 */
async function serve(request: Request, { params }: Params, withBody: boolean): Promise<Response> {
  try {
    const viewer = await getViewerOrNull();
    if (!viewer || !canSeeAcademy(viewer)) return notFound();
    const { course: slug, file } = await params;
    const course = getCourse(slug);
    if (!course || (course.draft && !viewer.isAdmin)) return notFound();
    if (!(await hasAccess(viewer, course.slug))) return notFound();
    const filePath = findCourseVideo(course, decodeURIComponent(file));
    if (!filePath) return notFound();

    const size = fs.statSync(filePath).size;
    const headers: Record<string, string> = {
      'Content-Type': 'video/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Disposition': 'inline',
      // Only this student's browser may keep a copy, and only briefly.
      'Cache-Control': 'private, max-age=3600',
    };
    const range = parseRange(request.headers.get('range'), size);
    if (range === 'invalid') {
      return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } });
    }
    const { start, end } = range ?? { start: 0, end: size - 1 };
    headers['Content-Length'] = String(end - start + 1);
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
    const body = withBody ? (Readable.toWeb(fs.createReadStream(filePath, { start, end })) as ReadableStream) : null;
    return new Response(body, { status: range ? 206 : 200, headers });
  } catch (error) {
    failClosed('video route', error);
    return notFound();
  }
}

export function GET(request: Request, ctx: Params): Promise<Response> {
  return serve(request, ctx, true);
}

export function HEAD(request: Request, ctx: Params): Promise<Response> {
  return serve(request, ctx, false);
}

/** Only GET and HEAD mean anything here. */
function refuse(): Response {
  return notFound();
}

export { refuse as POST, refuse as PUT, refuse as PATCH, refuse as DELETE, refuse as OPTIONS };

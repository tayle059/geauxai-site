import 'server-only';
import { and, eq } from 'drizzle-orm';
import type { Viewer } from '@/lib/access';
import { getDb } from '@/lib/db/client';
import { enrollments } from '@/lib/db/schema';

/** True when the viewer is an admin or holds an active enrollment in the course. */
export async function hasAccess(viewer: Viewer, courseSlug: string): Promise<boolean> {
  if (viewer.isAdmin) return true;
  const rows = await getDb()
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.userId, viewer.id), eq(enrollments.courseSlug, courseSlug), eq(enrollments.status, 'active')))
    .limit(1);
  return rows.length > 0;
}

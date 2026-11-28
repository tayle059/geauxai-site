import type { Metadata } from 'next';
import type { Course } from './types';

// Search metadata for the two academy pages the public sitemap lists: the catalog and each course
// page. Everything else in the academy (lessons, exam, account, admin, auth pages, badges, drafts)
// keeps the noindex its group layout sets.

const NOINDEX = { index: false, follow: false } as const;
const INDEX = { index: true, follow: true } as const;

export const CATALOG_TITLE = 'Courses | Geaux AI Academy';
export const CATALOG_DESCRIPTION =
  'Short, practical AI courses for small business owners, with hands-on activities in every lesson. Built in Northeast Louisiana by Geaux AI.';

/**
 * True only when LEARN_PUBLIC is exactly "true". Read directly (like the sitemap does), so metadata
 * matches what the sitemap lists.
 */
export const academyIsPublic = (): boolean => process.env.LEARN_PUBLIC === 'true';

/** The catalog: indexable with a real title and description once public; noindex while hidden. */
export function catalogMetadata(isPublic: boolean): Metadata {
  if (!isPublic) return { title: 'Geaux AI Academy', robots: NOINDEX };
  return {
    title: { absolute: CATALOG_TITLE },
    description: CATALOG_DESCRIPTION,
    alternates: { canonical: '/learn' },
    robots: INDEX,
  };
}

/** A course page: indexable once public, unless it is a draft. Unknown courses and drafts stay noindex. */
export function courseMetadata(course: Course | undefined, isPublic: boolean): Metadata {
  if (!course) return { robots: NOINDEX };
  if (!isPublic || course.draft) return { title: { absolute: `${course.title} | Geaux AI Academy` }, robots: NOINDEX };
  return {
    title: { absolute: `${course.title} | Geaux AI Academy` },
    description: course.summary,
    alternates: { canonical: `/learn/${course.slug}` },
    robots: INDEX,
  };
}

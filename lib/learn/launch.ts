import type { MetadataRoute } from 'next';
import { ACADEMY } from '@/lib/academy';
import { getCourses } from '@/lib/learn/catalog';

/**
 * Sitemap entries for the academy. Empty unless LEARN_PUBLIC is exactly "true", and empty on any
 * error (fail closed). Reads the variable directly: isLearnPublic()/getEnv() validate the whole
 * environment and would throw during a no-env build, and the public sitemap must never depend on it.
 * Drafts are never listed; /terms, /account and /badges are deliberately left out.
 */
export function academySitemapEntries(): MetadataRoute.Sitemap {
  if (process.env.LEARN_PUBLIC !== 'true') return [];
  try {
    const entries = [{ slug: '' }, ...getCourses({ includeDrafts: false })];
    return entries.map(({ slug }) => ({
      url: `${ACADEMY.url}/learn${slug ? `/${slug}` : ''}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }));
  } catch {
    return [];
  }
}

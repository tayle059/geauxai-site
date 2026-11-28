import type { MetadataRoute } from 'next';
import { academySitemapEntries } from '@/lib/learn/launch';

export const dynamic = 'force-dynamic';

// The catalog and each published course, once the academy is public. Empty while hidden.
export default function sitemap(): MetadataRoute.Sitemap {
  return academySitemapEntries();
}

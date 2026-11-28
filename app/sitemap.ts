import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { getPosts } from '@/lib/data';
import { academySitemapEntries } from '@/lib/learn/launch';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = ['', '/services', '/examples', '/insights', '/about', '/contact', '/privacy'].map((p) => ({
    url: `${SITE.url}${p}`,
    changeFrequency: 'monthly',
    priority: p === '' ? 1 : 0.8,
  }));
  try {
    const { posts } = await getPosts(1, 100);
    return [...pages, ...posts.map((post) => ({ url: `${SITE.url}/insights/${post.slug}`, lastModified: post.date, changeFrequency: 'yearly' as const, priority: 0.6 })), ...academySitemapEntries()];
  } catch {
    return [...pages, ...academySitemapEntries()];
  }
}

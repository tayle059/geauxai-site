import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/cms/wp-admin/', '/cms/wp-json/'] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}

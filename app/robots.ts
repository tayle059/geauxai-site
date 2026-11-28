import type { MetadataRoute } from 'next';
import { ACADEMY } from '@/lib/academy';

// While the academy is hidden the gate answers this path with the normal 404, like every other path.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/account', '/api/'] },
    sitemap: `${ACADEMY.url}/sitemap.xml`,
  };
}

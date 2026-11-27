import createMDX from '@next/mdx';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // There are no set prices any more; old links land on the free consultation.
  async redirects() {
    return [
      { source: '/pricing', destination: '/contact', permanent: true },
      // www.geauxai.tech serves the same pages; send it to the main address so Google sees one site.
      { source: '/:path*', has: [{ type: 'host', value: 'www.geauxai.tech' }], destination: 'https://geauxai.tech/:path*', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

// Lessons are MDX modules imported by the course registry, not pages, so pageExtensions stays as it is.
const withMDX = createMDX({});

export default withMDX(nextConfig);

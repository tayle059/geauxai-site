import createMDX from '@next/mdx';

// The hidden-until-launch gate. proxy.ts marks a request it refuses with this request header; the
// rewrite below sends marked requests on the gated paths to a path no route matches, so the visitor
// gets exactly the 404 an unknown path gets. A config rewrite, unlike a proxy rewrite, adds no header
// to the response. Keep in step with lib/hidden-gate.ts (GATE_HEADER, NOT_FOUND_PATH) and the proxy
// matcher; lib/hidden-gate.test.ts checks all three.
const GATE_HEADER = 'x-geaux-gate';
const NOT_FOUND_PATH = '/__not-found';
const GATED_PATHS = [
  '/learn/:path*',
  '/account/:path*',
  '/badges/:path*',
  '/terms',
  '/api/auth/:path*',
  '/api/preview',
  '/api/stripe/webhook',
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  async rewrites() {
    return {
      beforeFiles: GATED_PATHS.map((source) => ({
        source,
        has: [{ type: 'header', key: GATE_HEADER, value: 'closed' }],
        destination: NOT_FOUND_PATH,
      })),
    };
  },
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

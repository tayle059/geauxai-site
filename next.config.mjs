import createMDX from '@next/mdx';

// The hidden-until-launch gate. proxy.ts marks a request it refuses with this request header; the
// rewrite below sends marked requests on the gated paths to a path no route matches, so the visitor
// gets exactly the 404 an unknown path gets. A config rewrite, unlike a proxy rewrite, adds no header
// to the response. Keep in step with lib/hidden-gate.ts (GATE_HEADER, NOT_FOUND_PATH) and the proxy
// matcher; lib/hidden-gate.test.ts checks all three.
const GATE_HEADER = 'x-geaux-gate';
const NOT_FOUND_PATH = '/__not-found';
// The academy has its own domain, so marked requests on any path go to the 404. A catch-all also means
// no other spelling of a path (for example a percent-encoded one) can slip past the rewrite.
const REWRITE_SOURCE = '/:path*';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // Module videos are read from private-videos/ at run time; copy them into the standalone build so the
  // video route finds them wherever the server starts.
  outputFileTracingIncludes: {
    '/learn/[course]/video/[file]': ['./private-videos/**/*'],
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: REWRITE_SOURCE,
          has: [{ type: 'header', key: GATE_HEADER, value: 'closed' }],
          destination: NOT_FOUND_PATH,
        },
      ],
    };
  },
  async redirects() {
    return [
      // www serves the same pages; send it to the main address so Google sees one site.
      { source: '/:path*', has: [{ type: 'host', value: 'www.geauxaiacademy.com' }], destination: 'https://geauxaiacademy.com/:path*', permanent: true },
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

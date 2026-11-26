/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: true,
  reactStrictMode: true,
  // There are no set prices any more; old links land on the free consultation.
  async redirects() {
    return [{ source: '/pricing', destination: '/contact', permanent: true }];
  },
};

export default nextConfig;

import type {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/**
 * Where the API lives, for the server-side proxy below.
 *
 * BACKEND_INTERNAL_URL is used when the API is reachable by service name
 * (Docker Compose); otherwise the public URL is used.
 */
const backendUrl = (
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: process.env.VERCEL ? undefined : 'standalone',
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
  /**
   * The browser talks to the API through this site, not straight to the API.
   *
   * Two problems go away with one change:
   *
   *   1. CORS. A cross-origin request to another domain needs that domain to
   *      send "Access-Control-Allow-Origin" for this site. If it does not —
   *      one wrong environment variable and it does not — the browser throws
   *      the response away and the sign-in form says it cannot reach the
   *      server, although the API is running fine. Same-origin requests have
   *      no such rule.
   *
   *   2. The session cookie. Written by the API, it belongs to the API's host.
   *      When the API is on a different site (a *.vercel.app address), the
   *      browser treats it as a third-party cookie and is allowed to drop it,
   *      which signs the person out again on the next request. Through this
   *      proxy the cookie is written on this site's own domain, where it is
   *      always sent back.
   */
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/admin.',
        destination: '/admin',
        permanent: true,
      },
      {
        source: '/universities.',
        destination: '/universities',
        permanent: true,
      },
      {
        source: '/scholarships.',
        destination: '/scholarships',
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);

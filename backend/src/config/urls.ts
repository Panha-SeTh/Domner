import type { Request } from 'express';

/**
 * Where the frontend and the API live.
 *
 * The production values come from the environment:
 *
 *   FRONTEND_URL  the site the browser visits. Google sign-in redirects back
 *                 to it, the emails link to it, and the CORS allowlist is
 *                 built from it.
 *   API_URL       the public address of this API. The links in emails (magic
 *                 links, password resets) point at it, because the address the
 *                 request arrived on is not always the address the recipient
 *                 can reach.
 *
 * Every one of those used to be a hardcoded fallback in two or three places,
 * and the fallbacks disagreed with each other: one assumed "domner.app", the
 * next assumed "api.domner.app". A production deployment that was still
 * configured with the local defaults therefore kept working — but sent people
 * to the wrong place, which is how Google sign-in ended up redirecting to a
 * preview domain. `checkDeploymentUrls()` says so out loud instead.
 */

const stripTrailingSlash = (value: string): string => value.replace(/\/+$/, '');

const isProduction = () =>
  process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

/**
 * The site people visit, and the origins the API answers for.
 *
 * The defaults are the production addresses, so a deployment that has not
 * configured anything still behaves correctly: the CORS allowlist covers the
 * real site, Google sign-in sends people back to the real site, and the links
 * in emails point at the real site. FRONTEND_URL and ALLOWED_ORIGINS override
 * them — set them when the site is served from somewhere else, or when a
 * preview deployment needs its own origin.
 */
export const PRODUCTION_FRONTEND_URL = 'https://www.domner.app';

export const PRODUCTION_ORIGINS = [
  'https://www.domner.app',
  'https://domner.app',
];

export const FRONTEND_URL = stripTrailingSlash(
  process.env.FRONTEND_URL ||
    (isProduction() ? PRODUCTION_FRONTEND_URL : 'http://localhost:3000')
);

export const API_URL = stripTrailingSlash(process.env.API_URL || '');

/**
 * The public address of the API, for links that are sent to a browser.
 *
 * API_URL wins. Without it the request's own host is used, which is right in
 * development and wrong behind a proxy or on a preview deployment.
 */
export const apiBaseUrl = (req?: Request): string => {
  if (API_URL) return API_URL;

  const port = process.env.PORT || '5000';
  if (!req) return `http://localhost:${port}`;

  const host = req.get('host') || `localhost:${port}`;
  return `${req.protocol}://${host}`;
};

/**
 * A link into the frontend, e.g. frontendLink('/auth/verify').
 */
export const frontendLink = (path: string): string => `${FRONTEND_URL}${path}`;

/**
 * A link into the API, e.g. apiLink(req, '/auth/magic-verify/<token>').
 */
export const apiLink = (req: Request, path: string): string => `${apiBaseUrl(req)}${path}`;

/**
 * The origins the API answers for.
 *
 * The production origins are always allowed: the site's own domain is not a
 * secret and not a wildcard, and a deployment that has not configured anything
 * must still be able to talk to its own site. Without them the browser
 * discards every response and the sign-in form reports a network error, even
 * though the API is running perfectly.
 */
export const allowedOrigins = Array.from(new Set([
  'http://localhost:3000',
  ...PRODUCTION_ORIGINS,
  FRONTEND_URL,
  FRONTEND_URL.includes('://www.')
    ? FRONTEND_URL.replace('://www.', '://')
    : FRONTEND_URL.replace('://', '://www.'),
  ...(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
].filter(Boolean)));

/**
 * Whether the API may be called from this browser origin.
 *
 * Preview deployments on *.vercel.app are allowed in production, because that
 * is where the review and test deployments live.
 */
export const isAllowedOrigin = (origin: string): boolean =>
  allowedOrigins.includes(origin) || (isProduction() && origin.endsWith('.vercel.app'));

/**
 * Says out loud what the deployment is actually configured to do.
 *
 * Only in production — the local defaults are correct in development — and
 * only about the things that fail silently: a preview domain in FRONTEND_URL,
 * a missing API_URL, a session cookie that browsers may drop.
 */
export const checkDeploymentUrls = (): void => {
  if (!isProduction()) return;

  if (FRONTEND_URL.includes('localhost')) {
    console.warn(
      `⚠️  [Config] FRONTEND_URL is "${FRONTEND_URL}" — a local address in production. ` +
      'Google sign-in and every link in an email will send people to localhost.'
    );
  } else if (FRONTEND_URL.includes('vercel.app')) {
    console.warn(
      `⚠️  [Config] FRONTEND_URL is "${FRONTEND_URL}" — a preview deployment. ` +
      'Set it to the domain people actually visit, or sign-in will land on the preview.'
    );
  }

  if (!API_URL) {
    console.warn(
      '⚠️  [Config] API_URL is not set. Links in emails are built from the request host, ' +
      'which is not always reachable from a browser. Set API_URL to the public address of this API.'
    );
  }

  if (!process.env.COOKIE_DOMAIN && FRONTEND_URL.includes('domner.app')) {
    console.warn(
      '⚠️  [Config] COOKIE_DOMAIN is not set. The session cookie stays bound to this host, ' +
      'which makes it a third-party cookie the browser may drop. ' +
      'Once the API runs on api.domner.app, set COOKIE_DOMAIN=.domner.app.'
    );
  }

  const callback = process.env.GOOGLE_CALLBACK_URL || '';
  if (callback && (callback.includes('localhost') || callback.includes('vercel.app'))) {
    console.warn(
      `⚠️  [Config] GOOGLE_CALLBACK_URL is "${callback}". It must be the address this API is ` +
      'reached on, and it must be listed in the Google Cloud Console under Authorized redirect URIs.'
    );
  }
};

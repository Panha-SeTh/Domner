/**
 * Turning a pasted link into a stable cache key.
 *
 * Two students sharing the same scholarship almost never paste the same string:
 * one copies it from a Facebook post carrying `?fbclid=...`, the other from a
 * newsletter carrying `?utm_source=...`, a third types the bare domain. All
 * three are the same page, and scraping it three times spends three times the
 * Gemini quota for one answer.
 *
 * So a URL is normalised first and hashed second, and the hash — not the raw
 * string — is what the cache is keyed on.
 */
import { createHash } from 'node:crypto';

/**
 * Query parameters that identify *who clicked*, never *what page this is*.
 *
 * Deliberately conservative. `ref`, `source` and `si` are left alone even
 * though they are often tracking too: on some sites they select real content,
 * and stripping one would make us scrape a different page than the student saw
 * — a far worse failure than a duplicate cache entry.
 */
const TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'gbraid', 'wbraid', 'dclid', 'msclkid', 'yclid', 'twclid',
  'igshid', 'igsh', 'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'vero_id',
  'ref_src', 'ref_url', 'mkt_tok', 'trk', 'trkCampaign', '_openstat'
]);

/** `utm_source`, `utm_campaign`, … — the whole family goes. */
const TRACKING_PREFIXES = ['utm_', 'pk_', 'piwik_', 'matomo_'];

const isTracking = (key: string): boolean => {
  const lower = key.toLowerCase();
  return TRACKING_PARAMS.has(lower) || TRACKING_PREFIXES.some(p => lower.startsWith(p));
};

/** True when the string already carries a scheme, e.g. "https://" or "ftp://". */
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * A scheme written WITHOUT slashes — `mailto:`, `javascript:`, `data:`.
 *
 * These have to be caught separately or they are mistaken for bare domains and
 * given an https prefix, and the result parses: `https://mailto:someone@x.com`
 * is a valid URL whose host is `x.com` and whose *password* is "someone". We
 * would then go and fetch x.com and report on a page the student never saw.
 *
 * The `(?!\d)` is what keeps `example.com:8080/apply` out of this: a colon
 * followed by digits is a port on a bare domain, not a scheme.
 */
const HAS_SCHEMELESS_PREFIX = /^[a-z][a-z0-9+.-]*:(?!\d)/i;

export interface UrlIdentity {
  /** What we will actually fetch, and what the cache is keyed on. */
  normalized: string;
  /** SHA-256 of `normalized`, hex. The cache key. */
  hash: string;
  /** Host without a leading `www.`, lowercased. */
  hostname: string;
  /** True when the student omitted the scheme and we assumed https. */
  schemeAssumed: boolean;
  /** Tracking parameters actually stripped. Empty when there were none. */
  strippedParams: string[];
}

/**
 * Normalises a pasted link, or returns null when it is not a usable web address.
 *
 * Null covers both "this is not a URL at all" and "this is a URL but not one we
 * fetch" (mailto:, javascript:, file:). Callers treat null as a finding to show
 * the student, never as an error to throw.
 */
export const identifyUrl = (raw: string): UrlIdentity | null => {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;

  // Students paste bare domains constantly ("cadt.edu.kh/scholarship"), which
  // `new URL()` rejects outright. Assume https rather than write the link off —
  // but only when there is no scheme at all, not merely no "//".
  const schemeAssumed = !HAS_SCHEME.test(trimmed);
  if (schemeAssumed && HAS_SCHEMELESS_PREFIX.test(trimmed)) return null;
  const candidate = schemeAssumed ? `https://${trimmed}` : trimmed;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname) return null;

  // A hostname with no dot is either localhost or a typo; neither is a page a
  // student found on the internet. (Bracketed IPv6 literals keep their form.)
  if (!url.hostname.includes('.') && !url.hostname.includes(':')) return null;

  url.hash = '';
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  url.protocol = url.protocol.toLowerCase();

  const strippedParams: string[] = [];
  for (const key of [...url.searchParams.keys()]) {
    if (isTracking(key)) {
      strippedParams.push(key);
      url.searchParams.delete(key);
    }
  }
  // Sorted so `?a=1&b=2` and `?b=2&a=1` land on one cache entry.
  url.searchParams.sort();

  // A trailing slash on a directory path is cosmetic; on the root it is the
  // canonical form, so `https://x.com/` stays as-is rather than becoming odd.
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }

  return {
    normalized: url.toString(),
    hash: createHash('sha256').update(url.toString()).digest('hex'),
    hostname: url.hostname,
    schemeAssumed,
    strippedParams
  };
};

/** The cache key for an already-normalised URL. */
export const hashUrl = (normalized: string): string =>
  createHash('sha256').update(normalized).digest('hex');

/**
 * Fetching a page a stranger chose, without handing them our private network.
 *
 * Every other outbound call in this codebase goes to an address WE picked —
 * Brevo, Telegram, the S3 bucket. This one goes wherever a student's pasted
 * link points, which makes it the one place server-side request forgery is
 * possible: `http://169.254.169.254/` is the cloud metadata endpoint,
 * `http://localhost:5432` is our own database, and both are reachable from the
 * API container but not from the internet. A naive `fetch(userUrl)` would
 * happily relay either back to whoever asked.
 *
 * Four controls, all of which have to hold:
 *
 *   1. Only http/https. No file:, gopher:, or anything else a URL parser takes.
 *   2. Every resolved address is checked against the private and reserved
 *      ranges BEFORE a socket is opened. The check runs inside the connection's
 *      own `lookup` hook rather than as a separate dns.resolve() beforehand,
 *      which is what closes the DNS-rebinding hole: there is no window between
 *      "we validated this name" and "we connected", because the addresses the
 *      socket gets are the addresses we approved.
 *   3. Redirects are followed by hand, so each hop is re-validated. A public
 *      URL that 302s to 127.0.0.1 is the classic bypass.
 *   4. Hard caps on time and bytes, so a slow or endless response cannot pin
 *      the process — this runs on a 512MB free-tier box.
 */
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import dns from 'node:dns';

/** Enough of a page to judge it; scholarship pages are a few hundred KB at most. */
export const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const DEFAULT_TIMEOUT_MS = 8_000;

/** Only markup and text are worth reading. A PDF or image tells us nothing here. */
const READABLE_TYPES = ['text/html', 'application/xhtml+xml', 'text/plain', 'application/json'];

export class UnsafeUrlError extends Error {}
export class FetchFailedError extends Error {}

/* ------------------------------------------------------------------ */
/* Address classification                                              */
/* ------------------------------------------------------------------ */

const ipv4ToInt = (ip: string): number =>
  ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;

/** CIDR blocks that are not the public internet. */
const BLOCKED_V4: Array<[string, number]> = [
  ['0.0.0.0', 8],        // "this network"
  ['10.0.0.0', 8],       // private
  ['100.64.0.0', 10],    // carrier-grade NAT
  ['127.0.0.0', 8],      // loopback — our own services
  ['169.254.0.0', 16],   // link-local — cloud metadata lives at 169.254.169.254
  ['172.16.0.0', 12],    // private
  ['192.0.0.0', 24],     // IETF protocol assignments
  ['192.0.2.0', 24],     // documentation
  ['192.88.99.0', 24],   // 6to4 relay anycast
  ['192.168.0.0', 16],   // private
  ['198.18.0.0', 15],    // benchmarking
  ['198.51.100.0', 24],  // documentation
  ['203.0.113.0', 24],   // documentation
  ['224.0.0.0', 4],      // multicast
  ['240.0.0.0', 4]       // reserved, includes 255.255.255.255
];

const isBlockedV4 = (ip: string): boolean => {
  const value = ipv4ToInt(ip);
  return BLOCKED_V4.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (value & mask) === (ipv4ToInt(base) & mask);
  });
};

const isBlockedV6 = (ip: string): boolean => {
  const lower = ip.toLowerCase().split('%')[0]; // drop any zone index

  // An IPv4-mapped address (::ffff:127.0.0.1) is an IPv4 address wearing a hat;
  // classify the address inside it or loopback walks straight through.
  const mapped = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) return isBlockedV4(mapped[1]);

  if (lower === '::' || lower === '::1') return true;
  if (/^f[cd]/.test(lower)) return true;                 // fc00::/7 unique-local
  if (/^fe[89ab]/.test(lower)) return true;              // fe80::/10 link-local
  if (/^ff/.test(lower)) return true;                    // ff00::/8 multicast
  if (lower.startsWith('64:ff9b:')) return true;         // NAT64
  if (lower.startsWith('2001:db8')) return true;         // documentation
  return false;
};

/** True when an address belongs to a range we refuse to connect to. */
export const isBlockedAddress = (ip: string): boolean => {
  const family = net.isIP(ip);
  if (family === 4) return isBlockedV4(ip);
  if (family === 6) return isBlockedV6(ip);
  return true; // unparseable: refuse rather than guess
};

/**
 * A `lookup` implementation for http.request that resolves normally and then
 * refuses to hand back anything private.
 *
 * Every answer is validated, not just the one we return. A name resolving to
 * both a public and a private address is a rebinding attempt, not a lucky
 * coincidence, so one bad answer fails the whole lookup.
 */
const guardedLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    if (!addresses.length) {
      return callback(new UnsafeUrlError(`${hostname} does not resolve.`), '', 0);
    }

    const offender = addresses.find(a => isBlockedAddress(a.address));
    if (offender) {
      return callback(
        new UnsafeUrlError(`${hostname} resolves to a private address (${offender.address}).`),
        '',
        0
      );
    }

    // http.request asks for one address by default, but passes `all: true`
    // through when it wants the whole list.
    if ((options as dns.LookupAllOptions)?.all) {
      const many = callback as unknown as (
        e: NodeJS.ErrnoException | null,
        a: dns.LookupAddress[]
      ) => void;
      return many(null, addresses);
    }

    const [first] = addresses;
    callback(null, first.address, first.family);
  });
};

export interface FetchedPage {
  /** Final URL after redirects — what the content actually came from. */
  url: string;
  status: number;
  contentType: string;
  /** Decoded body, truncated at MAX_BYTES. */
  body: string;
  /** Hops followed, for the report. */
  redirects: string[];
}

interface Attempt {
  url: string;
  redirects: string[];
  timeoutMs: number;
}

const requestOnce = ({ url, redirects, timeoutMs }: Attempt): Promise<FetchedPage> =>
  new Promise((resolve, reject) => {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return reject(new UnsafeUrlError('That is not a valid web address.'));
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return reject(new UnsafeUrlError('Only http and https links can be checked.'));
    }
    // A literal private IP never reaches DNS at all, so check it here too.
    if (net.isIP(parsed.hostname) && isBlockedAddress(parsed.hostname)) {
      return reject(new UnsafeUrlError('That link points at a private network address.'));
    }

    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.request(
      parsed,
      {
        method: 'GET',
        lookup: guardedLookup,
        timeout: timeoutMs,
        headers: {
          // Identify honestly. Pretending to be Chrome gets marginally more
          // pages but is exactly the behaviour a site owner would object to.
          'User-Agent': 'DomnerBot/1.0 (+https://domner.app/about; scholarship link safety check)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en,km;q=0.8'
        }
      },
      res => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;

        if (status >= 300 && status < 400 && location) {
          res.resume(); // drain, so the socket is released
          if (redirects.length >= MAX_REDIRECTS) {
            return reject(new FetchFailedError('The link redirects too many times.'));
          }
          let next: string;
          try {
            next = new URL(location, parsed).toString();
          } catch {
            return reject(new FetchFailedError('The link redirects somewhere invalid.'));
          }
          // Re-enters the guard, so every hop is validated like the first.
          return resolve(requestOnce({ url: next, redirects: [...redirects, next], timeoutMs }));
        }

        const contentType = String(res.headers['content-type'] ?? '').toLowerCase();
        if (contentType && !READABLE_TYPES.some(t => contentType.includes(t))) {
          res.destroy();
          return reject(
            new FetchFailedError(`That link is a ${contentType.split(';')[0]} file, not a web page.`)
          );
        }

        const chunks: Buffer[] = [];
        let size = 0;
        let capped = false;

        const finish = () =>
          resolve({
            url: parsed.toString(),
            status,
            contentType,
            body: Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8'),
            redirects
          });

        res.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size > MAX_BYTES && !capped) {
            // Enough of the page to judge it; stop paying for the rest.
            capped = true;
            res.destroy();
            finish();
          }
        });
        res.on('end', () => {
          if (!capped) finish();
        });
        res.on('error', () => {
          // The destroy() above lands here too; we have already answered.
          if (!capped) reject(new FetchFailedError('The connection dropped while reading the page.'));
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new FetchFailedError('The site took too long to answer.'));
    });
    req.on('error', err => {
      if (err instanceof UnsafeUrlError) return reject(err);
      reject(new FetchFailedError(`Could not reach the site (${err.message}).`));
    });
    req.end();
  });

/**
 * GETs a page, refusing anything that points inside our own network.
 *
 * Throws `UnsafeUrlError` when the address itself is the problem and
 * `FetchFailedError` when the site simply did not answer — the pipeline reports
 * those two very differently to a student.
 */
export const safeFetch = (url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<FetchedPage> =>
  requestOnce({ url, redirects: [], timeoutMs });

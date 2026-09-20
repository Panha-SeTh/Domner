  /**
 * Reading a scholarship page the way a careful student would.
 *
 * The AI step is charged by the token and the free tier is finite, so what
 * matters here is throwing away everything that is not the offer: scripts,
 * styles, navigation, cookie banners, footers, comment threads. A typical
 * scholarship page is 300KB of markup carrying maybe 4KB of actual claims.
 *
 * Cheerio, not Puppeteer, and that is a deliberate ceiling rather than a
 * shortcut: a headless Chrome costs 300-400MB of RAM per instance and would
 * take the whole API down on a 512MB box the first time two students submitted
 * at once. The cost is that JavaScript-rendered pages come back near-empty —
 * which `extractPage` reports honestly as `thin`, so the pipeline can say "we
 * could not read this page" instead of quietly judging a blank string.
 */
import * as cheerio from 'cheerio';

/** Layout, not content. Removed before any text is read. */
const CLUTTER = [
  'script', 'style', 'noscript', 'iframe', 'svg', 'template',
  'nav', 'header', 'footer', 'aside', 'form',
  '[role="navigation"]', '[role="banner"]', '[role="contentinfo"]',
  '.nav', '.navbar', '.menu', '.sidebar', '.footer', '.header',
  '.cookie', '.cookie-banner', '.consent', '.newsletter', '.advert', '.ads',
  '#comments', '.comments', '.related-posts', '.share', '.social-share'
];

/** Where the real content usually is, best guess first. */
const MAIN_CONTENT = ['main', 'article', '[role="main"]', '#content', '.content', '.entry-content', '.post-content'];

/**
 * Hosts that serve a login wall to anything without a browser session. Their
 * Open Graph tags are public, though, and carry the post's own title and
 * description — enough for the AI to judge the claim being made.
 */
const METADATA_ONLY_HOSTS = [
  'facebook.com', 'fb.com', 'm.facebook.com',
  'instagram.com', 'tiktok.com',
  'x.com', 'twitter.com',
  'linkedin.com', 'youtube.com', 'youtu.be',
  't.me', 'telegram.me'
];

/**
 * Under this many characters of body text, the page told us essentially
 * nothing — a login wall, or a JavaScript shell that renders client-side.
 *
 * Deliberately lower than the container threshold below. The two answer
 * different questions, and sharing one number made short-but-real pages come
 * back flagged as unreadable — a three-sentence announcement on a university
 * site is a common and perfectly legitimate shape here.
 */
const THIN_CONTENT_CHARS = 120;

/** A content container holding less than this is probably not the main one. */
const MIN_CONTAINER_CHARS = 200;

/** What we hand the AI. Beyond this the marginal token buys nothing. */
const MAX_TEXT_CHARS = 12_000;

export interface ExtractedPage {
  title: string | null;
  /** og:description or <meta name="description">. */
  description: string | null;
  /** Cleaned body text, collapsed whitespace, capped. */
  text: string;
  /** Where "Apply" actually points — the destination matters more than the page. */
  applyLinks: string[];
  /** Any address shown on the page; a free webmail contact is a red flag. */
  emails: string[];
  /** True when the page yielded almost no text (JS-rendered, or a login wall). */
  thin: boolean;
  /** True when only Open Graph metadata was available. */
  metadataOnly: boolean;
}

export const isMetadataOnlyHost = (hostname: string): boolean =>
  METADATA_ONLY_HOSTS.some(h => hostname === h || hostname.endsWith(`.${h}`));

const collapse = (value: string): string => value.replace(/\s+/g, ' ').trim();

const meta = ($: cheerio.CheerioAPI, names: string[]): string | null => {
  for (const name of names) {
    const value =
      $(`meta[property="${name}"]`).attr('content') ?? $(`meta[name="${name}"]`).attr('content');
    if (value && collapse(value)) return collapse(value);
  }
  return null;
};

/** Words on a link that mean "this is the way in". */
const APPLY_TEXT = /\b(apply|application|register|registration|submit|enrol|enroll|form|ដាក់ពាក្យ)\b/i;

const collectApplyLinks = ($: cheerio.CheerioAPI, base: string): string[] => {
  const found = new Set<string>();

  $('a[href]').each((_, el) => {
    if (found.size >= 10) return;
    const href = $(el).attr('href') ?? '';
    const label = collapse($(el).text());
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) return;
    if (!APPLY_TEXT.test(label) && !APPLY_TEXT.test(href)) return;

    try {
      const resolved = new URL(href, base);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        found.add(resolved.toString());
      }
    } catch {
      // A malformed href is the page's problem, not ours.
    }
  });

  return [...found];
};

/**
 * Addresses written in the page text. Kept separate from the body text because
 * the domain they sit on is checked directly: an "official" scholarship run
 * from a gmail.com address is one of the strongest signals there is.
 */
const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

const collectEmails = (text: string, html: string): string[] => {
  const found = new Set<string>();
  for (const source of [text, html]) {
    for (const match of source.matchAll(EMAIL)) {
      // Skip the image-filename false positives that litter raw markup.
      if (/\.(png|jpe?g|gif|webp|svg|css|js)$/i.test(match[0])) continue;
      found.add(match[0].toLowerCase());
      if (found.size >= 10) break;
    }
  }
  return [...found];
};

/**
 * Pulls the offer out of a page of markup.
 *
 * `metadataOnly` forces the Open Graph path even when a body arrived, because
 * on those hosts the "body" is a login prompt, and feeding the AI a login
 * prompt produces a confident judgement about the wrong thing entirely.
 */
export const extractPage = (
  html: string,
  baseUrl: string,
  options: { metadataOnly?: boolean } = {}
): ExtractedPage => {
  const $ = cheerio.load(html);

  const title =
    meta($, ['og:title', 'twitter:title']) ?? collapse($('title').first().text()) ?? null;
  const description = meta($, ['og:description', 'twitter:description', 'description']);

  if (options.metadataOnly) {
    const text = collapse([title, description].filter(Boolean).join('. '));
    return {
      title: title || null,
      description,
      text: text.slice(0, MAX_TEXT_CHARS),
      applyLinks: [],
      emails: collectEmails(text, ''),
      thin: text.length < THIN_CONTENT_CHARS,
      metadataOnly: true
    };
  }

  $(CLUTTER.join(', ')).remove();

  // Prefer a real content container; fall back to the whole body when the page
  // has no semantic structure at all (plenty do not).
  let body = '';
  for (const selector of MAIN_CONTENT) {
    const region = $(selector).first();
    if (region.length) {
      body = collapse(region.text());
      if (body.length >= MIN_CONTAINER_CHARS) break;
    }
  }
  if (body.length < MIN_CONTAINER_CHARS) {
    const whole = collapse($('body').text());
    if (whole.length > body.length) body = whole;
  }

  // The description is worth keeping even with a full body: it is the page's
  // own one-line summary of itself, which is often the clearest claim on it.
  const text = collapse([title, description, body].filter(Boolean).join('. ')).slice(0, MAX_TEXT_CHARS);

  return {
    title: title || null,
    description,
    text,
    applyLinks: collectApplyLinks($, baseUrl),
    emails: collectEmails(body, html),
    thin: body.length < THIN_CONTENT_CHARS,
    metadataOnly: false
  };
};

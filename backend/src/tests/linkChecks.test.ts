/**
 * The automated verification pipeline.
 *
 * Nothing here touches the public internet. The unit tests are pure functions,
 * and the pipeline tests point at addresses the SSRF guard refuses before a
 * socket is opened — which exercises the real failure path and stays instant
 * and deterministic. The scrape-a-live-site path is deliberately not tested
 * here; it would be a test of whoever's website we picked, not of our code.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, agent, closeDb, pool, resetDb, registerAndLogin } from './helpers';
import { identifyUrl, hashUrl } from '../utils/urlIdentity';
import { isBlockedAddress } from '../utils/safeFetch';
import { extractPage, isMetadataOnlyHost } from '../utils/scrape';
import { checkLink } from '../utils/linkCheck';
import { verifyUrl } from '../utils/verifyPipeline';

/**
 * The whole file runs with AI switched off, whatever the environment holds.
 *
 * Without this, a developer (or a container) with a real GEMINI_API_KEY set
 * would have these tests spend live quota, and the "degrades without a key"
 * test below would pass for the wrong reason — it would be the empty page text
 * skipping the call, not the missing key. Ambient configuration must never
 * decide what a test proves.
 */
let keyDuringSuite: string | undefined;

describe('Automated link checks', () => {
  before(async () => {
    keyDuringSuite = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    await resetDb();
  });

  after(async () => {
    if (keyDuringSuite !== undefined) process.env.GEMINI_API_KEY = keyDuringSuite;
    await closeDb();
  });

  /* ------------------------------------------------------------------ */

  describe('identifyUrl — normalising a pasted link', () => {
    it('strips tracking parameters so one page is one cache entry', () => {
      const withTracking = identifyUrl('https://cadt.edu.kh/apply?utm_source=fb&fbclid=xyz123');
      const clean = identifyUrl('https://cadt.edu.kh/apply');

      assert.equal(withTracking?.normalized, 'https://cadt.edu.kh/apply');
      assert.equal(withTracking?.hash, clean?.hash);
    });

    it('keeps parameters that select real content', () => {
      const result = identifyUrl('https://example.edu.kh/page?id=42&utm_medium=email');
      assert.equal(result?.normalized, 'https://example.edu.kh/page?id=42');
    });

    it('sorts query parameters, so argument order is not a second cache entry', () => {
      assert.equal(
        identifyUrl('https://x.edu.kh/a?b=2&a=1')?.hash,
        identifyUrl('https://x.edu.kh/a?a=1&b=2')?.hash
      );
    });

    it('assumes https for a bare domain rather than rejecting it', () => {
      const result = identifyUrl('cadt.edu.kh/scholarship');
      assert.equal(result?.normalized, 'https://cadt.edu.kh/scholarship');
      assert.equal(result?.schemeAssumed, true);
    });

    it('treats www and non-www as the same page', () => {
      assert.equal(
        identifyUrl('https://www.cadt.edu.kh/apply')?.hash,
        identifyUrl('https://cadt.edu.kh/apply')?.hash
      );
    });

    it('produces a stable SHA-256 that hashUrl reproduces', () => {
      const result = identifyUrl('https://cadt.edu.kh/apply');
      assert.match(result!.hash, /^[0-9a-f]{64}$/);
      assert.equal(result!.hash, hashUrl(result!.normalized));
    });

    it('rejects what is not a fetchable web address', () => {
      for (const input of ['', '   ', 'not a url at all', 'mailto:someone@example.com', 'javascript:alert(1)', 'file:///etc/passwd']) {
        assert.equal(identifyUrl(input), null, `should reject: ${input}`);
      }
    });
  });

  /* ------------------------------------------------------------------ */

  describe('isBlockedAddress — the SSRF guard', () => {
    it('refuses loopback, private and link-local addresses', () => {
      for (const address of [
        '127.0.0.1',
        '10.0.0.5',
        '172.16.4.1',
        '192.168.1.1',
        '169.254.169.254', // cloud metadata — the one that matters most
        '100.64.0.1',
        '0.0.0.0',
        '255.255.255.255'
      ]) {
        assert.equal(isBlockedAddress(address), true, `should block ${address}`);
      }
    });

    it('refuses the IPv6 equivalents, including IPv4-mapped loopback', () => {
      for (const address of ['::1', '::', 'fc00::1', 'fe80::1', 'ff02::1', '::ffff:127.0.0.1']) {
        assert.equal(isBlockedAddress(address), true, `should block ${address}`);
      }
    });

    it('allows ordinary public addresses', () => {
      for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) {
        assert.equal(isBlockedAddress(address), false, `should allow ${address}`);
      }
    });

    it('refuses anything it cannot parse, rather than guessing', () => {
      assert.equal(isBlockedAddress('not-an-ip'), true);
    });
  });

  /* ------------------------------------------------------------------ */

  describe('extractPage — stripping a page down to the offer', () => {
    const html = `
      <html>
        <head>
          <title>Techo Scholarship 2026</title>
          <meta property="og:description" content="Full tuition for Cambodian students." />
          <script>var tracking = "should never be read";</script>
          <style>.nav { color: red }</style>
        </head>
        <body>
          <nav>Home About Contact navigation clutter</nav>
          <main>
            <p>The Techo Digital Talent scholarship covers full tuition at CADT.
               Applications close on 30 June. Write to scholarships@cadt.edu.kh for help.</p>
            <a href="/apply-now">Apply now</a>
            <a href="/news">Latest news</a>
          </main>
          <footer>Copyright footer clutter</footer>
        </body>
      </html>`;

    it('keeps the offer and drops scripts, styles, nav and footer', () => {
      const page = extractPage(html, 'https://cadt.edu.kh/scholarship');

      assert.match(page.text, /Techo Digital Talent scholarship covers full tuition/);
      assert.doesNotMatch(page.text, /should never be read/);
      assert.doesNotMatch(page.text, /navigation clutter/);
      assert.doesNotMatch(page.text, /footer clutter/);
      assert.equal(page.thin, false);
    });

    it('reads the title and Open Graph description', () => {
      const page = extractPage(html, 'https://cadt.edu.kh/scholarship');
      assert.equal(page.title, 'Techo Scholarship 2026');
      assert.equal(page.description, 'Full tuition for Cambodian students.');
    });

    it('resolves where "Apply" actually points, and ignores other links', () => {
      const page = extractPage(html, 'https://cadt.edu.kh/scholarship');
      assert.deepEqual(page.applyLinks, ['https://cadt.edu.kh/apply-now']);
    });

    it('collects contact addresses shown on the page', () => {
      const page = extractPage(html, 'https://cadt.edu.kh/scholarship');
      assert.ok(page.emails.includes('scholarships@cadt.edu.kh'));
    });

    it('reports a JavaScript-rendered page as thin rather than judging a blank string', () => {
      const page = extractPage('<html><body><div id="root"></div></body></html>', 'https://x.edu.kh');
      assert.equal(page.thin, true);
    });

    it('treats every metadata-only host as social media in the rule pass too', () => {
      // These two lists live in different modules for different reasons, and
      // they drifted: YouTube, LinkedIn and m.facebook.com were scraped as
      // social posts — the report said so — while being scored as ordinary
      // organisation websites, missing the risk that carries entirely.
      for (const host of [
        'facebook.com', 'm.facebook.com', 'instagram.com', 'tiktok.com',
        'x.com', 'twitter.com', 'linkedin.com', 'youtube.com', 'youtu.be',
        't.me', 'telegram.me'
      ]) {
        assert.equal(isMetadataOnlyHost(host), true, `${host} should be metadata-only`);
        assert.equal(
          checkLink(`https://${host}/something`).sourceType,
          'social_media',
          `${host} is scraped as a social post but not scored as one`
        );
      }
    });

    it('falls back to metadata only for hosts that serve a login wall', () => {
      assert.equal(isMetadataOnlyHost('facebook.com'), true);
      assert.equal(isMetadataOnlyHost('m.facebook.com'), true);
      assert.equal(isMetadataOnlyHost('cadt.edu.kh'), false);

      const page = extractPage(html, 'https://facebook.com/post/1', { metadataOnly: true });
      assert.equal(page.metadataOnly, true);
      assert.match(page.text, /Full tuition for Cambodian students/);
      // The body is a login prompt on these hosts, so it must not be read.
      assert.doesNotMatch(page.text, /Techo Digital Talent scholarship covers/);
    });
  });

  /* ------------------------------------------------------------------ */

  describe('verifyUrl — the pipeline end to end', () => {
    it('reports every step it ran, in order', async () => {
      const report = await verifyUrl('http://127.0.0.1:9/scholarship');
      const keys = report.steps.map(s => s.key);

      assert.deepEqual(keys, ['normalize', 'cache', 'fetch', 'rules', 'ai']);
      assert.ok(report.steps.every(s => typeof s.label === 'string' && s.label.length > 0));
      assert.ok(report.steps.every(s => typeof s.durationMs === 'number'));
    });

    it('refuses a link pointing inside our own network, and says so plainly', async () => {
      const report = await verifyUrl('http://169.254.169.254/latest/meta-data/');

      const fetchStep = report.steps.find(s => s.key === 'fetch');
      assert.equal(fetchStep?.status, 'failed');
      assert.equal(report.level, 'high');
      assert.ok(report.trustScore <= 20, `trustScore was ${report.trustScore}`);
      assert.ok(report.findings.some(f => /private/i.test(f)));
    });

    it('never returns a low-risk verdict for a page it could not read', async () => {
      const report = await verifyUrl('https://this-domain-does-not-resolve-4f2a9.example/apply');
      assert.notEqual(report.level, 'low');
      assert.ok(report.findings.some(f => /could not open the page/i.test(f)));
    });

    it('gives an unreadable address its own answer rather than an error', async () => {
      const report = await verifyUrl('not a url at all');
      assert.equal(report.level, 'high');
      assert.equal(report.urlHash, '');
      assert.deepEqual(
        report.steps.map(s => s.key),
        ['normalize']
      );
    });

    it('marks the AI step skipped when no key is configured', async () => {
      // The degraded path the feature has to survive: pattern checks only, and
      // a report that says so in as many words. The suite-wide hook above
      // guarantees the key really is absent here.
      const report = await verifyUrl('http://127.0.0.1:9/x');
      const ai = report.steps.find(s => s.key === 'ai');

      assert.equal(ai?.status, 'skipped');
      assert.match(ai!.detail, /not switched on/i);
      assert.equal(report.engine, 'rules');
      assert.equal(report.ai, null);
    });

    it('serves the second ask for the same link from the cache', async () => {
      const url = 'http://10.0.0.99/cached-scholarship';

      const first = await verifyUrl(url);
      assert.equal(first.cached, false);

      const second = await verifyUrl(url);
      assert.equal(second.cached, true);
      assert.equal(second.trustScore, first.trustScore);
      // The cached answer still carries this run's own step list, so the UI can
      // show that the answer came from a previous check.
      assert.equal(second.steps.find(s => s.key === 'cache')?.status, 'ok');
      assert.match(second.steps.find(s => s.key === 'cache')!.detail, /already checked/i);

      const { rows } = await pool.query(
        'SELECT hit_count FROM url_verifications WHERE url_hash = $1',
        [first.urlHash]
      );
      assert.equal(rows.length, 1);
    });

    it('treats a link pasted with tracking junk as the same cached page', async () => {
      const plain = await verifyUrl('http://10.0.0.98/offer');
      const tracked = await verifyUrl('http://10.0.0.98/offer?utm_source=facebook&fbclid=abc');

      assert.equal(plain.cached, false);
      assert.equal(tracked.cached, true);
      assert.equal(tracked.urlHash, plain.urlHash);
    });

    it('publishes trust as "higher is safer", the opposite of the rule score', async () => {
      const report = await verifyUrl('http://127.0.0.1:9/x');
      assert.ok(report.trustScore >= 0 && report.trustScore <= 100);
      // A blocked private address is the clearest bad case there is, so a high
      // trustScore here would mean the two scales had been crossed somewhere.
      assert.ok(report.trustScore < 50);
    });
  });

  /* ------------------------------------------------------------------ */

  describe('POST /link-checks', () => {
    it('requires a signed-in account', async () => {
      const res = await api().post('/link-checks').send({ url: 'https://cadt.edu.kh' });
      assert.equal(res.status, 401);
    });

    it('asks for a link when none was sent', async () => {
      const { client } = await registerAndLogin();
      for (const body of [{}, { url: '' }, { url: 42 }]) {
        const res = await client.post('/link-checks').send(body);
        assert.equal(res.status, 400);
        assert.match(res.body.error, /link/i);
      }
    });

    it('refuses a link longer than any real address', async () => {
      const { client } = await registerAndLogin();
      const res = await client
        .post('/link-checks')
        .send({ url: `https://example.edu.kh/${'a'.repeat(2100)}` });

      assert.equal(res.status, 400);
      assert.match(res.body.error, /too long/i);
    });

    it('returns a full report for a link it will not follow', async () => {
      const { client } = await registerAndLogin();
      const res = await client.post('/link-checks').send({ url: 'http://192.168.1.1/scholarship' });

      assert.equal(res.status, 200);
      assert.equal(res.body.report.level, 'high');
      assert.ok(Array.isArray(res.body.report.steps));
      assert.ok(res.body.report.summary.length > 0);
    });

    it('ignores a refresh asked for by a student', async () => {
      const { client } = await registerAndLogin();
      const url = 'http://10.0.0.97/no-refresh';

      await client.post('/link-checks').send({ url });
      const res = await client.post('/link-checks').send({ url, refresh: true });

      // Still served from cache: only an admin may spend quota re-checking.
      assert.equal(res.body.report.cached, true);
    });
  });

  /* ------------------------------------------------------------------ */

  describe('GET /link-checks/stream', () => {
    it('requires a signed-in account', async () => {
      const res = await api().get('/link-checks/stream?url=https://cadt.edu.kh');
      assert.equal(res.status, 401);
    });

    it('streams each step and then the finished report', async () => {
      const { client } = await registerAndLogin();
      const res = await client.get('/link-checks/stream?url=http://127.0.0.1:9/streamed');

      assert.equal(res.status, 200);
      assert.match(res.headers['content-type'], /text\/event-stream/);

      // Steps arrive before the report, which is what makes the progress UI
      // meaningful rather than decorative.
      assert.ok(res.text.indexOf('event: step') < res.text.indexOf('event: report'));
      assert.match(res.text, /"key":"normalize"/);
      assert.match(res.text, /"key":"rules"/);

      const final = res.text.split('event: report\ndata: ')[1];
      const report = JSON.parse(final.split('\n\n')[0]);
      assert.equal(typeof report.trustScore, 'number');
      assert.ok(Array.isArray(report.steps));
    });

    it('rejects a missing link before opening a stream', async () => {
      const { client } = await registerAndLogin();
      const res = await client.get('/link-checks/stream');
      assert.equal(res.status, 400);
    });
  });
});

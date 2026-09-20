/**
 * The five-step verification pipeline, start to finish.
 *
 *   1. normalise the URL and hash it          (utils/urlIdentity)
 *   2. look the hash up in the cache          (models/UrlVerification)
 *   3. fetch and strip the page               (utils/safeFetch + utils/scrape)
 *   4. screen the text against known patterns (utils/linkCheck)
 *   5. ask Gemini to judge the context        (utils/gemini)
 *
 * Every step reports itself through `onStep` as it completes, which is what
 * lets the SSE endpoint show a student "Address checked → Page read → Screened
 * → AI assessed" as it happens rather than a spinner for eight seconds. The
 * same callback is simply left off for the plain JSON endpoint.
 *
 * ── On scores ────────────────────────────────────────────────────────────────
 * Two opposite conventions meet in this file and mixing them up would invert a
 * safety verdict, so they are named apart and converted explicitly, never
 * implicitly:
 *
 *   RISK  0-100, higher is WORSE. What `checkLink` returns and what the blend
 *         below works in.
 *   TRUST 0-100, higher is BETTER. What Gemini returns and what the report
 *         publishes, because "87% confidence" reads correctly to a student.
 *
 * ── On degrading ─────────────────────────────────────────────────────────────
 * No step except normalisation can fail the request. An unreachable site, a
 * missing API key, a Gemini outage: each is recorded as its own step with a
 * status the UI renders honestly, and the pipeline carries on with what it has.
 * A student always gets a report, and it always says what it could not do.
 */
import { checkLink, type LinkCheck, type RiskLevel } from './linkCheck';
import { identifyUrl } from './urlIdentity';
import { FetchFailedError, UnsafeUrlError, safeFetch } from './safeFetch';
import { extractPage, isMetadataOnlyHost, type ExtractedPage } from './scrape';
import { assessWithAi, isAiConfigured, type AiAssessment } from './gemini';
import UrlVerification from '../models/UrlVerification';

export type StepKey = 'normalize' | 'cache' | 'fetch' | 'rules' | 'ai';
export type StepStatus = 'ok' | 'warning' | 'failed' | 'skipped';

export interface ReportStep {
  key: StepKey;
  /** Shown to the student as the stage name. */
  label: string;
  status: StepStatus;
  /** One line saying what this step actually found. */
  detail: string;
  durationMs: number;
}

export interface VerificationReport {
  /** The normalised URL — what was actually checked. */
  url: string;
  urlHash: string;
  hostname: string | null;
  /** 0-100, HIGHER IS SAFER. */
  trustScore: number;
  /** Risk banding. 'high' means a student should not proceed. */
  level: RiskLevel;
  /** One sentence, safe to render on its own. */
  summary: string;
  /** The step-by-step confidence report, in execution order. */
  steps: ReportStep[];
  /** Concerns, plain English, safe to show directly. */
  findings: string[];
  /** What the pipeline could positively confirm. */
  passed: string[];
  sourceType: string;
  engine: 'rules' | 'rules+ai';
  /** True when this was served from the cache rather than freshly checked. */
  cached: boolean;
  checkedAt: string;
  /** The structured half of the AI answer, for the detail panel. Null without AI. */
  ai: Pick<AiAssessment, 'providerCredibility' | 'eligibilityTransparency'> | null;
}

/**
 * How long a report stays servable.
 *
 * A page we actually read is stable for a week. A page we could not reach gets
 * an hour, because "the site was down" is usually a passing truth and caching
 * it for a week would keep telling students a site is unreachable long after it
 * came back. An address that is structurally unsafe never becomes safe, so it
 * keeps the full week.
 */
const TTL_READ_MS = 7 * 24 * 60 * 60 * 1000;
const TTL_UNREACHABLE_MS = 60 * 60 * 1000;

/** Contact addresses that no institution running a real scholarship would use. */
const FREE_WEBMAIL = [
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com',
  'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
  'aol.com', 'icloud.com', 'mail.ru', 'qq.com', '163.com', 'proton.me', 'protonmail.com'
];

const LABELS: Record<StepKey, string> = {
  normalize: 'Address checked',
  cache: 'Previous checks searched',
  fetch: 'Page content read',
  rules: 'Scam patterns screened',
  ai: 'Assessed by AI'
};

/* ------------------------------------------------------------------ */
/* Scoring                                                             */
/* ------------------------------------------------------------------ */

/**
 * Risk to the band a student actually sees.
 *
 * `high` starts at 60 rather than 50, which is deliberately higher than the
 * offline pass in utils/linkCheck.ts. The two numbers mean different things:
 * there, 50 means several rules fired, which is real evidence of a scam. Here
 * the AI is asked to score near 50 whenever a page gives it too little to judge
 * — so a threshold at 50 would paint every "we could not tell" red, including
 * a student's link to an ordinary YouTube video.
 *
 * `high` has to mean "we found reasons to think this is bad", not "we found
 * nothing either way". An honest uncertainty belongs in `caution`, where the
 * copy tells the reader to check with the provider before applying.
 */
const bandOf = (risk: number): RiskLevel => (risk >= 60 ? 'high' : risk >= 20 ? 'caution' : 'low');

/**
 * Combines the rule risk with the AI's risk.
 *
 * A plain average would let either half talk the other out of a verdict it is
 * entitled to, and the two are not symmetrical in what they know:
 *
 *  - A fired rule is high-precision. "Pay a $200 processing fee" is not a
 *    matter of opinion, so once the rules reach 50 the blend may raise the
 *    result but never lower it below what they found.
 *  - The AI actually read the page. The rules only matched patterns against it,
 *    and their *positive* signals are weak: "uses HTTPS" and "no scam keywords"
 *    are true of almost every page on the internet, scams included. So the AI's
 *    risk is a floor the rules can never pull below. They can add risk; they
 *    cannot grant trust.
 *
 * That last rule is what stops the worst failure this had. A student submitted
 * a YouTube video, the AI correctly answered "there is no scholarship here, I
 * cannot judge this" and scored it mid-range — and averaging that against clean
 * rules produced 72/100, rendered under a reassuring heading with the bar three
 * quarters full. Absence of scam keywords in a day-in-the-life video is not
 * evidence that a scholarship is real; there is no scholarship in it to be
 * real. "We could not tell" has to reach the student as uncertainty, not as a
 * passing grade.
 *
 * The weighted blend still decides how much of the rules' *alarm* to carry when
 * they are more worried than the AI but not yet decisive.
 *
 * Exported so it can be tested on its own. It is the point where the two score
 * conventions meet, and getting it backwards would tell a student a scam is
 * safe — that deserves direct tests rather than only being reached through a
 * live scrape and an AI call.
 */
export const blendRisk = (rulesRisk: number, aiRisk: number | null): number => {
  if (aiRisk === null) return rulesRisk;
  const blended = Math.round(0.45 * rulesRisk + 0.55 * aiRisk);
  return Math.max(blended, aiRisk, rulesRisk >= 50 ? rulesRisk : 0);
};

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

export interface VerifyOptions {
  /** Called as each step finishes, for the streaming endpoint. */
  onStep?: (step: ReportStep) => void;
  /** Skip the cache and re-check from scratch. Admin only — it spends quota. */
  refresh?: boolean;
  /** Anything the student wrote alongside the link; screened with the page. */
  extraText?: string;
}

const recorder = (steps: ReportStep[], onStep?: (step: ReportStep) => void) => {
  let mark = Date.now();
  return (key: StepKey, status: StepStatus, detail: string): void => {
    const now = Date.now();
    const step: ReportStep = { key, label: LABELS[key], status, detail, durationMs: now - mark };
    mark = now;
    steps.push(step);
    onStep?.(step);
  };
};

/** The report for something that is not a web address at all. Never cached. */
const unreadableAddress = (raw: string, steps: ReportStep[]): VerificationReport => ({
  url: raw.trim().slice(0, 300),
  urlHash: '',
  hostname: null,
  trustScore: 0,
  level: 'high',
  summary: 'That is not a web address we can open, so nothing about it could be checked.',
  steps,
  findings: ['That does not look like a valid web address. Check it was copied in full.'],
  passed: [],
  sourceType: 'unknown',
  engine: 'rules',
  cached: false,
  checkedAt: new Date().toISOString(),
  ai: null
});

/** Free-webmail contact addresses, as findings. Not covered by `checkLink`. */
const emailFindings = (emails: string[], hostname: string): string[] => {
  const offenders = emails.filter(address => {
    const domain = address.split('@')[1] ?? '';
    return FREE_WEBMAIL.includes(domain);
  });
  if (offenders.length === 0) return [];
  return [
    `Applications go to a free email address (${offenders[0]}) rather than one at ${hostname}. A real programme uses its own domain.`
  ];
};

/**
 * Runs the whole pipeline for one URL.
 *
 * Only ever rejects on a genuine server fault (the database being down). Every
 * expected failure becomes a step with a status and a report that says so.
 */
export const verifyUrl = async (
  rawUrl: string,
  options: VerifyOptions = {}
): Promise<VerificationReport> => {
  const steps: ReportStep[] = [];
  const step = recorder(steps, options.onStep);

  /* --- Step 1: normalise and hash ---------------------------------- */

  const identity = identifyUrl(rawUrl);
  if (!identity) {
    step('normalize', 'failed', 'The link could not be read as a web address.');
    return unreadableAddress(rawUrl, steps);
  }
  // Only claim to have stripped tracking when something was actually stripped.
  // It said so unconditionally before, including on links where the parameter
  // left in place was plainly still there in the URL printed beside the claim.
  const stripped = identity.strippedParams;
  step(
    'normalize',
    'ok',
    identity.schemeAssumed
      ? `Read as ${identity.normalized} (https assumed, since no scheme was given).`
      : stripped.length > 0
        ? `Removed ${stripped.length} tracking parameter${stripped.length > 1 ? 's' : ''} (${stripped.join(', ')}); checking ${identity.normalized}.`
        : `Checking ${identity.normalized}.`
  );

  /* --- Step 2: cache ------------------------------------------------ */

  if (!options.refresh) {
    const hit = await UrlVerification.findFresh(identity.hash);
    if (hit) {
      step('cache', 'ok', `This link was already checked on ${hit.checked_at.toISOString().slice(0, 10)}.`);
      // Counted after the answer is in hand, and never allowed to fail the read.
      void UrlVerification.recordHit(identity.hash);
      return { ...hit.report, steps: [...steps], cached: true };
    }
  }
  step(
    'cache',
    options.refresh ? 'skipped' : 'ok',
    options.refresh ? 'Re-checked from scratch at an admin’s request.' : 'Not checked before — running a full check.'
  );

  /* --- Step 3: fetch and strip -------------------------------------- */

  const metadataOnly = isMetadataOnlyHost(identity.hostname);
  let page: ExtractedPage | null = null;
  let fetchFailure: string | null = null;
  let unsafeAddress = false;

  try {
    const fetched = await safeFetch(identity.normalized);
    page = extractPage(fetched.body, fetched.url, { metadataOnly });

    if (fetched.status >= 400) {
      fetchFailure = `The page returned an error (HTTP ${fetched.status}).`;
      step('fetch', 'warning', fetchFailure);
    } else if (page.metadataOnly) {
      step(
        'fetch',
        'warning',
        'This is a social media post, so only its public title and description could be read.'
      );
    } else if (page.thin) {
      step('fetch', 'warning', 'The page loaded but showed almost no readable text.');
    } else {
      const hops = fetched.redirects.length;
      step(
        'fetch',
        'ok',
        `Read ${page.text.length.toLocaleString()} characters of page text${hops ? ` after ${hops} redirect${hops > 1 ? 's' : ''}` : ''}.`
      );
    }
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      unsafeAddress = true;
      fetchFailure = err.message;
      step('fetch', 'failed', 'That address points inside a private network, not at a public website.');
    } else if (err instanceof FetchFailedError) {
      fetchFailure = err.message;
      step('fetch', 'failed', err.message);
    } else {
      fetchFailure = 'The page could not be read.';
      step('fetch', 'failed', fetchFailure);
    }
  }

  /* --- Step 4: rule screening --------------------------------------- */

  const pageText = page?.text ?? '';
  const screened: LinkCheck = checkLink(
    identity.normalized,
    `${options.extraText ?? ''} ${pageText}`.trim()
  );

  const findings = [...screened.findings];
  const passed = [...screened.passed];

  if (page) findings.push(...emailFindings(page.emails, identity.hostname));

  if (unsafeAddress) {
    findings.push('That link points at a private or internal address, which no real scholarship page would.');
  } else if (fetchFailure && !page) {
    findings.push(`We could not open the page to check it (${fetchFailure}).`);
  }

  step(
    'rules',
    findings.length ? 'warning' : 'ok',
    findings.length
      ? `${findings.length} warning sign${findings.length > 1 ? 's' : ''} found in the address and text.`
      : 'No known scam patterns matched.'
  );

  /* --- Step 5: AI assessment ---------------------------------------- */

  let ai: AiAssessment | null = null;
  if (!isAiConfigured()) {
    step('ai', 'skipped', 'AI assessment is not switched on, so this report is pattern checks only.');
  } else if (pageText.length < 40) {
    step('ai', 'skipped', 'There was too little page text for an AI assessment to mean anything.');
  } else {
    ai = await assessWithAi({
      url: identity.normalized,
      hostname: identity.hostname,
      title: page?.title ?? null,
      text: pageText,
      applyLinks: page?.applyLinks ?? [],
      emails: page?.emails ?? [],
      ruleFindings: findings,
      thin: page?.thin ?? true,
      metadataOnly: page?.metadataOnly ?? false
    });
    if (ai) {
      step('ai', ai.trustScore < 50 ? 'warning' : 'ok', ai.summary);
      findings.push(...ai.concerns);
      passed.push(...ai.reassurances);
    } else {
      step('ai', 'failed', 'The AI assessment did not complete, so this report is pattern checks only.');
    }
  }

  /* --- Combine ------------------------------------------------------ */

  let risk = blendRisk(screened.score, ai ? 100 - ai.trustScore : null);

  // Never let a page we could not read come out looking safe. Silence is not
  // evidence of honesty, and "we could not check this" has to read as caution.
  if (fetchFailure && !unsafeAddress) risk = Math.max(risk, 30);
  if (unsafeAddress) risk = Math.max(risk, 80);

  const level = bandOf(risk);
  const summary =
    ai?.summary ??
    (level === 'high'
      ? 'This link shows several warning signs. Do not send money or documents to it.'
      : level === 'caution'
        ? 'Some things about this link could not be confirmed. Check it against the provider’s own website before applying.'
        : 'Nothing alarming was found, but this is an automated check rather than a human review.');

  const report: VerificationReport = {
    url: identity.normalized,
    urlHash: identity.hash,
    hostname: identity.hostname,
    trustScore: 100 - risk,
    level,
    summary,
    steps,
    // De-duplicated: the rules and the AI often notice the same fee sentence.
    findings: [...new Set(findings)],
    passed: [...new Set(passed)],
    sourceType: screened.sourceType,
    engine: ai ? 'rules+ai' : 'rules',
    cached: false,
    checkedAt: new Date().toISOString(),
    ai: ai
      ? {
          providerCredibility: ai.providerCredibility,
          eligibilityTransparency: ai.eligibilityTransparency
        }
      : null
  };

  /* --- Save --------------------------------------------------------- */

  // Cached for the next student, but never allowed to fail their answer: the
  // report in hand is already correct whether or not it is written down.
  try {
    await UrlVerification.save({
      url_hash: identity.hash,
      normalized_url: identity.normalized,
      hostname: identity.hostname,
      trust_score: report.trustScore,
      level: report.level,
      engine: report.engine,
      report,
      expires_at: new Date(
        Date.now() + (fetchFailure && !unsafeAddress ? TTL_UNREACHABLE_MS : TTL_READ_MS)
      )
    });
  } catch (err) {
    console.error('Could not cache verification report:', err instanceof Error ? err.message : err);
  }

  return report;
};

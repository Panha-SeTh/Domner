/**
 * "Is this link safe?" — the automated answer.
 *
 * Two doors onto the same pipeline:
 *
 *   POST /link-checks         one JSON report, once it is ready
 *   GET  /link-checks/stream  the same report, but each step as it lands
 *
 * The streaming door exists because a cold check takes several seconds — a
 * fetch, then a Gemini call — and a student staring at a spinner has no way to
 * tell a slow check from a hung one. Watching "Address checked → Page read →
 * Screened → Assessed by AI" tick past is also the point of the feature: the
 * report is meant to teach what to look at, not just hand down a number.
 *
 * Both require a signed-in account. Not for privacy — the reports are shared —
 * but because a miss costs a scrape and an AI call, and an open endpoint that
 * fetches arbitrary URLs on request is a free proxy for anyone who finds it.
 *
 * This sits alongside /verification-requests rather than replacing it: this
 * router is the machine's answer in seconds, that one is a person's answer in
 * hours. The pipeline's report is what a submission there now carries.
 */
import { Request, Response } from 'express';
import { isAuthenticated } from '../middleware/auth';
import User from '../models/User';
import { verifyUrl, type ReportStep } from '../utils/verifyPipeline';

const { linkCheckLimiter } = require('../../middleware/security');

const router = require('express').Router();

/** Longer than any real link; a guard against someone posting a novel. */
const MAX_URL = 2048;

const readUrl = (value: unknown): string | { error: string } => {
  if (typeof value !== 'string' || !value.trim()) {
    return { error: 'Send the link you want checked, as `url`.' };
  }
  if (value.length > MAX_URL) {
    return { error: 'That link is too long to check.' };
  }
  return value.trim();
};

/**
 * Re-checking is admin-only. It is the one way to spend AI quota deliberately
 * rather than incidentally, and a reviewer working the queue is the only person
 * with a reason to want a fresh answer for a link we checked yesterday.
 */
const mayRefresh = async (req: Request): Promise<boolean> => {
  const session = req.session as any;
  if (!session?.userId) return false;
  const user = await User.findById(session.userId);
  return user?.role === 'admin';
};

/**
 * Run the pipeline and answer with the finished report.
 *
 * A cache hit comes back in milliseconds; a cold check takes as long as the
 * site and the AI take. `cached` on the report says which happened.
 */
router.post('/', isAuthenticated, linkCheckLimiter, async (req: Request, res: Response) => {
  const url = readUrl(req.body?.url);
  if (typeof url !== 'string') return res.status(400).json({ error: url.error });

  const refresh = req.body?.refresh === true && (await mayRefresh(req));
  const report = await verifyUrl(url, {
    refresh,
    extraText: typeof req.body?.note === 'string' ? req.body.note.slice(0, 2000) : ''
  });

  res.json({ report });
});

/**
 * The same check, streamed as server-sent events.
 *
 * Events are `step` (one per stage, as it completes) and then exactly one of
 * `report` or `error`. The connection closes itself after the last event, so a
 * client that just listens until `report` never needs to call close().
 *
 * EventSource cannot set headers, so the URL travels as a query parameter and
 * the session cookie does the authenticating — which is why this is a GET.
 */
router.get('/stream', isAuthenticated, linkCheckLimiter, async (req: Request, res: Response) => {
  const url = readUrl(req.query.url);
  if (typeof url !== 'string') return res.status(400).json({ error: url.error });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    // `no-transform` and X-Accel-Buffering stop a proxy holding events back to
    // fill a buffer, which would defeat the entire purpose of streaming them.
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.flushHeaders?.();

  // Once the student navigates away the pipeline's remaining steps have nowhere
  // to go; writing to a dead socket throws, so every send checks this first.
  let open = true;
  req.on('close', () => {
    open = false;
  });

  const send = (event: string, payload: unknown): void => {
    if (!open || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const refresh = req.query.refresh === 'true' && (await mayRefresh(req));
    const report = await verifyUrl(url, {
      refresh,
      onStep: (step: ReportStep) => send('step', step)
    });
    send('report', report);
  } catch (err) {
    console.error('Link check stream failed:', err instanceof Error ? err.message : err);
    // The stream already has a 200, so a failure cannot be a status code —
    // it has to be an event the client knows to look for.
    send('error', { error: 'The check could not be completed. Please try again.' });
  } finally {
    if (open && !res.writableEnded) res.end();
  }
});

module.exports = router;

/**
 * The report cache: one row per URL, not per student who asked.
 *
 * Reads go through `findFresh`, which will not hand back an expired row — so a
 * caller can never accidentally serve a stale verdict by forgetting to check a
 * date. Expiry is the model's business, not the route's.
 */
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import db from '../db';
import { urlVerifications } from '../db/schema';
import type { VerificationReport } from '../utils/verifyPipeline';

export interface UrlVerificationRow {
  id: number;
  url_hash: string;
  normalized_url: string;
  hostname: string | null;
  trust_score: number;
  level: string;
  engine: string;
  report: VerificationReport;
  hit_count: number;
  checked_at: Date;
  expires_at: Date;
}

export interface SaveInput {
  url_hash: string;
  normalized_url: string;
  hostname: string | null;
  trust_score: number;
  level: string;
  engine: string;
  report: VerificationReport;
  expires_at: Date;
}

/** A cached report, or null when there is none or it has gone stale. */
const findFresh = async (urlHash: string): Promise<UrlVerificationRow | null> => {
  const [row] = await db
    .select()
    .from(urlVerifications)
    .where(and(eq(urlVerifications.url_hash, urlHash), gt(urlVerifications.expires_at, new Date())))
    .limit(1);

  return (row as UrlVerificationRow) ?? null;
};

/**
 * Writes a report, replacing any earlier one for the same URL.
 *
 * ON CONFLICT rather than a check-then-insert: two students can submit the same
 * link in the same second, and the loser of that race should overwrite rather
 * than throw. `hit_count` is deliberately left out of the update so a re-check
 * does not reset how popular we know the link to be.
 */
const save = async (input: SaveInput): Promise<void> => {
  await db
    .insert(urlVerifications)
    .values({ ...input, checked_at: new Date() })
    .onConflictDoUpdate({
      target: urlVerifications.url_hash,
      set: {
        normalized_url: input.normalized_url,
        hostname: input.hostname,
        trust_score: input.trust_score,
        level: input.level,
        engine: input.engine,
        report: input.report,
        checked_at: new Date(),
        expires_at: input.expires_at
      }
    });
};

/**
 * Counts one cache hit. Fire-and-forget by design — this is a popularity
 * statistic, and a student's report must not wait on it or fail with it.
 */
const recordHit = async (urlHash: string): Promise<void> => {
  try {
    await db
      .update(urlVerifications)
      .set({ hit_count: sql`${urlVerifications.hit_count} + 1` })
      .where(eq(urlVerifications.url_hash, urlHash));
  } catch (err) {
    console.error('Could not count cache hit:', err instanceof Error ? err.message : err);
  }
};

/** Drops expired rows. Called by the nightly cron alongside the attachment sweep. */
const purgeExpired = async (): Promise<{ deleted: number }> => {
  const deleted = await db
    .delete(urlVerifications)
    .where(lt(urlVerifications.expires_at, new Date()))
    .returning({ id: urlVerifications.id });

  return { deleted: deleted.length };
};

export default { findFresh, save, recordHit, purgeExpired };

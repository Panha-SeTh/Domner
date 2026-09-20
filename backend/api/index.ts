/**
 * The serverless entry point (Vercel).
 *
 * This used to be `export default app` and nothing else, which quietly skipped
 * something the long-running entry point does: `src/server.ts` calls
 * `applyMigrations` before it listens, so a Docker or UpCloud deploy brings its
 * own schema up to date. Nothing did that here, so a serverless deployment kept
 * whatever schema the database happened to have when it was first built.
 *
 * That is not a theoretical gap. Shipping the automated link checker added a
 * `url_verifications` table and an `auto_report` column, and without them this
 * deployment would not merely lack the new feature — the verification queue,
 * which selects `auto_report`, would start failing on a page that works today.
 *
 * So the schema is applied once per cold start, before the first request is
 * served. Every statement is `IF NOT EXISTS`, so on a warm database this is a
 * few cheap catalogue lookups, paid once per process rather than per request.
 * A failure is logged and the memo cleared, so the next cold start retries
 * instead of a single bad boot poisoning the process for its whole life.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import app from '../src/app';
import pool from '../src/config/db';
import { applyMigrations } from '../src/seeds/schema';

let schemaReady: Promise<void> | null = null;

const ensureSchema = (): Promise<void> => {
  if (!schemaReady) {
    schemaReady = applyMigrations(pool).catch(err => {
      console.error('Failed to apply migrations on cold start:', err);
      // Clearing the memo lets the next invocation try again. Requests in
      // flight still proceed — a missing column fails far more loudly than a
      // blank page, and refusing to serve at all would turn a partial outage
      // into a total one.
      schemaReady = null;
    });
  }
  return schemaReady;
};

export default async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
  await ensureSchema();
  (app as unknown as (request: IncomingMessage, response: ServerResponse) => void)(req, res);
};

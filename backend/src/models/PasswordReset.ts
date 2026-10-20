import crypto from 'crypto';
import pool from '../config/db';

/**
 * One-shot codes for "I forgot my password" / "let me add a password to my
 * Google account".
 *
 * The shape mirrors the email-verification flow: a six-digit code and a
 * magic-link token, both stored hashed, both valid for 15 minutes, only the
 * newest one live per user.
 *
 * The table is created on first use with CREATE TABLE IF NOT EXISTS, the same
 * way `routes/inquiries.ts` handles its own table, so deploying this needs no
 * migration step on the production database.
 */

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Codes and magic links both expire 15 minutes after they are issued. */
const TTL_MS = 15 * 60 * 1000;

let tableEnsured = false;
async function ensureTable(): Promise<void> {
  if (tableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS password_resets_user_id_idx ON password_resets (user_id);
  `);
  tableEnsured = true;
}

const PasswordReset = {
  /**
   * Issues a code, and optionally a magic-link token that is equally valid.
   *
   * Both are stored hashed and share one expiry, so `findValidCode` needs no
   * branch: typing the six digits and clicking the emailed link are the same
   * lookup. Any previous codes for the user are cleared first, so only the
   * newest is ever live.
   */
  create: async (userId: number, code: string, uuidToken?: string): Promise<void> => {
    await ensureTable();

    const expiresAt = new Date(Date.now() + TTL_MS);
    const rows = [
      { user_id: userId, code: hashToken(code), expires_at: expiresAt },
    ];
    if (uuidToken) rows.push({ user_id: userId, code: hashToken(uuidToken), expires_at: expiresAt });

    await pool.query('DELETE FROM password_resets WHERE user_id = $1', [userId]);
    for (const row of rows) {
      await pool.query(
        'INSERT INTO password_resets (user_id, code, expires_at) VALUES ($1, $2, $3)',
        [row.user_id, row.code, row.expires_at]
      );
    }
  },

  findValidCode: async (userId: number, code: string): Promise<boolean> => {
    await ensureTable();
    const res = await pool.query(
      `SELECT id FROM password_resets
        WHERE user_id = $1 AND code = $2 AND expires_at > NOW()
        LIMIT 1`,
      [userId, hashToken(code)]
    );
    return res.rowCount !== null && res.rowCount > 0;
  },

  /** Resolves a magic-link token to the user it belongs to. */
  findUserIdByToken: async (token: string): Promise<number | null> => {
    await ensureTable();
    const res = await pool.query(
      `SELECT user_id FROM password_resets
        WHERE code = $1 AND expires_at > NOW()
        LIMIT 1`,
      [hashToken(token)]
    );
    return res.rows.length > 0 ? Number(res.rows[0].user_id) : null;
  },

  deleteByUserId: async (userId: number): Promise<void> => {
    await ensureTable();
    await pool.query('DELETE FROM password_resets WHERE user_id = $1', [userId]);
  },
};

export default PasswordReset;

import crypto from 'crypto';
import pool from '../config/db';

/**
 * One-shot tokens that hand a finished Google sign-in over to the frontend.
 *
 * The problem this solves: Google sends the user back to the API's own host
 * (the registered redirect URI), so the session cookie that is created there
 * belongs to *that* host. When the site lives on another domain, the browser
 * will not send that cookie with the site's requests — and a session cookie
 * that never comes back means the person is signed in for exactly one
 * request and then signed out again.
 *
 * So the callback does not create a session. It creates a short-lived token
 * and sends the browser to the site with that token. The site exchanges it
 * for a session, and the cookie is written on the site's own domain — where
 * the browser will always send it back.
 *
 * The token is stored hashed, expires after two minutes, and is deleted as
 * soon as it is used.
 */

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** A handover is only good for the length of a redirect. */
const TTL_MS = 2 * 60 * 1000;

let tableEnsured = false;
async function ensureTable(): Promise<void> {
  if (tableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS oauth_handovers (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  tableEnsured = true;
}

const OAuthHandover = {
  /** Issues a handover token for a user and returns the plain token. */
  create: async (userId: number): Promise<string> => {
    await ensureTable();

    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + TTL_MS);

    await pool.query('DELETE FROM oauth_handovers WHERE expires_at < NOW()');
    await pool.query(
      'INSERT INTO oauth_handovers (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [userId, hashToken(token), expiresAt]
    );

    return token;
  },

  /**
   * Resolves a handover token to the user it belongs to, and spends it.
   *
   * Returns null for a token that was never issued, has already been used, or
   * has expired — the three cases are indistinguishable on purpose.
   */
  consume: async (token: string): Promise<number | null> => {
    await ensureTable();

    const res = await pool.query(
      `DELETE FROM oauth_handovers
        WHERE token = $1 AND expires_at > NOW()
        RETURNING user_id`,
      [hashToken(String(token || ''))]
    );

    return res.rows.length > 0 ? Number(res.rows[0].user_id) : null;
  },
};

export default OAuthHandover;

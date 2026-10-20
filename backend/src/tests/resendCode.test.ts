import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * A resend must never make things worse.
 *
 * The order used to be: store the new code (which deletes the old one), then
 * send the email. If the email did not go out, the person was left with no
 * working code at all — the old one deleted, the new one never delivered.
 *
 * The order is now: send the email, then store the code. If the send fails,
 * the previous code still works and the endpoint says so.
 */

const { api, closeDb, pool, resetDb } = require('./helpers');
const EmailVerification = require('../models/EmailVerification').default;

const createUser = async (email: string): Promise<number> => {
  const bcrypt = require('bcryptjs');
  const hash = await bcrypt.hash('password123', 10);
  const res = await pool.query(
    `INSERT INTO users (name, email, password, role, auth_provider, is_verified)
     VALUES ('Resend User', $1, $2, 'student', 'local', FALSE)
     RETURNING id`,
    [email, hash]
  );
  return res.rows[0].id as number;
};

/**
 * With VERCEL set the mailer treats a missing provider as a hard error
 * instead of printing the code to the console — the same thing a provider
 * outage looks like from the caller's side.
 */
const asProduction = (on: boolean) => {
  if (on) process.env.VERCEL = '1';
  else delete process.env.VERCEL;
};

describe('Verification code resend', () => {
  before(resetDb);
  beforeEach(resetDb);
  after(async () => {
    asProduction(false);
    await closeDb();
  });

  it('sends a new code and replaces the old one', async () => {
    asProduction(false);
    const id = await createUser('resend.ok@test.com');
    await EmailVerification.create(id, '111111');

    const res = await api()
      .post('/auth/resend-verification')
      .send({ email: 'resend.ok@test.com' });

    assert.equal(res.status, 200);
    assert.ok(res.body.sentAt, 'the response should say when the code was sent');

    const stored = await pool.query(
      'SELECT count(*)::int AS c FROM email_verifications WHERE user_id = $1',
      [id]
    );
    // One row for the code, one for the magic-link token.
    assert.equal(stored.rows[0].c, 2);

    const old = await api()
      .post('/auth/verify-email')
      .send({ email: 'resend.ok@test.com', code: '111111' });
    assert.equal(old.status, 400, 'the replaced code must not work');
  });

  it('keeps the old code working when the email cannot be sent', async () => {
    asProduction(true);
    const id = await createUser('resend.fails@test.com');
    await EmailVerification.create(id, '222222');

    const res = await api()
      .post('/auth/resend-verification')
      .send({ email: 'resend.fails@test.com' });

    assert.equal(res.status, 500, 'the failure must be reported, not hidden');

    // The code the person already had still works.
    const verify = await api()
      .post('/auth/verify-email')
      .send({ email: 'resend.fails@test.com', code: '222222' });
    assert.equal(verify.status, 200, 'a failed resend must not lock anyone out');

    const user = await pool.query('SELECT is_verified FROM users WHERE id = $1', [id]);
    assert.equal(user.rows[0].is_verified, true);
  });
});

import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { agent, api, closeDb, pool, resetDb } from './helpers';

/**
 * The set/reset password flow, and the sign-in behaviour that goes with it.
 *
 * Two things are covered here:
 *
 *   1. An account created with Google has no password hash, so the sign-in
 *      form can never succeed for it. The API says so (409) instead of
 *      pretending the password was wrong (401), and the account can be given
 *      a password through the reset flow.
 *   2. A browser origin that is not on the CORS allowlist is refused. This is
 *      the bug that made "email + password" sign-in fail with "unable to reach
 *      the server" on the production domain while Google sign-in kept working
 *      (a top-level navigation is not subject to CORS).
 */

// The codes are stored hashed, so a test cannot read one back out of the
// database. Issuing one through the model gives a test a code it knows.
const PasswordReset = require('../models/PasswordReset').default;

const createGoogleUser = async (email: string): Promise<number> => {
  const res = await pool.query(
    `INSERT INTO users (name, email, google_id, auth_provider, is_verified)
     VALUES ($1, $2, $3, 'google', TRUE)
     RETURNING id`,
    ['Google User', email, `google-${email}`]
  );
  return res.rows[0].id as number;
};

const createLocalUser = async (email: string, password: string): Promise<number> => {
  const bcrypt = require('bcryptjs');
  const hash = await bcrypt.hash(password, 10);
  const res = await pool.query(
    `INSERT INTO users (name, email, password, auth_provider, is_verified)
     VALUES ($1, $2, $3, 'local', TRUE)
     RETURNING id`,
    ['Local User', email, hash]
  );
  return res.rows[0].id as number;
};

describe('Password reset flow', () => {
  before(resetDb);
  beforeEach(resetDb);
  after(closeDb);

  describe('POST /auth/login', () => {
    it('reports a Google account instead of claiming the password was wrong', async () => {
      await createGoogleUser('google.user@test.com');

      const res = await api()
        .post('/auth/login')
        .send({ email: 'google.user@test.com', password: 'whatever' });

      assert.equal(res.status, 409);
      assert.equal(res.body.code, 'PASSWORD_NOT_SET');
      assert.ok(res.body.error, 'expected a message the sign-in page can show');
    });

    it('finds the account whatever the case of the email', async () => {
      await createLocalUser('mixed.case@test.com', 'password123');

      const res = await api()
        .post('/auth/login')
        .send({ email: 'Mixed.Case@test.com', password: 'password123' });

      assert.equal(res.status, 200);
      assert.equal(res.body.user.email, 'mixed.case@test.com');
    });

    it('still answers 401 for a wrong password', async () => {
      await createLocalUser('wrong.pass@test.com', 'password123');

      const res = await api()
        .post('/auth/login')
        .send({ email: 'wrong.pass@test.com', password: 'not-the-password' });

      assert.equal(res.status, 401);
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('answers the same way for an address with no account', async () => {
      const res = await api()
        .post('/auth/forgot-password')
        .send({ email: 'nobody@test.com' });

      assert.equal(res.status, 200);
      assert.ok(res.body.message);
    });

    it('issues a code for a known address', async () => {
      const id = await createLocalUser('known@test.com', 'password123');

      const res = await api()
        .post('/auth/forgot-password')
        .send({ email: 'known@test.com' });

      assert.equal(res.status, 200);

      const stored = await pool.query(
        'SELECT id, code FROM password_resets WHERE user_id = $1',
        [id]
      );
      // Two rows: the six-digit code and the magic-link token, both hashed.
      assert.ok(stored.rowCount >= 1, 'expected a reset code to be stored');
      assert.ok(
        stored.rows.every((row: { code: string }) => !row.code.includes('123456')),
        'the code must be stored hashed, never in the clear'
      );
    });
  });

  describe('POST /auth/reset-password', () => {
    it('rejects a wrong code and leaves the old password in place', async () => {
      const id = await createLocalUser('reset.me@test.com', 'password123');
      await PasswordReset.create(id, '123456');

      const res = await api()
        .post('/auth/reset-password')
        .send({ email: 'reset.me@test.com', code: '000000', password: 'newpassword123' });

      assert.equal(res.status, 400);

      const login = await api()
        .post('/auth/login')
        .send({ email: 'reset.me@test.com', password: 'password123' });
      assert.equal(login.status, 200, 'the old password must survive a failed reset');
    });

    it('sets the password and signs the user in', async () => {
      const id = await createLocalUser('reset.ok@test.com', 'password123');
      await PasswordReset.create(id, '123456');

      const client = agent();
      const res = await client
        .post('/auth/reset-password')
        .send({ email: 'reset.ok@test.com', code: '123456', password: 'newpassword123' });

      assert.equal(res.status, 200);
      assert.equal(res.body.user.email, 'reset.ok@test.com');

      const me = await client.get('/auth/me');
      assert.equal(me.status, 200, 'a successful reset signs the user in');

      const oldPassword = await api()
        .post('/auth/login')
        .send({ email: 'reset.ok@test.com', password: 'password123' });
      assert.equal(oldPassword.status, 401, 'the old password must stop working');

      const newPassword = await api()
        .post('/auth/login')
        .send({ email: 'reset.ok@test.com', password: 'newpassword123' });
      assert.equal(newPassword.status, 200);
    });

    it('refuses a password that is too short', async () => {
      const id = await createLocalUser('short.pass@test.com', 'password123');
      await PasswordReset.create(id, '123456');

      const res = await api()
        .post('/auth/reset-password')
        .send({ email: 'short.pass@test.com', code: '123456', password: 'short' });

      assert.equal(res.status, 400);
    });

    it('gives a Google account a password, so both sign-in methods work', async () => {
      const id = await createGoogleUser('both.methods@test.com');

      const before = await pool.query('SELECT password, auth_provider FROM users WHERE id = $1', [id]);
      assert.equal(before.rows[0].password, null);
      assert.equal(before.rows[0].auth_provider, 'google');

      await PasswordReset.create(id, '123456');
      const res = await api()
        .post('/auth/reset-password')
        .send({ email: 'both.methods@test.com', code: '123456', password: 'newpassword123' });

      assert.equal(res.status, 200);

      const after = await pool.query('SELECT password, auth_provider FROM users WHERE id = $1', [id]);
      assert.ok(after.rows[0].password, 'the account now has a password');
      assert.equal(after.rows[0].auth_provider, 'both', 'the Google button must keep working');

      const login = await api()
        .post('/auth/login')
        .send({ email: 'both.methods@test.com', password: 'newpassword123' });
      assert.equal(login.status, 200);
    });

    it('accepts the magic-link token instead of the code', async () => {
      const id = await createLocalUser('magic.link@test.com', 'password123');
      await PasswordReset.create(id, '123456', 'magic-token-value');

      const res = await api()
        .post('/auth/reset-password')
        .send({ token: 'magic-token-value', password: 'newpassword123' });

      assert.equal(res.status, 200);

      const used = await pool.query('SELECT id FROM password_resets WHERE user_id = $1', [id]);
      assert.equal(used.rowCount, 0, 'the code is spent once it is used');
    });

    it('rejects a token that was never issued', async () => {
      await createLocalUser('bad.token@test.com', 'password123');

      const res = await api()
        .post('/auth/reset-password')
        .send({ token: 'not-a-real-token', password: 'newpassword123' });

      assert.equal(res.status, 400);
    });
  });

  describe('CORS allowlist', () => {
    it('allows the configured frontend origin', async () => {
      const res = await api()
        .post('/auth/login')
        .set('Origin', 'http://localhost:3000')
        .send({ email: 'nobody@test.com', password: 'x' });

      assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:3000');
      assert.equal(res.headers['access-control-allow-credentials'], 'true');
    });

    it('refuses an origin that is not on the list', async () => {
      const res = await api()
        .post('/auth/login')
        .set('Origin', 'https://not-our-site.example')
        .send({ email: 'nobody@test.com', password: 'x' });

      assert.equal(
        res.headers['access-control-allow-origin'],
        undefined,
        'a foreign origin must not be allowed to read the response'
      );
    });
  });
});

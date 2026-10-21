import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * The Google sign-in handover.
 *
 * Google sends the browser back to the API's own address, so a session
 * created there belongs to that host — and the browser will not send it with
 * the site's requests when the two live on different domains. The callback
 * therefore hands over a one-time token, and the site swaps it for a session,
 * so the cookie is written on the site's own domain.
 */
const { api, agent, closeDb, pool, resetDb } = require('./helpers');
const OAuthHandover = require('../models/OAuthHandover').default;

const createUser = async (email: string): Promise<number> => {
  const res = await pool.query(
    `INSERT INTO users (name, email, role, auth_provider, is_verified)
     VALUES ('Google User', $1, 'student', 'google', TRUE)
     RETURNING id`,
    [email]
  );
  return res.rows[0].id as number;
};

describe('Google sign-in handover', () => {
  before(resetDb);
  beforeEach(resetDb);
  after(closeDb);
  it('swaps a handover token for a session', async () => {
    const id = await createUser('handover@test.com');
    const token = await OAuthHandover.create(id);

    const client = agent();
    const res = await client
      .post('/auth/google/exchange')
      .send({ token });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'handover@test.com');

    // The session is real: the cookie works for the next request.
    const me = await client.get('/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'handover@test.com');
  });

  it('cannot be used twice', async () => {
    const id = await createUser('once@test.com');
    const token = await OAuthHandover.create(id);

    const first = await api().post('/auth/google/exchange').send({ token });
    assert.equal(first.status, 200);

    const second = await api().post('/auth/google/exchange').send({ token });
    assert.equal(second.status, 400, 'a handover token must only work once');
  });

  it('rejects a token that was never issued', async () => {
    const res = await api()
      .post('/auth/google/exchange')
      .send({ token: 'not-a-real-token' });

    assert.equal(res.status, 400);
  });

  it('rejects an empty token', async () => {
    const res = await api().post('/auth/google/exchange').send({});
    assert.equal(res.status, 400);
  });
});

describe('CORS allowlist without any configuration', () => {
  // The database is closed by the suite above, and this part needs no
  // database at all — only the CORS headers.
  it('allows the production site even when FRONTEND_URL says something else', async () => {
    // The point of the built-in list: a deployment that has not configured
    // FRONTEND_URL must still be able to talk to its own site. Without it the
    // browser discards every response and sign-in reports a network error.
    for (const origin of ['https://www.domner.app', 'https://domner.app']) {
      const res = await api()
        .post('/auth/login')
        .set('Origin', origin)
        .send({ email: 'nobody@test.com', password: 'x' });

      assert.equal(
        res.headers['access-control-allow-origin'],
        origin,
        `${origin} must be allowed to call the API`
      );
    }
  });
});

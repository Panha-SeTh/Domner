import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * The session cookie and the CORS allowlist in the production layout.
 *
 * The API lives on api.domner.app and the site on www.domner.app: same
 * registrable domain, so the session cookie can be a normal first-party
 * cookie (Domain=.domner.app) instead of a third-party one the browser may
 * drop. The cookie's domain is fixed when the app is loaded, so the
 * environment has to say so before the app is imported — hence require()
 * rather than a static import.
 */
process.env.COOKIE_DOMAIN = '.domner.app';
process.env.FRONTEND_URL = 'https://www.domner.app';
process.env.API_URL = 'https://api.domner.app';
process.env.ALLOWED_ORIGINS = 'https://www.domner.app,https://domner.app';

const { api, agent, closeDb, pool, resetDb } = require('./helpers');

const createUser = async (email: string, password: string): Promise<number> => {
  const bcrypt = require('bcryptjs');
  const hash = await bcrypt.hash(password, 10);
  const res = await pool.query(
    `INSERT INTO users (name, email, password, role, auth_provider, is_verified)
     VALUES ('Cookie User', $1, $2, 'student', 'local', TRUE)
     RETURNING id`,
    [email, hash]
  );
  return res.rows[0].id as number;
};

describe('Production session cookie', () => {
  before(resetDb);
  after(closeDb);

  it('sets the cookie on the shared domain, so the browser keeps it', async () => {
    await createUser('cookie@test.com', 'password123');

    const client = agent();
    const res = await client
      .post('/auth/login')
      .send({ email: 'cookie@test.com', password: 'password123' });

    assert.equal(res.status, 200);

    const cookies = res.headers['set-cookie'] || [];
    const session = cookies.find((c: string) => c.startsWith('connect.sid='));
    assert.ok(session, `expected a session cookie, got: ${JSON.stringify(cookies)}`);

    assert.match(
      session,
      /Domain=\.domner\.app/i,
      'the cookie must be set on the shared domain, not bound to one host'
    );
    assert.match(session, /HttpOnly/i, 'the cookie must stay out of reach of scripts');
  });

  it('allows the site origin and the extra origins from ALLOWED_ORIGINS', async () => {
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

  it('still refuses an origin that is not on the list', async () => {
    const res = await api()
      .post('/auth/login')
      .set('Origin', 'https://not-our-site.example')
      .send({ email: 'nobody@test.com', password: 'x' });

    assert.equal(res.headers['access-control-allow-origin'], undefined);
  });
});

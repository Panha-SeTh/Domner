import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, closeDb, resetDb } from './helpers';
import pool from '../config/db';

describe('Inquiries API (/inquiries)', () => {
  before(resetDb);
  beforeEach(resetDb);
  after(closeDb);

  it('rejects submissions with missing organization', async () => {
    const res = await api()
      .post('/inquiries')
      .send({
        organization: '',
        contact: 'telegram @tester',
        message: 'Hello, we would like to promote an event.'
      });

    assert.equal(res.status, 400);
    assert.match(res.body.error, /organization name is required/i);
  });

  it('rejects submissions with missing contact info', async () => {
    const res = await api()
      .post('/inquiries')
      .send({
        organization: 'National University of Management',
        contact: '',
        message: 'Hello, we would like to promote an event.'
      });

    assert.equal(res.status, 400);
    assert.match(res.body.error, /contact information.*is required/i);
  });

  it('rejects submissions with missing message', async () => {
    const res = await api()
      .post('/inquiries')
      .send({
        organization: 'National University of Management',
        contact: 'contact@num.edu.kh',
        message: '   '
      });

    assert.equal(res.status, 400);
    assert.match(res.body.error, /message cannot be empty/i);
  });

  it('successfully creates an inquiry record and returns 201', async () => {
    const res = await api()
      .post('/inquiries')
      .send({
        organization: 'Institute of Technology of Cambodia',
        contact: 'info@itc.edu.kh',
        message: 'We are hosting a robotics workshop and would like to promote it on Domner.',
        sourcePage: 'workshops'
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(typeof res.body.id === 'number');

    if (pool) {
      const dbCheck = await pool.query('SELECT * FROM inquiries WHERE id = $1', [res.body.id]);
      assert.equal(dbCheck.rows.length, 1);
      assert.equal(dbCheck.rows[0].organization, 'Institute of Technology of Cambodia');
      assert.equal(dbCheck.rows[0].contact, 'info@itc.edu.kh');
      assert.equal(dbCheck.rows[0].source_page, 'workshops');
    }
  });
});

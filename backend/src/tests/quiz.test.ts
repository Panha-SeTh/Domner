/**
 * The quiz endpoints, end to end against the throwaway test database. The quiz
 * is members-only: every endpoint needs a signed-in account. Also covers what
 * happens when the catalogue changes under a saved result.
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  api,
  closeDb,
  insertCareer,
  insertMajor,
  insertScholarship,
  insertUniversity,
  pool,
  registerAndLogin,
  resetDb
} from './helpers';

const TECH = {
  1: 'school', 2: 'pay', 3: '600_1500', 4: 'computers', 5: 'ict', 6: 'app', 7: 'techco', 8: 'ai',
  9: 'hacked', 10: 'logical', 11: 'love', 12: 'solo', 13: 'desk', 14: 'steps', 15: 'high_pay', 16: 'helpful'
};

/** A small, real-shaped catalogue: one major worth recommending and the things it links to. */
const seedCatalogue = async () => {
  await insertMajor({
    name: 'Computer Science',
    field: 'Technology & Computing',
    related_careers: [],
    universities: ['CADT', 'AUPP'],
    related_scholarships: ['Techo Digital Talent Scholarship']
  });
  await insertMajor({
    name: 'Artificial Intelligence',
    field: 'Technology & Computing',
    related_careers: [],
    universities: ['CADT'],
    related_scholarships: []
  });
  await insertCareer({ title: 'Software Developer', growth_outlook: 'High', related_majors: ['Computer Science'] });
  await insertUniversity({
    name: 'Cambodia Academy of Digital Technology',
    short_name: 'CADT',
    slug: 'cadt',
    type: 'Public',
    tuition_range: '$2,500 / year'
  });
  await insertUniversity({
    name: 'American University of Phnom Penh',
    short_name: 'AUPP',
    slug: 'aupp',
    type: 'International',
    tuition_range: '$3,000 / semester'
  });
  await insertScholarship({
    title: 'Techo Digital Talent Scholarship 2026',
    provider: 'AUPP / MPTC',
    field_of_study: 'AI, Cybersecurity, ICT',
    deadline: new Date('2099-01-01T00:00:00Z')
  });
  await insertScholarship({
    title: 'Flagged AUPP Grant',
    provider: 'AUPP',
    field_of_study: 'All majors',
    verified_status: 'flagged',
    safety_warnings: ['Link points to a social media post rather than an official application page.']
  });
};

const KHMER = /[ក-៿]/;

const names = (list: Array<Record<string, any>>, key: string) => list.map(item => item[key]);

/** A signed-in student, for the endpoints that are now members-only. */
let student: Awaited<ReturnType<typeof registerAndLogin>>['client'];

describe('Quiz API', () => {
  before(resetDb);
  beforeEach(async () => {
    await resetDb();
    student = (await registerAndLogin({ email: 'member@test.com' })).client;
  });
  after(closeDb);

  describe('GET /quiz/questions', () => {
    it('is for members only: someone who is not signed in is refused, and told why', async () => {
      const res = await api().get('/quiz/questions');
      assert.equal(res.status, 401);
      assert.equal(typeof res.body.error, 'string');
      assert.equal(res.body.questions, undefined, 'the questions themselves are not sent');
    });

    it('returns all sixteen questions to a signed-in student', async () => {
      const res = await student.get('/quiz/questions');

      assert.equal(res.status, 200);
      assert.equal(res.body.version, 1);
      assert.equal(res.body.minAnswers, 8);
      assert.deepEqual(names(res.body.questions, 'id'), Array.from({ length: 16 }, (_, i) => i + 1));
    });

    it('gives each question its wording, section and options, and each option only an id and text', async () => {
      const { body } = await student.get('/quiz/questions');

      for (const question of body.questions) {
        assert.deepEqual(Object.keys(question).sort(), ['id', 'options', 'section', 'text']);
        for (const option of question.options) {
          assert.deepEqual(Object.keys(option).sort(), ['id', 'text']);
        }
      }
    });

    it('is in English by default, and says so', async () => {
      const { body } = await student.get('/quiz/questions');
      assert.equal(body.locale, 'en');
      assert.equal(body.questions[0].text, 'Where are you right now?');
      assert.doesNotMatch(JSON.stringify(body), KHMER);
    });

    it('returns the Khmer wording for ?locale=km, with exactly the same ids', async () => {
      const english = (await student.get('/quiz/questions')).body;
      const khmer = (await student.get('/quiz/questions?locale=km')).body;

      assert.equal(khmer.locale, 'km');
      assert.equal(khmer.version, english.version);
      assert.deepEqual(names(khmer.questions, 'id'), names(english.questions, 'id'));
      for (const [i, question] of khmer.questions.entries()) {
        assert.match(question.text, KHMER);
        assert.deepEqual(names(question.options, 'id'), names(english.questions[i].options, 'id'));
        for (const option of question.options) assert.match(option.text, KHMER);
      }
    });

    it('falls back to English for a language it does not have, instead of failing', async () => {
      for (const query of ['?locale=fr', '?locale=', '?locale=KM', '?locale=km&locale=en']) {
        const res = await student.get(`/quiz/questions${query}`);
        assert.equal(res.status, 200, query);
        assert.equal(res.body.locale, 'en', query);
      }
    });

    it('serves Khmer as real UTF-8 that survives the trip', async () => {
      const res = await student.get('/quiz/questions?locale=km');
      assert.match(res.headers['content-type'], /charset=utf-8/i);
      assert.equal(res.body.questions[15].options[0].text, 'បាទ/ចាស ខ្ញុំត្រូវតែមាន');
    });

    it('does not reveal the scoring: no points, preferences or reasons anywhere in the response', async () => {
      const res = await student.get('/quiz/questions');
      assert.ok(!/points|preference|because|TECH|ANALYTICAL|CREATIVE/.test(res.text));
    });
  });

  describe('POST /quiz/recommendations', () => {
    it('is for members only: someone who is not signed in is refused and gets no recommendation', async () => {
      await seedCatalogue();
      const res = await api().post('/quiz/recommendations').send({ answers: TECH });
      assert.equal(res.status, 401);
      assert.equal(res.body.majors, undefined);
    });

    it('scores a signed-in student\'s answers', async () => {
      await seedCatalogue();
      const res = await student.post('/quiz/recommendations').send({ answers: TECH });
      assert.equal(res.status, 200);
    });

    it('writes the reasons in Khmer for ?locale=km, and in English otherwise', async () => {
      await seedCatalogue();
      const english = (await student.post('/quiz/recommendations').send({ answers: TECH })).body;
      const khmer = (await student.post('/quiz/recommendations?locale=km').send({ answers: TECH })).body;

      assert.equal(english.locale, 'en');
      assert.equal(khmer.locale, 'km');
      for (const m of english.majors) for (const r of m.reasons) assert.doesNotMatch(r.text, KHMER);
      for (const m of khmer.majors) {
        assert.ok(m.reasons.length > 0);
        for (const r of m.reasons) assert.match(r.text, KHMER);
      }
    });

    it('gives the same recommendation in either language, since answers are ids', async () => {
      await seedCatalogue();
      const english = (await student.post('/quiz/recommendations').send({ answers: TECH })).body;
      const khmer = (await student.post('/quiz/recommendations?locale=km').send({ answers: TECH })).body;

      assert.deepEqual(names(khmer.majors.map((m: any) => m.major), 'name'), names(english.majors.map((m: any) => m.major), 'name'));
      assert.deepEqual(khmer.sections, english.sections);
    });

    it('recommends a major with its careers, universities and scholarships', async () => {
      await seedCatalogue();
      const { body } = await student.post('/quiz/recommendations').send({ answers: TECH });

      const [top] = body.majors;
      assert.equal(top.major.name, 'Computer Science');
      assert.equal(top.match, 'strong');
      assert.ok(top.reasons.length > 0);
      assert.deepEqual(names(top.careers, 'title'), ['Software Developer']);
      assert.deepEqual(names(top.universities, 'shortName'), ['CADT', 'AUPP']);
      assert.deepEqual(names(top.scholarships, 'title'), ['Techo Digital Talent Scholarship 2026']);
      assert.equal(body.answered, 16);
    });

    it('marks universities against the student\'s budget', async () => {
      await seedCatalogue();
      const { body } = await student.post('/quiz/recommendations').send({ answers: TECH });

      const flags = Object.fromEntries(body.majors[0].universities.map((u: any) => [u.shortName, u.withinBudget]));
      assert.deepEqual(flags, { CADT: true, AUPP: false });
    });

    it('never recommends a flagged scholarship', async () => {
      await seedCatalogue();
      const { body } = await student.post('/quiz/recommendations').send({ answers: { ...TECH, 16: 'must' } });

      const titles = body.majors.flatMap((m: any) => names(m.scholarships, 'title'));
      assert.ok(!titles.includes('Flagged AUPP Grant'));
    });

    it('stores nothing', async () => {
      await seedCatalogue();
      await student.post('/quiz/recommendations').send({ answers: TECH });

      const { rows } = await pool.query('SELECT count(*)::int AS n FROM quiz_results');
      assert.equal(rows[0].n, 0);
    });

    it('reflects the catalogue as it is now: an archived major disappears', async () => {
      await seedCatalogue();
      await pool.query(`UPDATE majors SET archived_at = NOW() WHERE name = 'Computer Science'`);

      const { body } = await student.post('/quiz/recommendations').send({ answers: TECH });
      assert.ok(!names(body.majors.map((m: any) => m.major), 'name').includes('Computer Science'));
    });

    it('reflects the catalogue as it is now: an archived university disappears', async () => {
      await seedCatalogue();
      await pool.query(`UPDATE universities SET archived_at = NOW() WHERE slug = 'cadt'`);

      const { body } = await student.post('/quiz/recommendations').send({ answers: TECH });
      assert.deepEqual(names(body.majors[0].universities, 'shortName'), ['AUPP']);
    });

    it('answers with an empty list, not an error, when the catalogue is empty', async () => {
      const res = await student.post('/quiz/recommendations').send({ answers: TECH });
      assert.equal(res.status, 200);
      assert.deepEqual(res.body.majors, []);
      assert.deepEqual(res.body.notes, ['no_matches']);
    });

    it('says the answers gave too little to go on', async () => {
      await seedCatalogue();
      const blank = { 1: 'school', 3: '600_1500', 4: 'unsure', 5: 'unsure', 11: 'avoid', 12: 'small', 15: 'stable', 16: 'no' };
      const { body } = await student.post('/quiz/recommendations').send({ answers: blank });

      assert.deepEqual(body.majors, []);
      assert.deepEqual(body.notes, ['low_signal']);
    });

    it('orders the page for a working student who needs a scholarship', async () => {
      await seedCatalogue();
      const { body } = await student
        .post('/quiz/recommendations')
        .send({ answers: { ...TECH, 1: 'working', 16: 'must' } });

      assert.deepEqual(body.sections, ['careers', 'scholarships', 'majors', 'universities']);
    });

    describe('refuses bad input with a 400 and a reason', () => {
      const bad: Array<[string, unknown]> = [
        ['no body at all', undefined],
        ['answers missing', {}],
        ['answers not an object', { answers: 'computers' }],
        ['answers an array', { answers: ['computers'] }],
        ['answers null', { answers: null }],
        ['an unknown question', { answers: { ...TECH, 99: 'computers' } }],
        ['a non-numeric question id', { answers: { ...TECH, four: 'computers' } }],
        ['an unknown option', { answers: { ...TECH, 4: 'juggling' } }],
        ['an option from another question', { answers: { ...TECH, 4: 'ict' } }],
        ['an option that is not a string', { answers: { ...TECH, 4: 7 } }],
        ['too few answers', { answers: { 4: 'computers', 5: 'ict' } }]
      ];

      for (const [label, body] of bad) {
        it(label, async () => {
          const res = await student.post('/quiz/recommendations').send(body as object);
          assert.equal(res.status, 400);
          assert.equal(typeof res.body.error, 'string');
          assert.ok(res.body.error.length > 0);
        });
      }
    });
  });

  describe('/quiz/results/me', () => {
    it('requires a signed-in student for every method', async () => {
      assert.equal((await api().get('/quiz/results/me')).status, 401);
      assert.equal((await api().put('/quiz/results/me').send({ answers: TECH })).status, 401);
      assert.equal((await api().delete('/quiz/results/me')).status, 401);
    });

    it('has nothing to show a student who has not taken the quiz', async () => {
      const { client } = await registerAndLogin();
      const res = await client.get('/quiz/results/me');

      assert.equal(res.status, 404);
      assert.equal(typeof res.body.error, 'string');
    });

    it('saves answers and returns the result they produce', async () => {
      await seedCatalogue();
      const { client } = await registerAndLogin();
      const res = await client.put('/quiz/results/me').send({ answers: TECH });

      assert.equal(res.status, 200);
      assert.ok(!Number.isNaN(Date.parse(res.body.savedAt)));
      assert.equal(res.body.result.majors[0].major.name, 'Computer Science');
    });

    it('does not store a language: the same saved answers read back in whichever one is asked for', async () => {
      await seedCatalogue();
      const { client } = await registerAndLogin();

      const saved = await client.put('/quiz/results/me?locale=km').send({ answers: TECH });
      assert.equal(saved.body.result.locale, 'km');
      for (const r of saved.body.result.majors[0].reasons) assert.match(r.text, KHMER);

      const inEnglish = await client.get('/quiz/results/me');
      assert.equal(inEnglish.body.result.locale, 'en');
      for (const r of inEnglish.body.result.majors[0].reasons) assert.doesNotMatch(r.text, KHMER);

      const inKhmer = await client.get('/quiz/results/me?locale=km');
      for (const r of inKhmer.body.result.majors[0].reasons) assert.match(r.text, KHMER);
    });

    it('stores the answers, not the recommendations', async () => {
      await seedCatalogue();
      const { client, id } = await registerAndLogin();
      await client.put('/quiz/results/me').send({ answers: TECH });

      const { rows } = await pool.query('SELECT * FROM quiz_results WHERE user_id = $1', [id]);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].quiz_version, 1);
      assert.deepEqual(rows[0].answers, Object.fromEntries(Object.entries(TECH).map(([k, v]) => [k, v])));
      assert.deepEqual(Object.keys(rows[0]).sort(), ['answers', 'created_at', 'quiz_version', 'updated_at', 'user_id']);
    });

    it('refuses bad answers and saves nothing', async () => {
      const { client, id } = await registerAndLogin();
      const res = await client.put('/quiz/results/me').send({ answers: { ...TECH, 4: 'juggling' } });

      assert.equal(res.status, 400);
      const { rows } = await pool.query('SELECT 1 FROM quiz_results WHERE user_id = $1', [id]);
      assert.equal(rows.length, 0);
    });

    it('gives back what was saved', async () => {
      await seedCatalogue();
      const { client } = await registerAndLogin();
      const saved = await client.put('/quiz/results/me').send({ answers: TECH });
      const fetched = await client.get('/quiz/results/me');

      assert.equal(fetched.status, 200);
      assert.deepEqual(fetched.body.result, saved.body.result);
      assert.equal(fetched.body.savedAt, saved.body.savedAt);
    });

    it('keeps a single result per student: retaking replaces it and keeps the first date', async () => {
      await seedCatalogue();
      const { client, id } = await registerAndLogin();
      await client.put('/quiz/results/me').send({ answers: TECH });
      const first = (await pool.query('SELECT created_at, updated_at FROM quiz_results WHERE user_id = $1', [id])).rows[0];

      const creative = { ...TECH, 4: 'design', 5: 'art', 6: 'logo', 7: 'studio', 8: 'building', 10: 'creative' };
      await client.put('/quiz/results/me').send({ answers: creative });

      const { rows } = await pool.query('SELECT * FROM quiz_results WHERE user_id = $1', [id]);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].answers['4'], 'design');
      assert.equal(rows[0].created_at.getTime(), first.created_at.getTime());
      assert.ok(rows[0].updated_at.getTime() >= first.updated_at.getTime());
    });

    it('recomputes against today\'s catalogue, so an archived university drops out of a saved result', async () => {
      await seedCatalogue();
      const { client } = await registerAndLogin();
      const saved = await client.put('/quiz/results/me').send({ answers: TECH });
      assert.deepEqual(names(saved.body.result.majors[0].universities, 'shortName'), ['CADT', 'AUPP']);

      await pool.query(`UPDATE universities SET archived_at = NOW() WHERE slug = 'cadt'`);

      const fetched = await client.get('/quiz/results/me');
      assert.deepEqual(names(fetched.body.result.majors[0].universities, 'shortName'), ['AUPP']);
    });

    it('keeps showing a result saved under an older version, since its answers are still valid', async () => {
      await seedCatalogue();
      const { client, id } = await registerAndLogin();
      await client.put('/quiz/results/me').send({ answers: TECH });
      // Admins can edit the questions, so the stored version is only a note of when it was taken:
      // what decides whether a saved result still works is whether its answers still exist.
      await pool.query('UPDATE quiz_results SET quiz_version = 999 WHERE user_id = $1', [id]);

      const res = await client.get('/quiz/results/me');
      assert.equal(res.status, 200);
      assert.equal(res.body.result.majors[0].major.name, 'Computer Science');
    });

    it('treats stored answers that no longer validate as no result, not a server error', async () => {
      const { client, id } = await registerAndLogin();
      await pool.query(
        `INSERT INTO quiz_results (user_id, quiz_version, answers) VALUES ($1, 1, '{"99":"gone"}')`,
        [id]
      );

      assert.equal((await client.get('/quiz/results/me')).status, 404);
    });

    it('forgets the result on request, and answers 204 even if there is nothing to forget', async () => {
      await seedCatalogue();
      const { client, id } = await registerAndLogin();
      await client.put('/quiz/results/me').send({ answers: TECH });

      assert.equal((await client.delete('/quiz/results/me')).status, 204);
      const { rows } = await pool.query('SELECT 1 FROM quiz_results WHERE user_id = $1', [id]);
      assert.equal(rows.length, 0);
      assert.equal((await client.get('/quiz/results/me')).status, 404);
      assert.equal((await client.delete('/quiz/results/me')).status, 204);
    });

    it('keeps one student\'s result away from another', async () => {
      await seedCatalogue();
      const alice = await registerAndLogin({ email: 'alice@test.com' });
      const bob = await registerAndLogin({ email: 'bob@test.com' });

      await alice.client.put('/quiz/results/me').send({ answers: TECH });

      assert.equal((await bob.client.get('/quiz/results/me')).status, 404);
      await bob.client.put('/quiz/results/me').send({ answers: { ...TECH, 4: 'design' } });
      await bob.client.delete('/quiz/results/me');

      // Bob's delete did not touch Alice's row.
      const aliceAgain = await alice.client.get('/quiz/results/me');
      assert.equal(aliceAgain.status, 200);
      const { rows } = await pool.query('SELECT user_id FROM quiz_results');
      assert.deepEqual(rows.map(r => r.user_id), [alice.id]);
    });

    it('is removed along with the account', async () => {
      const { client, id } = await registerAndLogin();
      await client.put('/quiz/results/me').send({ answers: TECH });

      await pool.query('DELETE FROM users WHERE id = $1', [id]);

      const { rows } = await pool.query('SELECT 1 FROM quiz_results WHERE user_id = $1', [id]);
      assert.equal(rows.length, 0);
    });
  });
});

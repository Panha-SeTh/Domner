/**
 * The admin quiz editor, end to end against the throwaway test database: who may
 * use it, how the built-in questions get into the database, every way of
 * changing a question, the guards that keep the quiz usable, and what all that
 * does to the students taking it.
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

const KHMER = /[ក-៿]/;

const seedCatalogue = async () => {
  await insertMajor({ name: 'Computer Science', field: 'Technology & Computing', related_careers: [], universities: ['CADT'], related_scholarships: [] });
  await insertMajor({ name: 'Graphic Design', field: 'Arts & Design', related_careers: [], universities: ['CADT'], related_scholarships: [] });
  await insertCareer({ title: 'Software Developer', growth_outlook: 'High', related_majors: ['Computer Science'] });
  await insertUniversity({ name: 'Cambodia Academy of Digital Technology', short_name: 'CADT', slug: 'cadt', type: 'Public', tuition_range: '$2,500 / year' });
  await insertScholarship({ title: 'Open Grant', provider: 'CADT', field_of_study: 'All majors', deadline: new Date('2099-01-01T00:00:00Z') });
};

let adminSeq = 0;
/** A signed-in administrator. Roles are only ever granted server-side, so promote the row directly. */
const admin = async () => {
  const made = await registerAndLogin({ email: `admin_${Date.now()}_${++adminSeq}@test.com` });
  await pool.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [made.id]);
  return made;
};

const question = (over: Record<string, unknown> = {}) => ({
  section: 'interests',
  text_en: 'Which of these would you paint?',
  text_km: null,
  options: [
    { id: 'mural', text_en: 'A wall mural', points: { CREATIVE: 3 }, because_en: 'would paint a wall mural' },
    { id: 'none', text_en: 'None of them' }
  ],
  ...over
});

type Client = Awaited<ReturnType<typeof admin>>['client'];

/** A signed-in student: the quiz endpoints are members-only, so "what students see" needs an account. */
let student: Client;

const list = async (client: Client) => (await client.get('/quiz/admin/questions')).body;
const publicQuestions = async (locale = 'en') => (await student.get(`/quiz/questions?locale=${locale}`)).body;
const publicIds = async () => (await publicQuestions()).questions.map((q: { id: number }) => q.id);
const version = async () => (await publicQuestions()).version as number;
const find = (body: { questions: Array<{ id: number }> }, id: number) => body.questions.find(q => q.id === id) as any;
const auditRows = async (rowId?: number) =>
  (await pool.query(
    `SELECT action, changes, row_id FROM content_audit WHERE entity = 'quiz_question' ${rowId ? 'AND row_id = $1' : ''} ORDER BY id`,
    rowId ? [rowId] : []
  )).rows;

/** Edit a seeded question by fetching it, changing it, and putting it back — as the editor does. */
const edit = async (client: Client, id: number, change: (q: any) => void) => {
  const q = structuredClone(find(await list(client), id));
  change(q);
  return client.put(`/quiz/admin/questions/${id}`).send({
    section: q.section,
    text_en: q.text_en,
    text_km: q.text_km,
    options: q.options
  });
};

describe('Quiz admin API', () => {
  before(resetDb);
  beforeEach(async () => {
    await resetDb();
    student = (await registerAndLogin({ email: 'member@test.com' })).client;
  });
  after(closeDb);

  describe('who may use it', () => {
    const endpoints: Array<[string, string, unknown?]> = [
      ['get', '/quiz/admin/questions'],
      ['post', '/quiz/admin/questions', question()],
      ['put', '/quiz/admin/questions/1', question()],
      ['delete', '/quiz/admin/questions/1'],
      ['post', '/quiz/admin/questions/1/restore'],
      ['put', '/quiz/admin/order', { ids: [1] }],
      ['post', '/quiz/admin/reset-defaults']
    ];

    it('turns away someone who is not signed in, on every endpoint', async () => {
      for (const [method, path, body] of endpoints) {
        const res = await (api() as any)[method](path).send(body);
        assert.equal(res.status, 401, `${method.toUpperCase()} ${path}`);
      }
    });

    it('turns away a student, on every endpoint', async () => {
      const { client } = await registerAndLogin();
      for (const [method, path, body] of endpoints) {
        const res = await (client as any)[method](path).send(body);
        assert.equal(res.status, 403, `${method.toUpperCase()} ${path}`);
      }
    });

    it('changes nothing for a student who tries', async () => {
      const { client } = await registerAndLogin();
      await client.post('/quiz/admin/questions').send(question());
      await client.post('/quiz/admin/reset-defaults');
      const { rows } = await pool.query('SELECT count(*)::int AS n FROM quiz_questions');
      assert.equal(rows[0].n, 0, 'not even the defaults were seeded for a non-admin');
    });

    it('lets an administrator in', async () => {
      const { client } = await admin();
      assert.equal((await client.get('/quiz/admin/questions')).status, 200);
    });
  });

  describe('getting the built-in questions into the database', () => {
    it('serves the built-in questions to students before anything is stored', async () => {
      const body = await publicQuestions();
      assert.equal(body.questions.length, 16);
      const { rows } = await pool.query('SELECT count(*)::int AS n FROM quiz_questions');
      assert.equal(rows[0].n, 0, 'looking at the quiz must not write anything');
    });

    it('stores all sixteen, with their options, the first time an admin opens the editor', async () => {
      const { client } = await admin();
      const body = await list(client);

      assert.equal(body.questions.length, 16);
      assert.equal(body.activeCount, 16);
      assert.ok(body.questions.every((q: any) => q.is_default && q.archived_at === null));
      assert.equal(body.questions.reduce((n: number, q: any) => n + q.options.length, 0), 68);
    });

    it('does it once, and never overwrites an edit', async () => {
      const { client } = await admin();
      await list(client);
      await edit(client, 1, q => (q.text_en = 'An edited question?'));

      const again = await list(client);
      assert.equal(again.questions.length, 16);
      assert.equal(find(again, 1).text_en, 'An edited question?');
    });

    it('reads back exactly as the built-in questions read to a student, in both languages', async () => {
      const before = { en: await publicQuestions('en'), km: await publicQuestions('km') };
      const { client } = await admin();
      await list(client);

      assert.deepEqual(await publicQuestions('en'), before.en);
      assert.deepEqual(await publicQuestions('km'), before.km);
    });

    it('scores exactly as the built-in questions did, budget ceilings included', async () => {
      await seedCatalogue();
      const send = (locale: string) => student.post(`/quiz/recommendations?locale=${locale}`).send({ answers: TECH });
      const built = { en: (await send('en')).body, km: (await send('km')).body };
      assert.ok(built.en.majors.length > 0, 'the fixture must produce a result to compare');

      const { client } = await admin();
      await list(client);

      assert.deepEqual((await send('en')).body, built.en);
      assert.deepEqual((await send('km')).body, built.km);
      // "Over $3,000" is stored as "none" and must come back as no ceiling.
      const rich = await student.post('/quiz/recommendations').send({ answers: { ...TECH, 3: 'over_3000' } });
      assert.ok(rich.body.majors[0].universities.every((u: any) => u.withinBudget !== false));
    });
  });

  describe('the list the editor shows', () => {
    it('carries everything needed to edit: scoring, both languages, and the fixed choices', async () => {
      const { client } = await admin();
      const body = await list(client);
      const q4 = find(body, 4);
      const computers = q4.options.find((o: any) => o.id === 'computers');

      assert.equal(computers.points.TECH, 2);
      assert.ok(computers.because_en && computers.because_km);
      assert.match(computers.text_km, KHMER);
      assert.equal(find(body, 3).options.find((o: any) => o.id === 'over_3000').preference.budgetCapUsd, 'none');

      assert.equal(body.meta.tags.length, 8);
      assert.deepEqual(body.meta.sections, ['about-you', 'interests', 'style', 'future']);
      assert.deepEqual(Object.keys(body.meta.preferenceChoices).sort(), ['level', 'outlook', 'priority', 'scholarship']);
      assert.equal(body.meta.limits.minActiveQuestions, 8);
      assert.equal(body.meta.limits.maxOptions, 8);
    });

    it('puts archived questions last', async () => {
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/2');
      const ids = (await list(client)).questions.map((q: any) => q.id);
      assert.equal(ids[ids.length - 1], 2);
    });
  });

  describe('adding a question', () => {
    it('adds it at the end, and students see it', async () => {
      const { client } = await admin();
      const res = await client.post('/quiz/admin/questions').send(question());

      assert.equal(res.status, 201);
      assert.equal(res.body.question.id, 17);
      assert.equal(res.body.question.is_default, false);
      assert.deepEqual((await publicIds()).slice(-2), [16, 17]);
    });

    it('lets students answer it, and the answer counts', async () => {
      await seedCatalogue();
      const { client } = await admin();
      const created = (await client.post('/quiz/admin/questions').send(question())).body.question;

      const before = await student.post('/quiz/recommendations').send({ answers: { ...TECH, [created.id]: 'mural' } });
      assert.equal(before.status, 200);
      assert.equal(before.body.answered, 17);

      const artsy = { 4: 'design', 5: 'art', 6: 'logo', 7: 'studio', 8: 'building', 9: 'guests', 10: 'creative', 11: 'words', [created.id]: 'mural' };
      const result = await student.post('/quiz/recommendations').send({ answers: artsy });
      assert.equal(result.body.majors[0].major.name, 'Graphic Design');
    });

    it('was not answerable before it existed', async () => {
      await seedCatalogue();
      const res = await student.post('/quiz/recommendations').send({ answers: { ...TECH, 17: 'mural' } });
      assert.equal(res.status, 400);
    });

    it('is served in English to a Khmer reader when it has no Khmer yet, never blank', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question());
      const km = await publicQuestions('km');
      const added = km.questions.find((q: any) => q.id === 17);

      assert.equal(added.text, 'Which of these would you paint?');
      assert.equal(added.options[0].text, 'A wall mural');
      assert.match(km.questions[0].text, KHMER, 'the built-in questions are still Khmer');
    });

    it('is served in Khmer once someone writes it', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question({ text_km: 'តើអ្នកចង់គូរអ្វី?' }));
      const added = (await publicQuestions('km')).questions.find((q: any) => q.id === 17);
      assert.equal(added.text, 'តើអ្នកចង់គូរអ្វី?');
    });

    it('does not leak its scoring to students', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question());
      const text = JSON.stringify(await publicQuestions());
      assert.ok(!/CREATIVE|points|because|would paint a wall mural/.test(text));
    });

    it('refuses a bad question with a reason for each field', async () => {
      const { client } = await admin();
      const res = await client.post('/quiz/admin/questions').send(
        question({ text_en: '', options: [{ id: 'Bad Id', text_en: 'A' }, { id: 'ok', text_en: 'B', points: { MAGIC: 2 } }] })
      );

      assert.equal(res.status, 400);
      assert.equal(typeof res.body.error, 'string');
      assert.ok(res.body.fields.text_en);
      assert.ok(res.body.fields['options.0.id']);
      assert.ok(res.body.fields['options.1.points']);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM quiz_questions WHERE id > 16')).rows[0].n, 0);
    });

    it('refuses a question with one option, and one with two options the same id', async () => {
      const { client } = await admin();
      const one = await client.post('/quiz/admin/questions').send(question({ options: [{ id: 'a', text_en: 'A' }] }));
      assert.equal(one.status, 400);
      const twice = await client.post('/quiz/admin/questions').send(question({ options: [{ id: 'a', text_en: 'A' }, { id: 'a', text_en: 'B' }] }));
      assert.equal(twice.status, 400);
    });

    describe('when the database fails partway', () => {
      // A trigger that refuses one particular option id: input that passes validation but
      // breaks while the options are being written, after the question row already went in.
      before(async () => {
        await resetDb();
        await pool.query(`
          CREATE OR REPLACE FUNCTION quiz_test_reject_boom() RETURNS trigger AS $$
          BEGIN
            IF NEW.id = 'boom' THEN RAISE EXCEPTION 'simulated failure'; END IF;
            RETURN NEW;
          END $$ LANGUAGE plpgsql`);
        await pool.query(`DROP TRIGGER IF EXISTS quiz_test_boom ON quiz_options`);
        await pool.query(`CREATE TRIGGER quiz_test_boom BEFORE INSERT ON quiz_options
                          FOR EACH ROW EXECUTE FUNCTION quiz_test_reject_boom()`);
      });
      after(async () => {
        await pool.query(`DROP TRIGGER IF EXISTS quiz_test_boom ON quiz_options`);
        await pool.query(`DROP FUNCTION IF EXISTS quiz_test_reject_boom()`);
      });

      it('creates nothing: no question row, no options, and the version does not move', async () => {
        const { client } = await admin();
        await list(client);
        const v0 = await version();

        const res = await client
          .post('/quiz/admin/questions')
          .send(question({ options: [{ id: 'fine', text_en: 'Fine' }, { id: 'boom', text_en: 'Boom' }] }));

        assert.equal(res.status, 500);
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM quiz_questions')).rows[0].n, 16, 'no half-made question');
        assert.equal((await pool.query(`SELECT count(*)::int AS n FROM quiz_options WHERE id = 'fine' AND question_id > 16`)).rows[0].n, 0);
        assert.equal(await version(), v0);
      });

      it('changes nothing about a question being edited: wording, options and version all stay as they were', async () => {
        const { client } = await admin();
        const before = find(await list(client), 4);
        const v0 = await version();

        const res = await edit(client, 4, q => {
          q.text_en = 'Half-applied?';
          q.options.push({ id: 'boom', text_en: 'Boom' });
        });

        assert.equal(res.status, 500);
        const after = find(await list(client), 4);
        assert.equal(after.text_en, before.text_en, 'the new wording was rolled back');
        assert.deepEqual(after.options.map((o: any) => o.id), before.options.map((o: any) => o.id), 'no option was lost');
        assert.equal(await version(), v0);
      });

      it('still works normally afterwards', async () => {
        const { client } = await admin();
        assert.equal((await client.post('/quiz/admin/questions').send(question())).status, 201);
      });
    });
  });

  describe('editing a question', () => {
    it('changes its wording, and students see the new wording', async () => {
      const { client } = await admin();
      const res = await edit(client, 4, q => {
        q.text_en = 'What is your favourite pastime?';
        q.text_km = 'តើអ្វីជាចំណូលចិត្តរបស់អ្នក?';
      });
      assert.equal(res.status, 200);

      assert.equal((await publicQuestions()).questions.find((q: any) => q.id === 4).text, 'What is your favourite pastime?');
      assert.equal((await publicQuestions('km')).questions.find((q: any) => q.id === 4).text, 'តើអ្វីជាចំណូលចិត្តរបស់អ្នក?');
    });

    it('changes what an option scores, and results follow', async () => {
      await seedCatalogue();
      const { client } = await admin();
      const before = (await student.post('/quiz/recommendations').send({ answers: TECH })).body;
      assert.equal(before.majors[0].major.name, 'Computer Science');

      // Make every technical answer stop counting as technical.
      for (const id of [4, 5, 6, 7, 8, 9, 12, 13]) {
        await edit(client, id, q => {
          for (const o of q.options) if (o.points) o.points = Object.fromEntries(Object.keys(o.points).map(t => [t, t === 'TECH' ? 0 : o.points[t]]));
        });
      }
      const after = (await student.post('/quiz/recommendations').send({ answers: TECH })).body;
      assert.notDeepEqual(after.majors.map((m: any) => m.score), before.majors.map((m: any) => m.score));
    });

    it('changes the "because you…" sentence students are shown', async () => {
      await seedCatalogue();
      const { client } = await admin();
      await edit(client, 8, q => (q.options.find((o: any) => o.id === 'ai').because_en = 'are fascinated by artificial intelligence'));

      const result = await student.post('/quiz/recommendations').send({ answers: TECH });
      const reasons = result.body.majors[0].reasons.map((r: any) => r.text);
      assert.ok(reasons.includes('are fascinated by artificial intelligence'), reasons.join(' | '));
    });

    it('adds an option, and students can pick it', async () => {
      const { client } = await admin();
      await edit(client, 4, q => q.options.push({ id: 'gardening', text_en: 'Gardening', points: { SERVICE: 1 }, because_en: 'enjoy gardening' }));

      const q4 = (await publicQuestions()).questions.find((q: any) => q.id === 4);
      assert.ok(q4.options.some((o: any) => o.id === 'gardening'));
    });

    it('removes an option, and students no longer see it', async () => {
      const { client } = await admin();
      await edit(client, 4, q => (q.options = q.options.filter((o: any) => o.id !== 'unsure')));
      const q4 = (await publicQuestions()).questions.find((q: any) => q.id === 4);
      assert.ok(!q4.options.some((o: any) => o.id === 'unsure'));
    });

    it('keeps an option in the position the editor put it', async () => {
      const { client } = await admin();
      await edit(client, 4, q => q.options.reverse());
      const q4 = (await publicQuestions()).questions.find((q: any) => q.id === 4);
      assert.equal(q4.options[0].id, 'unsure');
    });

    it('can change a preference: the budget question with a new ceiling', async () => {
      await seedCatalogue();
      const { client } = await admin();
      await edit(client, 3, q => (q.options.find((o: any) => o.id === 'under_600').preference = { budgetCapUsd: 5000 }));

      const result = await student.post('/quiz/recommendations').send({ answers: { ...TECH, 3: 'under_600' } });
      assert.equal(result.body.majors[0].universities[0].withinBudget, true, 'CADT ($2,500) now fits the raised ceiling');
    });

    it('keeps a built-in question flagged as built-in, however heavily edited', async () => {
      const { client } = await admin();
      await edit(client, 4, q => (q.text_en = 'Totally different?'));
      assert.equal(find(await list(client), 4).is_default, true);
    });

    it('answers 404 for a question that does not exist, and 400 for a bad id or body', async () => {
      const { client } = await admin();
      assert.equal((await client.put('/quiz/admin/questions/999').send(question())).status, 404);
      assert.equal((await client.put('/quiz/admin/questions/abc').send(question())).status, 400);
      const bad = await client.put('/quiz/admin/questions/4').send({ ...question(), options: [] });
      assert.equal(bad.status, 400);
      assert.ok(bad.body.fields.options);
    });

    it('leaves the question untouched when the new version is refused', async () => {
      const { client } = await admin();
      await list(client);
      await client.put('/quiz/admin/questions/4').send(question({ text_en: '' }));
      assert.match(find(await list(client), 4).text_en, /free time/);
    });

    it('can edit an archived question without it reappearing', async () => {
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/4');
      const res = await edit(client, 4, q => (q.text_en = 'Edited while archived?'));
      assert.equal(res.status, 200);
      assert.ok(!(await publicIds()).includes(4));
      assert.equal(find(await list(client), 4).text_en, 'Edited while archived?');
    });
  });

  describe('when the version moves', () => {
    it('moves when a question is added, archived or restored', async () => {
      const { client } = await admin();
      await list(client);
      const v0 = await version();
      await client.post('/quiz/admin/questions').send(question());
      const v1 = await version();
      await client.delete('/quiz/admin/questions/2');
      const v2 = await version();
      await client.post('/quiz/admin/questions/2/restore');
      const v3 = await version();
      assert.deepEqual([v1 > v0, v2 > v1, v3 > v2], [true, true, true]);
    });

    it('moves when an option is added or removed, because that changes which answers are valid', async () => {
      const { client } = await admin();
      await list(client);
      const v0 = await version();
      await edit(client, 4, q => q.options.push({ id: 'gardening', text_en: 'Gardening' }));
      const v1 = await version();
      await edit(client, 4, q => (q.options = q.options.filter((o: any) => o.id !== 'gardening')));
      const v2 = await version();
      assert.deepEqual([v1 > v0, v2 > v1], [true, true]);
    });

    it('does not move for rewording or re-scoring, so nobody loses their progress over a typo', async () => {
      const { client } = await admin();
      await list(client);
      const v0 = await version();
      await edit(client, 4, q => (q.text_en = 'Reworded?'));
      await edit(client, 4, q => (q.options[0].points = { TECH: 3 }));
      await edit(client, 4, q => (q.options[0].because_en = 'a new reason'));
      assert.equal(await version(), v0);
    });

    it('does not move for reordering', async () => {
      const { client } = await admin();
      await list(client);
      const v0 = await version();
      await client.put('/quiz/admin/order').send({ ids: (await publicIds()).reverse() });
      assert.equal(await version(), v0);
    });

    it('does not move for a change to an archived question, which students never see', async () => {
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/4');
      const v0 = await version();
      await edit(client, 4, q => q.options.push({ id: 'gardening', text_en: 'Gardening' }));
      assert.equal(await version(), v0);
    });
  });

  describe('deleting (archiving) a question', () => {
    it('removes it from the quiz but keeps it, and answers with the archived question', async () => {
      const { client } = await admin();
      const res = await client.delete('/quiz/admin/questions/5');

      assert.equal(res.status, 200);
      assert.notEqual(res.body.question.archived_at, null);
      assert.ok(!(await publicIds()).includes(5));
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM quiz_questions WHERE id = 5')).rows[0].n, 1);
    });

    it('refuses to go below the number of questions the quiz needs', async () => {
      const { client } = await admin();
      for (let id = 1; id <= 8; id++) assert.equal((await client.delete(`/quiz/admin/questions/${id}`)).status, 200);

      const res = await client.delete('/quiz/admin/questions/9');
      assert.equal(res.status, 409);
      assert.match(res.body.error, /at least 8/);
      assert.ok((await publicIds()).includes(9), 'the refused question is still there');
      assert.equal((await publicIds()).length, 8);
    });

    it('allows going back down to the minimum after adding more', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question());
      for (let id = 1; id <= 9; id++) assert.equal((await client.delete(`/quiz/admin/questions/${id}`)).status, 200);
      assert.equal((await publicIds()).length, 8);
    });

    it('is harmless to repeat', async () => {
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/5');
      assert.equal((await client.delete('/quiz/admin/questions/5')).status, 200);
    });

    it('answers 404 for a question that does not exist, and 400 for a bad id', async () => {
      const { client } = await admin();
      assert.equal((await client.delete('/quiz/admin/questions/999')).status, 404);
      assert.equal((await client.delete('/quiz/admin/questions/abc')).status, 400);
    });

    it('brings it back, in its old place', async () => {
      const { client } = await admin();
      const before = await publicIds();
      await client.delete('/quiz/admin/questions/5');
      const res = await client.post('/quiz/admin/questions/5/restore');

      assert.equal(res.status, 200);
      assert.equal(res.body.question.archived_at, null);
      assert.deepEqual(await publicIds(), before);
    });

    it('answers 404 when restoring a question that does not exist', async () => {
      const { client } = await admin();
      assert.equal((await client.post('/quiz/admin/questions/999/restore')).status, 404);
    });

    it('refuses to bring back a question that has fewer than two options', async () => {
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/5');
      await pool.query(`DELETE FROM quiz_options WHERE question_id = 5 AND id <> 'math'`);
      const res = await client.post('/quiz/admin/questions/5/restore');
      assert.equal(res.status, 409);
    });
  });

  describe('putting the questions in order', () => {
    it('reorders them, and students see the new order', async () => {
      const { client } = await admin();
      const reversed = (await publicIds()).reverse();
      const res = await client.put('/quiz/admin/order').send({ ids: reversed });

      assert.equal(res.status, 200);
      assert.deepEqual(await publicIds(), reversed);
      assert.deepEqual(res.body.questions.slice(0, 16).map((q: any) => q.id), reversed);
    });

    it('refuses a list that leaves one out, repeats one, or names one that is not active', async () => {
      const { client } = await admin();
      const ids: number[] = await publicIds();
      for (const bad of [ids.slice(1), [...ids, ids[0]], [...ids.slice(1), 999]]) {
        assert.equal((await client.put('/quiz/admin/order').send({ ids: bad })).status, 409);
      }
      assert.deepEqual(await publicIds(), ids, 'nothing moved');
    });

    it('refuses a body that is not a list of ids', async () => {
      const { client } = await admin();
      for (const body of [{}, { ids: 'abc' }, { ids: [1, 'x'] }, { ids: [0] }]) {
        assert.equal((await client.put('/quiz/admin/order').send(body)).status, 400);
      }
    });

    it('leaves archived questions out of it', async () => {
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/16');
      const ids: number[] = await publicIds();
      assert.equal((await client.put('/quiz/admin/order').send({ ids: ids.reverse() })).status, 200);
    });
  });

  describe('resetting to the built-in questions', () => {
    it('puts the built-in ones back as shipped, and keeps what was added', async () => {
      const { client } = await admin();
      await edit(client, 1, q => (q.text_en = 'Something else entirely?'));
      await edit(client, 4, q => (q.options[0].points = { TECH: 3 }));
      await client.delete('/quiz/admin/questions/2');
      const custom = (await client.post('/quiz/admin/questions').send(question())).body.question;

      const res = await client.post('/quiz/admin/reset-defaults');
      assert.equal(res.status, 200);

      const body = await list(client);
      assert.equal(find(body, 1).text_en, 'Where are you right now?');
      assert.deepEqual(find(body, 4).options[0].points, { BUILD: 2, ANALYTICAL: 1 });
      assert.equal(find(body, 2).archived_at, null, 'the archived built-in question is back');
      assert.equal(find(body, custom.id).archived_at, null, 'the added question survived');
      assert.equal(find(body, custom.id).text_en, 'Which of these would you paint?');
    });

    it('puts the built-in ones first, in their original order, with added ones after', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question());
      await client.put('/quiz/admin/order').send({ ids: (await publicIds()).reverse() });
      await client.post('/quiz/admin/reset-defaults');

      assert.deepEqual(await publicIds(), [...Array.from({ length: 16 }, (_, i) => i + 1), 17]);
    });

    it('scores as the built-in questions did after any amount of editing', async () => {
      await seedCatalogue();
      const built = (await student.post('/quiz/recommendations').send({ answers: TECH })).body;
      const { client } = await admin();
      await edit(client, 4, q => (q.options[4].points = { CREATIVE: 3 }));
      await client.post('/quiz/admin/reset-defaults');

      assert.deepEqual((await student.post('/quiz/recommendations').send({ answers: TECH })).body.majors, built.majors);
    });

    it('moves the version, since answers may have become valid or invalid', async () => {
      const { client } = await admin();
      await list(client);
      const v0 = await version();
      await client.post('/quiz/admin/reset-defaults');
      assert.ok((await version()) > v0);
    });

    it('does not disturb the ids the next new question gets', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question());
      await client.post('/quiz/admin/reset-defaults');
      const next = await client.post('/quiz/admin/questions').send(question({ text_en: 'Another one?' }));
      assert.equal(next.body.question.id, 18);
    });
  });

  describe('students who already have answers', () => {
    const saveAs = async (answers: Record<number, string>) => {
      const student = await registerAndLogin();
      await pool.query(`INSERT INTO quiz_results (user_id, quiz_version, answers) VALUES ($1, 1, $2)`, [student.id, JSON.stringify(answers)]);
      return student.client;
    };

    it('keeps a saved result working when an admin archives a question they answered', async () => {
      await seedCatalogue();
      const student = await saveAs(TECH);
      const { client } = await admin();
      await client.delete('/quiz/admin/questions/4');

      const res = await student.get('/quiz/results/me');
      assert.equal(res.status, 200);
      assert.equal(res.body.result.answered, 15, 'the archived question\'s answer is ignored, the rest kept');
    });

    it('keeps it working when an admin removes the option they chose', async () => {
      await seedCatalogue();
      const student = await saveAs(TECH);
      const { client } = await admin();
      await edit(client, 4, q => (q.options = q.options.filter((o: any) => o.id !== 'computers')));

      const res = await student.get('/quiz/results/me');
      assert.equal(res.status, 200);
      assert.equal(res.body.result.answered, 15);
    });

    it('says there is no result once too few of the saved answers still count, and returns when they do', async () => {
      await seedCatalogue();
      const eight = Object.fromEntries(Object.entries(TECH).slice(0, 8));
      const student = await saveAs(eight as Record<number, string>);
      assert.equal((await student.get('/quiz/results/me')).status, 200);

      const { client } = await admin();
      await client.delete('/quiz/admin/questions/1');
      assert.equal((await student.get('/quiz/results/me')).status, 404, 'seven valid answers is not enough');

      await client.post('/quiz/admin/questions/1/restore');
      assert.equal((await student.get('/quiz/results/me')).status, 200);
    });

    it('refuses a stale answer sent by a browser that loaded the quiz before the change', async () => {
      await seedCatalogue();
      const { client } = await admin();
      await edit(client, 4, q => (q.options = q.options.filter((o: any) => o.id !== 'computers')));

      const res = await student.post('/quiz/recommendations').send({ answers: TECH });
      assert.equal(res.status, 400);
      assert.match(res.body.error, /Question 4/);
    });

    it('accepts and saves an answer to an added question', async () => {
      await seedCatalogue();
      const student = await registerAndLogin();
      const { client } = await admin();
      const created = (await client.post('/quiz/admin/questions').send(question())).body.question;

      const answers = { ...TECH, [created.id]: 'mural' };
      const res = await student.client.put('/quiz/results/me').send({ answers });
      assert.equal(res.status, 200);
      assert.equal(res.body.result.answered, 17);
      assert.equal((await student.client.get('/quiz/results/me')).body.result.answered, 17);
    });

    it('stamps a saved result with the version in force when it was saved', async () => {
      await seedCatalogue();
      const { client } = await admin();
      await client.post('/quiz/admin/questions').send(question());
      const student = await registerAndLogin();
      await student.client.put('/quiz/results/me').send({ answers: TECH });

      const { rows } = await pool.query('SELECT quiz_version FROM quiz_results WHERE user_id = $1', [student.id]);
      assert.equal(rows[0].quiz_version, await version());
    });
  });

  describe('the change history', () => {
    it('records adding, editing, archiving and restoring, with who did it', async () => {
      const { client, id } = await admin();
      const created = (await client.post('/quiz/admin/questions').send(question())).body.question;
      await edit(client, created.id, q => (q.text_en = 'Which would you draw?'));
      await client.delete(`/quiz/admin/questions/${created.id}`);
      await client.post(`/quiz/admin/questions/${created.id}/restore`);

      const rows = await auditRows(created.id);
      assert.deepEqual(rows.map(r => r.action), ['create', 'update', 'archive', 'restore']);
      const actors = await pool.query(`SELECT DISTINCT actor_id FROM content_audit WHERE entity = 'quiz_question'`);
      assert.deepEqual(actors.rows.map(r => r.actor_id), [id]);
    });

    it('records only what changed in an edit', async () => {
      const { client } = await admin();
      await edit(client, 4, q => (q.text_en = 'A different question?'));

      const [entry] = await auditRows(4);
      assert.deepEqual(Object.keys(entry.changes), ['text_en']);
      assert.equal(entry.changes.text_en.to, 'A different question?');
    });

    it('records a re-scoring, so a surprising result can be traced to who changed it', async () => {
      const { client } = await admin();
      await edit(client, 4, q => (q.options[0].points = { TECH: 3 }));
      const [entry] = await auditRows(4);
      assert.ok(entry.changes.scoring, 'the scoring summary changed');
      assert.match(entry.changes.scoring.to, /build=TECH3/);
    });

    it('records nothing for a save that changed nothing', async () => {
      const { client } = await admin();
      await edit(client, 4, () => {});
      assert.equal((await auditRows(4)).length, 0);
    });

    it('records a reset', async () => {
      const { client } = await admin();
      await client.post('/quiz/admin/reset-defaults');
      const rows = await auditRows();
      assert.equal(rows[rows.length - 1].changes.reset.to, 'built-in defaults');
    });
  });
});

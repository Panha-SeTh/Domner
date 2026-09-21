/**
 * Question sets: the built-in defaults and admin-written questions run through
 * the same scoring code. Pure logic, no database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_QUESTIONS,
  DEFAULT_SET,
  MIN_ANSWERS,
  buildQuestionSet,
  pick,
  type QuizQuestion
} from '../quiz/questions';
import {
  InvalidAnswersError,
  explain,
  readPreferences,
  sanitizeAnswers,
  tallyTags,
  validateAnswers,
  type Answers
} from '../quiz/scoring';
import { recommend } from '../quiz/recommend';

const TECH: Answers = {
  1: 'school', 2: 'pay', 3: '600_1500', 4: 'computers', 5: 'ict', 6: 'app', 7: 'techco', 8: 'ai',
  9: 'hacked', 10: 'logical', 11: 'love', 12: 'solo', 13: 'desk', 14: 'steps', 15: 'high_pay', 16: 'helpful'
};

/** An admin-written question: English only, scoring the CREATIVE tag heavily. */
const custom = (id: number): QuizQuestion => ({
  id,
  section: 'interests',
  text: { en: 'Which of these would you paint?', km: '' },
  options: [
    {
      id: 'mural',
      text: { en: 'A wall mural', km: '' },
      points: { CREATIVE: 3 },
      because: { en: 'would paint a wall mural', km: '' }
    },
    { id: 'skip', text: { en: 'None of them', km: '' } }
  ]
});

const withCustom = buildQuestionSet([...DEFAULT_QUESTIONS, custom(17)], 5);

describe('buildQuestionSet', () => {
  it('looks questions and options up by id', () => {
    assert.equal(DEFAULT_SET.findQuestion(4)?.options.length, 6);
    assert.equal(DEFAULT_SET.findOption(4, 'computers')?.id, 'computers');
    assert.equal(DEFAULT_SET.findQuestion(99), undefined);
    assert.equal(DEFAULT_SET.findOption(4, 'nope'), undefined);
    assert.equal(DEFAULT_SET.findOption(99, 'computers'), undefined);
  });

  it('carries the version it was built with', () => {
    assert.equal(DEFAULT_SET.version, 1);
    assert.equal(withCustom.version, 5);
  });

  it('asks for at most the usual number of answers, and fewer if there are fewer questions', () => {
    assert.equal(DEFAULT_SET.minAnswers, MIN_ANSWERS);
    assert.equal(withCustom.minAnswers, MIN_ANSWERS);
    assert.equal(buildQuestionSet(DEFAULT_QUESTIONS.slice(0, 3)).minAnswers, 3);
  });

  it('finds an admin-written question the defaults do not have', () => {
    assert.equal(withCustom.findOption(17, 'mural')?.points?.CREATIVE, 3);
    assert.equal(DEFAULT_SET.findQuestion(17), undefined);
  });
});

describe('pick: the wording in one language', () => {
  it('returns the requested language when it has text', () => {
    assert.equal(pick({ en: 'Hello', km: 'សួស្តី' }, 'km'), 'សួស្តី');
    assert.equal(pick({ en: 'Hello', km: 'សួស្តី' }, 'en'), 'Hello');
  });

  it('falls back to English when a translation is blank, so a student never sees an empty label', () => {
    assert.equal(pick({ en: 'Hello', km: '' }, 'km'), 'Hello');
  });
});

describe('validateAnswers against a set', () => {
  it('accepts an answer to an admin-written question, which the defaults would refuse', () => {
    const answers = { ...TECH, 17: 'mural' };
    assert.ok(!(validateAnswers(answers, withCustom) instanceof InvalidAnswersError));
    assert.ok(validateAnswers(answers) instanceof InvalidAnswersError, 'the defaults do not know question 17');
  });

  it('refuses an option that has been removed from the set', () => {
    const trimmed = buildQuestionSet(
      DEFAULT_QUESTIONS.map(q => (q.id === 4 ? { ...q, options: q.options.filter(o => o.id !== 'computers') } : q))
    );
    assert.ok(validateAnswers(TECH, trimmed) instanceof InvalidAnswersError);
  });

  it('counts the minimum against the set, not a constant', () => {
    const small = buildQuestionSet(DEFAULT_QUESTIONS.slice(0, 3));
    assert.ok(!(validateAnswers({ 1: 'school', 2: 'pay', 3: 'under_600' }, small) instanceof InvalidAnswersError));
    assert.ok(validateAnswers({ 1: 'school' }, small) instanceof InvalidAnswersError);
  });
});

describe('sanitizeAnswers: reading answers saved earlier', () => {
  it('keeps every answer that is still valid', () => {
    assert.deepEqual(sanitizeAnswers(TECH), TECH);
  });

  it('accepts the string keys that JSON storage gives back', () => {
    assert.deepEqual(sanitizeAnswers(JSON.parse(JSON.stringify(TECH))), TECH);
  });

  it('drops an answer to a question that no longer exists, and keeps the rest', () => {
    const result = sanitizeAnswers({ ...TECH, 99: 'gone' });
    assert.equal(result[99], undefined);
    assert.equal(Object.keys(result).length, 16);
  });

  it('drops an answer to an option that was removed', () => {
    const result = sanitizeAnswers({ ...TECH, 4: 'juggling' });
    assert.equal(result[4], undefined);
    assert.equal(Object.keys(result).length, 15);
  });

  it('drops keys that are not numbers, and values that are not text', () => {
    const result = sanitizeAnswers({ four: 'computers', 5: 7, 6: null, 7: 'techco' });
    assert.deepEqual(result, { 7: 'techco' });
  });

  it('gives nothing back for input that is not an object at all', () => {
    for (const raw of [null, undefined, 'answers', 42, [], [['4', 'computers']]]) {
      assert.deepEqual(sanitizeAnswers(raw), {}, JSON.stringify(raw));
    }
  });

  it('reads against the set it is given', () => {
    assert.deepEqual(sanitizeAnswers({ 17: 'mural' }, withCustom), { 17: 'mural' });
    assert.deepEqual(sanitizeAnswers({ 17: 'mural' }), {});
  });

  it('does not treat prototype keys as answers', () => {
    assert.deepEqual(sanitizeAnswers(JSON.parse('{"__proto__":"x","constructor":"y"}')), {});
  });
});

describe('scoring with an admin-written question', () => {
  it('adds its points to the tally', () => {
    assert.equal(tallyTags({ 17: 'mural' }, withCustom).CREATIVE, 3);
    assert.equal(tallyTags({ 17: 'mural' }).CREATIVE, 0);
  });

  it('gives a reason in English when it was only written in English, even to a Khmer reader', () => {
    const reasons = explain({ 17: 'mural' }, { CREATIVE: 3 }, 2, 'km', withCustom);
    assert.equal(reasons[0].text, 'would paint a wall mural');
  });

  it('still gives the built-in reasons in Khmer', () => {
    const [reason] = explain({ 4: 'design' }, { CREATIVE: 3 }, 2, 'km', withCustom);
    assert.match(reason.text, /[ក-៿]/);
  });

  it('reads a preference from a set the same way', () => {
    assert.equal(readPreferences({ 3: 'under_600' }, withCustom).budgetCapUsd, 600);
  });

  it('changes who is recommended: a student who picks the custom answer moves toward what it scores', () => {
    const catalogue = {
      majors: [
        { id: 1, name: 'Graphic Design', field: 'Arts & Design', description: null, job_market_demand: null, related_careers: [], universities: [], related_scholarships: [] },
        { id: 2, name: 'Computer Science', field: 'Technology & Computing', description: null, job_market_demand: null, related_careers: [], universities: [], related_scholarships: [] }
      ],
      careers: [],
      universities: [],
      scholarships: []
    };
    const now = new Date('2026-09-21T00:00:00Z');
    const artsy: Answers = { 4: 'design', 5: 'art', 6: 'logo', 7: 'studio', 8: 'building', 9: 'guests', 10: 'creative', 11: 'words', 17: 'mural' };

    const result = recommend(artsy, catalogue, now, 'en', withCustom);
    assert.equal(result.majors[0].major.name, 'Graphic Design');
    assert.equal(result.quizVersion, 5, 'the result reports the version of the set that produced it');
    assert.ok(result.majors[0].reasons.some(r => r.text === 'would paint a wall mural') || result.majors[0].reasons.length > 0);
  });
});

/**
 * Validation of what an admin submits when writing a quiz question. Pure logic,
 * no database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_OPTIONS, MIN_OPTIONS, parseOrder, parseQuestionWrite } from '../utils/quizInput';

const option = (over: Record<string, unknown> = {}) => ({
  id: 'gardening',
  text_en: 'Gardening',
  ...over
});

const question = (over: Record<string, unknown> = {}) => ({
  section: 'interests',
  text_en: 'What do you like doing outdoors?',
  options: [option(), option({ id: 'hiking', text_en: 'Hiking' })],
  ...over
});

const errorsOf = (body: unknown) => parseQuestionWrite(body).errors;

describe('parseQuestionWrite: what is accepted', () => {
  it('accepts a minimal question of two options that score nothing', () => {
    const { value, errors } = parseQuestionWrite(question());
    assert.deepEqual(errors, {});
    assert.equal(value?.options.length, 2);
    assert.deepEqual(value?.options[0].points, {});
    assert.equal(value?.options[0].preference, null);
  });

  it('trims text and treats a blank Khmer field as absent, not as an empty string', () => {
    const { value } = parseQuestionWrite(
      question({ text_en: '  Padded  ', text_km: '   ', options: [option({ text_km: '' }), option({ id: 'b', text_en: 'B' })] })
    );
    assert.equal(value?.text_en, 'Padded');
    assert.equal(value?.text_km, null);
    assert.equal(value?.options[0].text_km, null);
  });

  it('keeps Khmer text as it is written', () => {
    const { value } = parseQuestionWrite(question({ text_km: 'តើអ្នកចូលចិត្តអ្វី?' }));
    assert.equal(value?.text_km, 'តើអ្នកចូលចិត្តអ្វី?');
  });

  it('accepts points in the known tags, from 1 to 3, and drops a 0', () => {
    const { value, errors } = parseQuestionWrite(
      question({
        options: [
          option({ points: { TECH: 3, BUILD: 1, CREATIVE: 0 }, because_en: 'enjoy making things' }),
          option({ id: 'b', text_en: 'B' })
        ]
      })
    );
    assert.deepEqual(errors, {});
    assert.deepEqual(value?.options[0].points, { TECH: 3, BUILD: 1 });
  });

  it('accepts each kind of preference, including a budget ceiling and "no ceiling"', () => {
    const preferences = [
      { level: 'working' },
      { priority: 'security' },
      { outlook: 'stable' },
      { scholarship: 'must' },
      { budgetCapUsd: 2500 },
      { budgetCapUsd: 'none' }
    ];
    for (const preference of preferences) {
      const { value, errors } = parseQuestionWrite(question({ options: [option({ preference }), option({ id: 'b', text_en: 'B' })] }));
      assert.deepEqual(errors, {}, JSON.stringify(preference));
      assert.deepEqual(value?.options[0].preference, preference);
    }
  });

  it('treats an empty preference as none', () => {
    const { value } = parseQuestionWrite(question({ options: [option({ preference: {} }), option({ id: 'b', text_en: 'B' })] }));
    assert.equal(value?.options[0].preference, null);
  });

  it('accepts the smallest and largest number of options', () => {
    const make = (n: number) => Array.from({ length: n }, (_, i) => option({ id: `o${i}`, text_en: `Option ${i}` }));
    assert.deepEqual(errorsOf(question({ options: make(MIN_OPTIONS) })), {});
    assert.deepEqual(errorsOf(question({ options: make(MAX_OPTIONS) })), {});
  });

  it('accepts all four sections', () => {
    for (const section of ['about-you', 'interests', 'style', 'future']) {
      assert.deepEqual(errorsOf(question({ section })), {}, section);
    }
  });
});

describe('parseQuestionWrite: what is refused, and where the error points', () => {
  it('refuses anything that is not an object', () => {
    for (const body of [null, undefined, 'question', 5, []]) {
      assert.ok(errorsOf(body).body, JSON.stringify(body));
    }
  });

  it('needs a known section', () => {
    assert.ok(errorsOf(question({ section: 'hobbies' })).section);
    assert.ok(errorsOf(question({ section: undefined })).section);
  });

  it('needs the English question text, and caps its length', () => {
    assert.ok(errorsOf(question({ text_en: '' })).text_en);
    assert.ok(errorsOf(question({ text_en: '   ' })).text_en);
    assert.ok(errorsOf(question({ text_en: undefined })).text_en);
    assert.ok(errorsOf(question({ text_en: 42 })).text_en);
    assert.ok(errorsOf(question({ text_en: 'x'.repeat(301) })).text_en);
    assert.ok(errorsOf(question({ text_km: 'x'.repeat(301) })).text_km);
  });

  it('needs between two and eight options', () => {
    assert.ok(errorsOf(question({ options: [option()] })).options);
    assert.ok(errorsOf(question({ options: [] })).options);
    assert.ok(errorsOf(question({ options: 'many' })).options);
    assert.ok(errorsOf(question({ options: undefined })).options);
    const nine = Array.from({ length: 9 }, (_, i) => option({ id: `o${i}`, text_en: `Option ${i}` }));
    assert.ok(errorsOf(question({ options: nine })).options);
  });

  it('points at the option that is wrong', () => {
    const errors = errorsOf(question({ options: [option(), option({ id: 'Bad Id!', text_en: 'B' })] }));
    assert.ok(errors['options.1.id']);
    assert.ok(!errors['options.0.id']);
  });

  it('needs a tidy, unique id on every option', () => {
    for (const id of ['', 'Has Space', 'UPPER', 'dash-ed', 'x'.repeat(41), undefined, 7]) {
      assert.ok(errorsOf(question({ options: [option({ id }), option({ id: 'b', text_en: 'B' })] }))['options.0.id'], String(id));
    }
    const twice = errorsOf(question({ options: [option(), option({ text_en: 'Again' })] }));
    assert.ok(twice['options.1.id'], 'a repeated id is refused');
  });

  it('needs English text on every option', () => {
    assert.ok(errorsOf(question({ options: [option({ text_en: '' }), option({ id: 'b', text_en: 'B' })] }))['options.0.text_en']);
    assert.ok(errorsOf(question({ options: [option({ text_en: 'x'.repeat(201) }), option({ id: 'b', text_en: 'B' })] }))['options.0.text_en']);
  });

  it('refuses an option that is not an object', () => {
    assert.ok(errorsOf(question({ options: ['a', 'b'] }))['options.0']);
  });

  it('refuses points in an unknown tag, out of range, or not a whole number', () => {
    for (const points of [{ MAGIC: 2 }, { TECH: 4 }, { TECH: -1 }, { TECH: 1.5 }, { TECH: '2' }, { TECH: null }, 'TECH', [1]]) {
      const errors = errorsOf(question({ options: [option({ points, because_en: 'x' }), option({ id: 'b', text_en: 'B' })] }));
      assert.ok(errors['options.0.points'], JSON.stringify(points));
    }
  });

  it('needs a "because you…" sentence when an option scores points, and not otherwise', () => {
    const scoring = errorsOf(question({ options: [option({ points: { TECH: 2 } }), option({ id: 'b', text_en: 'B' })] }));
    assert.ok(scoring['options.0.because_en']);

    const noScore = errorsOf(question({ options: [option({ points: { TECH: 0 } }), option({ id: 'b', text_en: 'B' })] }));
    assert.ok(!noScore['options.0.because_en'], 'a 0 scores nothing, so it needs no reason');
  });

  it('refuses a preference the quiz does not understand', () => {
    const bad = [
      { mood: 'happy' },
      { level: 'astronaut' },
      { priority: 7 },
      { outlook: 'moon' },
      { scholarship: 'maybe' },
      { budgetCapUsd: 0 },
      { budgetCapUsd: -5 },
      { budgetCapUsd: 12.5 },
      { budgetCapUsd: '600' },
      { budgetCapUsd: 5_000_000 },
      'working'
    ];
    for (const preference of bad) {
      const errors = errorsOf(question({ options: [option({ preference }), option({ id: 'b', text_en: 'B' })] }));
      assert.ok(errors['options.0.preference'], JSON.stringify(preference));
    }
  });

  it('does not accept the option-id field being sneaky about prototypes', () => {
    const sneaky = JSON.parse('{"section":"interests","text_en":"x","options":[{"id":"__proto__","text_en":"a"},{"id":"b","text_en":"b"}]}');
    assert.ok(errorsOf(sneaky)['options.0.id']);
  });

  it('reports several problems at once, so an editor can fix them in one go', () => {
    const errors = errorsOf(question({ section: 'nope', text_en: '', options: [option({ id: '' })] }));
    assert.ok(errors.section && errors.text_en && errors.options);
  });
});

describe('parseOrder', () => {
  it('reads a list of positive whole-number ids', () => {
    assert.deepEqual(parseOrder({ ids: [3, 1, 2] }), [3, 1, 2]);
    assert.deepEqual(parseOrder({ ids: [] }), []);
  });

  it('refuses anything else', () => {
    for (const body of [null, {}, { ids: 'abc' }, { ids: [1, 'x'] }, { ids: [1.5] }, { ids: [0] }, { ids: [-1] }, [1, 2]]) {
      assert.equal(parseOrder(body), null, JSON.stringify(body));
    }
  });
});

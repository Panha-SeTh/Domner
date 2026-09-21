/**
 * The quiz's question set, profiles and scoring — pure logic, no database.
 * A separate file so these run without one and stay fast.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LOCALES, QUESTIONS, TAGS, findOption, toLocale, type Localised, type Tag } from '../quiz/questions';
import { MAJOR_PROFILES } from '../quiz/profiles';
import {
  InvalidAnswersError,
  MATCH_BANDS,
  MIN_ANSWERS,
  explain,
  matchLevel,
  readPreferences,
  similarity,
  tallyTags,
  totalPoints,
  validateAnswers,
  type Answers
} from '../quiz/scoring';

/** A tech-minded student, answered in full. Other personas override what differs. */
const TECH: Answers = {
  1: 'school', 2: 'pay', 3: '600_1500', 4: 'computers', 5: 'ict', 6: 'app', 7: 'techco', 8: 'ai',
  9: 'hacked', 10: 'logical', 11: 'love', 12: 'solo', 13: 'desk', 14: 'steps', 15: 'high_pay', 16: 'helpful'
};

/** Ranks every profiled major for a set of answers, best first. */
const rank = (answers: Answers): string[] => {
  const tally = tallyTags(answers);
  return Object.entries(MAJOR_PROFILES)
    .map(([name, profile]) => ({ name, score: similarity(tally, profile) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map(r => r.name);
};

describe('Quiz question set', () => {
  it('has sixteen questions numbered 1 to 16', () => {
    assert.deepEqual(QUESTIONS.map(q => q.id), Array.from({ length: 16 }, (_, i) => i + 1));
  });

  it('gives every question at least two options, with unique ids inside the question', () => {
    for (const q of QUESTIONS) {
      assert.ok(q.options.length >= 2, `question ${q.id} has too few options`);
      const ids = q.options.map(o => o.id);
      assert.equal(new Set(ids).size, ids.length, `question ${q.id} repeats an option id`);
    }
  });

  it('uses simple lower-case ids that are safe to put in a URL or JSON key', () => {
    for (const q of QUESTIONS) {
      for (const o of q.options) assert.match(o.id, /^[a-z0-9_]+$/, `question ${q.id}, option "${o.id}"`);
    }
  });

  it('only awards points in known tags, in amounts of 1 or 2', () => {
    for (const q of QUESTIONS) {
      for (const o of q.options) {
        for (const [tag, points] of Object.entries(o.points ?? {})) {
          assert.ok((TAGS as readonly string[]).includes(tag), `unknown tag ${tag} on Q${q.id}/${o.id}`);
          assert.ok(points === 1 || points === 2, `Q${q.id}/${o.id} awards ${points}`);
        }
      }
    }
  });

  it('gives every option that earns points a reason to show the student', () => {
    for (const q of QUESTIONS) {
      for (const o of q.options) {
        if (o.points) assert.ok(o.because, `Q${q.id}/${o.id} earns points but has no "because"`);
      }
    }
  });

  it('never lets one option both score and stand for "not sure"', () => {
    for (const q of QUESTIONS) {
      const unsure = q.options.find(o => o.id === 'unsure');
      if (unsure) assert.equal(unsure.points, undefined, `Q${q.id} "unsure" must be worth nothing`);
    }
  });
});

describe('Major profiles', () => {
  it('covers the twenty majors in the catalogue', () => {
    assert.equal(Object.keys(MAJOR_PROFILES).length, 20);
  });

  it('uses only known tags, with weights from 1 to 3, and at least one tag each', () => {
    for (const [name, profile] of Object.entries(MAJOR_PROFILES)) {
      const entries = Object.entries(profile);
      assert.ok(entries.length > 0, `${name} has an empty profile`);
      for (const [tag, weight] of entries) {
        assert.ok((TAGS as readonly string[]).includes(tag), `${name}: unknown tag ${tag}`);
        assert.ok(weight >= 1 && weight <= 3, `${name}: weight ${weight} for ${tag}`);
      }
    }
  });

  it('lets every tag matter to at least one major, so no answer is wasted', () => {
    for (const tag of TAGS) {
      const used = Object.values(MAJOR_PROFILES).some(p => (p[tag] ?? 0) > 0);
      assert.ok(used, `no major uses ${tag}`);
    }
  });
});

describe('validateAnswers', () => {
  it('accepts a full, valid set and returns it as numbers to option ids', () => {
    const result = validateAnswers({ ...TECH });
    assert.ok(!(result instanceof InvalidAnswersError));
    assert.equal((result as Answers)[4], 'computers');
  });

  it('accepts string keys, which is how JSON delivers them', () => {
    const asJson = JSON.parse(JSON.stringify(TECH));
    assert.ok(!(validateAnswers(asJson) instanceof InvalidAnswersError));
  });

  it('accepts exactly the minimum number of answers', () => {
    const few = Object.fromEntries(Object.entries(TECH).slice(0, MIN_ANSWERS));
    assert.ok(!(validateAnswers(few) instanceof InvalidAnswersError));
  });

  it('refuses fewer than the minimum, and says how many were needed', () => {
    const few = Object.fromEntries(Object.entries(TECH).slice(0, MIN_ANSWERS - 1));
    const result = validateAnswers(few);
    assert.ok(result instanceof InvalidAnswersError);
    assert.match((result as InvalidAnswersError).message, new RegExp(`at least ${MIN_ANSWERS}`));
  });

  it('refuses anything that is not a plain object', () => {
    for (const bad of [null, undefined, 'answers', 42, [], [['4', 'computers']]]) {
      assert.ok(validateAnswers(bad) instanceof InvalidAnswersError, `accepted ${JSON.stringify(bad)}`);
    }
  });

  it('refuses an unknown question, a non-numeric key, and an unknown option', () => {
    assert.ok(validateAnswers({ ...TECH, 99: 'computers' }) instanceof InvalidAnswersError);
    assert.ok(validateAnswers({ ...TECH, four: 'computers' }) instanceof InvalidAnswersError);
    assert.ok(validateAnswers({ ...TECH, 4: 'juggling' }) instanceof InvalidAnswersError);
  });

  it('refuses an option that belongs to a different question', () => {
    assert.ok(validateAnswers({ ...TECH, 4: 'ict' }) instanceof InvalidAnswersError);
  });

  it('refuses an option id that is not a string', () => {
    assert.ok(validateAnswers({ ...TECH, 4: 1 }) instanceof InvalidAnswersError);
    assert.ok(validateAnswers({ ...TECH, 4: { id: 'computers' } }) instanceof InvalidAnswersError);
  });

  it('does not mistake prototype keys for questions', () => {
    const sneaky = JSON.parse('{"__proto__": "x", "constructor": "y"}');
    assert.ok(validateAnswers(sneaky) instanceof InvalidAnswersError);
  });
});

describe('tallyTags and readPreferences', () => {
  it('adds up the points of every answer', () => {
    // Q4 computers TECH 2 · Q5 ict TECH 2 · Q6 app TECH 2 · Q10 logical ANALYTICAL 2
    const tally = tallyTags({ 4: 'computers', 5: 'ict', 6: 'app', 10: 'logical' });
    assert.equal(tally.TECH, 6);
    assert.equal(tally.ANALYTICAL, 2);
    assert.equal(tally.CREATIVE, 0);
    assert.equal(totalPoints(tally), 8);
  });

  it('adds nothing for "not sure" or a question with no points', () => {
    const tally = tallyTags({ 1: 'school', 3: '600_1500', 4: 'unsure', 5: 'unsure', 16: 'must' });
    assert.equal(totalPoints(tally), 0);
  });

  it('reads budget as a ceiling, with "over $3,000" meaning no ceiling', () => {
    assert.equal(readPreferences({ 3: 'under_600' }).budgetCapUsd, 600);
    assert.equal(readPreferences({ 3: '1500_3000' }).budgetCapUsd, 3000);
    assert.equal(readPreferences({ 3: 'over_3000' }).budgetCapUsd, Infinity);
    assert.equal(readPreferences({}).budgetCapUsd, undefined);
  });

  it('reads life stage, priority, outlook and scholarship need', () => {
    const prefs = readPreferences({ 1: 'working', 2: 'security', 15: 'stable', 16: 'must' });
    assert.deepEqual(prefs, { level: 'working', priority: 'security', outlook: 'stable', scholarship: 'must' });
  });

  it('lets an option that both scores and sets a preference do both', () => {
    assert.deepEqual(readPreferences({ 2: 'people' }), { priority: 'people' });
    assert.equal(tallyTags({ 2: 'people' }).SOCIETY, 1);
  });
});

describe('similarity', () => {
  const zero = Object.fromEntries(TAGS.map(t => [t, 0])) as Record<Tag, number>;

  it('is 100 for the same shape, however many points there are', () => {
    const student = { ...zero, TECH: 6, ANALYTICAL: 4 };
    assert.ok(Math.abs(similarity(student, { TECH: 3, ANALYTICAL: 2 }) - 100) < 1e-9);
    assert.ok(Math.abs(similarity({ ...zero, TECH: 3, ANALYTICAL: 2 }, { TECH: 3, ANALYTICAL: 2 }) - 100) < 1e-9);
  });

  it('is 0 when nothing overlaps', () => {
    assert.equal(similarity({ ...zero, TECH: 5 }, { CREATIVE: 3 }), 0);
  });

  it('is 0, not NaN, when either side has no points', () => {
    assert.equal(similarity(zero, { TECH: 3 }), 0);
    assert.equal(similarity({ ...zero, TECH: 5 }, {}), 0);
  });

  it('is lower for a partial overlap than a full one', () => {
    const student = { ...zero, TECH: 6, ANALYTICAL: 4 };
    assert.ok(similarity(student, { TECH: 3, ANALYTICAL: 2 }) > similarity(student, { TECH: 3, CREATIVE: 3 }));
  });
});

describe('matchLevel', () => {
  it('bands scores, and shows nothing below "possible"', () => {
    assert.equal(matchLevel(MATCH_BANDS.strong), 'strong');
    assert.equal(matchLevel(MATCH_BANDS.strong - 0.1), 'good');
    assert.equal(matchLevel(MATCH_BANDS.good), 'good');
    assert.equal(matchLevel(MATCH_BANDS.good - 0.1), 'possible');
    assert.equal(matchLevel(MATCH_BANDS.possible), 'possible');
    assert.equal(matchLevel(MATCH_BANDS.possible - 0.1), null);
    assert.equal(matchLevel(0), null);
  });
});

describe('Ranking typical students', () => {
  const tourism: Answers = {
    ...TECH, 4: 'sell', 5: 'khmer', 6: 'tour', 7: 'hotel', 8: 'tourism', 9: 'guests',
    10: 'leader', 11: 'words', 12: 'big', 13: 'people', 14: 'free', 15: 'stable'
  };
  const law: Answers = {
    ...TECH, 4: 'debate', 5: 'khmer', 6: 'shop', 7: 'public', 8: 'law', 9: 'contract',
    10: 'leader', 11: 'words', 12: 'small', 13: 'people', 14: 'steps', 15: 'stable'
  };
  const creative: Answers = {
    ...TECH, 4: 'design', 5: 'art', 6: 'logo', 7: 'studio', 8: 'building', 9: 'guests',
    10: 'creative', 11: 'words', 12: 'solo', 13: 'mix', 14: 'free', 15: 'creative'
  };
  const builder: Answers = {
    ...TECH, 4: 'build', 5: 'math', 6: 'bridge', 7: 'site', 8: 'building', 9: 'flooding',
    10: 'logical', 11: 'okay', 12: 'small', 13: 'hands', 14: 'steps', 15: 'stable'
  };
  const money: Answers = {
    ...TECH, 4: 'sell', 5: 'economics', 6: 'shop', 7: 'bank', 8: 'stocks', 9: 'losing',
    10: 'careful', 11: 'love', 12: 'small', 13: 'desk', 14: 'steps', 15: 'high_pay'
  };

  const computing = ['Computer Science', 'Artificial Intelligence', 'Data Science', 'Cybersecurity', 'Information Technology'];

  it('sends a computers-and-logic student to a computing major', () => {
    assert.ok(computing.includes(rank(TECH)[0]), rank(TECH).slice(0, 3).join(', '));
    assert.ok(rank(TECH).slice(0, 3).every(m => computing.includes(m)));
  });

  it('sends a creative student to Graphic Design first', () => {
    assert.equal(rank(creative)[0], 'Graphic Design');
  });

  it('sends a hotels-and-tourists student to Tourism first', () => {
    assert.equal(rank(tourism)[0], 'Tourism & Hospitality Management');
  });

  it('sends a laws-and-debate student to Law or International Relations', () => {
    assert.ok(['Law', 'International Relations'].includes(rank(law)[0]), rank(law)[0]);
  });

  it('sends a hands-on, bridges-and-math student to an engineering major', () => {
    const engineering = ['Civil Engineering', 'Mechanical Engineering', 'Electrical Engineering'];
    assert.ok(engineering.includes(rank(builder)[0]), rank(builder)[0]);
  });

  it('sends a numbers-and-markets student to Finance or Accounting', () => {
    assert.ok(['Finance & Banking', 'Accounting'].includes(rank(money)[0]), rank(money)[0]);
  });

  it('is deterministic — the same answers always give the same order', () => {
    assert.deepEqual(rank(TECH), rank({ ...TECH }));
  });

  it('does not let any single major be the top match for most random students', () => {
    // Seeded, so the test is repeatable. A profile table that lets one major
    // win a quarter of all students is broken, whatever else it gets right.
    let seed = 12345;
    const next = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const wins: Record<string, number> = {};
    const runs = 3000;

    for (let i = 0; i < runs; i++) {
      const answers: Answers = {};
      for (const q of QUESTIONS) answers[q.id] = q.options[Math.floor(next() * q.options.length)].id;
      const winner = rank(answers)[0];
      wins[winner] = (wins[winner] ?? 0) + 1;
    }

    const [topMajor, topWins] = Object.entries(wins).sort((a, b) => b[1] - a[1])[0];
    assert.ok(topWins / runs < 0.25, `${topMajor} won ${(100 * topWins) / runs}% of random students`);
    assert.ok(Object.keys(wins).length >= 12, `only ${Object.keys(wins).length} majors ever came first`);
  });
});

describe('explain', () => {
  it('gives the two answers that did most for a major, best first', () => {
    // Computer Science: TECH 3, ANALYTICAL 2, CREATIVE 1
    const reasons = explain(TECH, { TECH: 3, ANALYTICAL: 2, CREATIVE: 1 });
    assert.equal(reasons.length, 2);
    assert.ok(reasons.every(r => typeof r.text === 'string' && r.text.length > 0));
    // Q8 "ai" (TECH 2, ANALYTICAL 1) and Q9 "hacked" (TECH 2, ANALYTICAL 1) outweigh a lone TECH 2.
    assert.deepEqual(reasons.map(r => r.question), [8, 9]);
  });

  it('carries the ids, so a client can translate the sentence itself', () => {
    const [first] = explain({ 4: 'computers' }, { TECH: 3 });
    assert.deepEqual({ question: first.question, option: first.option }, { question: 4, option: 'computers' });
  });

  it('never cites an answer the major does not care about', () => {
    const reasons = explain({ 4: 'design', 5: 'ict' }, { TECH: 3 });
    assert.deepEqual(reasons.map(r => r.option), ['ict']);
  });

  it('gives nothing when no answer connects to the major', () => {
    assert.deepEqual(explain({ 4: 'design' }, { TECH: 3 }), []);
  });

  it('respects a limit', () => {
    assert.equal(explain(TECH, { TECH: 3, ANALYTICAL: 2 }, 1).length, 1);
  });

  it('agrees with the question data — every reason text is the option\'s own "because"', () => {
    for (const reason of explain(TECH, { TECH: 3, ANALYTICAL: 2 }, 5)) {
      assert.equal(reason.text, findOption(reason.question, reason.option)?.because?.en);
    }
  });
});

/** Any character in the Khmer Unicode block. */
const KHMER = /[ក-៿]/;

/** Every piece of quiz wording, with a label saying where it lives. */
const allWording = (): Array<{ where: string; text: Localised }> =>
  QUESTIONS.flatMap(q => [
    { where: `Q${q.id}`, text: q.text },
    ...q.options.flatMap(o => [
      { where: `Q${q.id}/${o.id}`, text: o.text },
      ...(o.because ? [{ where: `Q${q.id}/${o.id} because`, text: o.because }] : [])
    ])
  ]);

describe('Khmer wording', () => {
  it('covers every question, option and reason, so nothing ships in only one language', () => {
    const wording = allWording();
    assert.ok(wording.length > 100, `only found ${wording.length} strings`);
    for (const { where, text } of wording) {
      for (const locale of LOCALES) {
        assert.equal(typeof text[locale], 'string', `${where} has no ${locale}`);
        assert.ok(text[locale].trim().length > 0, `${where} is empty in ${locale}`);
      }
    }
  });

  it('is really Khmer: every Khmer string contains Khmer script', () => {
    for (const { where, text } of allWording()) {
      assert.match(text.km, KHMER, `${where} has no Khmer characters: ${text.km}`);
    }
  });

  it('is not English pasted into the Khmer slot', () => {
    for (const { where, text } of allWording()) {
      assert.notEqual(text.km, text.en, `${where} is identical in both languages`);
    }
  });

  it('keeps English free of Khmer script', () => {
    for (const { where, text } of allWording()) {
      assert.doesNotMatch(text.en, KHMER, `${where} has Khmer in its English text`);
    }
  });

  it('has no stray whitespace or doubled spaces', () => {
    for (const { where, text } of allWording()) {
      for (const locale of LOCALES) {
        assert.equal(text[locale], text[locale].trim(), `${where} (${locale}) has leading or trailing space`);
        assert.ok(!/\s{2,}/.test(text[locale]), `${where} (${locale}) has a doubled space`);
      }
    }
  });

  it('keeps the dollar amounts and abbreviations that should not be translated', () => {
    assert.match(findOption(3, 'under_600')!.text.km, /\$600/);
    assert.match(findOption(3, '1500_3000')!.text.km, /\$1,500.*\$3,000/);
    assert.match(findOption(5, 'ict')!.text.km, /ICT/);
    assert.match(findOption(8, 'ai')!.text.km, /AI/);
  });

  it('uses the words the site already uses for the core terms', () => {
    assert.match(QUESTIONS[15].text.km, /អាហារូបករណ៍/); // scholarship, Q16
    assert.match(findOption(1, 'university')!.text.km, /សាកលវិទ្យាល័យ/); // university
  });

  it('gives the same ids in both languages, because answers are stored as ids', () => {
    // Ids are not localised at all — they are plain strings, not part of Localised.
    for (const q of QUESTIONS) {
      assert.equal(typeof q.id, 'number');
      for (const o of q.options) assert.equal(typeof o.id, 'string');
    }
  });
});

describe('toLocale', () => {
  it('accepts exactly "km" and "en"', () => {
    assert.equal(toLocale('km'), 'km');
    assert.equal(toLocale('en'), 'en');
  });

  it('treats everything else as English, rather than failing', () => {
    for (const raw of [undefined, null, '', 'fr', 'KM', 'km-KH', ' km', 7, ['km'], { locale: 'km' }]) {
      assert.equal(toLocale(raw), 'en', `${JSON.stringify(raw)} should fall back to English`);
    }
  });
});

describe('explain in Khmer', () => {
  it('writes the reasons in the requested language, and English by default', () => {
    const profile = { TECH: 3, ANALYTICAL: 2 };
    const english = explain(TECH, profile);
    const khmer = explain(TECH, profile, 2, 'km');

    assert.deepEqual(khmer.map(r => [r.question, r.option]), english.map(r => [r.question, r.option]));
    for (const r of khmer) assert.match(r.text, KHMER);
    for (const r of english) assert.doesNotMatch(r.text, KHMER);
  });
});

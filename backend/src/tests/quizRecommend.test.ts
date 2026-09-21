/**
 * Assembling a recommendation from answers and a catalogue. Pure logic: the
 * catalogue is passed in, so nothing here touches a database.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { recommend, MAX_MAJORS, type Catalogue } from '../quiz/recommend';
import type { CareerRow, MajorRow, ScholarshipRow, UniversityRow } from '../quiz/links';
import type { Answers } from '../quiz/scoring';

const NOW = new Date('2026-09-21T00:00:00Z');
const PAST = new Date('2026-06-01T00:00:00Z');
const FUTURE = new Date('2026-12-01T00:00:00Z');

let seq = 0;
const major = (o: Partial<MajorRow> & { name: string }): MajorRow => ({
  id: ++seq,
  field: 'Technology & Computing',
  description: `About ${o.name}`,
  job_market_demand: 'High',
  related_careers: [],
  universities: [],
  related_scholarships: [],
  ...o
});
const career = (o: Partial<CareerRow> & { title: string }): CareerRow => ({
  id: ++seq,
  category: 'Technology',
  growth_outlook: null,
  related_majors: [],
  ...o
});
const university = (o: Partial<UniversityRow> & { name: string }): UniversityRow => ({
  id: ++seq,
  slug: null,
  short_name: null,
  type: 'Public',
  tuition_range: null,
  image_url: null,
  ...o
});
const scholarship = (o: Partial<ScholarshipRow> & { title: string }): ScholarshipRow => ({
  id: ++seq,
  provider: null,
  amount: null,
  deadline: null,
  application_link: null,
  field_of_study: null,
  verified_status: 'verified',
  safety_warnings: [],
  ...o
});

const TECH: Answers = {
  1: 'school', 2: 'enjoy', 3: '1500_3000', 4: 'computers', 5: 'ict', 6: 'app', 7: 'techco', 8: 'ai',
  9: 'hacked', 10: 'logical', 11: 'love', 12: 'solo', 13: 'desk', 14: 'steps', 15: 'high_pay', 16: 'helpful'
};
const without = (answers: Answers, ...questions: number[]): Answers => {
  const copy = { ...answers };
  for (const q of questions) delete copy[q];
  return copy;
};

const CADT = university({ name: 'Cambodia Academy of Digital Technology', short_name: 'CADT', slug: 'cadt' });
const AUPP = university({ name: 'American University of Phnom Penh', short_name: 'AUPP', slug: 'aupp' });
const MYSTERY = university({ name: 'Mystery University', short_name: 'MU', slug: 'mystery' });

const catalogue = (overrides: Partial<Catalogue> = {}): Catalogue => ({
  majors: [
    major({
      name: 'Computer Science',
      universities: ['AUPP', 'Mystery University', 'CADT'],
      related_scholarships: ['Techo Digital Talent Scholarship']
    }),
    major({ name: 'Artificial Intelligence', universities: ['CADT'] }),
    major({ name: 'Data Science', universities: ['CADT'] }),
    major({ name: 'Graphic Design', field: 'Arts & Design' }),
    // Real-looking, but nobody has written it a profile.
    major({ name: 'Underwater Basket Weaving' })
  ],
  careers: [
    career({ title: 'IT Support Specialist', growth_outlook: 'Moderate / Stable', related_majors: ['CS'] }),
    career({ title: 'Data Analyst', growth_outlook: 'Growing', related_majors: ['Computer Science'] }),
    career({ title: 'Software Developer', growth_outlook: 'High', related_majors: ['Computer Science'] })
  ],
  universities: [CADT, AUPP, MYSTERY],
  scholarships: [
    scholarship({
      title: 'Techo Digital Talent Scholarship 2026',
      provider: 'AUPP / MPTC',
      field_of_study: 'AI, Cybersecurity, ICT',
      deadline: FUTURE
    })
  ],
  ...overrides
});

const first = (answers: Answers, c: Catalogue = catalogue()) => recommend(answers, c, NOW).majors[0];

describe('recommend: the majors', () => {
  it('ranks by score, best first, with a match label and readable reasons', () => {
    const { majors } = recommend(TECH, catalogue(), NOW);
    assert.ok(majors.length >= 1);
    assert.equal(majors[0].major.name, 'Computer Science');
    for (let i = 1; i < majors.length; i++) assert.ok(majors[i - 1].score >= majors[i].score);
    for (const m of majors) {
      assert.ok(['strong', 'good', 'possible'].includes(m.match));
      assert.ok(m.reasons.length > 0 && m.reasons.length <= 2);
    }
  });

  it('never returns more than the maximum', () => {
    assert.ok(recommend(TECH, catalogue(), NOW).majors.length <= MAX_MAJORS);
  });

  it('never recommends a major that has no profile', () => {
    const names = recommend(TECH, catalogue(), NOW).majors.map(m => m.major.name);
    assert.ok(!names.includes('Underwater Basket Weaving'));
  });

  it('leaves out majors that do not resemble the student at all', () => {
    const names = recommend(TECH, catalogue(), NOW).majors.map(m => m.major.name);
    assert.ok(!names.includes('Graphic Design'));
  });

  it('is deterministic: the same answers and catalogue give exactly the same result', () => {
    // One catalogue, used twice: building it twice would hand out different ids.
    const shared = catalogue();
    assert.deepEqual(recommend(TECH, shared, NOW), recommend({ ...TECH }, shared, NOW));
  });

  it('describes the major without leaking database columns', () => {
    const text = JSON.stringify(recommend(TECH, catalogue(), NOW));
    for (const internal of ['safety_warnings', 'verified_status', 'source_url', 'archived_at', 'related_careers']) {
      assert.ok(!text.includes(internal), `${internal} leaked into the response`);
    }
  });

  it('reports how many questions were answered and which version of the quiz', () => {
    const result = recommend(TECH, catalogue(), NOW);
    assert.equal(result.answered, 16);
    assert.equal(result.quizVersion, 1);
  });
});

describe('recommend: not enough to go on', () => {
  it('says so, and recommends nothing, when every answer was "not sure" or scores nothing', () => {
    const empty: Answers = { 1: 'school', 3: '600_1500', 4: 'unsure', 5: 'unsure', 11: 'avoid', 12: 'small', 15: 'stable', 16: 'no' };
    const result = recommend(empty, catalogue(), NOW);
    assert.deepEqual(result.majors, []);
    assert.deepEqual(result.notes, ['low_signal']);
  });

  it('says no_matches when nothing in the catalogue has a profile', () => {
    const result = recommend(TECH, catalogue({ majors: [major({ name: 'Underwater Basket Weaving' })] }), NOW);
    assert.deepEqual(result.majors, []);
    assert.deepEqual(result.notes, ['no_matches']);
  });

  it('copes with an empty catalogue', () => {
    const result = recommend(TECH, { majors: [], careers: [], universities: [], scholarships: [] }, NOW);
    assert.deepEqual(result.majors, []);
  });

  it('still orders the sections when there is nothing to show', () => {
    const result = recommend({ ...TECH, 1: 'working' }, { majors: [], careers: [], universities: [], scholarships: [] }, NOW);
    assert.equal(result.sections[0], 'careers');
  });
});

describe('recommend: close calls', () => {
  const builder: Answers = {
    ...TECH, 4: 'build', 5: 'math', 6: 'bridge', 7: 'site', 8: 'building', 9: 'flooding',
    10: 'logical', 11: 'okay', 12: 'small', 13: 'hands', 14: 'steps'
  };
  const engineering = catalogue({
    majors: [
      major({ name: 'Civil Engineering', field: 'Engineering & Architecture' }),
      major({ name: 'Mechanical Engineering', field: 'Engineering & Architecture' })
    ]
  });

  it('flags a close match when the top two are all but identical', () => {
    const result = recommend(builder, engineering, NOW);
    assert.deepEqual(result.majors.map(m => m.major.name), ['Civil Engineering', 'Mechanical Engineering']);
    assert.ok(result.notes.includes('close_match'));
  });

  it('breaks an exact tie by name, so the page never reorders itself', () => {
    const swapped = catalogue({ majors: [...engineering.majors].reverse() });
    assert.deepEqual(
      recommend(builder, swapped, NOW).majors.map(m => m.major.name),
      ['Civil Engineering', 'Mechanical Engineering']
    );
  });

  it('does not flag a close match when there is a clear winner', () => {
    // For this student Computer Science scores about 97 and Data Science about 89.
    const [cs, , ds] = catalogue().majors;
    const result = recommend(TECH, catalogue({ majors: [cs, ds] }), NOW);
    assert.deepEqual(result.majors.map(m => m.major.name), ['Computer Science', 'Data Science']);
    assert.ok(result.majors[0].score - result.majors[1].score >= 3);
    assert.deepEqual(result.notes, []);
  });

  it('flags a close match when two different majors score within three points', () => {
    // Computer Science ~97, Artificial Intelligence ~96.
    const [cs, ai] = catalogue().majors;
    const result = recommend(TECH, catalogue({ majors: [cs, ai] }), NOW);
    assert.deepEqual(result.majors.map(m => m.major.name), ['Computer Science', 'Artificial Intelligence']);
    assert.deepEqual(result.notes, ['close_match']);
  });

  it('never calls a single result a close match', () => {
    const result = recommend(TECH, catalogue({ majors: [catalogue().majors[0]] }), NOW);
    assert.equal(result.majors.length, 1);
    assert.deepEqual(result.notes, []);
  });
});

describe('recommend: universities and budget', () => {
  const names = (answers: Answers) => first(answers).universities.map(u => u.shortName);
  const flags = (answers: Answers) => first(answers).universities.map(u => u.withinBudget);

  it('puts universities within budget first, unknown next, over budget last', () => {
    // Computer Science lists AUPP, Mystery, CADT. With a $3,000 ceiling: CADT ($2,500) fits,
    // Mystery has no cost on file, AUPP ($6,000) does not.
    assert.deepEqual(names(TECH), ['CADT', 'MU', 'AUPP']);
    assert.deepEqual(flags(TECH), [true, null, false]);
  });

  it('marks nothing as affordable or not when no budget was given, and keeps the catalogue order', () => {
    const noBudget = without(TECH, 3);
    assert.deepEqual(names(noBudget), ['AUPP', 'MU', 'CADT']);
    assert.deepEqual(flags(noBudget), [null, null, null]);
  });

  it('treats "over $3,000" as no ceiling, so everything with a known cost fits', () => {
    const rich = { ...TECH, 3: 'over_3000' };
    assert.deepEqual(names(rich), ['AUPP', 'CADT', 'MU']);
    assert.deepEqual(flags(rich), [true, true, null]);
  });

  it('marks every known-cost university as over budget at the lowest ceiling, unknown first', () => {
    assert.deepEqual(names({ ...TECH, 3: 'under_600' }), ['MU', 'AUPP', 'CADT']);
    assert.deepEqual(flags({ ...TECH, 3: 'under_600' }), [null, false, false]);
  });

  it('shows a university whose slug has no cost on file as unknown, never as a guess', () => {
    const noSlug = catalogue({ universities: [CADT, AUPP, { ...MYSTERY, slug: null }] });
    const universities = first(TECH, noSlug).universities;
    assert.equal(universities.find(u => u.shortName === 'MU')?.withinBudget, null);
  });

  it('never exposes the internal cost estimate', () => {
    const text = JSON.stringify(first(TECH));
    assert.ok(!/1200|6000|estimate/i.test(text.replace(/"id":\d+/g, '')));
  });

  it('shows the university\'s own tuition text, not ours', () => {
    const withText = catalogue({ universities: [{ ...CADT, tuition_range: '$2,500 / year' }, AUPP, MYSTERY] });
    assert.equal(first(TECH, withText).universities.find(u => u.shortName === 'CADT')?.tuitionRange, '$2,500 / year');
  });
});

describe('recommend: careers', () => {
  const titles = (answers: Answers) => first(answers).careers.map(c => c.title);

  it('lists the careers that lead from the major', () => {
    assert.deepEqual([...titles(without(TECH, 2, 15))].sort(), ['Data Analyst', 'IT Support Specialist', 'Software Developer']);
  });

  it('leads with high-growth careers for a student who wants pay', () => {
    assert.deepEqual(titles({ ...without(TECH, 15), 2: 'pay' }), ['Software Developer', 'Data Analyst', 'IT Support Specialist']);
  });

  it('leads with stable careers for a student who wants job security', () => {
    assert.equal(titles({ ...without(TECH, 15), 2: 'security' })[0], 'IT Support Specialist');
  });

  it('lets the explicit "stable" answer beat the general priority', () => {
    assert.equal(titles({ ...TECH, 2: 'pay', 15: 'stable' })[0], 'IT Support Specialist');
  });

  it('keeps the catalogue order when the student expressed no preference', () => {
    assert.deepEqual(titles(without(TECH, 2, 15)), ['IT Support Specialist', 'Data Analyst', 'Software Developer']);
  });

  it('shows at most three careers', () => {
    const many = catalogue({
      careers: Array.from({ length: 6 }, (_, i) => career({ title: `Career ${i}`, related_majors: ['Computer Science'] }))
    });
    assert.equal(first(TECH, many).careers.length, 3);
  });
});

describe('recommend: scholarships', () => {
  const open = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      scholarship({ title: `AUPP Grant ${i}`, provider: 'AUPP', field_of_study: 'All AUPP majors', deadline: FUTURE })
    );

  it('shows a scholarship the major names, with its deadline as a date string', () => {
    const [s] = first(TECH).scholarships;
    assert.equal(s.title, 'Techo Digital Talent Scholarship 2026');
    assert.equal(s.deadline, FUTURE.toISOString());
    assert.equal(s.closed, false);
  });

  it('marks a passed deadline as closed and sends it to the bottom instead of hiding it', () => {
    const c = catalogue({
      scholarships: [
        scholarship({ title: 'Old AUPP Grant', provider: 'AUPP', field_of_study: 'All majors', deadline: PAST }),
        scholarship({ title: 'New AUPP Grant', provider: 'AUPP', field_of_study: 'All majors', deadline: FUTURE }),
        scholarship({ title: 'Rolling AUPP Grant', provider: 'AUPP', field_of_study: 'All majors', deadline: null })
      ]
    });
    const list = first(TECH, c).scholarships;
    assert.deepEqual(list.map(s => s.title), ['New AUPP Grant', 'Rolling AUPP Grant', 'Old AUPP Grant']);
    assert.deepEqual(list.map(s => s.closed), [false, false, true]);
  });

  it('never recommends a flagged scholarship or one with a safety warning', () => {
    const c = catalogue({
      scholarships: [
        scholarship({ title: 'Flagged AUPP Grant', provider: 'AUPP', field_of_study: 'All majors', verified_status: 'flagged' }),
        scholarship({ title: 'Warned AUPP Grant', provider: 'AUPP', field_of_study: 'All majors', safety_warnings: ['Social media link'] }),
        scholarship({ title: 'Fine AUPP Grant', provider: 'AUPP', field_of_study: 'All majors' })
      ]
    });
    assert.deepEqual(first(TECH, c).scholarships.map(s => s.title), ['Fine AUPP Grant']);
  });

  it('shows three by default', () => {
    assert.equal(first(TECH, catalogue({ scholarships: open(8) })).scholarships.length, 3);
  });

  it('shows five to a student who says they must have one', () => {
    assert.equal(first({ ...TECH, 16: 'must' }, catalogue({ scholarships: open(8) })).scholarships.length, 5);
  });

  it('draws them from the universities being shown, not every one the major lists', () => {
    const c = catalogue({
      scholarships: [scholarship({ title: 'Mystery Grant', provider: 'Mystery University', field_of_study: 'All majors' })]
    });
    // Mystery University is shown for Computer Science, so its scholarship is fair game...
    assert.equal(first(TECH, c).scholarships.length, 1);
    // ...but a major that does not list it never sees it.
    const ai = recommend(TECH, c, NOW).majors.find(m => m.major.name === 'Artificial Intelligence');
    assert.deepEqual(ai?.scholarships ?? [], []);
  });

  it('shows nothing, without failing, when there are no scholarships at all', () => {
    assert.deepEqual(first(TECH, catalogue({ scholarships: [] })).scholarships, []);
  });
});

describe('recommend: the order of the page', () => {
  const sections = (answers: Answers) => recommend(answers, catalogue(), NOW).sections;

  it('leads with majors and universities for a student still choosing what to study', () => {
    assert.deepEqual(sections({ ...TECH, 1: 'school' }), ['majors', 'universities', 'scholarships', 'careers']);
    assert.deepEqual(sections({ ...TECH, 1: 'graduate' }), ['majors', 'universities', 'scholarships', 'careers']);
  });

  it('leads with careers for a student already at university or working', () => {
    assert.deepEqual(sections({ ...TECH, 1: 'university' }), ['careers', 'majors', 'universities', 'scholarships']);
    assert.deepEqual(sections({ ...TECH, 1: 'working' }), ['careers', 'majors', 'universities', 'scholarships']);
  });

  it('pulls scholarships up to second place for a student who must have one', () => {
    assert.deepEqual(sections({ ...TECH, 1: 'school', 16: 'must' }), ['majors', 'scholarships', 'universities', 'careers']);
    assert.deepEqual(sections({ ...TECH, 1: 'working', 16: 'must' }), ['careers', 'scholarships', 'majors', 'universities']);
  });

  it('always names all four blocks exactly once, whatever was answered', () => {
    for (const level of ['school', 'graduate', 'university', 'working', undefined]) {
      for (const need of ['must', 'helpful', 'no', undefined]) {
        const answers = { ...TECH } as Record<number, string>;
        if (level) answers[1] = level; else delete answers[1];
        if (need) answers[16] = need; else delete answers[16];
        assert.deepEqual([...sections(answers)].sort(), ['careers', 'majors', 'scholarships', 'universities']);
      }
    }
  });
});

describe('recommend: language', () => {
  const KHMER = /[ក-៿]/;
  const shared = catalogue();

  it('writes the reasons in English by default, and says so', () => {
    const result = recommend(TECH, shared, NOW);
    assert.equal(result.locale, 'en');
    for (const m of result.majors) for (const reason of m.reasons) assert.doesNotMatch(reason.text, KHMER);
  });

  it('writes the reasons in Khmer when asked, and says so', () => {
    const result = recommend(TECH, shared, NOW, 'km');
    assert.equal(result.locale, 'km');
    assert.ok(result.majors.length > 0);
    for (const m of result.majors) {
      assert.ok(m.reasons.length > 0);
      for (const reason of m.reasons) assert.match(reason.text, KHMER);
    }
  });

  it('changes only the wording: the same majors, scores, careers, universities and scholarships in both', () => {
    const strip = (result: ReturnType<typeof recommend>) => ({
      ...result,
      locale: undefined,
      majors: result.majors.map(m => ({ ...m, reasons: m.reasons.map(r => [r.question, r.option]) }))
    });
    assert.deepEqual(strip(recommend(TECH, shared, NOW, 'en')), strip(recommend(TECH, shared, NOW, 'km')));
  });

  it('reports the language even when there is nothing to recommend', () => {
    const empty = { majors: [], careers: [], universities: [], scholarships: [] };
    assert.equal(recommend(TECH, empty, NOW, 'km').locale, 'km');
  });

  it('leaves the catalogue text exactly as it is, since the backend holds it in one language', () => {
    const km = recommend(TECH, shared, NOW, 'km');
    assert.equal(km.majors[0].major.name, 'Computer Science');
    assert.ok(km.majors[0].careers.every(c => !KHMER.test(c.title)));
  });
});

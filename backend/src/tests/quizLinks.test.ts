/**
 * Following the catalogue's hand-written links between majors, careers,
 * universities and scholarships. Pure logic, no database. The strings below are
 * the real, messy ones from the catalogue — that is the whole point.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  careersForMajor,
  isUnsafe,
  matchUniversity,
  normalise,
  offeredBy,
  referenceMatchesScholarship,
  scholarshipFitsMajor,
  scholarshipsForMajor,
  universitiesForMajor,
  type CareerRow,
  type MajorRow,
  type ScholarshipRow,
  type UniversityRow
} from '../quiz/links';

let seq = 0;

const major = (o: Partial<MajorRow> & { name: string }): MajorRow => ({
  id: ++seq,
  field: 'Technology & Computing',
  description: null,
  job_market_demand: null,
  related_careers: [],
  universities: [],
  related_scholarships: [],
  ...o
});

const career = (o: Partial<CareerRow> & { title: string }): CareerRow => ({
  id: ++seq,
  category: null,
  growth_outlook: null,
  related_majors: [],
  ...o
});

const university = (o: Partial<UniversityRow> & { name: string }): UniversityRow => ({
  id: ++seq,
  slug: null,
  short_name: null,
  type: null,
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

const AUPP = university({ name: 'American University of Phnom Penh', short_name: 'AUPP', slug: 'aupp' });
const CADT = university({ name: 'Cambodia Academy of Digital Technology', short_name: 'CADT', slug: 'cadt' });
const DMUC = university({ name: 'De Montfort University Cambodia', short_name: 'DMUC', slug: 'dmuc' });
const PARAGON = university({ name: 'Paragon International University', short_name: 'Paragon.U', slug: 'paragon' });
const UC = university({ name: 'The University of Cambodia', short_name: 'UC', slug: 'uc' });
const UP = university({ name: 'University of Puthisastra', short_name: 'UP', slug: 'up' });
const UNIVERSITIES = [AUPP, CADT, DMUC, PARAGON, UC, UP];

describe('normalise', () => {
  it('lower-cases, strips punctuation and accents, and collapses spaces', () => {
    assert.equal(normalise('Paragon.U'), 'paragon u');
    assert.equal(normalise('  Tourism & Hospitality  '), 'tourism hospitality');
    assert.equal(normalise('Paññāsāstra University'), 'pannasastra university');
    assert.equal(normalise('ÆON 1% Club'), 'æon 1 club');
  });

  it('keeps Khmer letters, which are not ASCII', () => {
    assert.equal(normalise('សាកលវិទ្យាល័យ'), 'សាកលវិទ្យាល័យ');
  });

  it('turns punctuation-only text into an empty string', () => {
    assert.equal(normalise(' -- / () '), '');
  });
});

describe('careersForMajor', () => {
  const softwareDev = career({ title: 'Software Developer', related_majors: ['Computer Science', 'IT', 'Software Engineering'] });
  const itSupport = career({ title: 'IT Support Specialist', related_majors: ['IT', 'CS', 'Information Systems'] });
  const analyst = career({ title: 'Business Analyst', related_majors: ['Business Administration', 'BIS', 'Economics'] });
  const projectManager = career({ title: 'Project Manager', related_majors: ['Business', 'Management', 'Engineering', 'IT'] });
  const CAREERS = [softwareDev, itSupport, analyst, projectManager];

  const titles = (rows: CareerRow[]) => rows.map(c => c.title);

  it('reads "CS" and "Software Engineering" as Computer Science', () => {
    const cs = major({ name: 'Computer Science' });
    assert.deepEqual(titles(careersForMajor(cs, CAREERS)), ['Software Developer', 'IT Support Specialist']);
  });

  it('reads "IT" as Information Technology', () => {
    const it_ = major({ name: 'Information Technology' });
    assert.deepEqual(titles(careersForMajor(it_, CAREERS)), ['Software Developer', 'IT Support Specialist', 'Project Manager']);
  });

  it('reads "BIS" and "Information Systems" as Business Information Systems', () => {
    const bis = major({ name: 'Business Information Systems', field: 'Business & Management' });
    assert.deepEqual(titles(careersForMajor(bis, CAREERS)), ['IT Support Specialist', 'Business Analyst']);
  });

  it('lists a career once even when several of its entries mean the same major', () => {
    // "Business" and "Management" both read as Business Administration.
    const ba = major({ name: 'Business Administration', field: 'Business & Management' });
    const result = titles(careersForMajor(ba, CAREERS));
    assert.deepEqual(result, ['Business Analyst', 'Project Manager']);
  });

  it('does not pin an ambiguous word like "Engineering" on any one major', () => {
    const civil = major({ name: 'Civil Engineering', field: 'Engineering & Architecture' });
    assert.deepEqual(careersForMajor(civil, CAREERS), []);
  });

  it('also follows the major\'s own list when a job title matches a career exactly, ignoring case', () => {
    const cs = major({ name: 'Computer Science', related_careers: ['business analyst', 'Rocket Scientist'] });
    assert.ok(titles(careersForMajor(cs, CAREERS)).includes('Business Analyst'));
  });

  it('returns nothing, without failing, for a major nobody links to', () => {
    assert.deepEqual(careersForMajor(major({ name: 'Law', field: 'Social Sciences & Humanities' }), CAREERS), []);
  });

  it('copes with missing lists', () => {
    const sparse = career({ title: 'Ghost', related_majors: null });
    assert.deepEqual(careersForMajor(major({ name: 'Computer Science', related_careers: null }), [sparse]), []);
  });
});

describe('matchUniversity', () => {
  const cases: Array<[string, UniversityRow | undefined]> = [
    ['CADT', CADT],
    ['cadt', CADT],
    ['Cambodia Academy of Digital Technology', CADT],
    ['aupp', AUPP],
    ['AUPP (Digital Marketing)', AUPP],
    ['Paragon.U', PARAGON],
    ['Paragon.U (MIS)', PARAGON],
    ['Paragon.U (Digital Arts & Design)', PARAGON],
    ['AUPP-related digital programs', AUPP],
    ['AUPP/ICT-related programs', AUPP],
    ['DMU Cambodia', DMUC],
    ['University of Cambodia', UC],
    ['The University of Cambodia', UC],
    // Universities the catalogue mentions but we hold no data for.
    ['Norton University', undefined],
    ['BBU', undefined],
    ['CamTech University', undefined],
    ['other engineering institutions', undefined],
    // A two-letter first word is too short to trust as "UP" or "UC".
    ['UP-and-coming programs', undefined],
    ['', undefined],
    ['   ', undefined],
    ['(only a note)', undefined]
  ];

  for (const [entry, expected] of cases) {
    it(`reads ${JSON.stringify(entry)} as ${expected ? expected.short_name : 'nothing'}`, () => {
      assert.equal(matchUniversity(entry, UNIVERSITIES), expected);
    });
  }

  it('still finds a university whose short name is two letters when written in full', () => {
    assert.equal(matchUniversity('UP', UNIVERSITIES), UP);
    assert.equal(matchUniversity('University of Puthisastra', UNIVERSITIES), UP);
  });

  it('copes with a university that has no short name or slug', () => {
    const bare = university({ name: 'Bare University' });
    assert.equal(matchUniversity('Bare University', [bare]), bare);
    assert.equal(matchUniversity('Bare', [bare]), undefined);
  });
});

describe('universitiesForMajor', () => {
  it('lists each university once, in the catalogue\'s order', () => {
    const cs = major({ name: 'Computer Science', universities: ['CADT', 'AUPP', 'AUPP (Digital Marketing)', 'Norton University', 'cadt'] });
    assert.deepEqual(universitiesForMajor(cs, UNIVERSITIES).map(u => u.short_name), ['CADT', 'AUPP']);
  });

  it('is empty for a major listing none we hold', () => {
    assert.deepEqual(universitiesForMajor(major({ name: 'X', universities: ['BBU', 'AEU'] }), UNIVERSITIES), []);
    assert.deepEqual(universitiesForMajor(major({ name: 'X', universities: null }), UNIVERSITIES), []);
  });
});

describe('referenceMatchesScholarship', () => {
  const techo = scholarship({ title: 'Techo Digital Talent Scholarship 2026', provider: 'AUPP / MPTC' });
  const uyfc = scholarship({ title: 'UYFC Scholarship 2026', provider: 'UYFC / AUPP' });
  const paragon = scholarship({ title: 'Paragon.U Scholarship Exam 2026', provider: 'Paragon International University' });
  const itc = scholarship({
    title: 'Institute of Technology of Cambodia (ITC) Excellence Scholarship',
    provider: 'Institute of Technology of Cambodia'
  });
  const ALL = [techo, uyfc, paragon, itc];
  const reach = (reference: string) => ALL.filter(s => referenceMatchesScholarship(reference, s));

  it('finds a scholarship by its title, ignoring the year', () => {
    assert.deepEqual(reach('Techo Digital Talent Scholarship'), [techo]);
  });

  it('finds one by an abbreviation in its title', () => {
    assert.deepEqual(reach('ITC Scholarships'), [itc]);
  });

  it('uses the provider too, so "AUPP UYFC Scholarship" reaches the UYFC one', () => {
    assert.deepEqual(reach('AUPP UYFC Scholarship'), [uyfc]);
  });

  it('reads a bare university reference as every scholarship that university runs', () => {
    assert.deepEqual(reach('Paragon.U Scholarships'), [paragon]);
  });

  it('needs every distinctive word, not just one', () => {
    assert.deepEqual(reach('Techo Cybersecurity Scholarship'), []);
  });

  it('matches nothing when the reference is only generic words', () => {
    assert.deepEqual(reach('Scholarships'), []);
    assert.deepEqual(reach('The Scholarship Program 2026'), []);
    assert.deepEqual(reach(''), []);
  });
});

describe('offeredBy', () => {
  it('matches a scholarship whose provider is the university, by its full name', () => {
    const s = scholarship({ title: 'Department of Mathematics (Data Science) Scholarship', provider: 'Paragon International University' });
    assert.equal(offeredBy(s, PARAGON), true);
  });

  it('matches by short name in the title or provider', () => {
    assert.equal(offeredBy(scholarship({ title: 'Techo Digital Talent Scholarship', provider: 'AUPP / MPTC' }), AUPP), true);
    assert.equal(offeredBy(scholarship({ title: 'Paragon.U Scholarship Exam 2026', provider: null }), PARAGON), true);
  });

  it('does not match another university', () => {
    assert.equal(offeredBy(scholarship({ title: 'CADT Scholarship', provider: 'CADT' }), AUPP), false);
  });

  it('does not treat a two-letter short name as a match, so "UP" is not found in any sentence', () => {
    const s = scholarship({ title: 'Scholarship to level up your career', provider: 'Somebody' });
    assert.equal(offeredBy(s, UP), false);
  });

  it('copes with no provider', () => {
    assert.equal(offeredBy(scholarship({ title: 'Nothing here', provider: null }), AUPP), false);
  });
});

describe('isUnsafe', () => {
  it('flags an admin-flagged scholarship and one carrying any safety warning', () => {
    assert.equal(isUnsafe(scholarship({ title: 'a', verified_status: 'flagged' })), true);
    assert.equal(isUnsafe(scholarship({ title: 'b', safety_warnings: ['Link points to a social media post.'] })), true);
  });

  it('lets a verified scholarship with no warnings through, and copes with a null list', () => {
    assert.equal(isUnsafe(scholarship({ title: 'c' })), false);
    assert.equal(isUnsafe(scholarship({ title: 'd', safety_warnings: null })), false);
  });
});

describe('scholarshipFitsMajor', () => {
  const dataScience = major({ name: 'Data Science', field: 'Technology & Computing' });
  const graphicDesign = major({ name: 'Graphic Design', field: 'Arts & Design' });
  const civil = major({ name: 'Civil Engineering', field: 'Engineering & Architecture' });
  const law = major({ name: 'Law', field: 'Social Sciences & Humanities' });
  const tourism = major({ name: 'Tourism & Hospitality Management', field: 'Tourism & Hospitality' });
  const withField = (field: string | null) => scholarship({ title: 'x', field_of_study: field });

  it('welcomes any student when the scholarship names no field, or is open to all', () => {
    for (const field of [null, '', 'All AUPP majors', 'AUPP undergraduate programs', 'DMUC undergraduate programs']) {
      for (const m of [dataScience, graphicDesign, civil, law, tourism]) {
        assert.equal(scholarshipFitsMajor(withField(field), m), true, `${field} / ${m.name}`);
      }
    }
  });

  it('keeps a Data Science scholarship away from design and engineering students', () => {
    const s = withField('Mathematics – Data Science');
    assert.equal(scholarshipFitsMajor(s, dataScience), true);
    assert.equal(scholarshipFitsMajor(s, graphicDesign), false);
    assert.equal(scholarshipFitsMajor(s, civil), false);
  });

  it('keeps an AI-and-cybersecurity scholarship away from Civil Engineering', () => {
    const s = withField('AI, Cybersecurity, Digital Infrastructure, ICT, Software Development');
    assert.equal(scholarshipFitsMajor(s, civil), false);
    assert.equal(scholarshipFitsMajor(s, dataScience), true);
  });

  it('gives engineering and design students the scholarships that name their field', () => {
    assert.equal(scholarshipFitsMajor(withField('Engineering, Technology, Architecture'), civil), true);
    assert.equal(scholarshipFitsMajor(withField('Art, Design, Drama, Music'), graphicDesign), true);
    assert.equal(scholarshipFitsMajor(withField('Architecture, Civil Engineering, CS, MIS, Business'), civil), true);
  });

  it('reads the short forms scholarships use: IR, IT, CS', () => {
    assert.equal(scholarshipFitsMajor(withField('Public Policy, International Relations, Economics'), law), true);
    assert.equal(scholarshipFitsMajor(withField('Japanese, English, International Relations, Computer Science'), dataScience), true);
  });

  it('matches tourism only to scholarships that mention it', () => {
    assert.equal(scholarshipFitsMajor(withField('Business Administration, Economics, Tourism, IT'), tourism), true);
    assert.equal(scholarshipFitsMajor(withField('Accounting, Finance, Auditing'), tourism), false);
  });

  it('ignores filler words in a major\'s own name, so "Science" alone does not match', () => {
    const cs = major({ name: 'Political Science', field: 'Social Sciences & Humanities' });
    assert.equal(scholarshipFitsMajor(withField('Mathematics – Data Science'), cs), false);
  });

  it('still works for a major in a field we have no keywords for, using its own name', () => {
    const novel = major({ name: 'Marine Biology', field: 'Life Sciences' });
    assert.equal(scholarshipFitsMajor(withField('Marine Biology, Ecology'), novel), true);
    assert.equal(scholarshipFitsMajor(withField('Accounting'), novel), false);
  });
});

describe('scholarshipsForMajor', () => {
  const cs = major({
    name: 'Computer Science',
    related_scholarships: ['Techo Digital Talent Scholarship', 'ITC Scholarships']
  });

  const techo = scholarship({
    title: 'Techo Digital Talent Scholarship 2026',
    provider: 'AUPP / MPTC',
    field_of_study: 'AI, Cybersecurity, Digital Infrastructure, ICT'
  });
  const auppOpen = scholarship({ title: 'AUPP Academic Excellence Scholarship', provider: 'AUPP', field_of_study: 'All AUPP majors' });
  const flagged = scholarship({
    title: '60% Media & Communications Scholarship',
    provider: 'AUPP media college',
    field_of_study: 'All majors',
    verified_status: 'flagged',
    safety_warnings: ['Link points to a social media post rather than an official application page.']
  });
  const wrongField = scholarship({ title: 'DMUC Creative Arts Scholarship', provider: 'AUPP', field_of_study: 'Art, Design, Drama, Music' });
  const unrelated = scholarship({ title: 'Norton University Entrance Scholarship', provider: 'Norton University', field_of_study: 'IT, Engineering' });
  const itc = scholarship({
    title: 'Institute of Technology of Cambodia (ITC) Excellence Scholarship',
    provider: 'Institute of Technology of Cambodia',
    field_of_study: 'Engineering, Technology, Architecture'
  });
  const ALL = [auppOpen, techo, flagged, wrongField, unrelated, itc];

  it('puts the scholarships the major names first, then those from the universities shown', () => {
    const result = scholarshipsForMajor(cs, [AUPP], ALL);
    assert.deepEqual(result.map(s => s.title), [
      'Techo Digital Talent Scholarship 2026',
      'Institute of Technology of Cambodia (ITC) Excellence Scholarship',
      'AUPP Academic Excellence Scholarship'
    ]);
  });

  it('never returns a flagged scholarship or one with a safety warning, however it matches', () => {
    assert.ok(!scholarshipsForMajor(cs, [AUPP], ALL).some(s => s.id === flagged.id));
  });

  it('drops one whose field has nothing to do with the major', () => {
    assert.ok(!scholarshipsForMajor(cs, [AUPP], ALL).some(s => s.id === wrongField.id));
  });

  it('drops one from a university that is neither named nor being shown', () => {
    assert.ok(!scholarshipsForMajor(cs, [AUPP], ALL).some(s => s.id === unrelated.id));
  });

  it('lists a scholarship once when it is both named and offered by a shown university', () => {
    const ids = scholarshipsForMajor(cs, [AUPP], ALL).map(s => s.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it('returns only the named ones when no university is being shown', () => {
    assert.deepEqual(
      scholarshipsForMajor(cs, [], ALL).map(s => s.id),
      [techo.id, itc.id]
    );
  });

  it('returns nothing for a major with no links and no universities', () => {
    assert.deepEqual(scholarshipsForMajor(major({ name: 'Computer Science' }), [], ALL), []);
  });
});

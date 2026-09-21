/**
 * Follows the links between majors, careers, universities and scholarships.
 *
 * The catalogue links these by *name*, written by hand in spreadsheets, so the
 * names are messy: careers point at majors as "CS", "IT" and "IR"; a major lists
 * "Paragon.U (MIS)" or "AUPP-related digital programs" for a university; a
 * scholarship is referred to as "ITC Scholarships" when its title is
 * "Institute of Technology of Cambodia (ITC) Excellence Scholarship".
 *
 * Everything here is a tolerant *match*, and the rule when nothing matches is
 * the same throughout: skip it. The catalogue names universities we hold no
 * data for (Norton, BBU, AEU…) and jobs that have no row in `careers`; we only
 * recommend what we can actually show, and never guess a near miss.
 *
 * Pure functions over plain rows, so they are tested without a database.
 */

export interface MajorRow {
  id: number;
  name: string;
  field: string;
  description: string | null;
  job_market_demand: string | null;
  related_careers: string[] | null;
  universities: string[] | null;
  related_scholarships: string[] | null;
}

export interface CareerRow {
  id: number;
  title: string;
  category: string | null;
  growth_outlook: string | null;
  related_majors: string[] | null;
}

export interface UniversityRow {
  id: number;
  slug: string | null;
  name: string;
  short_name: string | null;
  type: string | null;
  tuition_range: string | null;
  image_url: string | null;
}

export interface ScholarshipRow {
  id: number;
  title: string;
  provider: string | null;
  amount: string | null;
  deadline: Date | string | null;
  application_link: string | null;
  field_of_study: string | null;
  verified_status: string | null;
  safety_warnings: string[] | null;
}

/**
 * Lower-case, accent-free, punctuation-free, single-spaced. "Paragon.U" -> "paragon u".
 *
 * Marks (\p{M}) survive the last step on purpose. Latin accents are stripped
 * explicitly before it, but Khmer vowel signs and subscripts are marks too, and
 * treating them as punctuation would cut a Khmer word into pieces.
 */
export const normalise = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();

/* ── Careers ─────────────────────────────────────────────────────────────── */

/**
 * How careers abbreviate majors. Keys are already normalised. Only unambiguous
 * ones are here: "Engineering", "HR" and "Psychology" name no single major, so
 * they stay unmatched rather than being pinned on the wrong one.
 */
export const MAJOR_ALIASES: Record<string, string> = {
  cs: 'Computer Science',
  it: 'Information Technology',
  ir: 'International Relations',
  ai: 'Artificial Intelligence',
  bis: 'Business Information Systems',
  'information systems': 'Business Information Systems',
  'software engineering': 'Computer Science',
  'digital arts': 'Graphic Design',
  'digital business': 'Digital Business / Digital Economy',
  finance: 'Finance & Banking',
  'tourism hospitality': 'Tourism & Hospitality Management',
  business: 'Business Administration',
  management: 'Business Administration',
  electronics: 'Electrical Engineering',
  'political science': 'International Relations'
};

/** Does one entry of a career's `related_majors` point at this major? */
const refersToMajor = (reference: string, major: MajorRow): boolean => {
  const key = normalise(reference);
  return normalise(MAJOR_ALIASES[key] ?? reference) === normalise(major.name);
};

/**
 * Careers that lead from a major. Two sources, merged: the career's own list of
 * majors (which carries most of the links, once abbreviations are read), and the
 * major's list of careers, where a job title happens to match a career exactly.
 */
export const careersForMajor = (major: MajorRow, careers: CareerRow[]): CareerRow[] => {
  const titles = new Set((major.related_careers ?? []).map(normalise));
  return careers.filter(
    career =>
      titles.has(normalise(career.title)) ||
      (career.related_majors ?? []).some(reference => refersToMajor(reference, major))
  );
};

/* ── Universities ────────────────────────────────────────────────────────── */

/** Names a major uses that are not the university's own name, short name or slug. */
const UNIVERSITY_ALIASES: Record<string, string> = {
  'dmu cambodia': 'dmuc',
  'university of cambodia': 'uc'
};

/** Shortest first word we will treat as a university's short name (rules out "up", "uc"). */
const MIN_PREFIX_LENGTH = 3;

/**
 * Finds the university a major's entry means, or undefined if we do not hold it.
 *
 * Tries, in order: the whole entry with any "(note)" removed, a known alias, and
 * finally its first word — which is how "AUPP-related digital programs" and
 * "AUPP/ICT-related programs" both reach AUPP.
 */
export const matchUniversity = (
  entry: string,
  universities: UniversityRow[]
): UniversityRow | undefined => {
  const cleaned = normalise(entry.replace(/\([^)]*\)/g, ' '));
  if (!cleaned) return undefined;

  const byKey = (key: string) =>
    universities.find(
      u =>
        normalise(u.name) === key ||
        (u.short_name !== null && normalise(u.short_name) === key) ||
        (u.slug !== null && normalise(u.slug) === key)
    );

  const whole = byKey(UNIVERSITY_ALIASES[cleaned] ?? cleaned);
  if (whole) return whole;

  const firstWord = cleaned.split(' ')[0];
  return firstWord.length >= MIN_PREFIX_LENGTH ? byKey(firstWord) : undefined;
};

/** Universities that offer a major, in the order the catalogue lists them, without repeats. */
export const universitiesForMajor = (
  major: MajorRow,
  universities: UniversityRow[]
): UniversityRow[] => {
  const found = new Map<number, UniversityRow>();
  for (const entry of major.universities ?? []) {
    const university = matchUniversity(entry, universities);
    if (university && !found.has(university.id)) found.set(university.id, university);
  }
  return [...found.values()];
};

/* ── Scholarships ────────────────────────────────────────────────────────── */

/** Words that say "this is a scholarship" without saying *which*. Years likewise. */
const GENERIC_WORDS = new Set(['scholarship', 'scholarships', 'the', 'of', 'and', 'for', 'program', 'programs']);
const isYear = (token: string): boolean => /^\d{4}$/.test(token);

const distinctiveWords = (text: string): string[] =>
  normalise(text)
    .split(' ')
    .filter(word => word && !GENERIC_WORDS.has(word) && !isYear(word));

const wordsOf = (scholarship: ScholarshipRow): Set<string> =>
  new Set(normalise(`${scholarship.title} ${scholarship.provider ?? ''}`).split(' '));

/**
 * A scholarship a *major* refers to. Every distinctive word of the reference must
 * appear in the scholarship's title or provider: "ITC Scholarships" reaches the
 * ITC scholarship, "AUPP UYFC Scholarship" reaches the UYFC one (whose provider
 * is "UYFC / AUPP"), and a bare "Paragon.U Scholarships" reaches every Paragon.U
 * scholarship — which is what it means.
 */
export const referenceMatchesScholarship = (reference: string, scholarship: ScholarshipRow): boolean => {
  const needed = distinctiveWords(reference);
  if (needed.length === 0) return false;
  const words = wordsOf(scholarship);
  return needed.every(word => words.has(word));
};

/** Is this scholarship offered by (or named for) this university? */
export const offeredBy = (scholarship: ScholarshipRow, university: UniversityRow): boolean => {
  const provider = normalise(scholarship.provider ?? '');
  if (provider && provider.includes(normalise(university.name))) return true;

  const short = university.short_name ? normalise(university.short_name) : '';
  if (short.length < MIN_PREFIX_LENGTH) return false;
  const words = wordsOf(scholarship);
  return short.split(' ').every(word => words.has(word));
};

/**
 * What a scholarship's `field_of_study` text tends to say, by major field. The
 * text is a comma-separated list of topics and abbreviations ("Architecture,
 * Civil Engineering, CS, MIS, Business"), so this is a keyword overlap, not a
 * parse. Keys are normalised field names.
 */
const FIELD_TOPICS: Record<string, string[]> = {
  'technology computing': [
    'ai', 'cybersecurity', 'ict', 'it', 'cs', 'is', 'mis', 'software', 'digital',
    'computer', 'computing', 'data', 'technology', 'web', 'mobile', 'infrastructure', 'science'
  ],
  'business management': [
    'business', 'management', 'accounting', 'finance', 'auditing', 'economics',
    'marketing', 'banking', 'baf', 'mis'
  ],
  'engineering architecture': [
    'engineering', 'architecture', 'construction', 'civil', 'mechanical', 'electrical',
    'industrial', 'technology', 'interior'
  ],
  'arts design': [
    'art', 'arts', 'design', 'media', 'visual', 'communication', 'graphic',
    'multimedia', 'drama', 'music', 'dad', 'journalism'
  ],
  'social sciences humanities': [
    'law', 'ir', 'international', 'relations', 'diplomacy', 'politics', 'policy', 'public',
    'social', 'humanities', 'literature', 'economics'
  ],
  'tourism hospitality': ['tourism', 'hospitality', 'hotel', 'travel']
};

/** Words in a major's name that say nothing about its subject. */
const NAME_FILLER = new Set(['science', 'studies', 'management', 'administration', 'and', 'of', 'the']);

/** A scholarship open to any field says so: "All AUPP majors", "DMUC undergraduate programs". */
const OPEN_TO_ALL = new Set(['all', 'any', 'undergraduate', 'program', 'programs', 'majors']);

/**
 * Is this scholarship for someone studying this major? Yes if it is open to any
 * field or names none, or if its fields share a topic with the major.
 *
 * Needed because the catalogue's own links are broader than they should be —
 * Civil Engineering lists the Techo AI-and-cybersecurity scholarship, and a
 * university-wide match would hand every Paragon.U scholarship to every student
 * who might go there — so a link alone is never enough.
 */
export const scholarshipFitsMajor = (scholarship: ScholarshipRow, major: MajorRow): boolean => {
  const words = normalise(scholarship.field_of_study ?? '').split(' ').filter(Boolean);
  if (words.length === 0 || words.some(word => OPEN_TO_ALL.has(word))) return true;

  const topics = new Set([
    ...(FIELD_TOPICS[normalise(major.field)] ?? []),
    ...normalise(major.name).split(' ').filter(word => word && !NAME_FILLER.has(word))
  ]);
  return words.some(word => topics.has(word));
};

/**
 * A scholarship we must never recommend: one an admin flagged, or one carrying
 * any safety warning. Recommending a doubtful listing to a student who asked
 * "what should I study?" is worse than recommending nothing.
 */
export const isUnsafe = (scholarship: ScholarshipRow): boolean =>
  scholarship.verified_status === 'flagged' || (scholarship.safety_warnings ?? []).length > 0;

/**
 * Scholarships for a major: the ones it names, then the ones offered by the
 * universities being recommended alongside it. Unsafe listings and ones for an
 * unrelated field are dropped, repeats removed, and the more specific (named)
 * matches stay first.
 */
export const scholarshipsForMajor = (
  major: MajorRow,
  universities: UniversityRow[],
  scholarships: ScholarshipRow[]
): ScholarshipRow[] => {
  const safe = scholarships.filter(s => !isUnsafe(s) && scholarshipFitsMajor(s, major));
  const named = safe.filter(s => (major.related_scholarships ?? []).some(ref => referenceMatchesScholarship(ref, s)));
  const viaUniversity = safe.filter(s => universities.some(u => offeredBy(s, u)));

  const merged = new Map<number, ScholarshipRow>();
  for (const s of [...named, ...viaUniversity]) if (!merged.has(s.id)) merged.set(s.id, s);
  return [...merged.values()];
};

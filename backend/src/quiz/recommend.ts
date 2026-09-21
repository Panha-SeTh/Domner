/**
 * Builds the recommendation a student sees from their answers and the current
 * catalogue. Pure: the caller loads the catalogue, this decides what to show.
 *
 * Majors are the one thing scored. Careers, universities and scholarships are
 * not matched to the student at all — they hang off each recommended major
 * through the catalogue's own links (see links.ts) and are only *ordered* by
 * what the student said about budget, pay, stability and scholarships. One
 * engine, and every card on the page can say why it is there.
 */
import { DEFAULT_LOCALE, DEFAULT_SET, type Locale, type Outlook, type Preferences, type QuestionSet } from './questions';
import { UNIVERSITY_YEARLY_COST_USD, profileFor } from './profiles';
import {
  MIN_SIGNAL,
  explain,
  matchLevel,
  readPreferences,
  similarity,
  tallyTags,
  totalPoints,
  type Answers,
  type MatchLevel,
  type Reason
} from './scoring';
import {
  careersForMajor,
  scholarshipsForMajor,
  universitiesForMajor,
  type CareerRow,
  type MajorRow,
  type ScholarshipRow,
  type UniversityRow
} from './links';

export const MAX_MAJORS = 3;
const MAX_CAREERS = 3;
const MAX_UNIVERSITIES = 4;
const MAX_SCHOLARSHIPS = 3;
/** Someone who needs a scholarship to study is shown more of them. */
const MAX_SCHOLARSHIPS_WHEN_NEEDED = 5;
/** Top two scores closer than this (out of 100) are reported as a close call. */
const CLOSE_MATCH_GAP = 3;

export interface Catalogue {
  majors: MajorRow[];
  careers: CareerRow[];
  universities: UniversityRow[];
  scholarships: ScholarshipRow[];
}

export interface CareerCard {
  id: number;
  title: string;
  category: string | null;
  growthOutlook: string | null;
}

export interface UniversityCard {
  id: number;
  slug: string | null;
  name: string;
  shortName: string | null;
  type: string | null;
  tuitionRange: string | null;
  imageUrl: string | null;
  /** True/false against the student's budget; null when they gave none or we cannot tell. */
  withinBudget: boolean | null;
}

export interface ScholarshipCard {
  id: number;
  title: string;
  provider: string | null;
  amount: string | null;
  deadline: string | null;
  /** The deadline has passed. Shown last, not hidden — many reopen every year. */
  closed: boolean;
  applicationLink: string | null;
}

export interface Recommendation {
  major: {
    id: number;
    name: string;
    field: string;
    description: string | null;
    jobMarketDemand: string | null;
  };
  /** 0-100. A guide to ranking, not a probability — the client should show `match`. */
  score: number;
  match: MatchLevel;
  reasons: Reason[];
  careers: CareerCard[];
  universities: UniversityCard[];
  scholarships: ScholarshipCard[];
}

export type Block = 'majors' | 'careers' | 'universities' | 'scholarships';
export type Note = 'low_signal' | 'close_match' | 'no_matches';

export interface RecommendationResult {
  quizVersion: number;
  /** The language the reasons are written in. */
  locale: Locale;
  answered: number;
  /** The order the client should present the blocks in, decided by life stage and scholarship need. */
  sections: Block[];
  notes: Note[];
  majors: Recommendation[];
}

/**
 * Students already at university or working care about careers first; everyone
 * else is choosing what to study. Needing a scholarship pulls scholarships up
 * to second place either way.
 */
const sectionOrder = (prefs: Preferences): Block[] => {
  const order: Block[] =
    prefs.level === 'working' || prefs.level === 'university'
      ? ['careers', 'majors', 'universities', 'scholarships']
      : ['majors', 'universities', 'scholarships', 'careers'];

  if (prefs.scholarship === 'must') {
    return [order[0], 'scholarships', ...order.slice(1).filter(b => b !== 'scholarships')];
  }
  return order;
};

/** Pay and job security both say something about which outlook to lead with. */
const outlookPreference = (prefs: Preferences): Outlook | undefined =>
  prefs.outlook ??
  (prefs.priority === 'pay' ? 'growth' : prefs.priority === 'security' ? 'stable' : undefined);

/** Higher is a better fit for what the student asked for. "Creative" changes nothing here. */
const outlookFit = (outlook: string | null, preference: Outlook | undefined): number => {
  const text = (outlook ?? '').toLowerCase();
  if (preference === 'growth') return (text.includes('high') ? 2 : 0) + (text.includes('growing') ? 1 : 0);
  if (preference === 'stable') return text.includes('stable') ? 1 : 0;
  return 0;
};

const withinBudget = (university: UniversityRow, cap: number | undefined): boolean | null => {
  if (cap === undefined || !university.slug) return null;
  const cost = UNIVERSITY_YEARLY_COST_USD[university.slug];
  return cost === undefined ? null : cost <= cap;
};

/** Fits first, unknown next, misses last. Array.sort is stable, so the catalogue order survives within each. */
const BUDGET_RANK = { true: 0, null: 1, false: 2 } as const;

const isClosed = (deadline: Date | string | null, now: Date): boolean =>
  deadline !== null && new Date(deadline).getTime() < now.getTime();

const toCareerCard = (c: CareerRow): CareerCard => ({
  id: c.id,
  title: c.title,
  category: c.category,
  growthOutlook: c.growth_outlook
});

const toUniversityCard = (u: UniversityRow, cap: number | undefined): UniversityCard => ({
  id: u.id,
  slug: u.slug,
  name: u.name,
  shortName: u.short_name,
  type: u.type,
  tuitionRange: u.tuition_range,
  imageUrl: u.image_url,
  withinBudget: withinBudget(u, cap)
});

const toScholarshipCard = (s: ScholarshipRow, now: Date): ScholarshipCard => ({
  id: s.id,
  title: s.title,
  provider: s.provider,
  amount: s.amount,
  deadline: s.deadline === null ? null : new Date(s.deadline).toISOString(),
  closed: isClosed(s.deadline, now),
  applicationLink: s.application_link
});

export const recommend = (
  answers: Answers,
  catalogue: Catalogue,
  now: Date = new Date(),
  locale: Locale = DEFAULT_LOCALE,
  set: QuestionSet = DEFAULT_SET
): RecommendationResult => {
  const tally = tallyTags(answers, set);
  const prefs = readPreferences(answers, set);
  const header = {
    quizVersion: set.version,
    locale,
    answered: Object.keys(answers).length,
    sections: sectionOrder(prefs)
  };

  // Eight "Not sure"s answer eight questions and say nothing.
  if (totalPoints(tally) < MIN_SIGNAL) {
    return { ...header, notes: ['low_signal'], majors: [] };
  }

  const ranked = catalogue.majors
    .flatMap(major => {
      const profile = profileFor(major.name);
      if (!profile) return [];
      const score = similarity(tally, profile);
      const match = matchLevel(score);
      return match ? [{ major, profile, score, match }] : [];
    })
    // Name breaks exact ties so the same answers always give the same page.
    .sort((a, b) => b.score - a.score || a.major.name.localeCompare(b.major.name))
    .slice(0, MAX_MAJORS);

  if (ranked.length === 0) return { ...header, notes: ['no_matches'], majors: [] };

  const outlook = outlookPreference(prefs);
  const scholarshipLimit = prefs.scholarship === 'must' ? MAX_SCHOLARSHIPS_WHEN_NEEDED : MAX_SCHOLARSHIPS;

  const majors: Recommendation[] = ranked.map(({ major, profile, score, match }) => {
    const careers = careersForMajor(major, catalogue.careers)
      .sort((a, b) => outlookFit(b.growth_outlook, outlook) - outlookFit(a.growth_outlook, outlook))
      .slice(0, MAX_CAREERS)
      .map(toCareerCard);

    const universities = universitiesForMajor(major, catalogue.universities)
      .map(u => toUniversityCard(u, prefs.budgetCapUsd))
      .sort((a, b) => BUDGET_RANK[String(a.withinBudget) as keyof typeof BUDGET_RANK] -
        BUDGET_RANK[String(b.withinBudget) as keyof typeof BUDGET_RANK])
      .slice(0, MAX_UNIVERSITIES);

    // Scholarships come from the universities actually being shown, not every one the major lists.
    const shownUniversities = catalogue.universities.filter(u => universities.some(card => card.id === u.id));
    const scholarships = scholarshipsForMajor(major, shownUniversities, catalogue.scholarships)
      .map(s => toScholarshipCard(s, now))
      .sort((a, b) => Number(a.closed) - Number(b.closed))
      .slice(0, scholarshipLimit);

    return {
      major: {
        id: major.id,
        name: major.name,
        field: major.field,
        description: major.description,
        jobMarketDemand: major.job_market_demand
      },
      score: Math.round(score),
      match,
      reasons: explain(answers, profile, 2, locale, set),
      careers,
      universities,
      scholarships
    };
  });

  const notes: Note[] = [];
  if (ranked.length >= 2 && ranked[0].score - ranked[1].score < CLOSE_MATCH_GAP) notes.push('close_match');

  return { ...header, notes, majors };
};

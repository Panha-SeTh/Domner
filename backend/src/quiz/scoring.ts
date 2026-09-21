/**
 * Turns a set of answers into a ranked list of majors. Pure functions only — no
 * database, no clock — so every rule here is testable on its own.
 *
 * The method, in plain terms:
 *   1. Each answer adds points to interest tags (TECH, CREATIVE, …).
 *   2. Each major has a profile in the same tags (see profiles.ts).
 *   3. A major's score is how closely the *shape* of the student's points
 *      matches the shape of its profile — cosine similarity, 0-100.
 *
 * Cosine, not a plain sum, on purpose. A plain sum favours majors with many
 * high weights and, in testing, let two majors win about 40% of random
 * students between them. Comparing shapes ignores how many points there are
 * and asks only "does this look like you?".
 */
import {
  DEFAULT_LOCALE,
  DEFAULT_SET,
  MIN_ANSWERS,
  QUIZ_VERSION,
  TAGS,
  pick,
  type Locale,
  type Preferences,
  type QuestionSet,
  type Tag,
  type TagPoints
} from './questions';

/** Question id -> option id. */
export type Answers = Record<number, string>;

export { MIN_ANSWERS };

/**
 * Fewest tag points across all answers. A student who answered eight questions
 * with "Not sure" has given us nothing to match, however many they answered.
 */
export const MIN_SIGNAL = 6;

/** Match bands, by cosine score 0-100. Below `possible` a major is not shown. */
export const MATCH_BANDS = { strong: 90, good: 75, possible: 60 } as const;
export type MatchLevel = keyof typeof MATCH_BANDS;

export const matchLevel = (score: number): MatchLevel | null => {
  if (score >= MATCH_BANDS.strong) return 'strong';
  if (score >= MATCH_BANDS.good) return 'good';
  if (score >= MATCH_BANDS.possible) return 'possible';
  return null;
};

/**
 * Why a set of answers was refused. Returned, not thrown — bad input from a
 * client is an ordinary outcome, not an exceptional one — and a class rather
 * than a `{ ok: false }` shape because `instanceof` narrows the union reliably
 * even with this project's non-strict TypeScript settings.
 */
export class InvalidAnswersError {
  constructor(readonly message: string) {}
}

/**
 * Checks untrusted input and returns clean answers.
 *
 * Strict about ids — an unknown question or option is a client bug or tampering
 * and is rejected, not skipped — but lenient about coverage: a student may skip
 * anything, down to the MIN_ANSWERS floor.
 */
export const validateAnswers = (raw: unknown, set: QuestionSet = DEFAULT_SET): Answers | InvalidAnswersError => {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return new InvalidAnswersError('answers must be an object of question id to option id.');
  }

  const answers: Answers = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(key)) {
      return new InvalidAnswersError(`"${key}" is not a question id.`);
    }
    const questionId = Number(key);
    if (!set.findQuestion(questionId)) {
      return new InvalidAnswersError(`There is no question ${questionId}.`);
    }
    if (typeof value !== 'string' || !set.findOption(questionId, value)) {
      return new InvalidAnswersError(`Question ${questionId} has no such option.`);
    }
    answers[questionId] = value;
  }

  const answered = Object.keys(answers).length;
  if (answered < set.minAnswers) {
    return new InvalidAnswersError(`Please answer at least ${set.minAnswers} questions (got ${answered}).`);
  }
  return answers;
};

/**
 * Answers saved earlier, read against the questions as they are now.
 *
 * `validateAnswers` is strict because a client sending an unknown id is a bug.
 * A *saved* answer to a question an admin has since archived, or to an option
 * they removed, is not anyone's bug — the quiz simply moved on. So those are
 * dropped and the rest kept; the caller decides whether enough remain.
 */
export const sanitizeAnswers = (raw: unknown, set: QuestionSet = DEFAULT_SET): Answers => {
  const answers: Answers = {};
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return answers;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(key) || typeof value !== 'string') continue;
    const questionId = Number(key);
    if (set.findOption(questionId, value)) answers[questionId] = value;
  }
  return answers;
};

/** The student's points per tag. */
export const tallyTags = (answers: Answers, set: QuestionSet = DEFAULT_SET): Record<Tag, number> => {
  const totals = Object.fromEntries(TAGS.map(t => [t, 0])) as Record<Tag, number>;
  for (const [questionId, optionId] of Object.entries(answers)) {
    const points = set.findOption(Number(questionId), optionId)?.points;
    if (!points) continue;
    for (const tag of TAGS) totals[tag] += points[tag] ?? 0;
  }
  return totals;
};

export const totalPoints = (tally: Record<Tag, number>): number =>
  TAGS.reduce((sum, tag) => sum + tally[tag], 0);

/** Merges the preference-only answers (budget, scholarship need, …). */
export const readPreferences = (answers: Answers, set: QuestionSet = DEFAULT_SET): Preferences => {
  const prefs: Preferences = {};
  for (const [questionId, optionId] of Object.entries(answers)) {
    const preference = set.findOption(Number(questionId), optionId)?.preference;
    if (preference) Object.assign(prefs, preference);
  }
  return prefs;
};

/** Cosine similarity of two tag vectors, 0-100. Zero if either has no points. */
export const similarity = (student: Record<Tag, number>, profile: TagPoints): number => {
  let dot = 0;
  let studentNorm = 0;
  let profileNorm = 0;
  for (const tag of TAGS) {
    const s = student[tag];
    const p = profile[tag] ?? 0;
    dot += s * p;
    studentNorm += s * s;
    profileNorm += p * p;
  }
  if (studentNorm === 0 || profileNorm === 0) return 0;
  return (100 * dot) / (Math.sqrt(studentNorm) * Math.sqrt(profileNorm));
};

export interface Reason {
  question: number;
  option: string;
  /** Completes "Because you ___" in the requested language. The ids let a client render it its own way. */
  text: string;
}

/**
 * The two answers that did most to put this major on the list.
 *
 * Contribution is the dot product of that one answer's points with the major's
 * profile, so a reason is always something the major genuinely wants. Ties go to
 * the earlier question, which keeps the output stable between runs.
 */
export const explain = (
  answers: Answers,
  profile: TagPoints,
  limit = 2,
  locale: Locale = DEFAULT_LOCALE,
  set: QuestionSet = DEFAULT_SET
): Reason[] => {
  const scored: Array<Reason & { weight: number }> = [];

  for (const [questionId, optionId] of Object.entries(answers)) {
    const option = set.findOption(Number(questionId), optionId);
    if (!option?.points || !option.because) continue;
    const weight = TAGS.reduce((sum, tag) => sum + (option.points![tag] ?? 0) * (profile[tag] ?? 0), 0);
    if (weight > 0) {
      scored.push({ question: Number(questionId), option: optionId, text: pick(option.because, locale), weight });
    }
  }

  return scored
    .sort((a, b) => b.weight - a.weight || a.question - b.question)
    .slice(0, limit)
    .map(({ question, option, text }) => ({ question, option, text }));
};

export { QUIZ_VERSION };

import { TAGS, type Section, type Tag, type TagPoints } from '../quiz/questions';
import type { OptionInput, QuestionInput, StoredPreference } from '../models/QuizQuestion';
import { isPlainObject, type FieldErrors } from './validation';

/**
 * Validation for the admin quiz editor.
 *
 * What an admin may change is deliberately narrower than what the scoring code
 * understands. Wording, order, and which of the eight interest tags an option
 * scores are theirs to set; the tags themselves, and the five kinds of
 * *preference* (life stage, job priority, budget, outlook, scholarship need),
 * are fixed by code, because major profiles and the result page's ordering are
 * written against them. So a preference is chosen from these lists, never typed.
 */

export const SECTIONS: readonly Section[] = ['about-you', 'interests', 'style', 'future'];

export const PREFERENCE_CHOICES = {
  level: ['school', 'graduate', 'university', 'working'],
  priority: ['pay', 'enjoy', 'security', 'people'],
  outlook: ['growth', 'stable', 'creative'],
  scholarship: ['must', 'helpful', 'no']
} as const;

export const MAX_OPTIONS = 8;
export const MIN_OPTIONS = 2;
export const MAX_POINTS = 3;
const MAX_QUESTION_TEXT = 300;
const MAX_OPTION_TEXT = 200;
const MAX_BUDGET_USD = 1_000_000;

/**
 * Lower-case letters, digits and underscores, starting with a letter or digit:
 * safe in a URL, a JSON key, and a database index. The first-character rule keeps
 * out `__proto__` and its relatives, which are harmless as a stored value but a
 * trap the day anything uses ids as object keys.
 */
const OPTION_ID = /^[a-z0-9][a-z0-9_]{0,39}$/;

export interface QuestionWrite {
  value: QuestionInput | null;
  errors: FieldErrors;
}

/** A trimmed string of at most `max` characters, or null when blank. `undefined` means "absent". */
const text = (
  raw: unknown,
  path: string,
  errors: FieldErrors,
  { max, required = false }: { max: number; required?: boolean }
): string | null => {
  if (raw === undefined || raw === null || raw === '') {
    if (required) errors[path] = 'This is required.';
    return null;
  }
  if (typeof raw !== 'string') {
    errors[path] = 'This must be text.';
    return null;
  }
  const value = raw.trim();
  if (value.length === 0) {
    if (required) errors[path] = 'This cannot be blank.';
    return null;
  }
  if (value.length > max) {
    errors[path] = `That is too long (max ${max} characters).`;
    return null;
  }
  return value;
};

const readPoints = (raw: unknown, path: string, errors: FieldErrors): TagPoints => {
  if (raw === undefined || raw === null) return {};
  if (!isPlainObject(raw)) {
    errors[path] = 'Points must be an object of tag to number.';
    return {};
  }
  const points: TagPoints = {};
  for (const [tag, value] of Object.entries(raw)) {
    if (!(TAGS as readonly string[]).includes(tag)) {
      errors[path] = `"${tag}" is not one of the interest tags (${TAGS.join(', ')}).`;
      return {};
    }
    // 0 means "none", which is how an editor with a dropdown says it.
    if (value === 0) continue;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_POINTS) {
      errors[path] = `${tag} must be a whole number from 1 to ${MAX_POINTS} (or 0 for none).`;
      return {};
    }
    points[tag as Tag] = value;
  }
  return points;
};

const readPreference = (raw: unknown, path: string, errors: FieldErrors): StoredPreference | null => {
  if (raw === undefined || raw === null) return null;
  if (!isPlainObject(raw)) {
    errors[path] = 'A preference must be an object.';
    return null;
  }
  const preference: StoredPreference = {};

  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || value === null || value === '') continue;

    if (key === 'budgetCapUsd') {
      if (value === 'none') preference.budgetCapUsd = 'none';
      else if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_BUDGET_USD) {
        preference.budgetCapUsd = value;
      } else {
        errors[path] = `The budget ceiling must be a whole number of dollars up to ${MAX_BUDGET_USD.toLocaleString('en-US')}, or "none".`;
        return null;
      }
      continue;
    }

    if (key in PREFERENCE_CHOICES) {
      const allowed = PREFERENCE_CHOICES[key as keyof typeof PREFERENCE_CHOICES] as readonly string[];
      if (typeof value !== 'string' || !allowed.includes(value)) {
        errors[path] = `${key} must be one of: ${allowed.join(', ')}.`;
        return null;
      }
      (preference as Record<string, unknown>)[key] = value;
      continue;
    }

    errors[path] = `"${key}" is not a preference the quiz understands.`;
    return null;
  }

  return Object.keys(preference).length > 0 ? preference : null;
};

const readOption = (raw: unknown, index: number, errors: FieldErrors): OptionInput | null => {
  const at = (field: string) => `options.${index}.${field}`;
  if (!isPlainObject(raw)) {
    errors[`options.${index}`] = 'Each option must be an object.';
    return null;
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!id) errors[at('id')] = 'Every option needs an id.';
  else if (!OPTION_ID.test(id)) {
    errors[at('id')] = 'Use lower-case letters, digits and underscores, starting with a letter or digit (up to 40 characters).';
  }

  const text_en = text(raw.text_en, at('text_en'), errors, { max: MAX_OPTION_TEXT, required: true });
  const text_km = text(raw.text_km, at('text_km'), errors, { max: MAX_OPTION_TEXT });
  const points = readPoints(raw.points, at('points'), errors);
  const preference = readPreference(raw.preference, at('preference'), errors);
  const scores = Object.keys(points).length > 0;

  // The "because you…" sentence is what turns points into a reason a student can read.
  const because_en = text(raw.because_en, at('because_en'), errors, { max: MAX_OPTION_TEXT, required: scores });
  const because_km = text(raw.because_km, at('because_km'), errors, { max: MAX_OPTION_TEXT });

  return { id, text_en: text_en ?? '', text_km, points, preference, because_en, because_km };
};

/** Validates a question as submitted by the admin editor (create and full replace share this). */
export const parseQuestionWrite = (body: unknown): QuestionWrite => {
  const errors: FieldErrors = {};
  if (!isPlainObject(body)) return { value: null, errors: { body: 'Expected a JSON object.' } };

  const section = body.section;
  if (typeof section !== 'string' || !(SECTIONS as readonly string[]).includes(section)) {
    errors.section = `Section must be one of: ${SECTIONS.join(', ')}.`;
  }

  const text_en = text(body.text_en, 'text_en', errors, { max: MAX_QUESTION_TEXT, required: true });
  const text_km = text(body.text_km, 'text_km', errors, { max: MAX_QUESTION_TEXT });

  const options: OptionInput[] = [];
  if (!Array.isArray(body.options)) {
    errors.options = 'Options must be a list.';
  } else if (body.options.length < MIN_OPTIONS || body.options.length > MAX_OPTIONS) {
    errors.options = `A question needs between ${MIN_OPTIONS} and ${MAX_OPTIONS} options.`;
  } else {
    const seen = new Set<string>();
    body.options.forEach((raw, index) => {
      const option = readOption(raw, index, errors);
      if (!option) return;
      if (option.id && seen.has(option.id)) errors[`options.${index}.id`] = 'Two options cannot share an id.';
      seen.add(option.id);
      options.push(option);
    });
  }

  if (Object.keys(errors).length > 0) return { value: null, errors };
  return {
    value: { section: section as Section, text_en: text_en!, text_km, options },
    errors
  };
};

/** `{ ids: [3, 1, 2] }` — the new order of the active questions. */
export const parseOrder = (body: unknown): number[] | null => {
  if (!isPlainObject(body) || !Array.isArray(body.ids)) return null;
  const ids = body.ids;
  return ids.every(id => Number.isInteger(id) && id > 0) ? (ids as number[]) : null;
};

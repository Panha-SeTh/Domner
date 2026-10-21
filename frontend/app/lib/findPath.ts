/**
 * Client for the "find your path" quiz.
 *
 * Mirrors the `/quiz` endpoints in `backend/openapi.yaml`. Everything the
 * backend sends is already in the student's language for the wording and the
 * "because you…" reasons; the names of majors, careers, universities and
 * scholarships come back as stored (English), and are translated for display by
 * `findPathNames.server.ts`.
 *
 * The quiz is members-only, so every call needs a signed-in session; a 401 means
 * "sign in first" and the page shows a gate instead.
 *
 * Also holds the little bit of browser storage the quiz needs: a student's
 * half-finished progress (so a refresh does not lose it) and the once-only flag
 * for the new-account prompt. Progress is kept per account, so on a shared
 * computer one student's answers never appear for the next. Every storage call
 * is wrapped, because private windows and blocked site data throw.
 */
import { API_BASE } from "@/app/lib/auth";

export type QuizLocale = "en" | "km";

/** Question id -> option id. Ids are the same in every language. */
export type Answers = Record<number, string>;

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: number;
  section: "about-you" | "interests" | "style" | "future";
  text: string;
  options: QuizOption[];
}

export interface QuizQuestions {
  version: number;
  locale: QuizLocale;
  minAnswers: number;
  questions: QuizQuestion[];
}

export interface QuizReason {
  question: number;
  option: string;
  text: string;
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
  withinBudget: boolean | null;
}

export interface ScholarshipCard {
  id: number;
  title: string;
  provider: string | null;
  amount: string | null;
  deadline: string | null;
  closed: boolean;
  applicationLink: string | null;
}

export type MatchLevel = "strong" | "good" | "possible";

export interface Recommendation {
  major: {
    id: number;
    name: string;
    field: string;
    description: string | null;
    jobMarketDemand: string | null;
  };
  score: number;
  match: MatchLevel;
  reasons: QuizReason[];
  careers: CareerCard[];
  universities: UniversityCard[];
  scholarships: ScholarshipCard[];
}

export type Block = "majors" | "careers" | "universities" | "scholarships";
export type Note = "low_signal" | "close_match" | "no_matches";

export interface QuizResult {
  quizVersion: number;
  locale: QuizLocale;
  answered: number;
  sections: Block[];
  notes: Note[];
  majors: Recommendation[];
}

export interface SavedQuizResult {
  savedAt: string;
  result: QuizResult;
}

/** The lookup tables the server page builds so result cards can show Khmer names. */
export interface FindPathNames {
  /** Keyed by `nameKey(english name)`. */
  majors: Record<string, string>;
  careers: Record<string, string>;
  /** Keyed by the university's slug, which the curated data shares. */
  universities: Record<string, string>;
  /** Keyed by the field exactly as the catalogue spells it ("Technology & Computing"). */
  fields: Record<string, string>;
}

export const EMPTY_NAMES: FindPathNames = { majors: {}, careers: {}, universities: {}, fields: {} };

/** Lower-case letters and digits only, so "Graphic / UI Designer" and "graphic ui designer" agree. */
export const nameKey = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

/** A failed call, carrying the HTTP status (0 when the server could not be reached). */
export class FindPathError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "FindPathError";
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    // The browser reaches the API through this site's proxy, so this means the
    // proxy could not reach the API. Say so, instead of hiding it behind
    // "Unable to reach the server".
    throw new FindPathError(
      0,
      "Cannot reach the API through this site. Check that the API is running and that the site's API URL is correct."
    );
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new FindPathError(res.status, data.error || "Something went wrong.");
  return data as T;
}

const withLocale = (path: string, locale: QuizLocale) => `${path}?locale=${locale}`;

export const fetchQuestions = (locale: QuizLocale) =>
  call<QuizQuestions>(withLocale("/quiz/questions", locale));

export const fetchRecommendation = (answers: Answers, locale: QuizLocale) =>
  call<QuizResult>(withLocale("/quiz/recommendations", locale), {
    method: "POST",
    body: JSON.stringify({ answers }),
  });

/** The signed-in student's saved result, or null when they have none (a 404, not an error). */
export async function fetchSavedResult(locale: QuizLocale): Promise<SavedQuizResult | null> {
  try {
    return await call<SavedQuizResult>(withLocale("/quiz/results/me", locale));
  } catch (err) {
    if (err instanceof FindPathError && err.status === 404) return null;
    throw err;
  }
}

export const saveResult = (answers: Answers, locale: QuizLocale) =>
  call<SavedQuizResult>(withLocale("/quiz/results/me", locale), {
    method: "PUT",
    body: JSON.stringify({ answers }),
  });

export const deleteSavedResult = () => call<void>("/quiz/results/me", { method: "DELETE" });

/* ------------------------------------------------------------------ */
/* Browser storage                                                     */
/* ------------------------------------------------------------------ */

const PROMPT_KEY_PREFIX = "domner_find_path_prompt_";

/** One entry per account: answers are personal, and computers at school are shared. */
const progressKey = (userId: number) => `domner_find_path_${userId}`;

/**
 * From before the quiz was members-only, guests' progress lived under this one
 * shared key. Nobody can use it any more, and on a shared computer it could be
 * someone else's answers, so it is removed rather than adopted.
 */
const LEGACY_PROGRESS_KEY = "domner_find_path";

/** Where a student got to. `version` guards against answers from an older set of questions. */
export interface StoredProgress {
  version: number;
  answers: Answers;
  index: number;
  phase: "quiz" | "results";
}

export function loadProgress(version: number, userId: number): StoredProgress | null {
  try {
    const raw = localStorage.getItem(progressKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredProgress;
    if (parsed.version !== version || typeof parsed.answers !== "object" || parsed.answers === null) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveProgress(progress: StoredProgress, userId: number): void {
  try {
    localStorage.setItem(progressKey(userId), JSON.stringify(progress));
  } catch {}
}

export function clearProgress(userId: number): void {
  try {
    localStorage.removeItem(progressKey(userId));
  } catch {}
}

export function clearLegacyProgress(): void {
  try {
    localStorage.removeItem(LEGACY_PROGRESS_KEY);
  } catch {}
}

/** The prompt is offered once per account per browser: shown, then never again. */
export function hasSeenPrompt(userId: number): boolean {
  try {
    return localStorage.getItem(PROMPT_KEY_PREFIX + userId) !== null;
  } catch {
    // Storage blocked: better to skip the prompt than to show it on every page.
    return true;
  }
}

export function markPromptSeen(userId: number): void {
  try {
    localStorage.setItem(PROMPT_KEY_PREFIX + userId, "1");
  } catch {}
}

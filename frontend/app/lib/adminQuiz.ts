/**
 * Client for the admin quiz editor. Mirrors `/quiz/admin/*` in
 * `backend/openapi.yaml`. Field names are the backend's snake_case, since the
 * editor edits the stored shape directly.
 */
import { API_BASE } from "@/app/lib/auth";

export type QuizTag =
  | "TECH"
  | "BUSINESS"
  | "BUILD"
  | "CREATIVE"
  | "SOCIETY"
  | "SERVICE"
  | "ANALYTICAL"
  | "PEOPLE";

export type QuizSection = "about-you" | "interests" | "style" | "future";

/** Interest tag to points (1-3). Absent means none. */
export type Points = Partial<Record<QuizTag, number>>;

/** One kind of preference per option in the editor; the backend allows the five kinds below. */
export type Preference = {
  level?: string;
  priority?: string;
  outlook?: string;
  scholarship?: string;
  /** Yearly tuition ceiling in USD, or "none" for no ceiling. */
  budgetCapUsd?: number | "none";
};

export interface AdminOption {
  id: string;
  position?: number;
  text_en: string;
  text_km: string | null;
  points: Points;
  preference: Preference | null;
  because_en: string | null;
  because_km: string | null;
}

export interface AdminQuestion {
  id: number;
  section: QuizSection;
  text_en: string;
  text_km: string | null;
  position: number;
  is_default: boolean;
  archived_at: string | null;
  edited_at: string | null;
  options: AdminOption[];
}

export interface EditorMeta {
  tags: QuizTag[];
  sections: QuizSection[];
  preferenceChoices: Record<"level" | "priority" | "outlook" | "scholarship", string[]>;
  limits: { minActiveQuestions: number; minOptions: number; maxOptions: number; maxPoints: number };
}

export interface AdminQuizList {
  questions: AdminQuestion[];
  activeCount: number;
  meta: EditorMeta;
}

/** What the editor submits: the question as it should end up. */
export interface QuestionInput {
  section: QuizSection;
  text_en: string;
  text_km: string | null;
  options: Array<Omit<AdminOption, "position">>;
}

/** A refused request. `fields` names each problem by path, e.g. `options.1.points`. */
export class AdminQuizError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {}
  ) {
    super(message);
    this.name = "AdminQuizError";
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AdminQuizError(0, "Could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AdminQuizError(res.status, data.error || "Something went wrong.", data.fields ?? {});
  return data as T;
}

export const fetchAdminQuiz = () => call<AdminQuizList>("GET", "/quiz/admin/questions");
export const createQuestion = (input: QuestionInput) =>
  call<{ question: AdminQuestion }>("POST", "/quiz/admin/questions", input);
export const updateQuestion = (id: number, input: QuestionInput) =>
  call<{ question: AdminQuestion }>("PUT", `/quiz/admin/questions/${id}`, input);
/** "Delete" — takes it out of the quiz; it can be restored. */
export const archiveQuestion = (id: number) =>
  call<{ question: AdminQuestion }>("DELETE", `/quiz/admin/questions/${id}`);
export const restoreQuestion = (id: number) =>
  call<{ question: AdminQuestion }>("POST", `/quiz/admin/questions/${id}/restore`);
export const reorderQuestions = (ids: number[]) => call<AdminQuizList>("PUT", "/quiz/admin/order", { ids });
export const resetQuizDefaults = () => call<AdminQuizList>("POST", "/quiz/admin/reset-defaults");

/** Plain-English names for the eight interest tags, for people who never saw the code. */
export const TAG_LABELS: Record<QuizTag, { name: string; hint: string }> = {
  TECH: { name: "Technology", hint: "Computers, software, digital things" },
  BUSINESS: { name: "Business", hint: "Selling, money, management" },
  BUILD: { name: "Building", hint: "Engineering, construction, hands-on making" },
  CREATIVE: { name: "Creative", hint: "Design, art, media" },
  SOCIETY: { name: "Society", hint: "Law, politics, public affairs" },
  SERVICE: { name: "Service", hint: "Tourism, hospitality, looking after guests" },
  ANALYTICAL: { name: "Analytical", hint: "Numbers, logic, data, problem-solving" },
  PEOPLE: { name: "People", hint: "Leading, talking with, working with others" },
};

/** What each kind of preference does, in words an editor can act on. */
export const PREFERENCE_LABELS: Record<string, { name: string; hint: string }> = {
  level: { name: "Life stage", hint: "Puts careers first for students already at university or working." },
  priority: { name: "Job priority", hint: "Pay leads careers with high growth; security leads stable ones." },
  outlook: { name: "Career outlook", hint: "Growth or stable careers first. Beats the job priority." },
  scholarship: { name: "Scholarship need", hint: "\"must\" shows more scholarships and moves them up the page." },
  budgetCapUsd: { name: "Yearly budget", hint: "Universities within this tuition ceiling are listed first." },
};

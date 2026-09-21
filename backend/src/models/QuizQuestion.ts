import type { PoolClient } from 'pg';
import pool from '../config/db';
import {
  DEFAULT_QUESTIONS,
  DEFAULT_SET,
  MIN_ANSWERS,
  buildQuestionSet,
  type Preferences,
  type QuestionSet,
  type QuizOption,
  type QuizQuestion as RuntimeQuestion,
  type Section,
  type TagPoints
} from '../quiz/questions';

/**
 * The quiz questions, as an admin edits them.
 *
 * Two shapes live here on purpose. The *runtime* shape (`QuizQuestion` from
 * quiz/questions.ts) is what scoring uses: localised text objects, budget
 * ceilings as numbers. The *stored* shape below is what the database holds and
 * the admin screen edits: flat `text_en` / `text_km` columns, and a budget
 * ceiling of `"none"` where the runtime says `Infinity` (JSON cannot hold it).
 *
 * "Deleting" a question archives it, as everywhere else in the catalogue:
 * students have saved answers that point at these ids, and an accidental delete
 * should be undoable. Nothing here removes a question row for good.
 */

export type StoredPreference = Omit<Preferences, 'budgetCapUsd'> & { budgetCapUsd?: number | 'none' };

export interface StoredOption {
  id: string;
  position: number;
  text_en: string;
  text_km: string | null;
  points: TagPoints;
  preference: StoredPreference | null;
  because_en: string | null;
  because_km: string | null;
}

export interface StoredQuestion {
  id: number;
  section: Section;
  text_en: string;
  text_km: string | null;
  position: number;
  /** One of the built-in sixteen. Editable like any other; "reset to defaults" restores them. */
  is_default: boolean;
  archived_at: Date | null;
  edited_at: Date | null;
  options: StoredOption[];
}

export interface OptionInput {
  id: string;
  text_en: string;
  text_km: string | null;
  points: TagPoints;
  preference: StoredPreference | null;
  because_en: string | null;
  because_km: string | null;
}

export interface QuestionInput {
  section: Section;
  text_en: string;
  text_km: string | null;
  options: OptionInput[];
}

/** A change refused because it would leave the quiz unusable. Answered as 409. */
export class QuizConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuizConflictError';
  }
}

/* ── conversions ─────────────────────────────────────────────────────── */

const toStoredPreference = (preference: Preferences | undefined): StoredPreference | null => {
  if (!preference) return null;
  const { budgetCapUsd, ...rest } = preference;
  const stored: StoredPreference = { ...rest };
  if (budgetCapUsd !== undefined) stored.budgetCapUsd = Number.isFinite(budgetCapUsd) ? budgetCapUsd : 'none';
  return stored;
};

const toRuntimePreference = (stored: StoredPreference | null): Preferences | undefined => {
  if (!stored) return undefined;
  const { budgetCapUsd, ...rest } = stored;
  const preference: Preferences = { ...rest };
  if (budgetCapUsd !== undefined) preference.budgetCapUsd = budgetCapUsd === 'none' ? Infinity : budgetCapUsd;
  return Object.keys(preference).length > 0 ? preference : undefined;
};

const toRuntimeOption = (o: StoredOption): QuizOption => {
  const option: QuizOption = { id: o.id, text: { en: o.text_en, km: o.text_km ?? '' } };
  if (Object.keys(o.points).length > 0) option.points = o.points;
  const preference = toRuntimePreference(o.preference);
  if (preference) option.preference = preference;
  if (o.because_en) option.because = { en: o.because_en, km: o.because_km ?? '' };
  return option;
};

const toRuntimeQuestion = (q: StoredQuestion): RuntimeQuestion => ({
  id: q.id,
  section: q.section,
  text: { en: q.text_en, km: q.text_km ?? '' },
  options: q.options.map(toRuntimeOption)
});

/* ── reads ───────────────────────────────────────────────────────────── */

interface JoinedRow {
  q_id: number;
  section: Section;
  q_text_en: string;
  q_text_km: string | null;
  q_position: number;
  is_default: boolean;
  archived_at: Date | null;
  edited_at: Date | null;
  o_id: string | null;
  o_position: number | null;
  o_text_en: string | null;
  o_text_km: string | null;
  o_points: TagPoints | null;
  o_preference: StoredPreference | null;
  o_because_en: string | null;
  o_because_km: string | null;
}

const SELECT_JOINED = `
  SELECT q.id AS q_id, q.section, q.text_en AS q_text_en, q.text_km AS q_text_km,
         q.position AS q_position, q.is_default, q.archived_at, q.edited_at,
         o.id AS o_id, o.position AS o_position, o.text_en AS o_text_en, o.text_km AS o_text_km,
         o.points AS o_points, o.preference AS o_preference,
         o.because_en AS o_because_en, o.because_km AS o_because_km
  FROM quiz_questions q
  LEFT JOIN quiz_options o ON o.question_id = q.id`;

const groupRows = (rows: JoinedRow[]): StoredQuestion[] => {
  const byId = new Map<number, StoredQuestion>();
  for (const r of rows) {
    let question = byId.get(r.q_id);
    if (!question) {
      question = {
        id: r.q_id,
        section: r.section,
        text_en: r.q_text_en,
        text_km: r.q_text_km,
        position: r.q_position,
        is_default: r.is_default,
        archived_at: r.archived_at,
        edited_at: r.edited_at,
        options: []
      };
      byId.set(r.q_id, question);
    }
    if (r.o_id !== null) {
      question.options.push({
        id: r.o_id,
        position: r.o_position ?? 0,
        text_en: r.o_text_en ?? '',
        text_km: r.o_text_km,
        points: r.o_points ?? {},
        preference: r.o_preference,
        because_en: r.o_because_en,
        because_km: r.o_because_km
      });
    }
  }
  return [...byId.values()];
};

/* ── writes (each runs inside the caller's transaction) ──────────────── */

const insertOptions = async (client: PoolClient, questionId: number, options: OptionInput[]): Promise<void> => {
  for (const [position, o] of options.entries()) {
    await client.query(
      `INSERT INTO quiz_options
         (question_id, id, position, text_en, text_km, points, preference, because_en, because_km)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        questionId,
        o.id,
        position,
        o.text_en,
        o.text_km,
        JSON.stringify(o.points),
        o.preference ? JSON.stringify(o.preference) : null,
        o.because_en,
        o.because_km
      ]
    );
  }
};

const bumpVersion = async (client: PoolClient): Promise<void> => {
  await client.query(`INSERT INTO quiz_settings (id, version) VALUES (1, 1) ON CONFLICT (id) DO NOTHING`);
  await client.query(`UPDATE quiz_settings SET version = version + 1 WHERE id = 1`);
};

/** Keeps the id sequence ahead of the explicitly numbered defaults. */
const syncSequence = async (client: PoolClient): Promise<void> => {
  await client.query(
    `SELECT setval(pg_get_serial_sequence('quiz_questions', 'id'),
                   GREATEST((SELECT COALESCE(MAX(id), 1) FROM quiz_questions), 1))`
  );
};

/** The built-in questions, in the stored shape. */
const defaultsAsInput = (): Array<{ id: number; input: QuestionInput }> =>
  DEFAULT_QUESTIONS.map(q => ({
    id: q.id,
    input: {
      section: q.section,
      text_en: q.text.en,
      text_km: q.text.km || null,
      options: q.options.map(o => ({
        id: o.id,
        text_en: o.text.en,
        text_km: o.text.km || null,
        points: o.points ?? {},
        preference: toStoredPreference(o.preference),
        because_en: o.because?.en ?? null,
        because_km: o.because?.km || null
      }))
    }
  }));

const inTransaction = async <T>(work: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

const activeCount = async (client: PoolClient, excluding?: number): Promise<number> => {
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM quiz_questions WHERE archived_at IS NULL AND ($1::int IS NULL OR id <> $1)`,
    [excluding ?? null]
  );
  return rows[0].n as number;
};

const QuizQuestion = {
  /**
   * The questions students are asked right now.
   *
   * With no rows at all (a fresh database nobody has opened the admin screen
   * on), that is the built-in defaults, so the public quiz works without any
   * setup. If the live set has somehow fallen below what the quiz needs, it also
   * falls back to the defaults rather than leaving students an unfinishable quiz
   * — the write guards below should make that unreachable.
   */
  loadSet: async (): Promise<QuestionSet> => {
    const total = await pool.query('SELECT count(*)::int AS n FROM quiz_questions');
    if (total.rows[0].n === 0) return DEFAULT_SET;

    const { rows } = await pool.query(
      `${SELECT_JOINED} WHERE q.archived_at IS NULL ORDER BY q.position, q.id, o.position, o.id`
    );
    const questions = groupRows(rows as JoinedRow[])
      .filter(q => q.options.length >= 2)
      .map(toRuntimeQuestion);

    if (questions.length < MIN_ANSWERS) {
      console.warn(`Quiz has only ${questions.length} usable questions; serving the built-in defaults instead.`);
      return DEFAULT_SET;
    }

    const version = await pool.query('SELECT version FROM quiz_settings WHERE id = 1');
    return buildQuestionSet(questions, (version.rows[0]?.version as number | undefined) ?? 1);
  },

  /** Every question, archived ones last, for the admin screen. */
  listAll: async (): Promise<StoredQuestion[]> => {
    const { rows } = await pool.query(
      `${SELECT_JOINED} ORDER BY (q.archived_at IS NOT NULL), q.position, q.id, o.position, o.id`
    );
    return groupRows(rows as JoinedRow[]);
  },

  getById: async (id: number): Promise<StoredQuestion | undefined> => {
    const { rows } = await pool.query(`${SELECT_JOINED} WHERE q.id = $1 ORDER BY o.position, o.id`, [id]);
    return groupRows(rows as JoinedRow[])[0];
  },

  /**
   * Puts the built-in sixteen into the database — once. A no-op when any
   * question exists, so it is safe to call on every start and before every
   * admin action; it never overwrites an admin's edits.
   */
  seedDefaults: async (): Promise<boolean> =>
    inTransaction(async client => {
      // Two servers starting together must not both seed.
      await client.query('LOCK TABLE quiz_questions IN SHARE ROW EXCLUSIVE MODE');
      const existing = await client.query('SELECT 1 FROM quiz_questions LIMIT 1');
      if (existing.rows.length > 0) return false;

      for (const [position, { id, input }] of defaultsAsInput().entries()) {
        await client.query(
          `INSERT INTO quiz_questions (id, section, text_en, text_km, position, is_default)
           VALUES ($1, $2, $3, $4, $5, TRUE)`,
          [id, input.section, input.text_en, input.text_km, position]
        );
        await insertOptions(client, id, input.options);
      }
      await syncSequence(client);
      await client.query(`INSERT INTO quiz_settings (id, version) VALUES (1, 1) ON CONFLICT (id) DO NOTHING`);
      return true;
    }),

  create: async (input: QuestionInput, actorId: number | null): Promise<StoredQuestion> => {
    const id = await inTransaction(async client => {
      const next = await client.query(`SELECT COALESCE(MAX(position), -1) + 1 AS position FROM quiz_questions`);
      const created = await client.query(
        `INSERT INTO quiz_questions (section, text_en, text_km, position, edited_at, edited_by)
         VALUES ($1, $2, $3, $4, NOW(), $5) RETURNING id`,
        [input.section, input.text_en, input.text_km, next.rows[0].position, actorId]
      );
      const questionId = created.rows[0].id as number;
      await insertOptions(client, questionId, input.options);
      await bumpVersion(client);
      return questionId;
    });
    return (await QuizQuestion.getById(id))!;
  },

  /**
   * Replaces a question and its options with what the admin submitted. Options
   * are matched by id: ones missing from the submission are removed, new ids are
   * added, the rest are updated. Adding or removing an option changes which
   * answers are valid, so it moves the version; rewording or re-scoring does not.
   */
  replace: async (id: number, input: QuestionInput, actorId: number | null): Promise<StoredQuestion | undefined> => {
    const found = await inTransaction(async client => {
      const current = await client.query(
        `SELECT archived_at FROM quiz_questions WHERE id = $1 FOR UPDATE`,
        [id]
      );
      if (current.rows.length === 0) return false;

      await client.query(
        `UPDATE quiz_questions
            SET section = $2, text_en = $3, text_km = $4, edited_at = NOW(), edited_by = $5
          WHERE id = $1`,
        [id, input.section, input.text_en, input.text_km, actorId]
      );

      const existing = await client.query(`SELECT id FROM quiz_options WHERE question_id = $1`, [id]);
      const before = new Set<string>(existing.rows.map(r => r.id as string));
      const after = new Set(input.options.map(o => o.id));
      const structural = [...before].some(o => !after.has(o)) || [...after].some(o => !before.has(o));

      await client.query(`DELETE FROM quiz_options WHERE question_id = $1`, [id]);
      await insertOptions(client, id, input.options);

      // An archived question is not in the live set, so changing it changes nothing students see.
      if (structural && current.rows[0].archived_at === null) await bumpVersion(client);
      return true;
    });
    return found ? QuizQuestion.getById(id) : undefined;
  },

  /** "Delete": takes it out of the quiz. Refused if that would leave too few questions. */
  archive: async (id: number, actorId: number | null): Promise<StoredQuestion | undefined> => {
    const found = await inTransaction(async client => {
      const current = await client.query(`SELECT archived_at FROM quiz_questions WHERE id = $1 FOR UPDATE`, [id]);
      if (current.rows.length === 0) return false;
      if (current.rows[0].archived_at !== null) return true;

      if ((await activeCount(client, id)) < MIN_ANSWERS) {
        throw new QuizConflictError(
          `The quiz needs at least ${MIN_ANSWERS} active questions, so this one cannot be removed. Add another question first.`
        );
      }
      await client.query(
        `UPDATE quiz_questions SET archived_at = NOW(), archived_by = $2, edited_at = NOW(), edited_by = $2 WHERE id = $1`,
        [id, actorId]
      );
      await bumpVersion(client);
      return true;
    });
    return found ? QuizQuestion.getById(id) : undefined;
  },

  restore: async (id: number, actorId: number | null): Promise<StoredQuestion | undefined> => {
    const found = await inTransaction(async client => {
      const current = await client.query(`SELECT archived_at FROM quiz_questions WHERE id = $1 FOR UPDATE`, [id]);
      if (current.rows.length === 0) return false;
      if (current.rows[0].archived_at === null) return true;

      const options = await client.query(`SELECT count(*)::int AS n FROM quiz_options WHERE question_id = $1`, [id]);
      if (options.rows[0].n < 2) {
        throw new QuizConflictError('This question has fewer than two options, so it cannot go back into the quiz.');
      }
      await client.query(
        `UPDATE quiz_questions SET archived_at = NULL, archived_by = NULL, edited_at = NOW(), edited_by = $2 WHERE id = $1`,
        [id, actorId]
      );
      await bumpVersion(client);
      return true;
    });
    return found ? QuizQuestion.getById(id) : undefined;
  },

  /** Sets the order of the active questions. The list must name every active question exactly once. */
  reorder: async (ids: number[]): Promise<void> => {
    await inTransaction(async client => {
      const active = await client.query(
        `SELECT id FROM quiz_questions WHERE archived_at IS NULL ORDER BY position, id FOR UPDATE`
      );
      const activeIds = new Set<number>(active.rows.map(r => r.id as number));
      const valid =
        ids.length === activeIds.size && new Set(ids).size === ids.length && ids.every(id => activeIds.has(id));
      if (!valid) {
        throw new QuizConflictError('The new order must list every active question exactly once.');
      }
      for (const [position, id] of ids.entries()) {
        await client.query(`UPDATE quiz_questions SET position = $2 WHERE id = $1`, [id, position]);
      }
    });
  },

  /**
   * Puts the built-in sixteen back exactly as shipped — wording, options,
   * scoring, order — and returns any that were archived. Questions an admin
   * added are kept, moved after the defaults. Edits to the defaults are lost,
   * which is the point; the caller is expected to have asked first.
   */
  resetDefaults: async (actorId: number | null): Promise<void> => {
    await inTransaction(async client => {
      const defaults = defaultsAsInput();
      for (const [position, { id, input }] of defaults.entries()) {
        const present = await client.query(`SELECT 1 FROM quiz_questions WHERE id = $1 FOR UPDATE`, [id]);
        if (present.rows.length > 0) {
          await client.query(
            `UPDATE quiz_questions
                SET section = $2, text_en = $3, text_km = $4, position = $5, is_default = TRUE,
                    archived_at = NULL, archived_by = NULL, edited_at = NOW(), edited_by = $6
              WHERE id = $1`,
            [id, input.section, input.text_en, input.text_km, position, actorId]
          );
          await client.query(`DELETE FROM quiz_options WHERE question_id = $1`, [id]);
        } else {
          await client.query(
            `INSERT INTO quiz_questions (id, section, text_en, text_km, position, is_default, edited_at, edited_by)
             VALUES ($1, $2, $3, $4, $5, TRUE, NOW(), $6)`,
            [id, input.section, input.text_en, input.text_km, position, actorId]
          );
        }
        await insertOptions(client, id, input.options);
      }

      // Custom questions follow the defaults, in the order they already had.
      await client.query(
        `WITH ordered AS (
           SELECT id, ROW_NUMBER() OVER (ORDER BY position, id) - 1 + $1::int AS position
             FROM quiz_questions WHERE is_default = FALSE
         )
         UPDATE quiz_questions q SET position = ordered.position FROM ordered WHERE q.id = ordered.id`,
        [defaults.length]
      );
      await syncSequence(client);
      await bumpVersion(client);
    });
  },

  activeCount: async (): Promise<number> => {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM quiz_questions WHERE archived_at IS NULL`);
    return rows[0].n as number;
  }
};

export default QuizQuestion;

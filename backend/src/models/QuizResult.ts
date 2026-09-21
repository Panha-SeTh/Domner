import pool from '../config/db';

/**
 * A student's latest quiz answers. One row per student: retaking the quiz
 * replaces it, and deleting it (or the account) removes it.
 *
 * Only the *answers* are stored, not the recommendations they produced. The
 * catalogue is edited all the time, and a snapshot would go on recommending a
 * university or scholarship an admin has since archived; recomputing from the
 * answers on read always reflects the catalogue as it is today.
 */
export interface QuizResult {
  user_id: number;
  /** Which version of the questions these answers were given under. */
  quiz_version: number;
  answers: Record<string, string>;
  created_at: Date;
  updated_at: Date;
}

const QuizResult = {
  get: async (userId: number): Promise<QuizResult | undefined> => {
    const res = await pool.query('SELECT * FROM quiz_results WHERE user_id = $1', [userId]);
    return res.rows[0] as QuizResult | undefined;
  },

  /** Insert or replace. `created_at` keeps the first time they took it. */
  save: async (
    userId: number,
    version: number,
    answers: Record<number, string>
  ): Promise<QuizResult> => {
    const res = await pool.query(
      `INSERT INTO quiz_results (user_id, quiz_version, answers)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE
         SET quiz_version = EXCLUDED.quiz_version,
             answers = EXCLUDED.answers,
             updated_at = NOW()
       RETURNING *`,
      [userId, version, JSON.stringify(answers)]
    );
    return res.rows[0] as QuizResult;
  },

  remove: async (userId: number): Promise<void> => {
    await pool.query('DELETE FROM quiz_results WHERE user_id = $1', [userId]);
  }
};

export default QuizResult;

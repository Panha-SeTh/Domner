import pool from '../config/db';

/** Shape of a mentor row in the database. */
export interface Mentor {
  id: number;
  name: string;
  role: string;
  organization: string | null;
  specialty: string | null;
  bio: string | null;
  available_sessions: string | null;
  avatar_url: string | null;
  sort_order: number;
  archived_at: Date | null;
  archived_by: number | null;
  edited_at: Date | null;
  edited_by: number | null;
}

/** Server-managed columns an admin must never set through a write endpoint. */
type Writable = Omit<Mentor, 'id' | 'archived_at' | 'archived_by' | 'edited_at' | 'edited_by'>;

const Mentor = {
  getAll: async (options: { includeArchived?: boolean } = {}): Promise<Mentor[]> => {
    const where = options.includeArchived ? '' : 'WHERE archived_at IS NULL';
    const res = await pool.query(`SELECT * FROM mentors ${where} ORDER BY sort_order ASC, id ASC`);
    return res.rows as Mentor[];
  },

  getById: async (id: number): Promise<Mentor | undefined> => {
    const res = await pool.query('SELECT * FROM mentors WHERE id = $1', [id]);
    return res.rows[0] as Mentor | undefined;
  },

  create: async (data: Writable, actorId: number | null = null): Promise<Mentor> => {
    const res = await pool.query(
      `INSERT INTO mentors
        (name, role, organization, specialty, bio, available_sessions, avatar_url, sort_order, edited_at, edited_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9)
       RETURNING *`,
      [
        data.name,
        data.role,
        data.organization ?? null,
        data.specialty ?? null,
        data.bio ?? null,
        data.available_sessions ?? null,
        data.avatar_url ?? null,
        data.sort_order ?? 0,
        actorId,
      ]
    );
    return res.rows[0] as Mentor;
  },

  /** Apply a validated, whitelisted set of column changes. */
  update: async (
    id: number,
    fields: Record<string, unknown>,
    actorId: number | null
  ): Promise<Mentor | undefined> => {
    const columns = Object.keys(fields);
    const values: unknown[] = columns.map(column => fields[column]);
    const sets = columns.map((column, i) => `${column} = $${i + 1}`);

    values.push(actorId);
    const actorIndex = values.length;
    values.push(id);
    const idIndex = values.length;

    sets.push('edited_at = NOW()', `edited_by = $${actorIndex}`);

    const res = await pool.query(
      `UPDATE mentors SET ${sets.join(', ')} WHERE id = $${idIndex} RETURNING *`,
      values
    );
    return res.rows[0] as Mentor | undefined;
  },

  archive: async (id: number, actorId: number | null): Promise<Mentor | undefined> => {
    const res = await pool.query(
      `UPDATE mentors
         SET archived_at = COALESCE(archived_at, NOW()),
             archived_by = COALESCE(archived_by, $2)
       WHERE id = $1 RETURNING *`,
      [id, actorId]
    );
    return res.rows[0] as Mentor | undefined;
  },

  restore: async (id: number): Promise<Mentor | undefined> => {
    const res = await pool.query(
      'UPDATE mentors SET archived_at = NULL, archived_by = NULL WHERE id = $1 RETURNING *',
      [id]
    );
    return res.rows[0] as Mentor | undefined;
  },
};

export default Mentor;

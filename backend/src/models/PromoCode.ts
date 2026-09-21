import pool from '../config/db';

export interface PromoCode {
  id: number;
  code: string;
  discount_percentage: number;
  count_limit: number | null;
  usage_count: number;
  deadline: Date | null;
  created_at: Date;
}

export interface CreatePromoCodeInput {
  code: string;
  discount_percentage: number;
  count_limit?: number | null;
  deadline?: Date | null;
}

export interface UpdatePromoCodeInput {
  code?: string;
  discount_percentage?: number;
  count_limit?: number | null;
  deadline?: Date | null;
}

const PromoCode = {
  findAll: async (): Promise<PromoCode[]> => {
    const res = await pool.query('SELECT * FROM promo_codes ORDER BY created_at DESC');
    return res.rows;
  },

  findById: async (id: number): Promise<PromoCode | undefined> => {
    const res = await pool.query('SELECT * FROM promo_codes WHERE id = $1', [id]);
    return res.rows[0];
  },

  findByCode: async (code: string): Promise<PromoCode | undefined> => {
    const res = await pool.query('SELECT * FROM promo_codes WHERE code = $1', [code]);
    return res.rows[0];
  },

  create: async (input: CreatePromoCodeInput): Promise<PromoCode> => {
    const res = await pool.query(
      `INSERT INTO promo_codes (code, discount_percentage, count_limit, deadline)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.code, input.discount_percentage, input.count_limit || null, input.deadline || null]
    );
    return res.rows[0];
  },

  update: async (id: number, input: UpdatePromoCodeInput): Promise<PromoCode | undefined> => {
    const current = await PromoCode.findById(id);
    if (!current) return undefined;

    const updatedCode = input.code !== undefined ? input.code : current.code;
    const updatedDiscount = input.discount_percentage !== undefined ? input.discount_percentage : current.discount_percentage;
    const updatedLimit = input.count_limit !== undefined ? input.count_limit : current.count_limit;
    const updatedDeadline = input.deadline !== undefined ? input.deadline : current.deadline;

    const res = await pool.query(
      `UPDATE promo_codes
       SET code = $1, discount_percentage = $2, count_limit = $3, deadline = $4
       WHERE id = $5
       RETURNING *`,
      [updatedCode, updatedDiscount, updatedLimit, updatedDeadline, id]
    );
    return res.rows[0];
  },

  delete: async (id: number): Promise<boolean> => {
    const res = await pool.query('DELETE FROM promo_codes WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  },

  incrementUsage: async (id: number): Promise<void> => {
    await pool.query('UPDATE promo_codes SET usage_count = usage_count + 1 WHERE id = $1', [id]);
  }
};

export default PromoCode;

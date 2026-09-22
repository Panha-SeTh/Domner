import pool from '../config/db';

export default class Setting {
  /**
   * Retrieves whether a feature is active. If the setting doesn't exist, it defaults to false.
   */
  static async isActive(key: string): Promise<boolean> {
    const { rows } = await pool.query(
      `SELECT is_active FROM app_settings WHERE setting_key = $1`,
      [key]
    );
    if (rows.length === 0) {
      return false;
    }
    return rows[0].is_active;
  }

  /**
   * Updates or inserts a setting toggle.
   */
  static async setActive(key: string, isActive: boolean): Promise<void> {
    await pool.query(
      `INSERT INTO app_settings (setting_key, is_active)
       VALUES ($1, $2)
       ON CONFLICT (setting_key) 
       DO UPDATE SET is_active = EXCLUDED.is_active, updated_at = CURRENT_TIMESTAMP`,
      [key, isActive]
    );
  }

  /**
   * Retrieves all settings as a key-value map.
   */
  static async getAllSettings(): Promise<Record<string, boolean>> {
    const { rows } = await pool.query(
      `SELECT setting_key, is_active FROM app_settings`
    );
    const settings: Record<string, boolean> = {};
    for (const row of rows) {
      settings[row.setting_key] = row.is_active;
    }
    return settings;
  }
}

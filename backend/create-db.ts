import pool from './src/config/db';

async function main() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        tran_id VARCHAR(50) PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        amount DECIMAL(10, 2) NOT NULL,
        status VARCHAR(20) DEFAULT 'PENDING',
        payment_method VARCHAR(20) DEFAULT 'ABA',
        provider_tran_id VARCHAR(100),
        receipt_key VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_until TIMESTAMP;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        setting_key VARCHAR(50) PRIMARY KEY,
        is_active BOOLEAN DEFAULT false,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Ensure new columns exist for manual payments
    await pool.query(`
      ALTER TABLE transactions 
      ADD COLUMN IF NOT EXISTS payment_method VARCHAR(20) DEFAULT 'ABA',
      ADD COLUMN IF NOT EXISTS provider_tran_id VARCHAR(100),
      ADD COLUMN IF NOT EXISTS receipt_key VARCHAR(255),
      ADD COLUMN IF NOT EXISTS promo_code VARCHAR(50);
    `);

    console.log("✅ Database updated successfully.");
  } catch (err) {
    console.error("❌ Error updating database:", err);
  } finally {
    pool.end();
  }
}
main();

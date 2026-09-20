import pool from './src/config/db';

async function main() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        tran_id VARCHAR(50) PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        amount DECIMAL(10, 2) NOT NULL,
        status VARCHAR(20) DEFAULT 'PENDING',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_until TIMESTAMP;
    `);

    console.log("✅ Database updated successfully.");
  } catch (err) {
    console.error("❌ Error updating database:", err);
  } finally {
    pool.end();
  }
}
main();

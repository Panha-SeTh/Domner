import app from './app';
import pool from './config/db';
import { applyMigrations } from './seeds/schema';
import QuizQuestion from './models/QuizQuestion';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await applyMigrations(pool);
    // The built-in quiz questions live in the database so admins can edit them; put them there once.
    await QuizQuestion.seedDefaults();
  } catch (err) {
    console.error('Failed to run database migrations:', err);
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();


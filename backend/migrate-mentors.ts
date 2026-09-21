import pool from './src/config/db';

async function run() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS mentors (
        id               SERIAL PRIMARY KEY,
        name             TEXT NOT NULL,
        role             TEXT NOT NULL DEFAULT '',
        organization     TEXT,
        specialty        TEXT,
        bio              TEXT,
        available_sessions TEXT,
        avatar_url       TEXT,
        sort_order       INTEGER NOT NULL DEFAULT 0,
        archived_at      TIMESTAMPTZ,
        archived_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
        edited_at        TIMESTAMPTZ,
        edited_by        INTEGER REFERENCES users(id) ON DELETE SET NULL
      )
    `);
    console.log('Table OK');
    const { rows } = await client.query('SELECT COUNT(*) FROM mentors');
    if (Number(rows[0].count) === 0) {
      await client.query(`
        INSERT INTO mentors (name,role,organization,specialty,bio,available_sessions,avatar_url,sort_order)
        VALUES
          ('Mr. Thearith','Academic Advisor','National Higher Education Council','STEM & Digital Curriculum Selection','Advising students on university transitions, major selections, and career strategy.','3 slots open this week','/images/mentors/mentor-2.png',0),
          ('Ms. Sreynith','Academic Advisor','Cambodian Education Pathway Initiative','International Scholarships & Career Strategy','Specializing in scholarship interviews, resume refinement, and major-to-career alignment.','2 slots open this week','/images/mentors/mentor-1.jpg',1),
          ('Mr. Darren','Tech Industry Mentor','Senior Engineer & Tech Founder','Software Engineering & Startup Career','Mentoring students preparing for careers in technology, artificial intelligence, and startup leadership.','4 slots open this week','/images/mentors/mentor-3.png',2)
      `);
      console.log('Seeded 3 mentors');
    } else {
      console.log('Already seeded');
    }
  } finally {
    client.release();
    await pool.end();
  }
}
run().catch(e => { console.error(e); process.exit(1); });

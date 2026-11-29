const { Pool } = require('pg');
const pool = new Pool({
  host: '127.0.0.1',
  port: 5432,
  user: 'postgres',
  password: process.env.DB_PASSWORD || '1234',
  database: 'silverstardb',
});

async function run() {
  console.log('--- SERVICES ---');
  const s = await pool.query('SELECT id, name FROM services LIMIT 5');
  console.log(s.rows);

  console.log('--- TEAM MEMBERS ---');
  const tm = await pool.query('SELECT id, name, role FROM team_members LIMIT 5');
  console.log(tm.rows);

  console.log('--- WEBSITE CLIENTELE ---');
  const wc = await pool.query('SELECT id, name FROM website_clientele LIMIT 5');
  console.log(wc.rows);

  await pool.end();
}

run().catch(console.error);

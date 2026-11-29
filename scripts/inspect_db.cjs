const { Pool } = require('pg');
const pool = new Pool({
  host: '127.0.0.1',
  port: 5432,
  user: 'postgres',
  password: process.env.DB_PASSWORD || '1234',
  database: 'silverstardb',
});

async function run() {
  const tables = await pool.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);

  console.log('TABLES IN silverstardb:');
  for (const row of tables.rows) {
    const t = row.table_name;
    const countRes = await pool.query(`SELECT COUNT(*) FROM "${t}"`);
    console.log(` - ${t}: ${countRes.rows[0].count} rows`);
  }

  console.log('\n--- USER ACCOUNTS ---');
  const users = await pool.query(`SELECT id, name, email, role, status FROM user_accounts;`);
  console.log(users.rows);

  console.log('\n--- CLIENTS ---');
  const clients = await pool.query(`SELECT id, name, email FROM clients;`);
  console.log(clients.rows);

  console.log('\n--- EMPLOYEES ---');
  const employees = await pool.query(`SELECT id, employee_code, name FROM employees;`);
  console.log(employees.rows);

  await pool.end();
}

run().catch(console.error);

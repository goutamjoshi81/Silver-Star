const { Pool } = require('pg');

const pool = new Pool({
  host: '127.0.0.1',
  port: 5432,
  user: 'postgres',
  password: process.env.DB_PASSWORD || '1234',
  database: 'silverstardb',
});

async function run() {
  console.log('==> Starting database cleanup on silverstardb...');

  // 1. Unlink any client_id / employee_id from user_accounts
  await pool.query(`UPDATE user_accounts SET client_id = NULL, employee_id = NULL;`);
  console.log(' [OK] Unlinked client_id and employee_id from user_accounts');

  // 2. Remove any user_accounts that are not Super Admin, HR Executive, or Operations Manager
  const delUsers = await pool.query(`
    DELETE FROM user_accounts 
    WHERE role NOT IN ('Super Admin', 'HR Executive', 'Operations Manager')
    RETURNING id, name, email, role;
  `);
  if (delUsers.rowCount > 0) {
    console.log(` [OK] Removed ${delUsers.rowCount} non-management user account(s):`, delUsers.rows);
  } else {
    console.log(' [OK] Retained all 3 management user accounts (Super Admin, HR, Operations).');
  }

  // 3. Truncate all tables containing dummy entities
  const tablesToClear = [
    'patrol_logs',
    'patrol_assignments',
    'site_muster_audits',
    'client_inspection_assignments',
    'daily_work_reports',
    'incidents',
    'attendance',
    'employee_documents',
    'deployments',
    'gst_invoices',
    'contract_billings',
    'sites',
    'employees',
    'clients',
    'notifications',
    'contact_inquiries'
  ];

  console.log(' [OK] Truncating dummy tables with CASCADE...');
  await pool.query(`TRUNCATE TABLE ${tablesToClear.join(', ')} CASCADE;`);

  // 4. Verification of counts
  console.log('\n==> POST-CLEANUP VERIFICATION:');
  const allTables = [
    'clients',
    'sites',
    'employees',
    'deployments',
    'attendance',
    'employee_documents',
    'contract_billings',
    'gst_invoices',
    'daily_work_reports',
    'incidents',
    'patrol_logs',
    'patrol_assignments',
    'site_muster_audits',
    'client_inspection_assignments',
    'notifications',
    'user_accounts',
    'company_profile',
    'departments',
    'designations',
    'shifts'
  ];

  for (const t of allTables) {
    const res = await pool.query(`SELECT COUNT(*) FROM "${t}"`);
    console.log(` - ${t}: ${res.rows[0].count} row(s)`);
  }

  console.log('\n==> ACTIVE USER ACCOUNTS PRESERVED:');
  const remainingUsers = await pool.query(`SELECT id, name, email, role, status FROM user_accounts ORDER BY id;`);
  console.table(remainingUsers.rows);

  await pool.end();
  console.log('==> Cleanup finished successfully!');
}

run().catch((err) => {
  console.error('Cleanup error:', err);
  process.exit(1);
});

import { query } from './index.js';

export async function runMobileMigrations() {
  console.log('[Migration] Applying database changes for Mobile App personas...');

  // 1. Add password_hash to employees
  await query(`
    ALTER TABLE employees 
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) DEFAULT 'Silverstar@123';
  `);
  await query(`
    UPDATE employees 
    SET password_hash = 'Silverstar@123' 
    WHERE password_hash IS NULL OR password_hash = '';
  `);
  console.log(' - Employees table password_hash set to default "Silverstar@123".');

  // 2. Add password_hash to clients (default to contact phone number)
  await query(`
    ALTER TABLE clients 
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
  `);
  await query(`
    UPDATE clients 
    SET password_hash = COALESCE(NULLIF(phone, ''), '9876543210')
    WHERE password_hash IS NULL OR password_hash = '';
  `);
  console.log(' - Clients table password_hash set to default contact phone numbers.');

  // 3. Add mobile punch attributes to attendance table
  await query(`
    ALTER TABLE attendance 
    ADD COLUMN IF NOT EXISTS punch_type VARCHAR(20) DEFAULT 'IN',
    ADD COLUMN IF NOT EXISTS accuracy DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS geofence_status VARCHAR(50) DEFAULT 'INSIDE',
    ADD COLUMN IF NOT EXISTS selfie_url TEXT,
    ADD COLUMN IF NOT EXISTS device_info TEXT;
  `);
  console.log(' - Attendance table enhanced with geofence & mobile punch columns.');

  // 4. Update user_accounts passwords for operations & staff if unassigned
  await query(`
    UPDATE user_accounts 
    SET password_hash = 'Silverstar@123'
    WHERE role IN ('Operations Manager', 'Supervisor', 'Employee') 
      AND (password_hash IS NULL OR password_hash = '');
  `);
  console.log(' - Operations user_accounts updated with Silverstar@123.');

  console.log('[Migration] Mobile schema updates completed successfully.');
}

if (process.argv[1] && process.argv[1].endsWith('mobile_migrations.js')) {
  runMobileMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}


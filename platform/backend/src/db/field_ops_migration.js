import { query } from './index.js';

export async function runFieldOpsMigrations() {
  console.log('[Migration] Applying database changes for Field Officer & Night Patrol Operations...');

  // 1. Enhance sites table for Temporary & Emergency Geofences
  await query(`
    ALTER TABLE sites 
    ADD COLUMN IF NOT EXISTS site_type VARCHAR(50) DEFAULT 'Permanent',
    ADD COLUMN IF NOT EXISTS valid_from DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS valid_until DATE,
    ADD COLUMN IF NOT EXISTS emergency_notes TEXT,
    ADD COLUMN IF NOT EXISTS is_emergency BOOLEAN DEFAULT FALSE;
  `);
  console.log(' - Sites table enhanced with Temporary & Emergency Geofence columns.');

  // 2. Enhance attendance table for Field Officer roll-call & muster audits & client mapping
  await query(`
    ALTER TABLE attendance 
    ADD COLUMN IF NOT EXISTS client_id VARCHAR(50) REFERENCES clients(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS marked_by_officer_id VARCHAR(50),
    ADD COLUMN IF NOT EXISTS audit_id VARCHAR(50),
    ADD COLUMN IF NOT EXISTS muster_photo_url TEXT;

    ALTER TABLE attendance ALTER COLUMN punch_type TYPE VARCHAR(50);
  `);
  console.log(' - Attendance table enhanced with client mapping and Field Officer audit tracking.');

  // 3. Create patrol_logs table for Night Patrolling with Photo Evidence
  await query(`
    CREATE TABLE IF NOT EXISTS patrol_logs (
      id VARCHAR(50) PRIMARY KEY,
      officer_id VARCHAR(50) NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      site_id VARCHAR(50) REFERENCES sites(id) ON DELETE SET NULL,
      checkpoint_name VARCHAR(255) NOT NULL,
      patrol_shift VARCHAR(100) DEFAULT 'Night Patrol',
      status VARCHAR(100) DEFAULT 'All Normal & Secure',
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      is_geofence_verified BOOLEAN DEFAULT FALSE,
      distance_meters INTEGER,
      photo_url TEXT NOT NULL,
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log(' - Patrol logs table created for Night Patrolling inspection logs.');

  // 4. Create site_muster_audits table for Field Roll-Call Verification
  await query(`
    CREATE TABLE IF NOT EXISTS site_muster_audits (
      id VARCHAR(50) PRIMARY KEY,
      officer_id VARCHAR(50) NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      site_id VARCHAR(50) NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
      client_id VARCHAR(50) REFERENCES clients(id) ON DELETE SET NULL,
      date DATE NOT NULL DEFAULT CURRENT_DATE,
      shift VARCHAR(50) DEFAULT 'Day Shift',
      total_sanctioned INTEGER NOT NULL DEFAULT 0,
      total_present INTEGER NOT NULL DEFAULT 0,
      total_absent INTEGER NOT NULL DEFAULT 0,
      muster_photo_url TEXT NOT NULL,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      is_geofence_verified BOOLEAN DEFAULT FALSE,
      distance_meters INTEGER,
      notes TEXT,
      staff_records JSONB DEFAULT '[]'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE site_muster_audits ADD COLUMN IF NOT EXISTS client_id VARCHAR(50) REFERENCES clients(id) ON DELETE SET NULL;
    ALTER TABLE site_muster_audits ADD COLUMN IF NOT EXISTS photo_approval_status VARCHAR(20) DEFAULT 'Pending';
    ALTER TABLE site_muster_audits ADD COLUMN IF NOT EXISTS photo_approved_by VARCHAR(100);
    ALTER TABLE site_muster_audits ADD COLUMN IF NOT EXISTS photo_approved_at TIMESTAMP WITH TIME ZONE;
    ALTER TABLE site_muster_audits ADD COLUMN IF NOT EXISTS photo_rejection_reason TEXT;
  `);
  console.log(' - Site muster audits table created for frontline roll-call audits.');

  // Ensure Ops Admin photo approval columns exist on patrol_logs and attendance tables
  await query(`
    ALTER TABLE patrol_logs ADD COLUMN IF NOT EXISTS photo_approval_status VARCHAR(20) DEFAULT 'Pending';
    ALTER TABLE patrol_logs ADD COLUMN IF NOT EXISTS photo_approved_by VARCHAR(100);
    ALTER TABLE patrol_logs ADD COLUMN IF NOT EXISTS photo_approved_at TIMESTAMP WITH TIME ZONE;
    ALTER TABLE patrol_logs ADD COLUMN IF NOT EXISTS photo_rejection_reason TEXT;

    ALTER TABLE attendance ADD COLUMN IF NOT EXISTS photo_approval_status VARCHAR(20) DEFAULT 'Pending';
    ALTER TABLE attendance ADD COLUMN IF NOT EXISTS photo_approved_by VARCHAR(100);
    ALTER TABLE attendance ADD COLUMN IF NOT EXISTS photo_approved_at TIMESTAMP WITH TIME ZONE;
    ALTER TABLE attendance ADD COLUMN IF NOT EXISTS photo_rejection_reason TEXT;

    UPDATE site_muster_audits SET photo_approval_status = 'Pending' WHERE photo_approval_status IS NULL;
    UPDATE patrol_logs SET photo_approval_status = 'Pending' WHERE photo_approval_status IS NULL;
    UPDATE attendance SET photo_approval_status = 'Pending' WHERE photo_approval_status IS NULL;
  `);

  // 7. Create patrol_assignments table for Night Patrol assignments by Operations
  await query(`
    CREATE TABLE IF NOT EXISTS patrol_assignments (
      id VARCHAR(50) PRIMARY KEY,
      officer_id VARCHAR(50) NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      client_id VARCHAR(50) REFERENCES clients(id) ON DELETE SET NULL,
      site_id VARCHAR(50) REFERENCES sites(id) ON DELETE SET NULL,
      location_type VARCHAR(20) DEFAULT 'client' CHECK (location_type IN ('client', 'custom')),
      location_name VARCHAR(255) NOT NULL,
      address TEXT NOT NULL,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      geofence_radius INTEGER DEFAULT 150,
      checkpoint_name VARCHAR(255) NOT NULL,
      shift VARCHAR(100) DEFAULT 'Night Shift (22:00 - 06:00)',
      assigned_date DATE DEFAULT CURRENT_DATE,
      instructions TEXT,
      status VARCHAR(50) DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed', 'Cancelled')),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log(' - Patrol assignments table created for Night Patrolling dispatch.');

  // 8. Create client_inspection_assignments table for Field Officer day roll-call & client visits
  await query(`
    CREATE TABLE IF NOT EXISTS client_inspection_assignments (
      id VARCHAR(50) PRIMARY KEY,
      officer_id VARCHAR(50) NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      client_id VARCHAR(50) NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      site_id VARCHAR(50) REFERENCES sites(id) ON DELETE CASCADE,
      assigned_date DATE DEFAULT CURRENT_DATE,
      shift VARCHAR(100) DEFAULT 'Day Shift (06:00 - 14:00)',
      visit_frequency VARCHAR(50) DEFAULT 'Daily',
      status VARCHAR(50) DEFAULT 'Active',
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT unique_officer_site_date UNIQUE (officer_id, site_id, assigned_date)
    );
  `);

  // Ensure visit_frequency column and broadened status constraint exist
  await query(`
    ALTER TABLE client_inspection_assignments 
    ADD COLUMN IF NOT EXISTS visit_frequency VARCHAR(50) DEFAULT 'Daily';
  `);
  try {
    await query(`
      ALTER TABLE client_inspection_assignments 
      DROP CONSTRAINT IF EXISTS client_inspection_assignments_status_check;
      ALTER TABLE client_inspection_assignments 
      ADD CONSTRAINT client_inspection_assignments_status_check 
      CHECK (status IN ('Active', 'Assigned', 'Pending', 'Completed', 'Cancelled'));
    `);
  } catch (cErr) {
    console.warn('Status constraint update note:', cErr.message);
  }

  // Ensure Field Officer designation exists
  await query(`
    INSERT INTO designations (id, name, department_id)
    VALUES ('DES009', 'Field Officer', 'DEP002')
    ON CONFLICT (id) DO NOTHING;
  `);

  console.log(' - Client inspection assignments table and Field Officer designations verified.');

  console.log('[Migration] Field Ops database changes completed successfully.');
}

if (process.argv[1] && process.argv[1].endsWith('field_ops_migration.js')) {
  runFieldOpsMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}


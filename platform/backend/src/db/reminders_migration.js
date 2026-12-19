import { query } from './index.js';

export async function runRemindersMigrations() {
  console.log('[Migration] Running Tasks, Payment Reminders & App Notifications migrations...');

  // 1. Expand notifications table for per-recipient mobile/web app notifications
  await query(`
    ALTER TABLE notifications
      ADD COLUMN IF NOT EXISTS recipient_type VARCHAR(30) DEFAULT 'all',
      ADD COLUMN IF NOT EXISTS recipient_id VARCHAR(80),
      ADD COLUMN IF NOT EXISTS category VARCHAR(40) DEFAULT 'system',
      ADD COLUMN IF NOT EXISTS reference_id VARCHAR(80),
      ADD COLUMN IF NOT EXISTS action_tab VARCHAR(50),
      ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

    CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_type, recipient_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
  `);

  // 2. Employee Tasks & Automated Task Reminders table
  await query(`
    CREATE TABLE IF NOT EXISTS employee_tasks (
      id VARCHAR(50) PRIMARY KEY,
      employee_id VARCHAR(50) REFERENCES employees(id) ON DELETE CASCADE,
      assign_scope VARCHAR(30) DEFAULT 'single',
      title VARCHAR(255) NOT NULL,
      description TEXT,
      client_id VARCHAR(50) REFERENCES clients(id) ON DELETE SET NULL,
      site_id VARCHAR(50) REFERENCES sites(id) ON DELETE SET NULL,
      priority VARCHAR(20) DEFAULT 'Medium' CHECK (priority IN ('High', 'Medium', 'Low')),
      due_date DATE DEFAULT CURRENT_DATE,
      due_time VARCHAR(20),
      reminder_frequency VARCHAR(30) DEFAULT 'Daily',
      status VARCHAR(30) DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed', 'Cancelled')),
      last_reminded_at TIMESTAMP WITH TIME ZONE,
      reminder_count INTEGER DEFAULT 0,
      assigned_by VARCHAR(100) DEFAULT 'Ops Admin',
      completed_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_employee_tasks_emp ON employee_tasks(employee_id);
    CREATE INDEX IF NOT EXISTS idx_employee_tasks_status ON employee_tasks(status);
  `);

  // 3. Payment reminder columns on gst_invoices
  await query(`
    ALTER TABLE gst_invoices
      ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS reminder_frequency VARCHAR(30) DEFAULT 'Daily',
      ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0;
  `);

  // 4. Reminder tracking columns on patrol_assignments and client_inspection_assignments
  await query(`
    ALTER TABLE patrol_assignments
      ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0;

    ALTER TABLE client_inspection_assignments
      ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0;
  `);

  console.log('[Migration] Tasks, Payment Reminders & App Notifications schema ready.');
}

import { query } from '../db/index.js';

const VALID_TYPES = new Set(['warning', 'error', 'info', 'success']);

function makeId(prefix = 'NTF') {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}_${Date.now().toString().slice(-8)}_${rand}`.slice(0, 48);
}

function intervalHoursForFrequency(freq) {
  const f = String(freq || 'Daily').toLowerCase();
  if (f === 'off' || f === 'disabled') return Infinity;
  if (f === 'hourly') return 1;
  if (f.includes('4 hour')) return 4;
  if (f.includes('6 hour')) return 6;
  if (f.includes('12 hour') || f.includes('shift')) return 12;
  if (f.includes('3 day')) return 72;
  if (f.includes('week')) return 168;
  return 24; // Daily default
}

function isDueForReminder(lastRemindedAt, freq, reminderCount, force) {
  if (force) return true;
  const f = String(freq || 'Daily').toLowerCase();
  if (f === 'off' || f === 'disabled') return false;
  if (f === 'once') return Number(reminderCount || 0) === 0;
  if (!lastRemindedAt) return true;
  const hours = intervalHoursForFrequency(freq);
  const elapsedMs = Date.now() - new Date(lastRemindedAt).getTime();
  return elapsedMs >= hours * 3600 * 1000;
}

export async function createAppNotification({
  title,
  message,
  type = 'info',
  targetRole = null,
  recipientType = 'all',
  recipientId = null,
  category = 'system',
  referenceId = null,
  actionTab = null,
  metadata = {},
}) {
  const safeType = VALID_TYPES.has(type) ? type : 'info';
  const id = makeId('NTF');
  const { rows } = await query(
    `INSERT INTO notifications (
      id, title, message, type, target_role, recipient_type, recipient_id, category, reference_id, action_tab, metadata, read
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, false)
    RETURNING *`,
    [
      id,
      String(title || 'Silver Star Alert').slice(0, 250),
      String(message || ''),
      safeType,
      targetRole,
      recipientType,
      recipientId,
      category,
      referenceId,
      actionTab,
      JSON.stringify(metadata || {}),
    ]
  );
  return rows[0];
}

export function formatNotification(r) {
  return {
    id: r.id,
    title: r.title,
    message: r.message,
    type: r.type || 'info',
    targetRole: r.target_role || null,
    recipientType: r.recipient_type || 'all',
    recipientId: r.recipient_id || null,
    category: r.category || 'system',
    referenceId: r.reference_id || null,
    actionTab: r.action_tab || null,
    metadata: r.metadata || {},
    read: Boolean(r.read),
    createdAt: r.created_at,
  };
}

/**
 * Sends reminder app notifications to all employees for their open assigned tasks:
 * 1) Custom / Admin-assigned employee_tasks (Pending / In Progress)
 * 2) Pending Night Patrol assignments (patrol_assignments)
 * 3) Today's uncompleted Client Site Visit & Roll-Call assignments (client_inspection_assignments)
 */
export async function runEmployeeTaskReminders({ force = false, employeeId = null } = {}) {
  let sentCount = 0;

  // 1. Open employee_tasks
  let taskSql = `
    SELECT t.*, e.name as employee_name, e.employee_code, s.name as site_name, c.name as client_name
    FROM employee_tasks t
    JOIN employees e ON t.employee_id = e.id
    LEFT JOIN sites s ON t.site_id = s.id
    LEFT JOIN clients c ON t.client_id = c.id
    WHERE t.status IN ('Pending', 'In Progress')
      AND COALESCE(t.reminder_frequency, 'Daily') != 'Off'
      AND e.status = 'Active'
  `;
  const taskParams = [];
  if (employeeId) {
    taskParams.push(employeeId);
    taskSql += ` AND (t.employee_id = $${taskParams.length} OR e.employee_code = $${taskParams.length})`;
  }
  const { rows: openTasks } = await query(taskSql, taskParams);

  for (const t of openTasks) {
    if (!isDueForReminder(t.last_reminded_at, t.reminder_frequency, t.reminder_count, force)) {
      continue;
    }
    const dueStr = t.due_date ? String(t.due_date).slice(0, 10) : 'Today';
    const placeStr = t.site_name || t.client_name ? ` at ${t.site_name || t.client_name}` : '';
    const dueTimeStr = t.due_time ? ` (${t.due_time})` : '';
    await createAppNotification({
      title: `Task Reminder: ${t.title}`,
      message: `${t.description ? `${t.description} · ` : ''}Priority: ${t.priority || 'Medium'}${placeStr} · Due ${dueStr}${dueTimeStr}.`,
      type: t.priority === 'High' ? 'warning' : 'info',
      targetRole: 'Employee',
      recipientType: 'employee',
      recipientId: t.employee_id,
      category: 'task_reminder',
      referenceId: t.id,
      actionTab: 'duties',
      metadata: {
        taskId: t.id,
        employeeCode: t.employee_code,
        priority: t.priority,
        dueDate: dueStr,
      },
    });
    await query(
      `UPDATE employee_tasks
       SET last_reminded_at = CURRENT_TIMESTAMP, reminder_count = COALESCE(reminder_count, 0) + 1
       WHERE id = $1`,
      [t.id]
    );
    sentCount++;
  }

  // 2. Open Night Patrol Assignments
  let patrolSql = `
    SELECT pa.*, e.name as officer_name, e.employee_code
    FROM patrol_assignments pa
    JOIN employees e ON pa.officer_id = e.id
    WHERE pa.status IN ('Pending', 'In Progress')
      AND e.status = 'Active'
  `;
  const patrolParams = [];
  if (employeeId) {
    patrolParams.push(employeeId);
    patrolSql += ` AND (pa.officer_id = $${patrolParams.length} OR e.employee_code = $${patrolParams.length})`;
  }
  const { rows: openPatrols } = await query(patrolSql, patrolParams);

  for (const p of openPatrols) {
    if (!isDueForReminder(p.last_reminded_at, 'Every 12 Hours', p.reminder_count, force)) {
      continue;
    }
    await createAppNotification({
      title: `Night Patrol Reminder: ${p.checkpoint_name}`,
      message: `Checkpoint sweep pending at ${p.location_name || 'Client Campus'} (${p.shift || 'Night Shift'}). Capture GPS-stamped verification photo.`,
      type: 'warning',
      targetRole: 'Supervisor',
      recipientType: 'employee',
      recipientId: p.officer_id,
      category: 'task_reminder',
      referenceId: p.id,
      actionTab: 'duties',
      metadata: { patrolAssignmentId: p.id, checkpoint: p.checkpoint_name },
    });
    await query(
      `UPDATE patrol_assignments
       SET last_reminded_at = CURRENT_TIMESTAMP, reminder_count = COALESCE(reminder_count, 0) + 1
       WHERE id = $1`,
      [p.id]
    );
    sentCount++;
  }

  // 3. Active Client Site Inspection Assignments (not yet audited today)
  let ciaSql = `
    SELECT cia.*, s.name as site_name, c.name as client_name, e.employee_code
    FROM client_inspection_assignments cia
    JOIN employees e ON cia.officer_id = e.id
    LEFT JOIN sites s ON cia.site_id = s.id
    LEFT JOIN clients c ON cia.client_id = c.id
    WHERE cia.status IN ('Active', 'Assigned', 'Pending')
      AND e.status = 'Active'
      AND NOT EXISTS (
        SELECT 1 FROM site_muster_audits sma
        WHERE sma.site_id = cia.site_id AND sma.date = CURRENT_DATE
      )
  `;
  const ciaParams = [];
  if (employeeId) {
    ciaParams.push(employeeId);
    ciaSql += ` AND (cia.officer_id = $${ciaParams.length} OR e.employee_code = $${ciaParams.length})`;
  }
  const { rows: openInspections } = await query(ciaSql, ciaParams);

  for (const cia of openInspections) {
    if (!isDueForReminder(cia.last_reminded_at, 'Daily', cia.reminder_count, force)) {
      continue;
    }
    await createAppNotification({
      title: `Roll-Call & Site Inspection Reminder: ${cia.site_name || 'Assigned Site'}`,
      message: `Daily staff roll-call & turnout photo pending for ${cia.client_name || 'Client'} (${cia.shift || 'Day Shift'}).`,
      type: 'info',
      targetRole: 'Supervisor',
      recipientType: 'employee',
      recipientId: cia.officer_id,
      category: 'task_reminder',
      referenceId: cia.id,
      actionTab: 'duties',
      metadata: { inspectionId: cia.id, siteId: cia.site_id, clientId: cia.client_id },
    });
    await query(
      `UPDATE client_inspection_assignments
       SET last_reminded_at = CURRENT_TIMESTAMP, reminder_count = COALESCE(reminder_count, 0) + 1
       WHERE id = $1`,
      [cia.id]
    );
    sentCount++;
  }

  return { sentCount };
}

/**
 * Sends regular payment reminders to Corporate Clients for unpaid/pending/overdue invoices.
 */
export async function runClientPaymentReminders({ force = false, clientId = null, invoiceId = null } = {}) {
  let sql = `
    SELECT inv.*, c.name as client_name
    FROM gst_invoices inv
    JOIN clients c ON inv.client_id = c.id
    WHERE inv.status != 'Paid'
      AND (COALESCE(inv.reminder_enabled, TRUE) = TRUE OR $1::boolean = TRUE)
      AND COALESCE(inv.reminder_frequency, 'Daily') != 'Off'
  `;
  const params = [Boolean(force)];
  if (clientId && clientId !== 'All') {
    params.push(clientId);
    sql += ` AND inv.client_id = $${params.length}`;
  }
  if (invoiceId) {
    params.push(invoiceId);
    sql += ` AND inv.id = $${params.length}`;
  }

  const { rows: unpaidInvoices } = await query(sql, params);
  let sentCount = 0;
  const todayStr = new Date().toISOString().split('T')[0];

  for (const inv of unpaidInvoices) {
    const freq = inv.reminder_frequency || 'Daily';
    if (!isDueForReminder(inv.last_reminded_at, freq, inv.reminder_count, force)) {
      continue;
    }
    const total = parseFloat(inv.total_amount || 0);
    const paid = parseFloat(inv.paid_amount || 0);
    const balance = Math.max(0, +(total - paid).toFixed(2));
    if (balance <= 0.01) continue;

    const dueStr = inv.due_date ? String(inv.due_date).slice(0, 10) : todayStr;
    const isOverdue = dueStr < todayStr;
    const formattedBalance = balance.toLocaleString('en-IN');

    await createAppNotification({
      title: isOverdue
        ? `Overdue Payment Reminder: ${inv.invoice_number}`
        : `Payment Reminder: ${inv.invoice_number}`,
      message: `${inv.client_name}: Balance of ₹${formattedBalance} is ${isOverdue ? 'overdue since' : 'due on'} ${dueStr}${inv.billing_month ? ` (${inv.billing_month})` : ''}. Please clear payment & share UTR details.`,
      type: isOverdue ? 'warning' : 'info',
      targetRole: 'Client',
      recipientType: 'client',
      recipientId: inv.client_id,
      category: 'payment_reminder',
      referenceId: inv.id,
      actionTab: 'client-billing',
      metadata: {
        invoiceId: inv.id,
        invoiceNumber: inv.invoice_number,
        balanceAmount: balance,
        dueDate: dueStr,
        isOverdue,
        reminderFrequency: freq,
      },
    });

    // Also notify Operations / Billing team when overdue
    if (isOverdue && force) {
      await createAppNotification({
        title: `Client Payment Reminder Sent: ${inv.client_name}`,
        message: `Reminder dispatched for overdue invoice ${inv.invoice_number} (₹${formattedBalance} due ${dueStr}).`,
        type: 'info',
        targetRole: 'Operations',
        recipientType: 'operations',
        recipientId: 'OPS',
        category: 'billing',
        referenceId: inv.id,
        actionTab: 'ops-billing',
      });
    }

    await query(
      `UPDATE gst_invoices
       SET last_reminded_at = CURRENT_TIMESTAMP, reminder_count = COALESCE(reminder_count, 0) + 1
       WHERE id = $1`,
      [inv.id]
    );
    sentCount++;
  }

  return { sentCount };
}

let schedulerTimer = null;

export function startReminderScheduler() {
  if (schedulerTimer) return;
  // Initial check 15s after server boot
  setTimeout(async () => {
    try {
      const [tRes, pRes] = await Promise.all([
        runEmployeeTaskReminders({ force: false }),
        runClientPaymentReminders({ force: false }),
      ]);
      if (tRes.sentCount > 0 || pRes.sentCount > 0) {
        console.log(`[Scheduler] Dispatched ${tRes.sentCount} task reminder(s) and ${pRes.sentCount} payment reminder(s).`);
      }
    } catch (err) {
      console.warn('[Scheduler] Initial reminder pass skipped:', err.message);
    }
  }, 15000);

  // Repeat every 30 minutes
  schedulerTimer = setInterval(async () => {
    try {
      const [tRes, pRes] = await Promise.all([
        runEmployeeTaskReminders({ force: false }),
        runClientPaymentReminders({ force: false }),
      ]);
      if (tRes.sentCount > 0 || pRes.sentCount > 0) {
        console.log(`[Scheduler] Dispatched ${tRes.sentCount} task reminder(s) and ${pRes.sentCount} payment reminder(s).`);
      }
    } catch (err) {
      console.warn('[Scheduler] Periodic reminder error:', err.message);
    }
  }, 30 * 60 * 1000);
}

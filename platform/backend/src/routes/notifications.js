import express from 'express';
import { query } from '../db/index.js';
import { toDateStr } from '../utils/date.js';
import {
  createAppNotification,
  formatNotification,
  runEmployeeTaskReminders,
  runClientPaymentReminders,
} from '../services/reminderScheduler.js';

const router = express.Router();

// GET /api/notifications - Fetch notifications for a specific user/role or all (admin view)
router.get('/', async (req, res) => {
  try {
    const { recipientId, recipientType, role, category, unreadOnly, limit } = req.query;
    const params = [];
    let sql = 'SELECT * FROM notifications WHERE 1=1';

    if (recipientId) {
      // Resolve potential employee_code <-> employee.id pair cleanly
      let altId = null;
      const empCheck = await query(
        'SELECT id, employee_code FROM employees WHERE id = $1 OR employee_code = $1 LIMIT 1',
        [recipientId]
      );
      if (empCheck.rows.length > 0) {
        altId = empCheck.rows[0].id === recipientId ? empCheck.rows[0].employee_code : empCheck.rows[0].id;
      }

      const idList = [recipientId];
      if (altId && altId !== recipientId) idList.push(altId);

      params.push(idList);
      const idIdx = params.length;

      if (recipientType) {
        params.push(recipientType);
        const typeIdx = params.length;
        sql += ` AND (
          recipient_type = 'all'
          OR (recipient_type = $${typeIdx} AND (recipient_id = ANY($${idIdx}) OR recipient_id IS NULL OR recipient_id = 'ALL'))
        )`;
      } else {
        sql += ` AND (recipient_type = 'all' OR recipient_id = ANY($${idIdx}) OR recipient_id = 'ALL')`;
      }
    } else if (recipientType && recipientType !== 'all') {
      params.push(recipientType);
      sql += ` AND (recipient_type = 'all' OR recipient_type = $${params.length})`;
    }

    if (role) {
      params.push(role);
      sql += ` AND (target_role IS NULL OR target_role ILIKE $${params.length})`;
    }
    if (category && category !== 'all') {
      params.push(category);
      sql += ` AND COALESCE(category, 'system') = $${params.length}`;
    }
    if (unreadOnly === 'true' || unreadOnly === '1') {
      sql += ` AND COALESCE(read, false) = false`;
    }

    const rowLimit = Math.min(200, Math.max(10, parseInt(limit || '60', 10) || 60));
    sql += ` ORDER BY created_at DESC LIMIT ${rowLimit}`;

    const { rows } = await query(sql, params);
    res.json(rows.map(formatNotification));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res) => {
  try {
    const readVal = req.body?.read !== undefined ? Boolean(req.body.read) : true;
    const { rows } = await query(
      'UPDATE notifications SET read = $1 WHERE id = $2 RETURNING *',
      [readVal, req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    res.json({ success: true, notification: formatNotification(rows[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/mark-all-read
router.post('/mark-all-read', async (req, res) => {
  try {
    const { recipientId, recipientType } = req.body || {};
    if (recipientId && recipientType) {
      let idList = [recipientId];
      const empCheck = await query(
        'SELECT id, employee_code FROM employees WHERE id = $1 OR employee_code = $1 LIMIT 1',
        [recipientId]
      );
      if (empCheck.rows.length > 0) {
        idList = Array.from(new Set([recipientId, empCheck.rows[0].id, empCheck.rows[0].employee_code].filter(Boolean)));
      }
      await query(
        `UPDATE notifications SET read = true
         WHERE COALESCE(read, false) = false
           AND (recipient_type = 'all' OR (recipient_type = $1 AND (recipient_id = ANY($2) OR recipient_id IS NULL OR recipient_id = 'ALL')))`,
        [recipientType, idList]
      );
    } else {
      await query('UPDATE notifications SET read = true WHERE COALESCE(read, false) = false');
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/broadcast - Send instant app notification
router.post('/broadcast', async (req, res) => {
  try {
    const {
      targetScope = 'all', // 'all' | 'all_employees' | 'all_clients' | 'employee' | 'client' | 'operations'
      recipientId,
      title,
      message,
      type = 'info',
      category = 'system',
      actionTab,
    } = req.body || {};

    if (!title || !message) {
      return res.status(400).json({ error: 'title and message are required' });
    }

    let createdCount = 0;

    if (targetScope === 'all_employees') {
      const emps = await query("SELECT id FROM employees WHERE status = 'Active'");
      for (const e of emps.rows) {
        await createAppNotification({
          title,
          message,
          type,
          targetRole: 'Employee',
          recipientType: 'employee',
          recipientId: e.id,
          category,
          actionTab: actionTab || 'duties',
        });
        createdCount++;
      }
    } else if (targetScope === 'all_clients') {
      const cls = await query("SELECT id FROM clients WHERE status = 'Active'");
      for (const c of cls.rows) {
        await createAppNotification({
          title,
          message,
          type,
          targetRole: 'Client',
          recipientType: 'client',
          recipientId: c.id,
          category,
          actionTab: actionTab || 'client-dashboard',
        });
        createdCount++;
      }
    } else if (targetScope === 'employee' && recipientId) {
      const empCheck = await query('SELECT id FROM employees WHERE id = $1 OR employee_code = $1 LIMIT 1', [recipientId]);
      const targetEmpId = empCheck.rows[0]?.id || recipientId;
      await createAppNotification({
        title,
        message,
        type,
        targetRole: 'Employee',
        recipientType: 'employee',
        recipientId: targetEmpId,
        category,
        actionTab: actionTab || 'duties',
      });
      createdCount = 1;
    } else if (targetScope === 'client' && recipientId) {
      await createAppNotification({
        title,
        message,
        type,
        targetRole: 'Client',
        recipientType: 'client',
        recipientId,
        category,
        actionTab: actionTab || 'client-billing',
      });
      createdCount = 1;
    } else if (targetScope === 'operations') {
      await createAppNotification({
        title,
        message,
        type,
        targetRole: 'Operations',
        recipientType: 'operations',
        recipientId: 'OPS',
        category,
        actionTab: actionTab || 'ops-dashboard',
      });
      createdCount = 1;
    } else {
      await createAppNotification({
        title,
        message,
        type,
        targetRole: null,
        recipientType: 'all',
        recipientId: null,
        category,
        actionTab: actionTab || null,
      });
      createdCount = 1;
    }

    res.status(201).json({ success: true, sentCount: createdCount, message: `Sent ${createdCount} app notification(s).` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= EMPLOYEE TASKS & REMINDERS =================

router.get('/tasks', async (req, res) => {
  try {
    const { employeeId, status } = req.query;
    let sql = `
      SELECT t.*,
             e.name as employee_name, e.employee_code, COALESCE(des.name, 'Staff') as designation_name,
             c.name as client_name, s.name as site_name
      FROM employee_tasks t
      LEFT JOIN employees e ON t.employee_id = e.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN clients c ON t.client_id = c.id
      LEFT JOIN sites s ON t.site_id = s.id
      WHERE 1=1
    `;
    const params = [];
    if (employeeId && employeeId !== 'All') {
      params.push(employeeId);
      sql += ` AND (t.employee_id = $${params.length} OR e.employee_code = $${params.length})`;
    }
    if (status && status !== 'All') {
      params.push(status);
      sql += ` AND t.status = $${params.length}`;
    }
    sql += ' ORDER BY CASE WHEN t.status = \'Completed\' THEN 1 ELSE 0 END, t.due_date ASC, t.created_at DESC LIMIT 200';

    const { rows } = await query(sql, params);
    res.json(rows.map(r => ({
      id: r.id,
      employeeId: r.employee_id,
      employeeName: r.employee_name || 'Employee',
      employeeCode: r.employee_code || '',
      designationName: r.designation_name || 'Staff',
      assignScope: r.assign_scope || 'single',
      title: r.title,
      description: r.description || '',
      clientId: r.client_id,
      clientName: r.client_name || null,
      siteId: r.site_id,
      siteName: r.site_name || null,
      priority: r.priority || 'Medium',
      dueDate: toDateStr(r.due_date),
      dueTime: r.due_time || '',
      reminderFrequency: r.reminder_frequency || 'Daily',
      status: r.status || 'Pending',
      lastRemindedAt: r.last_reminded_at,
      reminderCount: Number(r.reminder_count || 0),
      assignedBy: r.assigned_by || 'Ops Admin',
      completedAt: r.completed_at,
      createdAt: r.created_at,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/tasks - Assign task to 1 employee, all Field Officers, or ALL Active Employees + set reminder
router.post('/tasks', async (req, res) => {
  try {
    const {
      assignTo = 'single', // 'single' | 'all_employees' | 'field_officers'
      employeeId,
      title,
      description,
      clientId,
      siteId,
      priority = 'Medium',
      dueDate,
      dueTime,
      reminderFrequency = 'Daily',
      assignedBy = 'Ops Admin',
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Task title is required' });
    }

    let targetEmployees = [];
    if (assignTo === 'all_employees') {
      const emps = await query("SELECT id, name, employee_code FROM employees WHERE status = 'Active'");
      targetEmployees = emps.rows;
    } else if (assignTo === 'field_officers') {
      const emps = await query(`
        SELECT e.id, e.name, e.employee_code
        FROM employees e
        LEFT JOIN designations d ON e.designation_id = d.id
        WHERE e.status = 'Active'
          AND (
            COALESCE(d.name, '') ILIKE '%Officer%'
            OR COALESCE(d.name, '') ILIKE '%Supervisor%'
            OR COALESCE(d.name, '') ILIKE '%Field%'
            OR COALESCE(d.name, '') ILIKE '%Inspector%'
            OR e.employee_code LIKE 'SS-100%'
          )
      `);
      targetEmployees = emps.rows;
    } else {
      if (!employeeId) {
        return res.status(400).json({ error: 'employeeId is required when assigning to a single employee' });
      }
      const emps = await query('SELECT id, name, employee_code FROM employees WHERE id = $1 OR employee_code = $1 LIMIT 1', [employeeId]);
      if (emps.rows.length === 0) {
        return res.status(404).json({ error: 'Employee not found' });
      }
      targetEmployees = emps.rows;
    }

    if (targetEmployees.length === 0) {
      return res.status(400).json({ error: 'No active matching employees found to assign task' });
    }

    const safeDueDate = dueDate || new Date().toISOString().split('T')[0];
    const safePriority = ['High', 'Medium', 'Low'].includes(priority) ? priority : 'Medium';
    const createdTasks = [];

    for (let i = 0; i < targetEmployees.length; i++) {
      const emp = targetEmployees[i];
      const taskId = `TSK_${Date.now().toString().slice(-7)}_${i}`.slice(0, 48);
      const { rows } = await query(
        `INSERT INTO employee_tasks (
          id, employee_id, assign_scope, title, description, client_id, site_id,
          priority, due_date, due_time, reminder_frequency, status, last_reminded_at, reminder_count, assigned_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Pending', CURRENT_TIMESTAMP, 1, $12)
        RETURNING *`,
        [
          taskId,
          emp.id,
          assignTo,
          title.trim(),
          description || '',
          clientId || null,
          siteId || null,
          safePriority,
          safeDueDate,
          dueTime || null,
          reminderFrequency,
          assignedBy,
        ]
      );
      createdTasks.push(rows[0]);

      await createAppNotification({
        title: `New Task Assigned: ${title.trim()}`,
        message: `${description ? `${description} · ` : ''}Priority: ${safePriority} · Due ${safeDueDate}${dueTime ? ` (${dueTime})` : ''}. Reminder cadence: ${reminderFrequency}.`,
        type: safePriority === 'High' ? 'warning' : 'info',
        targetRole: 'Employee',
        recipientType: 'employee',
        recipientId: emp.id,
        category: 'task_reminder',
        referenceId: taskId,
        actionTab: 'duties',
        metadata: { taskId, dueDate: safeDueDate, priority: safePriority, reminderFrequency },
      });
    }

    res.status(201).json({
      success: true,
      count: createdTasks.length,
      message: `Assigned "${title.trim()}" and set ${reminderFrequency} reminder for ${createdTasks.length} employee(s).`,
      tasks: createdTasks,
    });
  } catch (err) {
    console.error('Task creation error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/tasks/:id', async (req, res) => {
  try {
    const { status, reminderFrequency, priority, dueDate, dueTime, title, description } = req.body || {};
    const { rows } = await query(
      `UPDATE employee_tasks
       SET status = COALESCE($1::varchar, status),
           reminder_frequency = COALESCE($2::varchar, reminder_frequency),
           priority = COALESCE($3::varchar, priority),
           due_date = COALESCE($4::date, due_date),
           due_time = COALESCE($5::varchar, due_time),
           title = COALESCE($6::varchar, title),
           description = COALESCE($7::text, description),
           completed_at = CASE WHEN $1::text = 'Completed' THEN CURRENT_TIMESTAMP ELSE completed_at END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [
        status || null,
        reminderFrequency || null,
        priority || null,
        dueDate || null,
        dueTime || null,
        title || null,
        description !== undefined ? description : null,
        req.params.id,
      ]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json({ success: true, task: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/tasks/:id', async (req, res) => {
  try {
    const { rows } = await query('DELETE FROM employee_tasks WHERE id = $1 RETURNING id', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/tasks/send-reminders - Trigger reminders for all open employee tasks right now
router.post('/tasks/send-reminders', async (req, res) => {
  try {
    const { employeeId } = req.body || {};
    const result = await runEmployeeTaskReminders({ force: true, employeeId: employeeId || null });
    res.json({
      success: true,
      sentCount: result.sentCount,
      message: `Sent ${result.sentCount} task reminder notification(s) to employees.`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/run-payment-reminders - Trigger payment reminders for clients
router.post('/run-payment-reminders', async (req, res) => {
  try {
    const { clientId, invoiceId } = req.body || {};
    const result = await runClientPaymentReminders({ force: true, clientId: clientId || null, invoiceId: invoiceId || null });
    res.json({
      success: true,
      sentCount: result.sentCount,
      message: `Sent ${result.sentCount} payment reminder notification(s) to clients.`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

import express from 'express';
import { query } from '../db/index.js';
import { toDateStr } from '../utils/date.js';
import { createAppNotification } from '../services/reminderScheduler.js';

const router = express.Router();

// GET all deployments (defaults to Active deployments unless status=All or a specific status is requested)
router.get('/', async (req, res) => {
  try {
    const { siteId, clientId, employeeId, status } = req.query;
    const effectiveStatus = status === undefined ? 'Active' : status;

    let sql = `
      SELECT dep.*, 
             e.name as employee_name, e.employee_code, e.phone as employee_phone, e.photo as employee_photo,
             COALESCE(des.name, 'Security Staff') as designation_name,
             COALESCE(d.name, 'Operations') as department_name,
             s.name as site_name,
             c.name as client_name,
             sh.name as shift_name
      FROM deployments dep
      JOIN employees e ON dep.employee_id = e.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN departments d ON e.department_id = d.id
      JOIN sites s ON dep.site_id = s.id
      JOIN clients c ON dep.client_id = c.id
      LEFT JOIN shifts sh ON dep.shift_id = sh.id
      WHERE 1=1
    `;
    const params = [];
    if (siteId) {
      params.push(siteId);
      sql += ` AND dep.site_id = $${params.length}`;
    }
    if (clientId) {
      params.push(clientId);
      sql += ` AND dep.client_id = $${params.length}`;
    }
    if (employeeId) {
      params.push(employeeId);
      sql += ` AND (dep.employee_id = $${params.length} OR e.employee_code = $${params.length})`;
    }
    if (effectiveStatus && String(effectiveStatus).toLowerCase() !== 'all') {
      params.push(effectiveStatus);
      sql += ` AND dep.status = $${params.length}`;
    }
    sql += ' ORDER BY dep.created_at DESC';

    const { rows } = await query(sql, params);

    // Prevent duplicate active deployment rows for the same employee+site in listings
    const seen = new Set();
    const filteredRows = [];
    for (const r of rows) {
      if (r.status === 'Active') {
        const key = `${r.employee_id}__${r.site_id}`;
        if (seen.has(key)) continue;
        seen.add(key);
      }
      filteredRows.push(r);
    }

    res.json(filteredRows.map(r => ({
      id: r.id,
      siteId: r.site_id,
      siteName: r.site_name,
      clientId: r.client_id,
      clientName: r.client_name,
      employeeId: r.employee_id,
      employeeName: r.employee_name,
      employeeCode: r.employee_code,
      employeePhone: r.employee_phone,
      employeePhoto: r.employee_photo,
      designationName: r.designation_name,
      departmentName: r.department_name,
      shiftId: r.shift_id,
      shiftName: r.shift_name,
      startDate: toDateStr(r.start_date),
      endDate: toDateStr(r.end_date) || null,
      status: r.status,
      deployedBy: r.deployed_by,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST new deployment
router.post('/', async (req, res) => {
  try {
    const { siteId, clientId, employeeId, shiftId, startDate, deployedBy } = req.body;
    if (!siteId || !clientId || !employeeId) {
      return res.status(400).json({ error: 'siteId, clientId, and employeeId are required' });
    }

    // Verify site, client, employee existence in DB
    const [siteCheck, clientCheck, empCheck] = await Promise.all([
      query('SELECT id, name FROM sites WHERE id = $1', [siteId]),
      query('SELECT id, name FROM clients WHERE id = $1', [clientId]),
      query('SELECT id, name, employee_code FROM employees WHERE id = $1 OR employee_code = $1', [employeeId]),
    ]);

    if (siteCheck.rows.length === 0) {
      return res.status(400).json({ error: `Site ${siteId} does not exist in database` });
    }
    if (clientCheck.rows.length === 0) {
      return res.status(400).json({ error: `Client ${clientId} does not exist in database` });
    }
    if (empCheck.rows.length === 0) {
      return res.status(400).json({ error: `Employee ${employeeId} does not exist in database` });
    }

    const resolvedEmpId = empCheck.rows[0].id;

    // Mark any prior active deployments for this employee as Relieved to prevent duplicate active records
    await query(
      `UPDATE deployments
       SET status = 'Relieved', end_date = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
       WHERE employee_id = $1 AND status = 'Active'`,
      [resolvedEmpId]
    );

    const id = `DEP${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

    // Insert deployment record
    const { rows } = await query(
      `INSERT INTO deployments (id, site_id, client_id, employee_id, shift_id, start_date, status, deployed_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'Active', $7)
       RETURNING *`,
      [id, siteId, clientId, resolvedEmpId, shiftId || null, startDate || new Date().toISOString().split('T')[0], deployedBy || 'Admin']
    );

    // Update employee deployed site and client
    await query(
      `UPDATE employees SET deployed_site_id = $1, deployed_client_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
      [siteId, clientId, resolvedEmpId]
    );

    try {
      await createAppNotification({
        title: `Site Deployment Task: ${siteCheck.rows[0].name}`,
        message: `You are deployed at ${clientCheck.rows[0].name} (${siteCheck.rows[0].name}). Report on time and mark daily duty check-in.`,
        type: 'info',
        targetRole: 'Employee',
        recipientType: 'employee',
        recipientId: resolvedEmpId,
        category: 'task_reminder',
        referenceId: id,
        actionTab: 'duties',
      });
    } catch (ntfErr) {}

    res.status(201).json({
      ...rows[0],
      siteId: rows[0].site_id,
      siteName: siteCheck.rows[0].name,
      clientId: rows[0].client_id,
      clientName: clientCheck.rows[0].name,
      employeeId: resolvedEmpId,
      employeeName: empCheck.rows[0].name,
      employeeCode: empCheck.rows[0].employee_code,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /relieve: Relieve an employee from their active site deployment (relieves all active deployment records & clears employee post)
router.post('/relieve', async (req, res) => {
  try {
    const { employeeId, siteId } = req.body;
    if (!employeeId) {
      return res.status(400).json({ error: 'employeeId is required' });
    }

    const empRes = await query('SELECT id, name, deployed_site_id FROM employees WHERE id = $1 OR employee_code = $1', [employeeId]);
    if (empRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    const resolvedEmpId = empRes.rows[0].id;

    if (siteId) {
      await query(
        `UPDATE deployments
         SET status = 'Relieved', end_date = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
         WHERE employee_id = $1 AND site_id = $2 AND status = 'Active'`,
        [resolvedEmpId, siteId]
      );
      await query(
        `UPDATE employees
         SET deployed_site_id = NULL, deployed_client_id = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND (deployed_site_id = $2 OR deployed_site_id IS NULL)`,
        [resolvedEmpId, siteId]
      );
    } else {
      await query(
        `UPDATE deployments
         SET status = 'Relieved', end_date = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
         WHERE employee_id = $1 AND status = 'Active'`,
        [resolvedEmpId]
      );
      await query(
        `UPDATE employees
         SET deployed_site_id = NULL, deployed_client_id = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [resolvedEmpId]
      );
    }

    res.json({
      success: true,
      employeeId: resolvedEmpId,
      employeeName: empRes.rows[0].name,
      message: `${empRes.rows[0].name} relieved from site deployment`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE / Relieve deployment by deployment ID
router.delete('/:id', async (req, res) => {
  try {
    const depRes = await query('SELECT * FROM deployments WHERE id = $1', [req.params.id]);
    if (depRes.rows.length === 0) {
      return res.status(404).json({ error: 'Deployment not found' });
    }
    const dep = depRes.rows[0];

    // Mark this deployment and any duplicate active rows for the same employee & site as Relieved
    await query(
      `UPDATE deployments
       SET status = 'Relieved', end_date = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 OR (employee_id = $2 AND site_id = $3 AND status = 'Active')`,
      [req.params.id, dep.employee_id, dep.site_id]
    );

    // Clear employee deployment if still assigned to this site
    await query(
      `UPDATE employees
       SET deployed_site_id = NULL, deployed_client_id = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND (deployed_site_id = $2 OR deployed_site_id IS NULL)`,
      [dep.employee_id, dep.site_id]
    );

    res.json({ success: true, message: 'Employee relieved from site' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /bulk-excel: Upload staff details in Excel & assign to client and field officer
router.post('/bulk-excel', async (req, res) => {
  try {
    const { clientId, siteId, officerId, staff } = req.body;
    if (!clientId || !siteId || !Array.isArray(staff)) {
      return res.status(400).json({ error: 'clientId, siteId, and staff array are required' });
    }

    // Verify site and client
    const [siteCheck, clientCheck] = await Promise.all([
      query('SELECT id, name FROM sites WHERE id = $1', [siteId]),
      query('SELECT id, name FROM clients WHERE id = $1', [clientId]),
    ]);

    if (siteCheck.rows.length === 0) {
      return res.status(400).json({ error: `Site ${siteId} does not exist` });
    }
    if (clientCheck.rows.length === 0) {
      return res.status(400).json({ error: `Client ${clientId} does not exist` });
    }

    // If Field Officer provided, enforce ONLY 1 Field Officer per client (1 officer can handle multiple clients)
    if (officerId) {
      const officerRes = await query('SELECT id, name, employee_code FROM employees WHERE id = $1 OR employee_code = $1', [officerId]);
      const validOfficerId = officerRes.rows.length > 0 ? officerRes.rows[0].id : officerId;

      // Cancel any other field officer's active assignment for this client so only 1 officer is assigned per client
      await query(`
        UPDATE client_inspection_assignments
        SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP
        WHERE client_id = $1 AND officer_id != $2 AND status != 'Cancelled'
      `, [clientId, validOfficerId]);

      // Assign this single field officer across this client's sites
      await query('UPDATE sites SET supervisor_id = $1, updated_at = CURRENT_TIMESTAMP WHERE client_id = $2', [validOfficerId, clientId]);

      const ciaId = `CIA_${siteId}_${validOfficerId}`.slice(0, 50);
      await query(`
        INSERT INTO client_inspection_assignments (id, officer_id, client_id, site_id, assigned_date, status, notes)
        VALUES ($1, $2, $3, $4, CURRENT_DATE, 'Active', 'Field Inspection and physical roll-call of deployed guards/housekeepers')
        ON CONFLICT (officer_id, site_id, assigned_date)
        DO UPDATE SET client_id = EXCLUDED.client_id, status = 'Active', updated_at = CURRENT_TIMESTAMP
      `, [ciaId, validOfficerId, clientId, siteId]);
    }

    // Update site sanctioned strength
    if (staff.length > 0) {
      await query('UPDATE sites SET sanctioned_strength = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [staff.length, siteId]);
    }

    let processedCount = 0;
    const insertedStaff = [];

    for (let i = 0; i < staff.length; i++) {
      const row = staff[i];
      const rawCode = (row.employeeCode || row.code || `SS-${Date.now().toString().slice(-4)}${i}`).trim();
      const name = (row.name || row.fullName || row.staffName || `Security Staff ${i + 1}`).trim();
      const phone = (row.phone || row.phoneNumber || row.mobile || '+91 9800000000').trim();
      const designationName = (row.designation || row.role || 'Security Guard').trim();
      const departmentName = (row.department || (designationName.toLowerCase().includes('house') ? 'Housekeeping' : 'Security')).trim();

      // Check if employee exists by code or ID
      const existing = await query('SELECT id FROM employees WHERE employee_code = $1 OR id = $1', [rawCode]);
      let employeeId;

      if (existing.rows.length > 0) {
        employeeId = existing.rows[0].id;
        await query(`
          UPDATE employees
          SET name = $1, phone = $2, deployed_site_id = $3, deployed_client_id = $4, status = 'Active', updated_at = CURRENT_TIMESTAMP
          WHERE id = $5
        `, [name, phone, siteId, clientId, employeeId]);
      } else {
        const candidateId = `EMP_${rawCode.replace(/[^a-zA-Z0-9]/g, '')}_${Date.now().toString().slice(-4)}`;
        const empUpsert = await query(`
          INSERT INTO employees (id, employee_code, name, phone, deployed_site_id, deployed_client_id, status)
          VALUES ($1, $2, $3, $4, $5, $6, 'Active')
          ON CONFLICT (employee_code) DO UPDATE 
          SET deployed_site_id = EXCLUDED.deployed_site_id, deployed_client_id = EXCLUDED.deployed_client_id, updated_at = CURRENT_TIMESTAMP
          RETURNING id
        `, [candidateId, rawCode, name, phone, siteId, clientId]);
        employeeId = empUpsert.rows[0].id;
      }

      // Relieve prior active deployments on other sites for this employee
      await query(`
        UPDATE deployments SET status = 'Relieved', end_date = CURRENT_DATE, updated_at = CURRENT_TIMESTAMP
        WHERE employee_id = $1 AND status = 'Active' AND site_id != $2
      `, [employeeId, siteId]);

      // Upsert into deployments
      const depId = `DEP_${siteId}_${employeeId}`.slice(0, 50);
      await query(`
        INSERT INTO deployments (id, site_id, client_id, employee_id, start_date, status, deployed_by)
        VALUES ($1, $2, $3, $4, CURRENT_DATE, 'Active', 'Ops Excel Import')
        ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, status = 'Active', end_date = NULL, updated_at = CURRENT_TIMESTAMP
      `, [depId, siteId, clientId, employeeId]);

      // Automatically record attendance for today's deployed staff roster
      const attId = `ATT_EXC_${employeeId.replace(/[^a-zA-Z0-9]/g, '')}_${Date.now().toString().slice(-4)}_${i}`.slice(0, 50);
      await query(`
        INSERT INTO attendance (id, employee_id, site_id, client_id, date, punch_in, status, gps_verified, punch_type)
        VALUES ($1, $2, $3, $4, CURRENT_DATE, CURRENT_TIME, 'Present', true, 'Excel Upload')
        ON CONFLICT (employee_id, date) DO UPDATE 
        SET site_id = EXCLUDED.site_id, client_id = EXCLUDED.client_id, status = 'Present', gps_verified = true, punch_type = 'Excel Upload'
      `, [attId, employeeId, siteId, clientId]);

      processedCount++;
      insertedStaff.push({
        id: employeeId,
        employeeCode: rawCode,
        name,
        phone,
        designation: designationName,
        department: departmentName,
        status: 'Active',
      });
    }

    res.json({
      success: true,
      count: processedCount,
      siteId,
      siteName: siteCheck.rows[0]?.name,
      clientId,
      clientName: clientCheck.rows[0]?.name,
      officerId,
      staff: insertedStaff,
      message: `Successfully uploaded ${processedCount} staff members and deployed to ${clientCheck.rows[0]?.name} (${siteCheck.rows[0]?.name}). Assigned to field officer.`,
    });
  } catch (err) {
    console.error('Error in /bulk-excel:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /assign-officer: Assign Field Officer to a Client (1 Field Officer per client; 1 officer can handle multiple clients)
router.post('/assign-officer', async (req, res) => {
  try {
    const { officerId, clientId, siteId, shift, notes } = req.body;
    if (!officerId || !clientId || !siteId) {
      return res.status(400).json({ error: 'officerId, clientId, and siteId are required' });
    }

    // Resolve officer
    const officerRes = await query('SELECT id, name, employee_code FROM employees WHERE id = $1 OR employee_code = $1', [officerId]);
    if (officerRes.rows.length === 0) {
      return res.status(404).json({ error: `Field Officer ${officerId} not found` });
    }
    const validOfficerId = officerRes.rows[0].id;
    const officerName = officerRes.rows[0].name || 'Field Officer';

    // Cancel any previous Field Officer assignments for this client so only 1 officer handles this client
    await query(`
      UPDATE client_inspection_assignments
      SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP
      WHERE client_id = $1 AND officer_id != $2 AND status != 'Cancelled'
    `, [clientId, validOfficerId]);

    // Set this single Field Officer as supervisor across all sites of this client
    await query('UPDATE sites SET supervisor_id = $1, updated_at = CURRENT_TIMESTAMP WHERE client_id = $2', [validOfficerId, clientId]);

    const ciaId = `CIA_${siteId}_${validOfficerId}`.slice(0, 50);
    await query(`
      INSERT INTO client_inspection_assignments (id, officer_id, client_id, site_id, assigned_date, shift, notes, status)
      VALUES ($1, $2, $3, $4, CURRENT_DATE, $5, $6, 'Active')
      ON CONFLICT (officer_id, site_id, assigned_date) 
      DO UPDATE SET client_id = EXCLUDED.client_id, notes = EXCLUDED.notes, shift = EXCLUDED.shift, status = 'Active', updated_at = CURRENT_TIMESTAMP
    `, [ciaId, validOfficerId, clientId, siteId, shift || 'Day Shift (06:00 - 14:00)', notes || 'Field inspection & roll call']);

    try {
      await createAppNotification({
        title: 'New Client Site Inspection Assigned',
        message: `You are assigned to conduct daily staff roll-call and site inspection (${shift || 'Day Shift'}).`,
        type: 'info',
        targetRole: 'Supervisor',
        recipientType: 'employee',
        recipientId: validOfficerId,
        category: 'task_reminder',
        referenceId: ciaId,
        actionTab: 'duties',
      });
    } catch (ntfErr) {}

    res.json({
      success: true,
      message: `Assigned ${officerName} as the sole Field Officer for this client.`,
      officerId: validOfficerId,
      officerName,
      siteId,
      clientId,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /photo-evidence: Fetch staff photo evidence & roll-call muster proofs uploaded by field officers
router.get('/photo-evidence', async (req, res) => {
  try {
    const { clientId, siteId, officerId, date, search, photoStatus } = req.query;
    const onlyApproved = false;
    const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.get('host')}`;
    let sql = `
      SELECT sma.id, sma.officer_id, sma.site_id, sma.date, sma.shift,
             sma.total_sanctioned, sma.total_present, sma.total_absent,
             CASE WHEN length(sma.muster_photo_url) > 10000 THEN ('/api/deployments/photo-evidence/' || sma.id || '/image') ELSE sma.muster_photo_url END AS muster_photo_url,
             sma.latitude, sma.longitude, sma.is_geofence_verified, sma.distance_meters, sma.notes, sma.staff_records, sma.created_at,
             COALESCE(sma.photo_approval_status, 'Pending') AS photo_approval_status,
             sma.photo_approved_by, sma.photo_approved_at, sma.photo_rejection_reason,
             s.name as site_name, s.address as site_address,
             COALESCE(sma.client_id, s.client_id, c.id) as client_id,
             COALESCE(c.name, 'Corporate Client') as client_name,
             e.name as officer_name, e.employee_code as officer_code, e.photo as officer_photo, e.phone as officer_phone
      FROM site_muster_audits sma
      JOIN sites s ON sma.site_id = s.id
      LEFT JOIN clients c ON (s.client_id = c.id OR sma.client_id = c.id)
      JOIN employees e ON sma.officer_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (clientId && clientId !== 'All' && clientId !== 'all') {
      params.push(clientId);
      sql += ` AND (sma.client_id = $${params.length} OR s.client_id = $${params.length} OR c.name ILIKE $${params.length})`;
    }
    if (siteId && siteId !== 'All' && siteId !== 'all') {
      params.push(siteId);
      sql += ` AND sma.site_id = $${params.length}`;
    }
    if (officerId && officerId !== 'All' && officerId !== 'all') {
      params.push(officerId);
      sql += ` AND (sma.officer_id = $${params.length} OR e.employee_code ILIKE $${params.length})`;
    }
    if (date && date !== 'all' && date !== 'ALL') {
      if (date === 'today') {
        sql += ` AND sma.date = CURRENT_DATE`;
      } else {
        params.push(date);
        sql += ` AND sma.date = $${params.length}`;
      }
    }
    if (photoStatus && photoStatus !== 'All') {
      params.push(photoStatus);
      sql += ` AND COALESCE(sma.photo_approval_status, 'Pending') = $${params.length}`;
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      sql += ` AND (c.name ILIKE $${params.length} OR s.name ILIKE $${params.length} OR e.name ILIKE $${params.length} OR e.employee_code ILIKE $${params.length} OR sma.notes ILIKE $${params.length})`;
    }

    sql += ' ORDER BY sma.created_at DESC, sma.date DESC LIMIT 200';

    const { rows } = await query(sql, params);
    res.json(rows.map(r => ({
      id: r.id,
      officerId: r.officer_id,
      officerName: r.officer_name,
      officerCode: r.officer_code,
      officerPhone: r.officer_phone,
      officerPhoto: r.officer_photo,
      siteId: r.site_id,
      siteName: r.site_name,
      siteAddress: r.site_address,
      clientId: r.client_id,
      clientName: r.client_name,
      date: toDateStr(r.date),
      shift: r.shift,
      totalSanctioned: r.total_sanctioned,
      totalPresent: r.total_present,
      totalAbsent: r.total_absent,
      photoUrl: (onlyApproved && (r.photo_approval_status || 'Pending') !== 'Approved')
        ? null
        : (typeof r.muster_photo_url === 'string' && r.muster_photo_url.startsWith('/api/')
          ? `${origin}${r.muster_photo_url}`
          : r.muster_photo_url),
      photoApprovalStatus: r.photo_approval_status || 'Pending',
      photoApprovedBy: r.photo_approved_by || null,
      photoApprovedAt: r.photo_approved_at || null,
      photoRejectionReason: r.photo_rejection_reason || null,
      latitude: r.latitude,
      longitude: r.longitude,
      isGeofenceVerified: r.is_geofence_verified,
      distanceMeters: r.distance_meters,
      notes: r.notes,
      staffRecords: r.staff_records,
      createdAt: r.created_at,
    })));
  } catch (err) {
    console.error('Error fetching deployment photo evidence:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /photo-evidence/:id/image: Stream individual photo evidence cleanly on demand
router.get('/photo-evidence/:id/image', async (req, res) => {
  try {
    const onlyApproved = false;
    const { rows } = await query("SELECT muster_photo_url, COALESCE(photo_approval_status, 'Pending') AS photo_approval_status FROM site_muster_audits WHERE id = $1 LIMIT 1", [req.params.id]);
    if (rows.length === 0 || !rows[0].muster_photo_url) {
      return res.status(404).json({ error: 'Photo not found' });
    }
    if (onlyApproved && rows[0].photo_approval_status !== 'Approved') {
      return res.status(403).json({ error: 'Photo awaiting Ops Admin approval' });
    }
    const raw = rows[0].muster_photo_url;
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(raw);
    if (match) {
      res.set('Content-Type', match[1]);
      res.set('Cache-Control', 'public, max-age=86400');
      return res.send(Buffer.from(match[2], 'base64'));
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return res.redirect(raw);
    }
    return res.json({ photoUrl: raw });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /photo-evidence: Log new staff photo evidence for a deployment / site inspection
router.post('/photo-evidence', async (req, res) => {
  try {
    const { siteId, clientId, officerId, photoUrl, shift, notes, totalPresent, totalAbsent, totalSanctioned, staffRecords, date, isGeofenceVerified, latitude, longitude } = req.body;
    if (!siteId || !photoUrl) {
      return res.status(400).json({ error: 'siteId and photoUrl are required' });
    }

    // Resolve site & client
    const siteRes = await query('SELECT id, name, client_id, supervisor_id FROM sites WHERE id = $1', [siteId]);
    if (siteRes.rows.length === 0) {
      return res.status(404).json({ error: 'Site not found' });
    }
    const site = siteRes.rows[0];
    const resolvedClientId = clientId || site.client_id;

    // Resolve officer
    let validOfficerId = officerId || site.supervisor_id;
    if (!validOfficerId) {
      const fallbackOfficer = await query("SELECT id FROM employees WHERE designation_id IN (SELECT id FROM designations WHERE name ILIKE '%officer%' OR name ILIKE '%supervisor%') LIMIT 1");
      validOfficerId = fallbackOfficer.rows[0]?.id || 'EMP39266581';
    } else {
      const offCheck = await query('SELECT id FROM employees WHERE id = $1 OR employee_code = $1', [validOfficerId]);
      if (offCheck.rows.length > 0) validOfficerId = offCheck.rows[0].id;
    }

    const auditId = `MUSTER_${Date.now().toString().slice(-6)}`;
    const auditDate = date || new Date().toISOString().split('T')[0];
    const { rows } = await query(`
      INSERT INTO site_muster_audits (
        id, officer_id, site_id, client_id, date, shift, total_sanctioned, total_present, total_absent,
        muster_photo_url, latitude, longitude, is_geofence_verified, distance_meters, notes, staff_records, photo_approval_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'Approved')
      RETURNING *
    `, [
      auditId,
      validOfficerId,
      siteId,
      resolvedClientId,
      auditDate,
      shift || 'Day Shift (06:00 - 14:00)',
      totalSanctioned || (staffRecords ? staffRecords.length : 1),
      totalPresent !== undefined ? totalPresent : (staffRecords ? staffRecords.filter(s => s.status !== 'Absent').length : 1),
      totalAbsent !== undefined ? totalAbsent : (staffRecords ? staffRecords.filter(s => s.status === 'Absent').length : 0),
      photoUrl,
      latitude || null,
      longitude || null,
      isGeofenceVerified !== undefined ? isGeofenceVerified : true,
      12,
      notes || 'Turnout verification and staff roll-call photo proof',
      JSON.stringify(staffRecords || []),
    ]);

    res.status(201).json({
      success: true,
      id: auditId,
      message: 'Staff photo evidence logged successfully',
      audit: rows[0],
    });
  } catch (err) {
    console.error('Error in /deployments/photo-evidence:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /photo-evidence/:id/approval: Ops Admin approve/reject Field Officer photo proof (cascades to muster attendance)
router.patch('/photo-evidence/:id/approval', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, approvedBy, rejectionReason } = req.body || {};
    const validStatuses = ['Approved', 'Rejected', 'Pending'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'status must be Approved, Rejected, or Pending' });
    }
    const approver = status === 'Pending' ? null : (approvedBy || 'Ops Admin');
    const approvedAt = status === 'Pending' ? null : new Date().toISOString();
    const rejReason = status === 'Rejected' ? (rejectionReason || null) : null;
    const { rows } = await query(
      `UPDATE site_muster_audits
       SET photo_approval_status = $1::varchar,
           photo_approved_by = $2::varchar,
           photo_approved_at = $3::timestamptz,
           photo_rejection_reason = CASE WHEN $1::text = 'Rejected' THEN COALESCE($4::text, photo_rejection_reason) ELSE NULL END
       WHERE id = $5
       RETURNING id, site_id, client_id, officer_id, photo_approval_status, photo_approved_by, photo_approved_at, photo_rejection_reason`,
      [status, approver, approvedAt, rejReason, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Photo evidence audit not found' });
    }

    // Cascade approval state to attendance rows linked to this muster audit
    await query(
      `UPDATE attendance
       SET photo_approval_status = $1::varchar,
           photo_approved_by = $2::varchar,
           photo_approved_at = $3::timestamptz,
           photo_rejection_reason = CASE WHEN $1::text = 'Rejected' THEN COALESCE($4::text, photo_rejection_reason) ELSE NULL END
       WHERE audit_id = $5`,
      [status, approver, approvedAt, rejReason, id]
    );

    res.json({
      success: true,
      id,
      photoApprovalStatus: rows[0].photo_approval_status,
      photoApprovedBy: rows[0].photo_approved_by,
      photoApprovedAt: rows[0].photo_approved_at,
      photoRejectionReason: rows[0].photo_rejection_reason,
      audit: rows[0],
    });
  } catch (err) {
    console.error('Error approving photo evidence:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;


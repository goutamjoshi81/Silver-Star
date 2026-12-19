import express from 'express';
import { query } from '../db/index.js';
import { toDateStr } from '../utils/date.js';

const router = express.Router();

// Haversine formula to calculate distance in meters between two lat/lng points
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

// GET attendance with date, client, search, and sorting filters
router.get('/', async (req, res) => {
  try {
    const { date, startDate, endDate, employeeId, siteId, clientId, search, sortBy, order, includeDeployed, approvedOnly } = req.query;
    const onlyApproved = approvedOnly === 'true' || approvedOnly === '1';
    let sql = `
      SELECT a.id, a.employee_id, a.site_id, a.client_id, a.date, a.punch_in, a.punch_out,
             a.status, a.gps_verified, a.punch_in_latitude, a.punch_in_longitude, a.punch_type,
             a.accuracy, a.geofence_status, a.marked_by_officer_id, a.audit_id, a.created_at,
             COALESCE(a.photo_approval_status, 'Pending') AS photo_approval_status,
             a.photo_approved_by, a.photo_approved_at, a.photo_rejection_reason,
             CASE WHEN length(a.selfie_url) > 10000 THEN ('/api/attendance/' || a.id || '/photo?type=selfie') ELSE a.selfie_url END AS selfie_url,
             CASE WHEN length(a.muster_photo_url) > 10000 THEN ('/api/attendance/' || a.id || '/photo?type=muster') ELSE a.muster_photo_url END AS muster_photo_url,
             e.name as employee_name, e.employee_code, e.photo as employee_photo,
             d.name as department_name, des.name as designation_name,
             COALESCE(s.name, 'Main Facility / Campus') as site_name, s.latitude as site_lat, s.longitude as site_lng, s.geofence_radius,
             COALESCE(a.client_id, s.client_id, e.deployed_client_id) as resolved_client_id,
             COALESCE(c.name, (SELECT name FROM clients WHERE id = COALESCE(a.client_id, s.client_id, e.deployed_client_id)), 'Corporate Client') as client_name,
             dep.deployed_by,
             e_off.name as marked_by_officer_name, e_off.employee_code as marked_by_officer_code,
             (
               COALESCE(des.name, '') ILIKE '%Field%'
               OR COALESCE(des.name, '') ILIKE '%Officer%'
               OR COALESCE(des.name, '') ILIKE '%Supervisor%'
               OR COALESCE(des.name, '') ILIKE '%Inspector%'
               OR EXISTS (SELECT 1 FROM user_accounts ua WHERE ua.employee_id = e.id AND ua.status = 'Active')
               OR EXISTS (SELECT 1 FROM sites sx WHERE sx.supervisor_id = e.id)
             ) as is_field_officer
      FROM attendance a
      JOIN employees e ON a.employee_id = e.id
      LEFT JOIN departments d ON e.department_id = d.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN sites s ON (a.site_id = s.id OR (a.site_id IS NULL AND e.deployed_site_id = s.id))
      LEFT JOIN clients c ON c.id = COALESCE(a.client_id, s.client_id, e.deployed_client_id)
      LEFT JOIN employees e_off ON a.marked_by_officer_id = e_off.id
      LEFT JOIN LATERAL (
        SELECT deployed_by 
        FROM deployments 
        WHERE employee_id = e.id AND status = 'Active'
          AND (a.client_id IS NULL OR client_id = a.client_id)
        ORDER BY created_at DESC 
        LIMIT 1
      ) dep ON true
      WHERE 1=1
    `;
    const params = [];

    // Date filtering (supports 'all' for full history and 'today' for current date)
    if (date && date !== 'all' && date !== 'ALL') {
      if (date === 'today') {
        sql += ` AND a.date = CURRENT_DATE`;
      } else {
        params.push(date);
        sql += ` AND a.date = $${params.length}`;
      }
    } else if (startDate && endDate) {
      params.push(startDate);
      sql += ` AND a.date >= $${params.length}`;
      params.push(endDate);
      sql += ` AND a.date <= $${params.length}`;
    }

    if (employeeId) {
      params.push(employeeId);
      sql += ` AND (a.employee_id = $${params.length} OR e.employee_code ILIKE $${params.length})`;
    }

    if (siteId && siteId !== 'all') {
      params.push(siteId);
      sql += ` AND a.site_id = $${params.length}`;
    }

    if (clientId && clientId !== 'all') {
      params.push(clientId);
      sql += ` AND (a.client_id = $${params.length} OR s.client_id = $${params.length} OR e.deployed_client_id = $${params.length} OR c.name ILIKE $${params.length})`;
    }

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      sql += ` AND (e.name ILIKE $${params.length} OR e.employee_code ILIKE $${params.length} OR c.name ILIKE $${params.length} OR s.name ILIKE $${params.length})`;
    }

    // Dynamic sorting (e.g. by client name, employee name, punch in time)
    const sortDir = order?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    if (sortBy === 'client' || sortBy === 'client_name' || sortBy === 'client_asc') {
      sql += ` ORDER BY client_name ASC NULLS LAST, e.name ASC`;
    } else if (sortBy === 'client_desc') {
      sql += ` ORDER BY client_name DESC NULLS LAST, e.name ASC`;
    } else if (sortBy === 'employee' || sortBy === 'employee_name' || sortBy === 'name_asc') {
      sql += ` ORDER BY e.name ${sortDir}, a.punch_in DESC NULLS LAST`;
    } else if (sortBy === 'date') {
      sql += ` ORDER BY a.date ${sortDir}, a.punch_in DESC NULLS LAST`;
    } else if (sortBy === 'punchIn' || sortBy === 'time_desc') {
      sql += ` ORDER BY a.punch_in DESC NULLS LAST`;
    } else {
      sql += ' ORDER BY a.date DESC, a.created_at DESC';
    }

    const { rows } = await query(sql, params);

    const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.get('host')}`;

    // Map rows to clean client objects
    let attendanceList = rows.map(r => {
      const isExcelUpload = (r.punch_type === 'Excel Upload' || r.deployed_by === 'Ops Excel Import');
      const resolvePhotoPath = (v) => (typeof v === 'string' && v.startsWith('/api/') ? `${origin}${v}` : v);
      const photoApprovalStatus = r.photo_approval_status || 'Pending';
      const hideUnapproved = onlyApproved && photoApprovalStatus !== 'Approved';
      return {
        id: r.id,
        employeeId: r.employee_id,
        employeeName: r.employee_name,
        employeeCode: r.employee_code,
        employeePhoto: r.employee_photo,
        departmentName: r.department_name,
        designationName: r.designation_name,
        isFieldOfficer: Boolean(r.is_field_officer),
        siteId: r.site_id,
        siteName: r.site_name,
        clientId: r.resolved_client_id,
        clientName: r.client_name,
        date: toDateStr(r.date),
        punchIn: r.punch_in ? r.punch_in.slice(0, 5) : null,
        punchOut: r.punch_out ? r.punch_out.slice(0, 5) : null,
        status: r.status,
        gpsVerified: r.gps_verified,
        punchType: isExcelUpload ? 'Excel Upload' : (r.punch_type || 'Field Officer'),
        geofenceStatus: r.geofence_status || (isExcelUpload ? 'VERIFIED' : 'INSIDE'),
        punchInLatitude: r.punch_in_latitude,
        punchInLongitude: r.punch_in_longitude,
        selfieUrl: hideUnapproved ? null : resolvePhotoPath(r.selfie_url),
        markedByOfficerId: r.marked_by_officer_id || null,
        markedByOfficerName: r.marked_by_officer_name || null,
        markedByOfficerCode: r.marked_by_officer_code || null,
        musterPhotoUrl: hideUnapproved ? null : (resolvePhotoPath(r.muster_photo_url) || null),
        photoApprovalStatus,
        photoApprovedBy: r.photo_approved_by || null,
        photoApprovedAt: r.photo_approved_at || null,
        photoRejectionReason: r.photo_rejection_reason || null,
      };
    });

    // If a specific date is requested (e.g. today) and includeDeployed is not disabled:
    // include active deployed staff who have not yet been marked as 'Absent'
    if (date && date !== 'all' && date !== 'ALL' && includeDeployed !== 'false') {
      const targetDateStr = date === 'today' ? new Date().toISOString().split('T')[0] : date;
      const attendedEmpIds = new Set(attendanceList.map(a => a.employeeId));
      let depSql = `
        SELECT dep.id as deployment_id, dep.site_id, dep.client_id, dep.employee_id, dep.deployed_by,
               e.name as employee_name, e.employee_code, e.photo as employee_photo,
               d.name as department_name, des.name as designation_name,
               COALESCE(s.name, 'Main Facility / Campus') as site_name,
               COALESCE(c.name, 'Corporate Client') as client_name,
               s.supervisor_id, sup.name as supervisor_name, sup.employee_code as supervisor_code,
               (
                 COALESCE(des.name, '') ILIKE '%Field%'
                 OR COALESCE(des.name, '') ILIKE '%Officer%'
                 OR COALESCE(des.name, '') ILIKE '%Supervisor%'
                 OR COALESCE(des.name, '') ILIKE '%Inspector%'
                 OR EXISTS (SELECT 1 FROM user_accounts ua WHERE ua.employee_id = e.id AND ua.status = 'Active')
                 OR EXISTS (SELECT 1 FROM sites sx WHERE sx.supervisor_id = e.id)
               ) as is_field_officer
        FROM deployments dep
        JOIN employees e ON dep.employee_id = e.id
        LEFT JOIN departments d ON e.department_id = d.id
        LEFT JOIN designations des ON e.designation_id = des.id
        LEFT JOIN sites s ON dep.site_id = s.id
        LEFT JOIN clients c ON dep.client_id = c.id
        LEFT JOIN employees sup ON s.supervisor_id = sup.id
        WHERE dep.status = 'Active'
      `;
      const depParams = [];
      if (clientId && clientId !== 'all') {
        depParams.push(clientId);
        depSql += ` AND (dep.client_id = $${depParams.length} OR c.name ILIKE $${depParams.length})`;
      }
      if (siteId && siteId !== 'all') {
        depParams.push(siteId);
        depSql += ` AND dep.site_id = $${depParams.length}`;
      }
      if (search && search.trim()) {
        depParams.push(`%${search.trim()}%`);
        depSql += ` AND (e.name ILIKE $${depParams.length} OR e.employee_code ILIKE $${depParams.length} OR c.name ILIKE $${depParams.length} OR s.name ILIKE $${depParams.length})`;
      }

      const depResult = await query(depSql, depParams);
      for (const dep of depResult.rows) {
        if (!attendedEmpIds.has(dep.employee_id)) {
          attendedEmpIds.add(dep.employee_id);
          const isExcel = dep.deployed_by === 'Ops Excel Import';
          attendanceList.push({
            id: `ABS_${dep.employee_id}_${targetDateStr}`,
            employeeId: dep.employee_id,
            employeeName: dep.employee_name,
            employeeCode: dep.employee_code,
            employeePhoto: dep.employee_photo,
            departmentName: dep.department_name,
            designationName: dep.designation_name,
            isFieldOfficer: Boolean(dep.is_field_officer),
            siteId: dep.site_id,
            siteName: dep.site_name,
            clientId: dep.client_id,
            clientName: dep.client_name,
            date: targetDateStr,
            punchIn: null,
            punchOut: null,
            status: 'Absent',
            gpsVerified: false,
            punchType: isExcel ? 'Excel Upload' : 'Scheduled Roster',
            geofenceStatus: 'NOT PUNCHED',
            punchInLatitude: null,
            punchInLongitude: null,
            selfieUrl: null,
            markedByOfficerId: dep.supervisor_id || null,
            markedByOfficerName: dep.supervisor_name || null,
            markedByOfficerCode: dep.supervisor_code || null,
            musterPhotoUrl: null,
          });
        }
      }

      // Also include active Field Officers who have not punched in yet (unless filtered to specific client without assignment)
      let foSql = `
        SELECT DISTINCT ON (e.id) e.id as employee_id, e.name as employee_name, e.employee_code, e.photo as employee_photo,
               d.name as department_name, COALESCE(des.name, 'Field Officer') as designation_name,
               s.id as site_id, COALESCE(s.name, 'Multi-Site Patrol') as site_name,
               c.id as client_id, COALESCE(c.name, 'Silver Star Operations') as client_name
        FROM employees e
        LEFT JOIN departments d ON e.department_id = d.id
        LEFT JOIN designations des ON e.designation_id = des.id
        LEFT JOIN sites s ON s.supervisor_id = e.id
        LEFT JOIN clients c ON s.client_id = c.id
        WHERE e.status = 'Active'
          AND (
            COALESCE(des.name, '') ILIKE '%Field%'
            OR COALESCE(des.name, '') ILIKE '%Officer%'
            OR COALESCE(des.name, '') ILIKE '%Supervisor%'
            OR COALESCE(des.name, '') ILIKE '%Inspector%'
            OR EXISTS (SELECT 1 FROM user_accounts ua WHERE ua.employee_id = e.id AND ua.status = 'Active')
            OR EXISTS (SELECT 1 FROM sites sx WHERE sx.supervisor_id = e.id)
          )
      `;
      const foParams = [];
      if (clientId && clientId !== 'all') {
        foParams.push(clientId);
        foSql += ` AND (s.client_id = $${foParams.length} OR c.name ILIKE $${foParams.length})`;
      }
      if (search && search.trim()) {
        foParams.push(`%${search.trim()}%`);
        foSql += ` AND (e.name ILIKE $${foParams.length} OR e.employee_code ILIKE $${foParams.length} OR c.name ILIKE $${foParams.length})`;
      }
      foSql += ` ORDER BY e.id, s.name ASC`;
      const foRes = await query(foSql, foParams);
      for (const fo of foRes.rows) {
        if (!attendedEmpIds.has(fo.employee_id)) {
          attendedEmpIds.add(fo.employee_id);
          attendanceList.push({
            id: `ABS_FO_${fo.employee_id}_${targetDateStr}`,
            employeeId: fo.employee_id,
            employeeName: fo.employee_name,
            employeeCode: fo.employee_code,
            employeePhoto: fo.employee_photo,
            departmentName: fo.department_name,
            designationName: fo.designation_name,
            isFieldOfficer: true,
            siteId: fo.site_id || null,
            siteName: fo.site_name,
            clientId: fo.client_id || null,
            clientName: fo.client_name,
            date: targetDateStr,
            punchIn: null,
            punchOut: null,
            status: 'Absent',
            gpsVerified: false,
            punchType: 'Field Officer',
            geofenceStatus: 'NOT CHECKED IN',
            punchInLatitude: null,
            punchInLongitude: null,
            selfieUrl: null,
            markedByOfficerId: null,
            markedByOfficerName: null,
            markedByOfficerCode: null,
            musterPhotoUrl: null,
          });
        }
      }

      // Re-sort if sorted by client
      if (sortBy === 'client' || sortBy === 'client_name' || sortBy === 'client_asc') {
        attendanceList.sort((a, b) => (a.clientName || '').localeCompare(b.clientName || '') || (a.employeeName || '').localeCompare(b.employeeName || ''));
      } else if (sortBy === 'client_desc') {
        attendanceList.sort((a, b) => (b.clientName || '').localeCompare(a.clientName || '') || (a.employeeName || '').localeCompare(b.employeeName || ''));
      }
    }

    res.json(attendanceList);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET today's attendance status for single employee
router.get('/today/:id', async (req, res) => {
  try {
    const rawId = req.params.id;
    const today = new Date().toISOString().split('T')[0];

    // Resolve employee id
    const empRes = await query(
      'SELECT id, name, employee_code, deployed_site_id FROM employees WHERE id = $1 OR employee_code ILIKE $1',
      [rawId]
    );

    if (empRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const emp = empRes.rows[0];
    const { rows } = await query(
      `SELECT a.*, s.name as site_name, s.latitude as site_lat, s.longitude as site_lng, s.geofence_radius
       FROM attendance a
       LEFT JOIN sites s ON a.site_id = s.id
       WHERE a.employee_id = $1 AND a.date = $2`,
      [emp.id, today]
    );

    if (rows.length === 0) {
      return res.json({
        hasPunchedIn: false,
        hasPunchedOut: false,
        punchIn: null,
        punchOut: null,
        date: today,
        record: null,
      });
    }

    const rec = rows[0];
    res.json({
      hasPunchedIn: !!rec.punch_in,
      hasPunchedOut: !!rec.punch_out,
      punchIn: rec.punch_in ? rec.punch_in.slice(0, 5) : null,
      punchOut: rec.punch_out ? rec.punch_out.slice(0, 5) : null,
      date: today,
      status: rec.status,
      gpsVerified: rec.gps_verified,
      siteName: rec.site_name,
      record: rec,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Punch In / Punch Out with GPS Geofencing verification
router.post('/punch', async (req, res) => {
  try {
    const { employeeId, employeeCode, siteId, latitude, longitude, punchType, accuracy, selfieUrl } = req.body;
    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toTimeString().split(' ')[0]; // "HH:MM:SS"

    // 1. Resolve employee id
    let targetEmpId = employeeId;
    if (!targetEmpId && employeeCode) {
      const empRes = await query('SELECT id FROM employees WHERE employee_code ILIKE $1', [employeeCode]);
      if (empRes.rows.length > 0) targetEmpId = empRes.rows[0].id;
    } else if (targetEmpId) {
      const empRes = await query('SELECT id FROM employees WHERE id = $1 OR employee_code ILIKE $1', [targetEmpId]);
      if (empRes.rows.length > 0) targetEmpId = empRes.rows[0].id;
    }

    if (!targetEmpId) {
      return res.status(400).json({ error: 'Valid employeeId or employeeCode is required for punch event' });
    }

    // 2. Resolve target site
    let targetSiteId = siteId;
    if (!targetSiteId) {
      const empSiteRes = await query('SELECT deployed_site_id FROM employees WHERE id = $1', [targetEmpId]);
      if (empSiteRes.rows.length > 0) targetSiteId = empSiteRes.rows[0].deployed_site_id;
    }

    // 3. Calculate distance and verify geofence
    let gpsVerified = false;
    let distanceMeters = null;
    let siteName = 'Client Assigned Site';
    let geofenceRadius = 150;

    if (targetSiteId && latitude && longitude) {
      const siteRes = await query('SELECT id, name, latitude, longitude, geofence_radius FROM sites WHERE id = $1', [targetSiteId]);
      if (siteRes.rows.length > 0) {
        const site = siteRes.rows[0];
        siteName = site.name;
        geofenceRadius = site.geofence_radius || 150;
        distanceMeters = Math.round(calculateDistanceMeters(Number(latitude), Number(longitude), Number(site.latitude), Number(site.longitude)));
        gpsVerified = distanceMeters <= geofenceRadius;
      }
    } else {
      // If no GPS hardware or manual simulation
      gpsVerified = true;
    }

    const geofenceStatus = gpsVerified ? 'INSIDE' : 'OUTSIDE';
    const actionType = punchType || 'IN';

    // 4. Check if attendance record exists for today
    const existRes = await query(
      'SELECT * FROM attendance WHERE employee_id = $1 AND date = $2',
      [targetEmpId, today]
    );

    let result;
    if (existRes.rows.length === 0) {
      // First Punch In of the day
      const id = `ATT${Date.now().toString().slice(-6)}`;
      const { rows } = await query(
        `INSERT INTO attendance (id, employee_id, site_id, date, punch_in, status, gps_verified, punch_type, accuracy, geofence_status, punch_in_latitude, punch_in_longitude, selfie_url, photo_approval_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'Pending')
         RETURNING *`,
        [
          id,
          targetEmpId,
          targetSiteId || null,
          today,
          nowTime,
          'Present',
          gpsVerified,
          'IN',
          accuracy || null,
          geofenceStatus,
          latitude || null,
          longitude || null,
          selfieUrl || null,
        ]
      );
      result = rows[0];
    } else {
      // Subsequent punch: If already punched in and punchType is OUT, update punch_out
      const existing = existRes.rows[0];
      if (actionType === 'OUT' || (existing.punch_in && !existing.punch_out)) {
        const { rows } = await query(
          `UPDATE attendance SET 
            punch_out = $1, 
            site_id = COALESCE($2, site_id),
            gps_verified = (gps_verified AND $3),
            punch_type = 'OUT',
            geofence_status = $4
           WHERE employee_id = $5 AND date = $6
           RETURNING *`,
          [nowTime, targetSiteId || null, gpsVerified, geofenceStatus, targetEmpId, today]
        );
        result = rows[0];
      } else {
        // Re-punch in
        const { rows } = await query(
          `UPDATE attendance SET 
            punch_in = $1, 
            site_id = COALESCE($2, site_id),
            gps_verified = $3,
            punch_type = 'IN',
            geofence_status = $4,
            punch_in_latitude = $5,
            punch_in_longitude = $6,
            selfie_url = COALESCE($9::text, selfie_url),
            photo_approval_status = CASE WHEN $9::text IS NOT NULL THEN 'Pending' ELSE photo_approval_status END,
            photo_approved_by = CASE WHEN $9::text IS NOT NULL THEN NULL ELSE photo_approved_by END,
            photo_approved_at = CASE WHEN $9::text IS NOT NULL THEN NULL ELSE photo_approved_at END,
            photo_rejection_reason = CASE WHEN $9::text IS NOT NULL THEN NULL ELSE photo_rejection_reason END
           WHERE employee_id = $7 AND date = $8
           RETURNING *`,
          [nowTime, targetSiteId || null, gpsVerified, geofenceStatus, latitude || null, longitude || null, targetEmpId, today, selfieUrl || null]
        );
        result = rows[0];
      }
    }

    res.json({
      success: true,
      action: actionType,
      time: nowTime.slice(0, 5),
      gpsVerified,
      distanceMeters,
      geofenceRadius,
      siteName,
      record: result,
    });
  } catch (err) {
    console.error('Punch endpoint error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST Field Officer Site Roll-Call / Muster Audit
router.post('/field-muster', async (req, res) => {
  try {
    const {
      officerId,
      siteId,
      shift,
      latitude,
      longitude,
      musterPhotoUrl,
      staffStatuses,
      notes
    } = req.body;

    if (!officerId || !siteId) {
      return res.status(400).json({ error: 'officerId and siteId are required for muster audit' });
    }

    const today = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toTimeString().split(' ')[0];

    // Resolve officer ID cleanly
    const offRes = await query('SELECT id FROM employees WHERE id = $1 OR employee_code = $1', [officerId]);
    const resolvedOfficerId = offRes.rows.length > 0 ? offRes.rows[0].id : officerId;

    // 1. Verify Geofence distance & resolve client_id
    let isGeofenceVerified = false;
    let distanceMeters = null;
    let siteName = 'Client Site';
    let resolvedClientId = null;
    let geofenceRadius = 150;

    if (siteId) {
      const siteRes = await query('SELECT id, name, client_id, latitude, longitude, geofence_radius FROM sites WHERE id = $1', [siteId]);
      if (siteRes.rows.length > 0) {
        const site = siteRes.rows[0];
        siteName = site.name;
        resolvedClientId = site.client_id || null;
        geofenceRadius = site.geofence_radius || 150;
        if (latitude && longitude) {
          distanceMeters = Math.round(calculateDistanceMeters(Number(latitude), Number(longitude), Number(site.latitude), Number(site.longitude)));
          isGeofenceVerified = distanceMeters <= geofenceRadius;
        } else {
          isGeofenceVerified = true;
        }
      }
    } else {
      isGeofenceVerified = true;
    }

    // 2. Compute headcounts
    const staffList = Array.isArray(staffStatuses) ? staffStatuses : [];
    const totalSanctioned = staffList.length;
    const totalPresent = staffList.filter(s => s.status === 'Present' || s.status === 'Late' || s.status === 'Reliever').length;
    const totalAbsent = staffList.filter(s => s.status === 'Absent').length;

    // 3. Create site_muster_audits record
    const auditId = `MUSTER_${Date.now().toString().slice(-6)}`;
    const { rows: auditRows } = await query(
      `INSERT INTO site_muster_audits (
        id, officer_id, site_id, client_id, date, shift, total_sanctioned, total_present, total_absent,
        muster_photo_url, latitude, longitude, is_geofence_verified, distance_meters, notes, staff_records, photo_approval_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'Pending')
      RETURNING *`,
      [
        auditId,
        resolvedOfficerId,
        siteId,
        resolvedClientId,
        today,
        shift || 'Day Shift',
        totalSanctioned,
        totalPresent,
        totalAbsent,
        musterPhotoUrl || '/silverstar-icon-512.png',
        latitude || null,
        longitude || null,
        isGeofenceVerified,
        distanceMeters,
        notes || '',
        JSON.stringify(staffList),
      ]
    );

    // 4. Upsert individual attendance records for deployed guards / staff
    for (const member of staffList) {
      if (!member.employeeId) continue;
      const memberStatus = member.status || 'Present';
      const attId = `ATT${Date.now().toString().slice(-6)}_${member.employeeId.slice(-4)}`;
      await query(
        `INSERT INTO attendance (
          id, employee_id, site_id, client_id, date, punch_in, status, gps_verified, punch_type,
          geofence_status, punch_in_latitude, punch_in_longitude, selfie_url,
          marked_by_officer_id, audit_id, muster_photo_url, photo_approval_status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Field Officer Muster', $9, $10, $11, $12, $13, $14, $15, 'Pending')
        ON CONFLICT (employee_id, date) DO UPDATE SET
          site_id = EXCLUDED.site_id,
          client_id = COALESCE(EXCLUDED.client_id, attendance.client_id),
          status = EXCLUDED.status,
          punch_in = COALESCE(EXCLUDED.punch_in, attendance.punch_in),
          gps_verified = EXCLUDED.gps_verified,
          punch_type = 'Field Officer Muster',
          marked_by_officer_id = EXCLUDED.marked_by_officer_id,
          audit_id = EXCLUDED.audit_id,
          muster_photo_url = EXCLUDED.muster_photo_url,
          photo_approval_status = 'Pending',
          photo_approved_by = NULL,
          photo_approved_at = NULL,
          photo_rejection_reason = NULL`,
        [
          attId,
          member.employeeId,
          siteId,
          resolvedClientId,
          today,
          memberStatus === 'Absent' ? null : nowTime,
          memberStatus,
          isGeofenceVerified,
          isGeofenceVerified ? 'INSIDE' : 'OUTSIDE',
          latitude || null,
          longitude || null,
          musterPhotoUrl || null,
          resolvedOfficerId,
          auditId,
          musterPhotoUrl || null,
        ]
      );
    }

    // 5. Log Field Officer's own daily check-in attendance automatically if not already recorded today
    const offAttId = `ATT_FO_${Date.now().toString().slice(-6)}_${resolvedOfficerId.slice(-4)}`.slice(0, 50);
    await query(
      `INSERT INTO attendance (
        id, employee_id, site_id, client_id, date, punch_in, status, gps_verified, punch_type,
        geofence_status, punch_in_latitude, punch_in_longitude, selfie_url, audit_id, muster_photo_url, photo_approval_status
      ) VALUES ($1, $2, $3, $4, $5, $6, 'Present', $7, 'Field Officer Check-In', $8, $9, $10, $11, $12, $13, 'Pending')
      ON CONFLICT (employee_id, date) DO UPDATE SET
        status = 'Present',
        punch_in = COALESCE(attendance.punch_in, EXCLUDED.punch_in),
        gps_verified = attendance.gps_verified OR EXCLUDED.gps_verified,
        selfie_url = COALESCE(EXCLUDED.selfie_url, attendance.selfie_url),
        audit_id = EXCLUDED.audit_id,
        muster_photo_url = EXCLUDED.muster_photo_url,
        photo_approval_status = 'Pending',
        photo_approved_by = NULL,
        photo_approved_at = NULL,
        photo_rejection_reason = NULL`,
      [
        offAttId,
        resolvedOfficerId,
        siteId,
        resolvedClientId,
        today,
        nowTime,
        isGeofenceVerified,
        isGeofenceVerified ? 'INSIDE' : 'OUTSIDE',
        latitude || null,
        longitude || null,
        musterPhotoUrl || null,
        auditId,
        musterPhotoUrl || null,
      ]
    );

    res.status(201).json({
      success: true,
      auditId,
      siteName,
      date: today,
      time: nowTime.slice(0, 5),
      totalSanctioned,
      totalPresent,
      totalAbsent,
      isGeofenceVerified,
      distanceMeters,
      audit: auditRows[0],
    });
  } catch (err) {
    console.error('Field muster audit error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET all Field Officer Site Muster Audits
router.get('/field-muster', async (req, res) => {
  try {
    const { siteId, date, officerId, photoStatus, approvedOnly } = req.query;
    const onlyApproved = approvedOnly === 'true' || approvedOnly === '1';
    const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.get('host')}`;
    let sql = `
      SELECT sma.id, sma.officer_id, sma.site_id, sma.client_id, sma.date, sma.shift,
             sma.total_sanctioned, sma.total_present, sma.total_absent,
             CASE WHEN length(sma.muster_photo_url) > 10000 THEN ('/api/attendance/field-muster/' || sma.id || '/photo') ELSE sma.muster_photo_url END AS muster_photo_url,
             sma.latitude, sma.longitude, sma.is_geofence_verified, sma.distance_meters, sma.notes, sma.staff_records, sma.created_at,
             COALESCE(sma.photo_approval_status, 'Pending') AS photo_approval_status,
             sma.photo_approved_by, sma.photo_approved_at, sma.photo_rejection_reason,
             s.name as site_name, c.name as client_name, e.name as officer_name, e.employee_code as officer_code
      FROM site_muster_audits sma
      JOIN sites s ON sma.site_id = s.id
      LEFT JOIN clients c ON s.client_id = c.id
      JOIN employees e ON sma.officer_id = e.id
      WHERE 1=1
    `;
    const params = [];
    if (siteId) {
      params.push(siteId);
      sql += ` AND sma.site_id = $${params.length}`;
    }
    if (date) {
      params.push(date);
      sql += ` AND sma.date = $${params.length}`;
    }
    if (officerId) {
      params.push(officerId);
      sql += ` AND sma.officer_id = $${params.length}`;
    }
    if (photoStatus && photoStatus !== 'All') {
      params.push(photoStatus);
      sql += ` AND COALESCE(sma.photo_approval_status, 'Pending') = $${params.length}`;
    }
    sql += ' ORDER BY sma.created_at DESC LIMIT 100';

    const { rows } = await query(sql, params);
    res.json(rows.map(r => {
      const approvalStatus = r.photo_approval_status || 'Pending';
      const resolvedUrl = typeof r.muster_photo_url === 'string' && r.muster_photo_url.startsWith('/api/')
        ? `${origin}${r.muster_photo_url}`
        : r.muster_photo_url;
      return {
        id: r.id,
        officerId: r.officer_id,
        officerName: r.officer_name,
        officerCode: r.officer_code,
        siteId: r.site_id,
        siteName: r.site_name,
        clientName: r.client_name,
        date: toDateStr(r.date),
        shift: r.shift,
        totalSanctioned: r.total_sanctioned,
        totalPresent: r.total_present,
        totalAbsent: r.total_absent,
        musterPhotoUrl: (onlyApproved && approvalStatus !== 'Approved') ? null : resolvedUrl,
        photoApprovalStatus: approvalStatus,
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
      };
    }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /field-muster/:id/photo-approval: Ops Admin approve/reject Field Officer muster photo
router.patch('/field-muster/:id/photo-approval', async (req, res) => {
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
       RETURNING id, officer_id, site_id, client_id, photo_approval_status, photo_approved_by, photo_approved_at, photo_rejection_reason`,
      [status, approver, approvedAt, rejReason, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Muster audit not found' });
    }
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
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET individual site muster audit photo cleanly on demand
router.get('/field-muster/:id/photo', async (req, res) => {
  try {
    const onlyApproved = req.query.approvedOnly === 'true' || req.query.approvedOnly === '1';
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

// GET /officer-duties/:officerId: Returns ONLY the assigned client sites & night patrols for this specific officer
router.get('/officer-duties/:officerId', async (req, res) => {
  try {
    const { officerId } = req.params;

    // Resolve target employee
    let targetId = officerId;
    let officerName = 'Field Officer';
    let officerCode = 'SS-10001';

    const empRes = await query(
      'SELECT id, name, employee_code FROM employees WHERE id = $1 OR employee_code = $1',
      [officerId]
    );

    if (empRes.rows.length > 0) {
      targetId = empRes.rows[0].id;
      officerName = empRes.rows[0].name;
      officerCode = empRes.rows[0].employee_code;
    }

    // 1. Fetch Assigned Client Sites (strictly 1 Field Officer per client; excludes cancelled assignments)
    const sitesSql = `
      SELECT DISTINCT ON (s.id) s.*,
             c.name as client_name, c.contact_person, c.phone as client_phone
      FROM sites s
      JOIN clients c ON s.client_id = c.id
      LEFT JOIN client_inspection_assignments cia
        ON s.id = cia.site_id AND cia.officer_id = $1 AND cia.status != 'Cancelled'
      WHERE s.supervisor_id = $1
         OR (cia.officer_id = $1 AND cia.status != 'Cancelled')
      ORDER BY s.id, s.name ASC
    `;
    const sitesRes = await query(sitesSql, [targetId]);
    sitesRes.rows.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    const assignedClients = [];
    for (const s of sitesRes.rows) {
      // Get all actively deployed staff (guards/housekeepers) for this site (exclude other field officers if needed, no duplicates)
      const staffRes = await query(`
        SELECT e.id as "employeeId", e.employee_code as "employeeCode", e.name, e.photo, e.phone,
               COALESCE(des.name, 'Security Staff') as designation, 
               COALESCE(d.name, 'Operations') as department, 'Present' as status
        FROM employees e
        LEFT JOIN designations des ON e.designation_id = des.id
        LEFT JOIN departments d ON e.department_id = d.id
        WHERE e.status = 'Active'
          AND (
            e.deployed_site_id = $1
            OR EXISTS (
              SELECT 1 FROM deployments dep
              WHERE dep.employee_id = e.id AND dep.site_id = $1 AND dep.status = 'Active'
            )
          )
        ORDER BY des.name ASC, e.name ASC
      `, [s.id]);
      const staffList = staffRes.rows;

      // Check if audit done today (hide unapproved photo URL in mobile app until Ops Admin approves)
      const todayAudit = await query(
        `SELECT id, officer_id, site_id, client_id, date, shift, total_sanctioned, total_present, total_absent,
                latitude, longitude, is_geofence_verified, distance_meters, notes, created_at,
                COALESCE(photo_approval_status, 'Pending') AS photo_approval_status,
                photo_approved_by, photo_approved_at,
                CASE WHEN COALESCE(photo_approval_status, 'Pending') = 'Approved'
                     THEN ('/api/attendance/field-muster/' || id || '/photo')
                     ELSE NULL END AS muster_photo_url
         FROM site_muster_audits WHERE site_id = $1 AND date = CURRENT_DATE ORDER BY created_at DESC LIMIT 1`,
        [s.id]
      );

      assignedClients.push({
        id: s.id,
        siteId: s.id,
        name: s.name,
        siteName: s.name,
        clientId: s.client_id,
        clientName: s.client_name,
        address: s.address,
        latitude: Number(s.latitude),
        longitude: Number(s.longitude),
        geofenceRadius: Number(s.geofence_radius || 150),
        isEmergency: Boolean(s.is_emergency),
        siteType: s.site_type || 'Permanent',
        sanctionedStrength: Number(s.sanctioned_strength || staffList.length),
        deployedStaff: staffList,
        todayAuditCompleted: todayAudit.rows.length > 0,
        todayAudit: todayAudit.rows[0] || null,
      });
    }

    // 2. Fetch Assigned Night Patrols
    const patrolsSql = `
      SELECT pa.*, c.name as client_name, s.name as site_name
      FROM patrol_assignments pa
      LEFT JOIN clients c ON pa.client_id = c.id
      LEFT JOIN sites s ON pa.site_id = s.id
      WHERE (pa.officer_id = $1 OR pa.officer_id = $2) AND pa.status != 'Cancelled'
      ORDER BY pa.created_at DESC
    `;
    const patrolsRes = await query(patrolsSql, [targetId, officerCode]);

    const assignedPatrols = [];
    for (const r of patrolsRes.rows) {
      // Check if patrol was submitted for this assignment today (hide unapproved photo URL in mobile app)
      const checkLog = await query(
        `SELECT id, officer_id, site_id, checkpoint_name, patrol_shift, status, latitude, longitude,
                is_geofence_verified, distance_meters, notes, created_at,
                COALESCE(photo_approval_status, 'Pending') AS photo_approval_status,
                photo_approved_by, photo_approved_at,
                CASE WHEN COALESCE(photo_approval_status, 'Pending') = 'Approved'
                     THEN ('/api/patrols/' || id || '/photo')
                     ELSE NULL END AS photo_url
         FROM patrol_logs 
         WHERE (officer_id = $1 OR officer_id = $2) 
           AND (checkpoint_name ILIKE $3 OR site_id = $4)
           AND DATE(created_at) = CURRENT_DATE 
         LIMIT 1`,
        [targetId, officerCode, `%${r.checkpoint_name}%`, r.site_id]
      );

      assignedPatrols.push({
        id: r.id,
        assignmentId: r.id,
        locationType: r.location_type,
        locationName: r.location_name,
        siteId: r.site_id,
        siteName: r.site_name,
        clientId: r.client_id,
        clientName: r.client_name,
        address: r.address,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
        geofenceRadius: Number(r.geofence_radius || 150),
        checkpointName: r.checkpoint_name,
        shift: r.shift,
        instructions: r.instructions,
        status: checkLog.rows.length > 0 ? 'Completed' : r.status,
        assignedDate: toDateStr(r.assigned_date),
        completedLog: checkLog.rows[0] || null,
      });
    }

    res.json({
      officerId: targetId,
      officerName,
      officerCode,
      assignedClients,
      assignedPatrols,
      totalDutiesCount: assignedClients.length + assignedPatrols.length,
    });
  } catch (err) {
    console.error('Error fetching officer duties:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /:id/photo-approval: Ops Admin approve/reject attendance selfie or muster photo
router.patch('/:id/photo-approval', async (req, res) => {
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
      `UPDATE attendance
       SET photo_approval_status = $1::varchar,
           photo_approved_by = $2::varchar,
           photo_approved_at = $3::timestamptz,
           photo_rejection_reason = CASE WHEN $1::text = 'Rejected' THEN COALESCE($4::text, photo_rejection_reason) ELSE NULL END
       WHERE id = $5
       RETURNING id, employee_id, site_id, audit_id, photo_approval_status, photo_approved_by, photo_approved_at, photo_rejection_reason`,
      [status, approver, approvedAt, rejReason, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }
    res.json({
      success: true,
      id,
      photoApprovalStatus: rows[0].photo_approval_status,
      photoApprovedBy: rows[0].photo_approved_by,
      photoApprovedAt: rows[0].photo_approved_at,
      photoRejectionReason: rows[0].photo_rejection_reason,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET individual attendance selfie/muster photo (keeps list responses small and fast)
router.get('/:id/photo', async (req, res) => {
  try {
    const { id } = req.params;
    const onlyApproved = req.query.approvedOnly === 'true' || req.query.approvedOnly === '1';
    const type = req.query.type === 'muster' ? 'muster_photo_url' : 'selfie_url';
    const { rows } = await query(`SELECT ${type} AS photo_data, COALESCE(photo_approval_status, 'Pending') AS photo_approval_status FROM attendance WHERE id = $1 LIMIT 1`, [id]);
    if (rows.length === 0 || !rows[0].photo_data) {
      return res.status(404).json({ error: 'Photo not found' });
    }
    if (onlyApproved && rows[0].photo_approval_status !== 'Approved') {
      return res.status(403).json({ error: 'Photo awaiting Ops Admin approval' });
    }
    const raw = rows[0].photo_data;
    const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(raw);
    if (match) {
      const buf = Buffer.from(match[2], 'base64');
      res.set('Content-Type', match[1]);
      res.set('Cache-Control', 'public, max-age=86400');
      return res.send(buf);
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return res.redirect(raw);
    }
    return res.json({ photoUrl: raw });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

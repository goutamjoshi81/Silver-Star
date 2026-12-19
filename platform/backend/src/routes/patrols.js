import express from 'express';
import { query } from '../db/index.js';
import { createAppNotification } from '../services/reminderScheduler.js';
import { toDateStr } from '../utils/date.js';

const router = express.Router();

function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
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

// GET all patrol logs with optional filters
router.get('/', async (req, res) => {
  try {
    const { siteId, officerId, date, status, photoStatus } = req.query;
    const onlyApproved = false;
    const origin = `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers['x-forwarded-host'] || req.get('host')}`;
    let sql = `
      SELECT p.id, p.officer_id, p.site_id, p.checkpoint_name, p.patrol_shift, p.status,
             p.latitude, p.longitude, p.is_geofence_verified, p.distance_meters, p.notes, p.created_at,
             COALESCE(p.photo_approval_status, 'Pending') AS photo_approval_status,
             p.photo_approved_by, p.photo_approved_at, p.photo_rejection_reason,
             CASE WHEN length(p.photo_url) > 10000 THEN ('/api/patrols/' || p.id || '/photo') ELSE p.photo_url END AS photo_url,
             s.name as site_name, s.geofence_radius, c.name as client_name, e.name as officer_name, e.employee_code as officer_code
      FROM patrol_logs p
      LEFT JOIN sites s ON p.site_id = s.id
      LEFT JOIN clients c ON s.client_id = c.id
      JOIN employees e ON p.officer_id = e.id
      WHERE 1=1
    `;
    const params = [];

    if (siteId) {
      params.push(siteId);
      sql += ` AND p.site_id = $${params.length}`;
    }
    if (officerId) {
      params.push(officerId);
      sql += ` AND p.officer_id = $${params.length}`;
    }
    if (date) {
      params.push(date);
      sql += ` AND DATE(p.created_at) = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND p.status ILIKE $${params.length}`;
    }
    if (photoStatus && photoStatus !== 'All') {
      params.push(photoStatus);
      sql += ` AND COALESCE(p.photo_approval_status, 'Pending') = $${params.length}`;
    }

    sql += ' ORDER BY p.created_at DESC LIMIT 150';

    const { rows } = await query(sql, params);
    res.json(rows.map(r => {
      const approvalStatus = r.photo_approval_status || 'Pending';
      const resolvedUrl = typeof r.photo_url === 'string' && r.photo_url.startsWith('/api/') ? `${origin}${r.photo_url}` : r.photo_url;
      return {
        id: r.id,
        officerId: r.officer_id,
        officerName: r.officer_name,
        officerCode: r.officer_code,
        siteId: r.site_id,
        siteName: r.site_name,
        clientName: r.client_name,
        checkpointName: r.checkpoint_name,
        patrolShift: r.patrol_shift,
        status: r.status,
        latitude: r.latitude,
        longitude: r.longitude,
        isGeofenceVerified: r.is_geofence_verified,
        distanceMeters: r.distance_meters,
        photoUrl: (onlyApproved && approvalStatus !== 'Approved') ? null : resolvedUrl,
        photoApprovalStatus: approvalStatus,
        photoApprovedBy: r.photo_approved_by || null,
        photoApprovedAt: r.photo_approved_at || null,
        photoRejectionReason: r.photo_rejection_reason || null,
        notes: r.notes,
        createdAt: r.created_at,
      };
    }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET individual patrol log photo cleanly on demand
router.get('/:id/photo', async (req, res) => {
  try {
    const onlyApproved = false;
    const { rows } = await query("SELECT photo_url, COALESCE(photo_approval_status, 'Pending') AS photo_approval_status FROM patrol_logs WHERE id = $1 LIMIT 1", [req.params.id]);
    if (rows.length === 0 || !rows[0].photo_url) {
      return res.status(404).json({ error: 'Photo not found' });
    }
    if (onlyApproved && rows[0].photo_approval_status !== 'Approved') {
      return res.status(403).json({ error: 'Photo awaiting Ops Admin approval' });
    }
    const raw = rows[0].photo_url;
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

// POST new patrol inspection entry with photo & GPS
router.post('/', async (req, res) => {
  try {
    const {
      officerId,
      siteId,
      checkpointName,
      patrolShift,
      status,
      latitude,
      longitude,
      photoUrl,
      notes,
    } = req.body;

    if (!checkpointName || !photoUrl) {
      return res.status(400).json({ error: 'checkpointName and photoUrl are required for patrol log' });
    }

    // Resolve & validate officer
    let validOfficerId = null;
    if (officerId) {
      const officerRes = await query('SELECT id FROM employees WHERE id = $1 OR employee_code = $1', [officerId]);
      if (officerRes.rows.length > 0) {
        validOfficerId = officerRes.rows[0].id;
      }
    }
    if (!validOfficerId) {
      const anyOfficer = await query('SELECT id FROM employees ORDER BY id ASC LIMIT 1');
      if (anyOfficer.rows.length > 0) {
        validOfficerId = anyOfficer.rows[0].id;
      } else {
        return res.status(400).json({ error: 'No employee found in system to record patrol for' });
      }
    }

    // Check geofence & validate siteId
    let isGeofenceVerified = false;
    let distanceMeters = null;
    let siteName = 'Client Patrol Area';
    let validSiteId = null;

    if (siteId) {
      const siteRes = await query('SELECT id, name, latitude, longitude, geofence_radius FROM sites WHERE id = $1', [siteId]);
      if (siteRes.rows.length > 0) {
        validSiteId = siteRes.rows[0].id;
        const s = siteRes.rows[0];
        siteName = s.name;
        const radius = s.geofence_radius || 150;
        if (latitude && longitude) {
          distanceMeters = Math.round(calculateDistanceMeters(Number(latitude), Number(longitude), Number(s.latitude), Number(s.longitude)));
          isGeofenceVerified = distanceMeters <= radius;
        }
      }
    } else {
      isGeofenceVerified = true;
    }

    const id = `PATROL_${Date.now().toString().slice(-6)}`;
    const { rows } = await query(
      `INSERT INTO patrol_logs (
        id, officer_id, site_id, checkpoint_name, patrol_shift, status, latitude, longitude,
        is_geofence_verified, distance_meters, photo_url, notes, photo_approval_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'Approved')
      RETURNING *`,
      [
        id,
        validOfficerId,
        validSiteId,
        checkpointName,
        patrolShift || 'Night Patrol',
        status || 'All Normal & Secure',
        latitude || null,
        longitude || null,
        isGeofenceVerified,
        distanceMeters,
        photoUrl,
        notes || '',
      ]
    );

    res.status(201).json({
      success: true,
      id,
      siteName,
      isGeofenceVerified,
      distanceMeters,
      patrolLog: rows[0],
    });

    // If there is an active patrol assignment for this officer and checkpoint/site, mark as Completed
    try {
      await query(`
        UPDATE patrol_assignments
        SET status = 'Completed', updated_at = CURRENT_TIMESTAMP
        WHERE officer_id = $1 AND (checkpoint_name ILIKE $2 OR location_name ILIKE $3) AND status != 'Completed'
      `, [validOfficerId, `%${checkpointName}%`, `%${siteName}%`]);
    } catch (ignoreErr) { }
  } catch (err) {
    console.error('Patrol log submission error:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /:id/photo-approval: Ops Admin approve/reject night patrol inspection photo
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
      `UPDATE patrol_logs
       SET photo_approval_status = $1::varchar,
           photo_approved_by = $2::varchar,
           photo_approved_at = $3::timestamptz,
           photo_rejection_reason = CASE WHEN $1::text = 'Rejected' THEN COALESCE($4::text, photo_rejection_reason) ELSE NULL END
       WHERE id = $5
       RETURNING id, officer_id, site_id, checkpoint_name, photo_approval_status, photo_approved_by, photo_approved_at, photo_rejection_reason`,
      [status, approver, approvedAt, rejReason, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Patrol log not found' });
    }
    res.json({
      success: true,
      id,
      photoApprovalStatus: rows[0].photo_approval_status,
      photoApprovedBy: rows[0].photo_approved_by,
      photoApprovedAt: rows[0].photo_approved_at,
      photoRejectionReason: rows[0].photo_rejection_reason,
      patrolLog: rows[0],
    });
  } catch (err) {
    console.error('Patrol photo approval error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /assignments: Get all night patrol assignments (with optional officerId, status, date filter)
router.get('/assignments', async (req, res) => {
  try {
    const { officerId, date, status } = req.query;
    let sql = `
      SELECT pa.*, e.name as officer_name, e.employee_code as officer_code, e.phone as officer_phone,
             c.name as client_name, s.name as site_name
      FROM patrol_assignments pa
      LEFT JOIN employees e ON pa.officer_id = e.id
      LEFT JOIN clients c ON pa.client_id = c.id
      LEFT JOIN sites s ON pa.site_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (officerId) {
      params.push(officerId);
      sql += ` AND (pa.officer_id = $${params.length} OR e.employee_code = $${params.length})`;
    }
    if (status) {
      params.push(status);
      sql += ` AND pa.status = $${params.length}`;
    }
    if (date) {
      params.push(date);
      sql += ` AND pa.assigned_date = $${params.length}`;
    }

    sql += ' ORDER BY pa.created_at DESC LIMIT 150';

    const { rows } = await query(sql, params);
    res.json(rows.map(r => ({
      id: r.id,
      officerId: r.officer_id,
      officerName: r.officer_name || 'Field Officer',
      officerCode: r.officer_code,
      officerPhone: r.officer_phone,
      clientId: r.client_id,
      clientName: r.client_name,
      siteId: r.site_id,
      siteName: r.site_name,
      locationType: r.location_type,
      locationName: r.location_name,
      address: r.address,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      geofenceRadius: Number(r.geofence_radius || 150),
      checkpointName: r.checkpoint_name,
      shift: r.shift,
      assignedDate: toDateStr(r.assigned_date),
      instructions: r.instructions,
      status: r.status,
      createdAt: r.created_at,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /assignments: Ops assigns a new night patrol to a field officer
router.post('/assignments', async (req, res) => {
  try {
    const {
      officerId,
      clientId,
      siteId,
      locationType, // 'client' | 'custom'
      locationName,
      address,
      latitude,
      longitude,
      geofenceRadius,
      checkpointName,
      shift,
      instructions,
    } = req.body;

    if (!locationName || !checkpointName) {
      return res.status(400).json({ error: 'locationName and checkpointName are required' });
    }

    // 1. Resolve & validate officer in employees table
    let validOfficerId = null;
    let officerName = 'Field Officer';

    if (officerId) {
      const officerRes = await query(
        'SELECT id, name, employee_code FROM employees WHERE id = $1 OR employee_code = $1',
        [officerId]
      );
      if (officerRes.rows.length > 0) {
        validOfficerId = officerRes.rows[0].id;
        officerName = officerRes.rows[0].name;
      }
    }

    if (!validOfficerId) {
      // Fallback: Pick any active field officer or employee from DB
      const anyOfficer = await query(`
        SELECT id, name FROM employees 
        WHERE employee_code LIKE 'SS-100%' OR designation_id LIKE '%FLD%' OR name ILIKE '%officer%'
        ORDER BY id ASC LIMIT 1
      `);
      if (anyOfficer.rows.length > 0) {
        validOfficerId = anyOfficer.rows[0].id;
        officerName = anyOfficer.rows[0].name;
      } else {
        const fallback = await query('SELECT id, name FROM employees ORDER BY id ASC LIMIT 1');
        if (fallback.rows.length > 0) {
          validOfficerId = fallback.rows[0].id;
          officerName = fallback.rows[0].name;
        } else {
          return res.status(400).json({ error: 'No active employee registered in system to assign patrol to. Please register an employee first.' });
        }
      }
    }

    // 2. Validate client_id in clients table
    let validClientId = null;
    if (clientId) {
      const clientRes = await query('SELECT id, name, address FROM clients WHERE id = $1', [clientId]);
      if (clientRes.rows.length > 0) {
        validClientId = clientRes.rows[0].id;
      }
    }

    // 3. Resolve coordinates & validate site_id in sites table
    let finalLat = Number(latitude);
    let finalLng = Number(longitude);
    let finalAddress = address;
    let validSiteId = null;

    if (siteId) {
      const siteRes = await query('SELECT id, latitude, longitude, address, name FROM sites WHERE id = $1', [siteId]);
      if (siteRes.rows.length > 0) {
        validSiteId = siteRes.rows[0].id;
        finalLat = !isNaN(finalLat) && finalLat !== 0 ? finalLat : Number(siteRes.rows[0].latitude);
        finalLng = !isNaN(finalLng) && finalLng !== 0 ? finalLng : Number(siteRes.rows[0].longitude);
        finalAddress = finalAddress || siteRes.rows[0].address;
      } else if (validClientId) {
        // Auto-create site for this client so it exists permanently in database!
        try {
          const autoSiteId = String(siteId).startsWith('SITE') ? String(siteId) : `SITE_${Date.now().toString().slice(-6)}`;
          const newSite = await query(`
            INSERT INTO sites (
              id, name, client_id, address, latitude, longitude, geofence_radius, sanctioned_strength, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, 4, 'Active')
            ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
            RETURNING id, latitude, longitude, address
          `, [
            autoSiteId,
            locationName || 'Client Campus',
            validClientId,
            finalAddress || locationName || 'Client Address',
            !isNaN(finalLat) && finalLat !== 0 ? finalLat : 12.8456,
            !isNaN(finalLng) && finalLng !== 0 ? finalLng : 77.6603,
            Number(geofenceRadius) || 150
          ]);
          if (newSite.rows.length > 0) {
            validSiteId = newSite.rows[0].id;
          }
        } catch (siteErr) {
          console.warn('Could not auto-create site for patrol assignment:', siteErr.message);
          validSiteId = null;
        }
      }
    }

    if (isNaN(finalLat) || finalLat === 0) finalLat = 12.8456;
    if (isNaN(finalLng) || finalLng === 0) finalLng = 77.6603;

    const id = `PASG_${Date.now().toString().slice(-8)}`;
    const { rows } = await query(`
      INSERT INTO patrol_assignments (
        id, officer_id, client_id, site_id, location_type, location_name, address,
        latitude, longitude, geofence_radius, checkpoint_name, shift, instructions, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'Pending')
      RETURNING *
    `, [
      id, validOfficerId, validClientId, validSiteId, locationType || 'client',
      locationName, finalAddress || locationName, finalLat, finalLng,
      Number(geofenceRadius) || 150, checkpointName, shift || 'Night Shift (22:00 - 06:00)', instructions || ''
    ]);

    try {
      await createAppNotification({
        title: `Night Patrol Assigned: ${checkpointName}`,
        message: `Inspection scheduled at ${locationName} (${shift || 'Night Shift'}). Please capture GPS verification photo.`,
        type: 'warning',
        targetRole: 'Supervisor',
        recipientType: 'employee',
        recipientId: validOfficerId,
        category: 'task_reminder',
        referenceId: id,
        actionTab: 'duties',
      });
    } catch (ntfErr) {
      console.warn('Night patrol notification skipped:', ntfErr.message);
    }

    res.status(201).json({
      success: true,
      message: `Night patrol successfully assigned to ${officerName} at ${locationName}.`,
      assignment: {
        ...rows[0],
        officerName,
      },
    });
  } catch (err) {
    console.error('Error creating patrol assignment:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /assignments/:id/status: Update assignment status
router.put('/assignments/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const { rows } = await query(`
      UPDATE patrol_assignments
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `, [status, req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Assignment not found' });
    }
    res.json({ success: true, assignment: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET recommended standard checkpoints for security night patrols
router.get('/checkpoints', (req, res) => {
  res.json([
    { id: 'CP_MAIN_GATE', name: 'Main Security Gate & Barrier Check', category: 'Access Control' },
    { id: 'CP_PERIMETER_NORTH', name: 'North Boundary Wall & Fence Wire', category: 'Perimeter' },
    { id: 'CP_PERIMETER_SOUTH', name: 'South Boundary Wall & Drain Outlet', category: 'Perimeter' },
    { id: 'CP_TRANSFORMER', name: 'Electrical Substation & DG Set Yard', category: 'Critical Utilities' },
    { id: 'CP_LOADING_DOCK', name: 'Warehouse Bay & Loading Dock Doors', category: 'Logistics' },
    { id: 'CP_FIRE_PANEL', name: 'Central Fire Alarm Control Panel (FACP)', category: 'Safety' },
    { id: 'CP_BASEMENT_PARKING', name: 'Basement Level B1/B2 Vehicle Parking', category: 'Internal' },
    { id: 'CP_SERVER_ROOM', name: 'Data Center / Server Room External Lock', category: 'High Security' },
    { id: 'CP_ROOFTOP_ACCESS', name: 'Rooftop & Water Tank Access Door', category: 'Overhead' },
  ]);
});

export default router;


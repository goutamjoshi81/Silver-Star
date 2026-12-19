import express from 'express';
import { query } from '../db/index.js';
import { toDateStr } from '../utils/date.js';
import { createAppNotification, runClientPaymentReminders } from '../services/reminderScheduler.js';

const router = express.Router();

let billingColumnsEnsured = false;
async function ensureBillingColumns() {
  if (billingColumnsEnsured) return;
  await query(`
    ALTER TABLE gst_invoices
      ADD COLUMN IF NOT EXISTS bill_type VARCHAR(30) DEFAULT 'Generated',
      ADD COLUMN IF NOT EXISTS file_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS billing_month VARCHAR(50),
      ADD COLUMN IF NOT EXISTS notes TEXT,
      ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(14, 2) DEFAULT 0.00,
      ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(50),
      ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(120),
      ADD COLUMN IF NOT EXISTS created_by VARCHAR(100),
      ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS reminder_frequency VARCHAR(30) DEFAULT 'Daily',
      ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0;
  `);
  billingColumnsEnsured = true;
}

function formatInvoice(r) {
  const totalAmount = parseFloat(r.total_amount || 0);
  const rawPaid = r.status === 'Paid' && (r.paid_amount === null || r.paid_amount === undefined || parseFloat(r.paid_amount) === 0)
    ? totalAmount
    : parseFloat(r.paid_amount || 0);
  const paidAmount = Math.min(totalAmount, Math.max(0, rawPaid));
  return {
    id: r.id,
    invoiceNumber: r.invoice_number,
    clientId: r.client_id,
    clientName: r.client_name || r.client_id,
    clientAddress: r.client_address || '',
    clientPhone: r.client_phone || '',
    contractId: r.contract_id,
    invoiceDate: toDateStr(r.invoice_date),
    dueDate: toDateStr(r.due_date),
    billingPeriodStart: toDateStr(r.billing_period_start),
    billingPeriodEnd: toDateStr(r.billing_period_end),
    billingMonth: r.billing_month || (toDateStr(r.invoice_date) ? new Date(toDateStr(r.invoice_date)).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : ''),
    billType: r.bill_type || 'Generated',
    fileName: r.file_name || null,
    notes: r.notes || '',
    subtotal: parseFloat(r.subtotal || 0),
    cgstRate: parseFloat(r.cgst_rate || 0),
    cgstAmount: parseFloat(r.cgst_amount || 0),
    sgstRate: parseFloat(r.sgst_rate || 0),
    sgstAmount: parseFloat(r.sgst_amount || 0),
    igstRate: parseFloat(r.igst_rate || 0),
    igstAmount: parseFloat(r.igst_amount || 0),
    totalAmount,
    paidAmount,
    balanceAmount: Math.max(0, +(totalAmount - paidAmount).toFixed(2)),
    status: r.status,
    gstBillFileUrl: r.gst_bill_file_url || null,
    paymentDate: toDateStr(r.payment_date) || null,
    paymentMode: r.payment_mode || null,
    paymentReference: r.payment_reference || null,
    createdBy: r.created_by || null,
    reminderEnabled: r.reminder_enabled !== false,
    reminderFrequency: r.reminder_frequency || 'Daily',
    lastRemindedAt: r.last_reminded_at || null,
    reminderCount: Number(r.reminder_count || 0),
    createdAt: r.created_at,
  };
}

// GET all contract billings
router.get('/contracts', async (req, res) => {
  try {
    const { clientId, status } = req.query;
    let sql = `
      SELECT con.*, c.name as client_name
      FROM contract_billings con
      JOIN clients c ON con.client_id = c.id
      WHERE 1=1
    `;
    const params = [];
    if (clientId) {
      params.push(clientId);
      sql += ` AND con.client_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND con.status = $${params.length}`;
    }
    sql += ' ORDER BY con.created_at DESC';

    const { rows } = await query(sql, params);
    res.json(rows.map(r => ({
      id: r.id,
      clientId: r.client_id,
      clientName: r.client_name,
      contractNumber: r.contract_number,
      startDate: toDateStr(r.start_date),
      endDate: toDateStr(r.end_date),
      billingFrequency: r.billing_frequency,
      totalValue: parseFloat(r.total_value || 0),
      monthlyAmount: parseFloat(r.monthly_amount || 0),
      status: r.status,
      lastInvoiceDate: toDateStr(r.last_invoice_date),
      lastInvoiceStatus: r.last_invoice_status,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST new contract billing
router.post('/contracts', async (req, res) => {
  try {
    const b = req.body;
    const id = b.id || `CON${Date.now().toString().slice(-6)}`;
    const { rows } = await query(
      `INSERT INTO contract_billings (
        id, client_id, contract_number, start_date, end_date, billing_frequency, total_value, monthly_amount, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        id,
        b.clientId,
        b.contractNumber,
        b.startDate,
        b.endDate,
        b.billingFrequency || 'Monthly',
        b.totalValue || 0,
        b.monthlyAmount || 0,
        b.status || 'Active',
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET all GST & Manual invoices
router.get('/invoices', async (req, res) => {
  try {
    await ensureBillingColumns();
    const { clientId, status, billType, search } = req.query;
    let sql = `
      SELECT inv.*, c.name as client_name, c.address as client_address, c.phone as client_phone
      FROM gst_invoices inv
      JOIN clients c ON inv.client_id = c.id
      WHERE 1=1
    `;
    const params = [];
    if (clientId && clientId !== 'All') {
      params.push(clientId);
      sql += ` AND inv.client_id = $${params.length}`;
    }
    if (status && status !== 'All') {
      params.push(status);
      sql += ` AND inv.status = $${params.length}`;
    }
    if (billType && billType !== 'All') {
      params.push(billType);
      sql += ` AND COALESCE(inv.bill_type, 'Generated') = $${params.length}`;
    }
    if (search && String(search).trim()) {
      params.push(`%${String(search).trim().toLowerCase()}%`);
      sql += ` AND (LOWER(inv.invoice_number) LIKE $${params.length} OR LOWER(c.name) LIKE $${params.length} OR LOWER(COALESCE(inv.billing_month, '')) LIKE $${params.length})`;
    }
    sql += ' ORDER BY inv.invoice_date DESC, inv.created_at DESC';

    const { rows } = await query(sql, params);
    res.json(rows.map(formatInvoice));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST upload manual bill OR generate quick/GST invoice
router.post('/invoices', async (req, res) => {
  try {
    await ensureBillingColumns();
    const b = req.body;
    if (!b.clientId) {
      return res.status(400).json({ error: 'clientId is required' });
    }

    const id = b.id || `INV${Date.now().toString().slice(-8)}`;
    const invoiceNumber = (b.invoiceNumber && String(b.invoiceNumber).trim()) || `SS-INV-${Date.now().toString().slice(-6)}`;
    const invoiceDate = b.invoiceDate || new Date().toISOString().split('T')[0];
    const dueDate = b.dueDate || new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const includeGst = b.includeGst !== false && b.includeGst !== 'false';
    const isInterstate = !!b.isInterstate;
    const subtotal = Math.max(0, parseFloat(b.subtotal || 0));

    let cgstRate = 0.0;
    let sgstRate = 0.0;
    let igstRate = 0.0;
    let cgstAmount = 0.0;
    let sgstAmount = 0.0;
    let igstAmount = 0.0;
    let totalAmount = subtotal;

    if (includeGst) {
      const rate = b.gstRate !== undefined ? Math.max(0, parseFloat(b.gstRate) || 0) : 18.0;
      if (isInterstate) {
        igstRate = rate;
        igstAmount = +((subtotal * igstRate) / 100).toFixed(2);
      } else {
        cgstRate = +(rate / 2).toFixed(2);
        sgstRate = +(rate / 2).toFixed(2);
        cgstAmount = +((subtotal * cgstRate) / 100).toFixed(2);
        sgstAmount = +((subtotal * sgstRate) / 100).toFixed(2);
      }
      totalAmount = +(subtotal + cgstAmount + sgstAmount + igstAmount).toFixed(2);
    } else if (b.totalAmount !== undefined && parseFloat(b.totalAmount) > 0) {
      totalAmount = +parseFloat(b.totalAmount).toFixed(2);
    }

    const initialStatus = b.status === 'Paid' ? 'Paid' : 'Pending';
    const paidAmount = initialStatus === 'Paid' ? totalAmount : Math.max(0, parseFloat(b.paidAmount || 0));
    const paymentDate = initialStatus === 'Paid' ? (b.paymentDate || invoiceDate) : (b.paymentDate || null);

    const reminderEnabled = b.reminderEnabled !== false && b.reminderFrequency !== 'Off';
    const reminderFrequency = b.reminderFrequency || 'Daily';

    const { rows } = await query(
      `INSERT INTO gst_invoices (
        id, invoice_number, client_id, contract_id, invoice_date, due_date,
        billing_period_start, billing_period_end, billing_month, bill_type, file_name, notes,
        subtotal, cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount,
        total_amount, paid_amount, payment_date, payment_mode, payment_reference, created_by,
        status, gst_bill_file_url, reminder_enabled, reminder_frequency
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29)
      RETURNING *`,
      [
        id,
        invoiceNumber,
        b.clientId,
        b.contractId || null,
        invoiceDate,
        dueDate,
        b.billingPeriodStart || null,
        b.billingPeriodEnd || null,
        b.billingMonth || null,
        b.billType || 'Generated',
        b.fileName || null,
        b.notes || null,
        subtotal,
        cgstRate,
        cgstAmount,
        sgstRate,
        sgstAmount,
        igstRate,
        igstAmount,
        totalAmount,
        paidAmount,
        paymentDate,
        b.paymentMode || null,
        b.paymentReference || null,
        b.createdBy || null,
        initialStatus,
        b.gstBillFileUrl || null,
        reminderEnabled,
        reminderFrequency,
      ]
    );

    const joined = await query(
      `SELECT inv.*, c.name as client_name, c.address as client_address, c.phone as client_phone
       FROM gst_invoices inv
       JOIN clients c ON inv.client_id = c.id
       WHERE inv.id = $1`,
      [rows[0].id]
    );

    // Send instant app notification to Corporate Client for pending bills
    if (initialStatus !== 'Paid') {
      try {
        const balance = Math.max(0, +(totalAmount - paidAmount).toFixed(2));
        await createAppNotification({
          title: `New Bill Issued: ${invoiceNumber}`,
          message: `Bill for ₹${balance.toLocaleString('en-IN')} (${b.billingMonth || invoiceDate}) due on ${dueDate}. Regular payment reminders are set (${reminderFrequency}).`,
          type: 'info',
          targetRole: 'Client',
          recipientType: 'client',
          recipientId: b.clientId,
          category: 'payment_reminder',
          referenceId: id,
          actionTab: 'client-billing',
          metadata: { invoiceId: id, invoiceNumber, balanceAmount: balance, dueDate },
        });
      } catch (ntfErr) {
        console.warn('Could not send new bill notification:', ntfErr.message);
      }
    }

    res.status(201).json(formatInvoice(joined.rows[0] || rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Confirm Amount Paid on an invoice
async function handleConfirmPayment(req, res) {
  try {
    await ensureBillingColumns();
    const { id } = req.params;
    const { paidAmount, paymentDate, paymentMode, paymentReference, notes, markAsPaid } = req.body || {};

    const existing = await query('SELECT * FROM gst_invoices WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    const inv = existing.rows[0];
    const totalAmount = parseFloat(inv.total_amount || 0);
    const resolvedPaid = paidAmount !== undefined && paidAmount !== '' && paidAmount !== null
      ? Math.min(totalAmount, Math.max(0, parseFloat(paidAmount) || 0))
      : totalAmount;

    const isFullyPaid = markAsPaid === true || resolvedPaid >= totalAmount - 0.01;
    const newStatus = isFullyPaid ? 'Paid' : inv.status === 'Paid' ? 'Paid' : 'Pending';
    const finalPaid = isFullyPaid ? totalAmount : resolvedPaid;
    const finalPaymentDate = paymentDate || new Date().toISOString().split('T')[0];

    await query(
      `UPDATE gst_invoices
       SET status = $1,
           paid_amount = $2,
           payment_date = $3,
           payment_mode = COALESCE($4, payment_mode),
           payment_reference = COALESCE($5, payment_reference),
           notes = CASE WHEN $6::text IS NOT NULL AND $6::text <> '' THEN $6 ELSE notes END
       WHERE id = $7`,
      [
        newStatus,
        finalPaid,
        finalPaymentDate,
        paymentMode || 'Bank Transfer / NEFT',
        paymentReference || null,
        notes || null,
        id,
      ]
    );

    if (isFullyPaid && inv.contract_id) {
      await query(
        `UPDATE contract_billings SET last_invoice_status = 'Paid', last_invoice_date = $1 WHERE id = $2`,
        [finalPaymentDate, inv.contract_id]
      );
    }

    const updated = await query(
      `SELECT inv.*, c.name as client_name, c.address as client_address, c.phone as client_phone
       FROM gst_invoices inv
       JOIN clients c ON inv.client_id = c.id
       WHERE inv.id = $1`,
      [id]
    );

    res.json({
      success: true,
      message: isFullyPaid
        ? `Payment of ₹${finalPaid.toLocaleString('en-IN')} confirmed for ${inv.invoice_number}.`
        : `Partial payment of ₹${finalPaid.toLocaleString('en-IN')} recorded for ${inv.invoice_number}.`,
      invoice: formatInvoice(updated.rows[0]),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

router.patch('/invoices/:id/payment', handleConfirmPayment);
router.put('/invoices/:id/payment', handleConfirmPayment);
router.post('/invoices/:id/confirm-payment', handleConfirmPayment);

// Configure regular payment reminder schedule on an invoice
router.patch('/invoices/:id/reminder', async (req, res) => {
  try {
    await ensureBillingColumns();
    const { id } = req.params;
    const { reminderEnabled, reminderFrequency } = req.body || {};
    const validFreqs = ['Every 6 Hours', 'Daily', 'Every 3 Days', 'Weekly', 'Off'];
    const safeFreq = validFreqs.includes(reminderFrequency) ? reminderFrequency : undefined;
    const enabledVal = reminderFrequency === 'Off'
      ? false
      : reminderEnabled !== undefined
      ? Boolean(reminderEnabled)
      : undefined;

    const { rows } = await query(
      `UPDATE gst_invoices
       SET reminder_enabled = COALESCE($1::boolean, reminder_enabled),
           reminder_frequency = COALESCE($2::varchar, reminder_frequency)
       WHERE id = $3
       RETURNING *`,
      [enabledVal !== undefined ? enabledVal : null, safeFreq || null, id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    const joined = await query(
      `SELECT inv.*, c.name as client_name, c.address as client_address, c.phone as client_phone
       FROM gst_invoices inv JOIN clients c ON inv.client_id = c.id WHERE inv.id = $1`,
      [id]
    );
    res.json({ success: true, invoice: formatInvoice(joined.rows[0] || rows[0]) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send immediate payment reminder for a specific invoice
router.post('/invoices/:id/send-reminder', async (req, res) => {
  try {
    await ensureBillingColumns();
    const { sentCount } = await runClientPaymentReminders({ force: true, invoiceId: req.params.id });
    if (sentCount === 0) {
      return res.status(400).json({ error: 'No pending balance found for this invoice' });
    }
    const updated = await query(
      `SELECT inv.*, c.name as client_name, c.address as client_address, c.phone as client_phone
       FROM gst_invoices inv JOIN clients c ON inv.client_id = c.id WHERE inv.id = $1`,
      [req.params.id]
    );
    res.json({
      success: true,
      sentCount,
      message: 'Payment reminder notification dispatched to client app.',
      invoice: formatInvoice(updated.rows[0]),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send payment reminders to all clients (or a specific client) with pending invoices
router.post('/send-payment-reminders', async (req, res) => {
  try {
    await ensureBillingColumns();
    const { clientId } = req.body || {};
    const { sentCount } = await runClientPaymentReminders({ force: true, clientId: clientId || null });
    res.json({
      success: true,
      sentCount,
      message: `Sent ${sentCount} payment reminder notification(s) to client portal/app.`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE invoice
router.delete('/invoices/:id', async (req, res) => {
  try {
    await ensureBillingColumns();
    const { id } = req.params;
    const { rows } = await query('DELETE FROM gst_invoices WHERE id = $1 RETURNING id, invoice_number', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Invoice not found' });
    }
    res.json({ success: true, deleted: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;


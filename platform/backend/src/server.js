import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pool } from './db/index.js';
import { runMigrations } from './db/migrate.js';

import authRoutes from './routes/auth.js';
import companyRoutes from './routes/company.js';
import employeeRoutes from './routes/employees.js';
import clientRoutes from './routes/clients.js';
import deploymentRoutes from './routes/deployments.js';
import attendanceRoutes from './routes/attendance.js';
import documentRoutes from './routes/documents.js';
import billingRoutes from './routes/billing.js';
import reportRoutes from './routes/reports.js';
import dashboardRoutes from './routes/dashboard.js';
import patrolRoutes from './routes/patrols.js';
import serviceRoutes from './routes/services.js';
import teamRoutes from './routes/team.js';
import websiteRoutes from './routes/website.js';
import fieldOfficersRoutes from './routes/fieldOfficers.js';
import geocodeRoutes from './routes/geocode.js';
import notificationRoutes from './routes/notifications.js';
import { startReminderScheduler } from './services/reminderScheduler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Request Logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Health check
app.get('/api/health', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT NOW() as now, current_database() as db');
    res.json({
      status: 'healthy',
      service: 'Silver Star Digital Platform API',
      database: dbRes.rows[0].db,
      timestamp: dbRes.rows[0].now,
    });
  } catch (err) {
    res.status(500).json({ status: 'unhealthy', error: err.message });
  }
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api', companyRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api', clientRoutes);
app.use('/api/deployments', deploymentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/patrols', patrolRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/website', websiteRoutes);
app.use('/api/field-officers', fieldOfficersRoutes);
app.use('/api/geocode', geocodeRoutes);
app.use('/api/notifications', notificationRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Error]:', err);
  res.status(500).json({ error: 'Internal Server Error', details: err.message });
});

// Crash prevention guards
process.on('uncaughtException', (err) => {
  console.error('[CRITICAL UNCAUGHT EXCEPTION]:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[CRITICAL UNHANDLED REJECTION]:', reason);
});

// Start server
async function startServer() {
  try {
    // Verify DB & Run migrations
    await runMigrations();
    startReminderScheduler();

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`====================================================`);
      console.log(`Silver Star Platform API running on port ${PORT}`);
      console.log(`Local Access:   http://localhost:${PORT}`);
      console.log(`Network Access: http://192.168.1.36:${PORT}`);
      console.log(`Connected to PostgreSQL: ${process.env.DB_NAME || 'silverstardb'} on port ${process.env.DB_PORT || 5432}`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();


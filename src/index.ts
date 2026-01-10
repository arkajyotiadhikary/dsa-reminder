/**
 * DSA Study Reminder System
 *
 * A simple personal tool that:
 * 1. Accepts study entries via REST API
 * 2. Stores them in PostgreSQL (or in-memory if no DATABASE_URL)
 * 3. Sends reminder emails at 3h and 24h after creation
 *
 * Setup:
 * 1. Copy .env.example to .env and fill in credentials
 * 2. npm install
 * 3. npm run dev (development) or npm run build && npm start (production)
 */

import 'dotenv/config';
import express from 'express';
import entriesRouter from './routes/entries';
import { startScheduler, stopScheduler, getSchedulerStatus } from './services/scheduler';
import { verifyEmailConnection, sendTestEmail } from './services/email';
import { initializeDatabase } from './services/storage';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Middleware
app.use(express.json());

// Routes
app.use('/entries', entriesRouter);

// Health check endpoint
app.get('/health', async (_req, res) => {
  const status = await getSchedulerStatus();
  res.json({
    status: 'ok',
    scheduler: status.running ? 'running' : 'stopped',
    pendingReminders: status.pendingReminders.length,
  });
});

// Debug endpoint to view scheduler status
app.get('/debug/scheduler', async (_req, res) => {
  res.json(await getSchedulerStatus());
});

// Test email endpoint
app.post('/test-email', async (_req, res) => {
  const result = await sendTestEmail();
  if (result.success) {
    res.json({ message: 'Test email sent successfully' });
  } else {
    res.status(500).json({ error: result.error });
  }
});

// Start server
async function main() {
  // Initialize database
  await initializeDatabase();

  const server = app.listen(PORT, async () => {
    console.log('='.repeat(50));
    console.log('DSA Study Reminder System');
    console.log('='.repeat(50));
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('');

    // Verify email configuration
    const emailOk = await verifyEmailConnection();
    if (!emailOk) {
      console.log('');
      console.log('WARNING: Email not configured. Reminders will not be sent.');
      console.log('Configure SMTP_* and RECIPIENT_EMAIL in environment variables.');
    }

    // Start the reminder scheduler
    startScheduler();

    console.log('');
    console.log('Endpoints:');
    console.log('  POST   /entries      - Create a study entry');
    console.log('  GET    /entries      - List all entries');
    console.log('  GET    /entries/:id  - Get specific entry');
    console.log('  DELETE /entries/:id  - Delete an entry');
    console.log('  GET    /health       - Health check');
    console.log('  GET    /debug/scheduler - View pending reminders');
    console.log('='.repeat(50));
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('Shutting down...');
    stopScheduler();
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('Shutting down...');
    stopScheduler();
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });
}

main().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

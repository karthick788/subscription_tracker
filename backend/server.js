'use strict';

// Load environment variables before anything else
require('dotenv').config();

// ---------------------------------------------------------------------------
// Environment variable validation
// ---------------------------------------------------------------------------
const REQUIRED_ENV_VARS = [
  'JWT_SECRET',
  'MONGO_URI',
  'EMAIL_HOST',
  'EMAIL_PORT',
  'EMAIL_USER',
  'EMAIL_PASS',
];

const missingVars = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);

if (missingVars.length > 0) {
  console.error(
    `[server] Missing required environment variables: ${missingVars.join(', ')}`
  );
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Start the Express server
// ---------------------------------------------------------------------------
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { scheduleRenewalReminders } = require('./src/jobs/reminders');

const PORT = process.env.PORT || 5000;

(async () => {
  // Connect to MongoDB before accepting traffic
  await connectDB();

  // Start cron jobs after DB is connected
  scheduleRenewalReminders();

  const server = app.listen(PORT, () => {
    console.info(`[server] SubTrack AI Backend running on port ${PORT}`);
  });

  // Handle fatal listen errors (e.g. port already in use)
  server.on('error', (err) => {
    console.error(`[server] Fatal server error: ${err.message}`);
    process.exit(1);
  });
})();

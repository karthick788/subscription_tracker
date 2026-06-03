'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const logger = require('./utils/logger');
const authRoutes = require('./routes/auth.routes');
const aiRoutes = require('./routes/ai.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const subscriptionRoutes = require('./routes/subscription.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const { protect } = require('./middleware/auth.middleware');
const errorMiddleware = require('./middleware/error.middleware');

const app = express();

// ─── Security: Helmet ─────────────────────────────────────────────────────────
// Requirements: 20.1, 20.2
app.use(helmet({
  contentSecurityPolicy: true,
  hsts: true,
  frameguard: { action: 'deny' },
  noSniff: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));

// ─── Security: CORS ───────────────────────────────────────────────────────────
// Requirements: 20.3, 20.4
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('CORS policy: origin not allowed'), false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
}));

// ─── Security: Rate Limiting ──────────────────────────────────────────────────
// Requirements: 20.5
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { message: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// ─── Body Parser ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));

// ─── HTTP Request Logger ──────────────────────────────────────────────────────
app.use(morgan('combined', { stream: logger.stream }));

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// ─── Auth Routes ──────────────────────────────────────────────────────────────
// Requirements: 1.3
app.use('/api/auth', authRoutes);

// ─── Protected Route Stubs (actual route files wired in later tasks) ──────────
// Requirements: 7.5

// Requirements: 8.1–8.5, 9.1–9.5, 10.1–10.5, 11.1–11.7, 12.1–12.5
app.use('/api/subscriptions', protect, subscriptionRoutes);
// Requirements: 13.5, 13.6, 21.4, 22.4, 23.5
app.use('/api/analytics', protect, analyticsRoutes);
// Requirements: 14.5, 14.6
app.use('/api/ai', protect, aiRoutes);
// Requirements: 17.1, 17.2, 17.3, 17.4, 17.5
app.use('/api/dashboard', protect, dashboardRoutes);

// ─── Centralized Error Middleware ─────────────────────────────────────────────
// Requirements: 1.5
app.use(errorMiddleware);

module.exports = app;

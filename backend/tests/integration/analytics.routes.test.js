'use strict';

/**
 * Integration tests — Analytics & Dashboard routes
 *
 * Task 20.3: Covers:
 *   GET /api/analytics/summary
 *   GET /api/analytics/categories
 *   GET /api/analytics/prediction
 *   GET /api/analytics/recommendations
 *   GET /api/dashboard
 *
 * Uses mongodb-memory-server via the shared globalSetup/globalTeardown hooks
 * defined in jest.config.js.
 */

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Subscription = require('../../src/models/Subscription');

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Register a new user and return the JWT token.
 *
 * @param {{ name: string, email: string, password: string }} payload
 * @returns {Promise<string>} JWT token
 */
async function registerAndGetToken(payload) {
  const res = await request(app).post('/api/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(
      `Registration failed (${res.status}): ${JSON.stringify(res.body)}`
    );
  }
  return res.body.token;
}

// ─── Test state ───────────────────────────────────────────────────────────────

let token;

// ─────────────────────────────────────────────────────────────────────────────
// Lifecycle
// ─────────────────────────────────────────────────────────────────────────────

beforeAll(async () => {
  // Connect to the in-memory DB provisioned by globalSetup
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI);
  }

  // Register a dedicated test user and capture the token
  token = await registerAndGetToken({
    name: 'Analytics Test User',
    email: 'analytics-test@example.com',
    password: 'testpassword1',
  });
});

afterAll(async () => {
  // Clean up documents created by this test suite
  await User.deleteMany({ email: 'analytics-test@example.com' });
  await Subscription.deleteMany({});
  await mongoose.disconnect();
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/analytics/summary
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/analytics/summary', () => {
  it('returns 200 with the expected summary shape when authenticated', async () => {
    const res = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('monthlySpend');
    expect(res.body).toHaveProperty('activePlans');
    expect(res.body).toHaveProperty('upcomingRenewals');
    expect(res.body).toHaveProperty('savings');

    expect(typeof res.body.monthlySpend).toBe('number');
    expect(typeof res.body.activePlans).toBe('number');
    expect(Array.isArray(res.body.upcomingRenewals)).toBe(true);
    expect(typeof res.body.savings).toBe('number');
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/analytics/summary');
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/analytics/categories
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/analytics/categories', () => {
  it('returns 200 with an array (empty when no active subscriptions)', async () => {
    const res = await request(app)
      .get('/api/analytics/categories')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/analytics/categories');
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/analytics/prediction
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/analytics/prediction', () => {
  it('returns 200 with currentMonthSpend and 3 predictedMonths entries', async () => {
    const res = await request(app)
      .get('/api/analytics/prediction')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('currentMonthSpend');
    expect(res.body).toHaveProperty('predictedMonths');

    expect(typeof res.body.currentMonthSpend).toBe('number');
    expect(Array.isArray(res.body.predictedMonths)).toBe(true);
    expect(res.body.predictedMonths).toHaveLength(3);

    // Each entry must have month (YYYY-MM) and predictedSpend
    const monthPattern = /^\d{4}-\d{2}$/;
    for (const entry of res.body.predictedMonths) {
      expect(entry).toHaveProperty('month');
      expect(entry).toHaveProperty('predictedSpend');
      expect(typeof entry.month).toBe('string');
      expect(monthPattern.test(entry.month)).toBe(true);
      expect(typeof entry.predictedSpend).toBe('number');
    }
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/analytics/prediction');
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/analytics/recommendations
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/analytics/recommendations', () => {
  it('returns 200 with an array', async () => {
    const res = await request(app)
      .get('/api/analytics/recommendations')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/analytics/recommendations');
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/dashboard
// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/dashboard', () => {
  it('returns 200 with the expected dashboard shape when authenticated', async () => {
    const res = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('monthlySpend');
    expect(res.body).toHaveProperty('activePlans');
    expect(res.body).toHaveProperty('upcomingRenewals');
    expect(res.body).toHaveProperty('savings');
    expect(res.body).toHaveProperty('recentSubscriptions');
    expect(res.body).toHaveProperty('insights');

    expect(typeof res.body.monthlySpend).toBe('number');
    expect(typeof res.body.activePlans).toBe('number');
    expect(Array.isArray(res.body.upcomingRenewals)).toBe(true);
    expect(typeof res.body.savings).toBe('number');
    expect(Array.isArray(res.body.recentSubscriptions)).toBe(true);
    expect(Array.isArray(res.body.insights)).toBe(true);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
  });
});

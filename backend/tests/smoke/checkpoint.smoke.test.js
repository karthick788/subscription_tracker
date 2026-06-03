'use strict';

/**
 * Smoke test — Task 20.4 Checkpoint
 *
 * Verifies that:
 *  1. The Express app can be created and loads without errors.
 *  2. The /api/health endpoint returns 200 { status: 'ok' }.
 *  3. POST /api/auth/register returns 201 with { token, user: { id, name, email } }.
 *  4. POST /api/auth/login returns 200 with { token, user: { id, name, email } }.
 *  5. Duplicate registration returns 400 'User already exists'.
 *  6. Login with wrong password returns 400 'Invalid credentials'.
 *  7. Validation errors on register return 400 with { errors: [...] }.
 *  8. Protected routes without token return 401.
 *
 * Uses mongodb-memory-server (configured via globalSetup in jest.config.js).
 */

const request = require('supertest');
const mongoose = require('mongoose');
const User = require('../../src/models/User');

// Load env set by globalSetup before requiring the app
const app = require('../../src/app');

// Use a unique email suffix to avoid conflicts with other test suites
// sharing the same in-memory MongoDB instance.
const SMOKE_EMAIL = 'smoke.alice@example.com';

beforeAll(async () => {
  // Connect mongoose to the in-memory DB set up by globalSetup
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI);
  }
  // Clean up any leftover smoke test user from a previous run
  await User.deleteOne({ email: SMOKE_EMAIL });
});

afterAll(async () => {
  // Clean up smoke test user
  await User.deleteOne({ email: SMOKE_EMAIL });
  await mongoose.disconnect();
});

// ─────────────────────────────────────────────────────────────────────────────
// Health check
// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/health', () => {
  it('returns 200 { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Auth routes — mount point is /api/auth
// ─────────────────────────────────────────────────────────────────────────────
describe('POST /api/auth/register', () => {
  const validPayload = {
    name: 'Smoke Alice',
    email: SMOKE_EMAIL,
    password: 'securepassword1',
  };

  it('returns 201 with token and safe user object on valid payload', async () => {
    const res = await request(app).post('/api/auth/register').send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: validPayload.name,
      email: validPayload.email.toLowerCase(),
    });
    expect(res.body.user).toHaveProperty('id');
    // password must NEVER appear in the response
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('returns 400 when email is already registered', async () => {
    // alice@example.com was registered in the previous test
    const res = await request(app).post('/api/auth/register').send(validPayload);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('User already exists');
  });

  it('returns 400 with validation errors when name is missing', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'new@example.com', password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('name');
  });

  it('returns 400 with validation errors when email is invalid', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'not-an-email', password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('email');
  });

  it('returns 400 with validation errors when password is too short', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('password');
  });
});

describe('POST /api/auth/login', () => {
  beforeAll(async () => {
    // Re-create the smoke user if it was deleted by another test suite
    // (auth.routes.test.js does User.deleteMany({}) in afterEach)
    const existing = await User.findOne({ email: SMOKE_EMAIL });
    if (!existing) {
      await request(app).post('/api/auth/register').send({
        name: 'Smoke Alice',
        email: SMOKE_EMAIL,
        password: 'securepassword1',
      });
    }
  });

  it('returns 200 with token and safe user object for valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: SMOKE_EMAIL,
      password: 'securepassword1',
    });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: 'Smoke Alice',
      email: SMOKE_EMAIL,
    });
    expect(res.body.user).toHaveProperty('id');
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('returns 400 with "Invalid credentials" for wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'wrongpassword',
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid credentials');
  });

  it('returns 400 with "Invalid credentials" for non-existent user', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'somepassword123',
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid credentials');
  });

  it('returns 400 with validation errors for invalid email format', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'notvalid',
      password: 'password123',
    });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Protected route stub — jwt middleware is mounted
// ─────────────────────────────────────────────────────────────────────────────
describe('Protected routes require Authorization header', () => {
  it('returns 401 when accessing /api/subscriptions without token', async () => {
    const res = await request(app).get('/api/subscriptions');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('No token, authorization denied');
  });

  it('returns 401 when accessing /api/analytics/summary without token', async () => {
    const res = await request(app).get('/api/analytics/summary');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('No token, authorization denied');
  });

  it('returns 401 when accessing /api/ai/insights without token', async () => {
    const res = await request(app).get('/api/ai/insights');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('No token, authorization denied');
  });

  it('returns 401 when accessing /api/dashboard without token', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('No token, authorization denied');
  });
});

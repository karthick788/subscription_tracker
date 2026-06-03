'use strict';

/**
 * Integration tests for POST /api/auth/register and POST /api/auth/login
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5
 */

const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const User = require('../../src/models/User');

// ─── Test helpers ─────────────────────────────────────────────────────────────

const VALID_USER = {
  name: 'Alice Smith',
  email: 'alice@example.com',
  password: 'SecurePass1',
};

/** Register a user and return the full supertest response. */
const registerUser = (payload) =>
  request(app).post('/api/auth/register').send(payload);

/** Login a user and return the full supertest response. */
const loginUser = (payload) =>
  request(app).post('/api/auth/login').send(payload);

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeAll(async () => {
  // globalSetup (tests/setup.js) already starts mongodb-memory-server and sets
  // process.env.MONGO_URI.  We just need to open a Mongoose connection for this
  // test suite so that User.deleteMany() works in the cleanup hooks.
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI);
  }
});

afterAll(async () => {
  await mongoose.disconnect();
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/register', () => {
  afterEach(async () => {
    await User.deleteMany({});
  });

  // ── happy path ──────────────────────────────────────────────────────────────

  it('returns 201 with token and safe user object on valid registration', async () => {
    const res = await registerUser(VALID_USER);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user).toMatchObject({
      name: VALID_USER.name,
      // email is normalised to lowercase by express-validator
      email: VALID_USER.email.toLowerCase(),
    });
    expect(res.body.user).toHaveProperty('id');
  });

  it('never exposes the password in the response', async () => {
    const res = await registerUser(VALID_USER);

    expect(res.body).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  // ── duplicate email ──────────────────────────────────────────────────────────

  it('returns 400 with "User already exists" on duplicate email', async () => {
    await registerUser(VALID_USER);               // first registration
    const res = await registerUser(VALID_USER);   // duplicate

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ message: 'User already exists' });
  });

  // ── validation: name ────────────────────────────────────────────────────────

  it('returns 400 with errors array when name is missing', async () => {
    const { name, ...payload } = VALID_USER; // eslint-disable-line no-unused-vars
    const res = await registerUser(payload);

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('name');
  });

  // ── validation: email ───────────────────────────────────────────────────────

  it('returns 400 with errors array when email format is invalid', async () => {
    const res = await registerUser({ ...VALID_USER, email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('email');
  });

  // ── validation: password too short ──────────────────────────────────────────

  it('returns 400 with errors array when password is shorter than 8 characters', async () => {
    const res = await registerUser({ ...VALID_USER, password: 'short' });

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('password');
  });

  // ── validation: password too long ───────────────────────────────────────────

  it('returns 400 with errors array when password exceeds 128 characters', async () => {
    const longPassword = 'a'.repeat(129);
    const res = await registerUser({ ...VALID_USER, password: longPassword });

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('password');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    // Ensure a registered user exists before each login test
    await User.deleteMany({});
    await registerUser(VALID_USER);
  });

  afterEach(async () => {
    await User.deleteMany({});
  });

  // ── happy path ──────────────────────────────────────────────────────────────

  it('returns 200 with token and safe user object on valid credentials', async () => {
    const res = await loginUser({
      email: VALID_USER.email,
      password: VALID_USER.password,
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user).toMatchObject({
      name: VALID_USER.name,
      email: VALID_USER.email.toLowerCase(),
    });
    expect(res.body.user).toHaveProperty('id');
  });

  // ── wrong password ──────────────────────────────────────────────────────────

  it('returns 400 with "Invalid credentials" on wrong password', async () => {
    const res = await loginUser({
      email: VALID_USER.email,
      password: 'WrongPassword99',
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ message: 'Invalid credentials' });
  });

  // ── non-existent user ────────────────────────────────────────────────────────

  it('returns 400 with "Invalid credentials" for a non-existent email', async () => {
    const res = await loginUser({
      email: 'nobody@example.com',
      password: VALID_USER.password,
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ message: 'Invalid credentials' });
  });

  // ── validation: missing email ────────────────────────────────────────────────

  it('returns 400 with errors array when email is missing', async () => {
    const res = await loginUser({ password: VALID_USER.password });

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('email');
  });

  // ── validation: invalid email format ────────────────────────────────────────

  it('returns 400 with errors array when email format is invalid', async () => {
    const res = await loginUser({
      email: 'bad-email-format',
      password: VALID_USER.password,
    });

    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('email');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JWT token verification
// ─────────────────────────────────────────────────────────────────────────────

describe('JWT token verification', () => {
  afterEach(async () => {
    await User.deleteMany({});
  });

  it('token from register is a valid JWT containing the user id', async () => {
    const res = await registerUser(VALID_USER);
    expect(res.status).toBe(201);

    const { token } = res.body;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    expect(decoded).toHaveProperty('id');
    expect(decoded.id).toBe(res.body.user.id.toString());
  });

  it('token from login is a valid JWT containing the user id', async () => {
    const regRes = await registerUser(VALID_USER);
    expect(regRes.status).toBe(201);

    const loginRes = await loginUser({
      email: VALID_USER.email,
      password: VALID_USER.password,
    });
    expect(loginRes.status).toBe(200);

    const { token } = loginRes.body;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    expect(decoded).toHaveProperty('id');
    expect(decoded.id).toBe(loginRes.body.user.id.toString());
  });
});

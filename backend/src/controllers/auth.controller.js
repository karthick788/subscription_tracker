'use strict';

const User = require('../models/User');
const { signToken } = require('../utils/jwt');
const asyncHandler = require('../utils/asyncHandler');

/**
 * POST /api/auth/register
 *
 * Creates a new user account, signs a JWT, and returns the token
 * alongside a safe user object (id, name, email — no password hash).
 *
 * Requirements: 5.1, 5.2, 5.3
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // Requirement 5.3 — duplicate email check
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(400).json({ message: 'User already exists' });
  }

  // Requirement 5.2 — password hashing is handled by the User pre-save hook
  const user = await User.create({ name, email, password });

  // Requirement 5.1 — sign JWT and return 201 with token + safe user shape
  const token = signToken({ id: user._id });

  return res.status(201).json({
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
    },
  });
});

/**
 * POST /api/auth/login
 *
 * Authenticates an existing user by email and password.
 * Returns a signed JWT and a safe user object on success.
 * Returns a generic 400 on any mismatch to avoid user enumeration.
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Requirement 6.1 — fetch user including the password field (excluded by default)
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  // Requirement 6.2 & 6.3 — same message for missing user or wrong password
  if (!user) {
    return res.status(400).json({ message: 'Invalid credentials' });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(400).json({ message: 'Invalid credentials' });
  }

  // Requirement 6.4 — sign JWT and return 200 with token + safe user shape
  const token = signToken({ id: user._id });

  return res.status(200).json({
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
    },
  });
});

module.exports = { register, login };

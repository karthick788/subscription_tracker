'use strict';

const jwt = require('jsonwebtoken');

/**
 * Signs a JWT with the given payload.
 *
 * @param {object} payload    - Data to encode in the token (e.g. { id: userId })
 * @param {string} [expiresIn] - Token lifetime; defaults to TOKEN_EXPIRY env var or '7d'
 * @returns {string} Signed JWT string
 */
const signToken = (payload, expiresIn = process.env.TOKEN_EXPIRY || '7d') =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });

/**
 * Verifies and decodes a JWT.
 *
 * @param {string} token - JWT string to verify
 * @returns {object} Decoded payload
 * @throws {jwt.JsonWebTokenError}  If the token is invalid or malformed
 * @throws {jwt.TokenExpiredError}  If the token has expired
 */
const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET);

module.exports = { signToken, verifyToken };

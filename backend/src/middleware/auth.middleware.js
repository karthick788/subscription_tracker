'use strict';

const User = require('../models/User');
const { verifyToken } = require('../utils/jwt');

/**
 * JWT authentication middleware.
 *
 * Extracts and validates a Bearer token from the Authorization header,
 * looks up the corresponding user in the database, and attaches the user
 * document to `req.user` so downstream handlers can access it.
 *
 * Failure modes:
 *  - Missing or malformed Authorization header  → 401 "No token, authorization denied"
 *  - Invalid or expired token                   → 401 "Token is not valid"
 *  - User ID in token not found in DB           → 401 "Token is not valid"
 *  - Database error                             → 500 "Server error"
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5
 */
const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  // Requirement 7.1 — reject if header is absent or not in "Bearer <token>" form
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  const token = authHeader.split(' ')[1];

  // Guard against "Bearer " with no token value
  if (!token) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  let decoded;
  try {
    // Requirement 7.2 — verify signature and expiry
    decoded = verifyToken(token);
  } catch {
    // JsonWebTokenError, TokenExpiredError, NotBeforeError all map to 401
    return res.status(401).json({ message: 'Token is not valid' });
  }

  try {
    // Requirement 7.3 — look up the user in the database
    const user = await User.findById(decoded.id);

    if (!user) {
      // Requirement 7.4 — user deleted after token was issued
      return res.status(401).json({ message: 'Token is not valid' });
    }

    // Requirement 7.5 — attach user and continue
    req.user = user;
    return next();
  } catch {
    // Unexpected DB error
    return res.status(500).json({ message: 'Server error' });
  }
};

module.exports = { protect };

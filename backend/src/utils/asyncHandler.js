'use strict';

/**
 * Wraps an async Express route handler so that any unhandled rejection
 * is forwarded to the Express error middleware via `next(err)`.
 *
 * Usage:
 *   router.post('/route', asyncHandler(async (req, res, next) => { ... }));
 *
 * @param {Function} fn - Async route handler (req, res, next) => Promise
 * @returns {Function} Express middleware that catches rejected promises
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;

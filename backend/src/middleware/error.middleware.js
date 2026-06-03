'use strict';

const logger = require('../utils/logger');

/**
 * Centralized Express error-handling middleware.
 *
 * Maps known error types to HTTP status codes and returns a normalized
 * JSON response. Stack traces are included only outside production.
 *
 * Must be registered LAST in the Express middleware chain.
 *
 * Requirements: 1.5
 *
 * @param {Error}            err
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
  // ── Log the error ────────────────────────────────────────────────────────
  logger.error({
    type: err.name,
    message: err.message,
    path: req.path,
    timestamp: new Date(),
  });

  // ── Determine HTTP status ────────────────────────────────────────────────

  let status;
  let message = err.message || 'Server error';

  if (err.name === 'ValidationError') {
    // Mongoose schema validation error
    status = 400;
  } else if (err.name === 'MongoServerError' && err.code === 11000) {
    // MongoDB duplicate key error
    status = 400;
    message = 'Duplicate field value';
  } else if (err.status) {
    // Custom AppError subclasses (NotFoundError, AuthenticationError, etc.)
    status = err.status;
  } else {
    // Unrecognised / internal server error
    status = 500;
  }

  // ── Build response ───────────────────────────────────────────────────────
  const response = { error: message, status };

  if (process.env.NODE_ENV !== 'production') {
    response.stack = err.stack;
  }

  res.status(status).json(response);
};

module.exports = errorMiddleware;

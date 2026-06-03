'use strict';

const { validationResult } = require('express-validator');

/**
 * Runs express-validator's validationResult and short-circuits with HTTP 400
 * if any validation errors are present.
 *
 * Error response shape: { errors: [{ field, message }] }
 *
 * Requirements: 5.4, 1.3
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      errors: errors.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })),
    });
  }
  next();
};

module.exports = validate;

'use strict';

const { Router } = require('express');
const { body } = require('express-validator');
const {
  createSubscription,
  getSubscriptions,
  getSubscription,
  updateSubscription,
  deleteSubscription,
} = require('../controllers/subscription.controller');
const validate = require('../middleware/validate.middleware');

const router = Router();

/**
 * Validation chain for POST / (createSubscription)
 *
 * - serviceName  : required, non-empty string
 * - monthlyCost  : required, numeric, >= 0
 * - billingCycle : required, one of monthly/quarterly/yearly
 * - startDate    : required, valid ISO8601 date string
 *
 * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5
 */
const createValidation = [
  body('serviceName')
    .notEmpty()
    .withMessage('serviceName is required'),

  body('monthlyCost')
    .notEmpty()
    .withMessage('monthlyCost is required')
    .isFloat({ min: 0 })
    .withMessage('monthlyCost must be a numeric value >= 0'),

  body('billingCycle')
    .notEmpty()
    .withMessage('billingCycle is required')
    .isIn(['monthly', 'quarterly', 'yearly'])
    .withMessage('billingCycle must be one of: monthly, quarterly, yearly'),

  body('startDate')
    .notEmpty()
    .withMessage('startDate is required')
    .isISO8601()
    .withMessage('startDate must be a valid date'),
];

/**
 * Validation chain for PUT /:id (updateSubscription)
 *
 * All fields are optional on update, but if provided they must be valid.
 *
 * Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7
 */
const updateValidation = [
  body('serviceName')
    .optional()
    .notEmpty()
    .withMessage('serviceName must not be empty'),

  body('monthlyCost')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('monthlyCost must be a numeric value >= 0'),

  body('billingCycle')
    .optional()
    .isIn(['monthly', 'quarterly', 'yearly'])
    .withMessage('billingCycle must be one of: monthly, quarterly, yearly'),

  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('startDate must be a valid date'),
];

// POST /api/subscriptions — Requirements: 8.1–8.5
router.post('/', createValidation, validate, createSubscription);

// GET /api/subscriptions — Requirements: 9.1–9.5
router.get('/', getSubscriptions);

// GET /api/subscriptions/:id — Requirements: 10.1–10.5
router.get('/:id', getSubscription);

// PUT /api/subscriptions/:id — Requirements: 11.1–11.7
router.put('/:id', updateValidation, validate, updateSubscription);

// DELETE /api/subscriptions/:id — Requirements: 12.1–12.5
router.delete('/:id', deleteSubscription);

module.exports = router;

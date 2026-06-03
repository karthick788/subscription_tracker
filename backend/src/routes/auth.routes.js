'use strict';

const { Router } = require('express');
const { body } = require('express-validator');
const { register, login } = require('../controllers/auth.controller');
const validate = require('../middleware/validate.middleware');

const router = Router();

/**
 * Validation chain for POST /register
 *
 * - name   : required, non-empty string
 * - email  : must be a valid e-mail address
 * - password: 8–128 characters
 *
 * Requirements: 5.4
 */
const registerValidation = [
  body('name')
    .notEmpty()
    .withMessage('Name is required'),

  body('email')
    .isEmail()
    .withMessage('A valid email address is required')
    .normalizeEmail(),

  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters'),
];

// POST /api/auth/register
router.post('/register', registerValidation, validate, register);

/**
 * Validation chain for POST /login
 *
 * - email   : must be a valid e-mail address
 * - password : required, 8–128 characters
 *
 * Requirements: 6.5
 */
const loginValidation = [
  body('email')
    .isEmail()
    .withMessage('A valid email address is required')
    .normalizeEmail(),

  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be between 8 and 128 characters'),
];

// POST /api/auth/login
router.post('/login', loginValidation, validate, login);

module.exports = router;

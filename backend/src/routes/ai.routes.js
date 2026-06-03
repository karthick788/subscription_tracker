'use strict';

const { Router } = require('express');
const { getInsights } = require('../controllers/ai.controller');

const router = Router();

/**
 * GET /api/ai/insights
 *
 * Protected at app level via the `protect` middleware applied when this
 * router is mounted in app.js.  No additional per-route auth needed here.
 *
 * Requirements: 14.5, 14.6
 */
router.get('/insights', getInsights);

module.exports = router;

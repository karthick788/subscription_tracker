'use strict';

const { Router } = require('express');
const {
  getSummary,
  getCategories,
  getPrediction,
  getRecommendations,
} = require('../controllers/analytics.controller');

const router = Router();

// All routes in this file are already protected by the `protect` middleware
// applied at the app level when this router is mounted.

// GET /api/analytics/summary
// Requirements: 13.5, 13.6
router.get('/summary', getSummary);

// GET /api/analytics/categories
// Requirements: 22.4
router.get('/categories', getCategories);

// GET /api/analytics/prediction
// Requirements: 21.4
router.get('/prediction', getPrediction);

// GET /api/analytics/recommendations
// Requirements: 23.5
router.get('/recommendations', getRecommendations);

module.exports = router;

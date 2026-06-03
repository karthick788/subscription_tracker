'use strict';

const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analytics.service');

/**
 * GET /api/analytics/summary
 *
 * Returns a monthly spend summary for the authenticated user:
 * monthlySpend, activePlans, upcomingRenewals (next 7 days), savings.
 *
 * Requirements: 13.5, 13.6
 */
const getSummary = asyncHandler(async (req, res) => {
  const data = await analyticsService.getMonthlySummary(req.user._id);
  return res.status(200).json(data);
});

/**
 * GET /api/analytics/categories
 *
 * Returns monthly spend broken down by subscription category,
 * sorted by totalSpend descending then alphabetically.
 *
 * Requirements: 22.4
 */
const getCategories = asyncHandler(async (req, res) => {
  const data = await analyticsService.getCategoryBreakdown(req.user._id);
  return res.status(200).json(data);
});

/**
 * GET /api/analytics/prediction
 *
 * Returns current month spend and predicted spend for the next 3 months.
 *
 * Requirements: 21.4
 */
const getPrediction = asyncHandler(async (req, res) => {
  const data = await analyticsService.getSpendingPrediction(req.user._id);
  return res.status(200).json(data);
});

/**
 * GET /api/analytics/recommendations
 *
 * Returns cost-saving recommendations based on duplicates, high-cost
 * outliers, and inactive subscriptions.
 *
 * Requirements: 23.5
 */
const getRecommendations = asyncHandler(async (req, res) => {
  const data = await analyticsService.getRecommendations(req.user._id);
  return res.status(200).json(data);
});

module.exports = { getSummary, getCategories, getPrediction, getRecommendations };

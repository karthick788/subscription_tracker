'use strict';

const aiService = require('../services/ai.service');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/ai/insights
 *
 * Returns AI-generated insights for the authenticated user's subscriptions.
 * Delegates rule evaluation to ai.service.getInsights().
 *
 * Response 200: { insights: Array<{ type, message, data }> }
 * Response 500: propagated via error middleware on DB error
 *
 * Requirements: 14.5, 14.6
 */
const getInsights = asyncHandler(async (req, res) => {
  const insights = await aiService.getInsights(req.user._id);
  return res.status(200).json({ insights });
});

module.exports = { getInsights };

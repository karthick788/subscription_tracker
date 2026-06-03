'use strict';

const { Router } = require('express');
const analyticsService = require('../services/analytics.service');
const aiService = require('../services/ai.service');
const Subscription = require('../models/Subscription');

const router = Router();

// All routes in this file are already protected by the `protect` middleware
// applied at the app level when this router is mounted.

/**
 * GET /api/dashboard
 *
 * Returns a consolidated dashboard payload for the authenticated user:
 *  - monthlySpend    : total active monthly spend (from analytics summary)
 *  - activePlans     : count of active subscriptions (from analytics summary)
 *  - savings         : sum of inactive subscription costs (from analytics summary)
 *  - upcomingRenewals: subscriptions whose renewalDate falls within the next 30 days
 *  - recentSubscriptions: 5 most recently created subscriptions
 *  - insights        : AI-generated insights, capped at 20
 *
 * Requirements: 17.1, 17.2, 17.3, 17.4, 17.5
 */
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user._id;

    // ── Analytics summary: monthlySpend, activePlans, savings ─────────────────
    // Note: getMonthlySummary also returns upcomingRenewals (7-day window),
    // but the dashboard uses its own 30-day window computed below.
    const { monthlySpend, activePlans, savings } =
      await analyticsService.getMonthlySummary(userId);

    // ── 5 most recent subscriptions ───────────────────────────────────────────
    const recentSubscriptions = await Subscription.find({ userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .lean();

    // ── Upcoming renewals within the next 30 calendar days ───────────────────
    const today = new Date();
    today.setHours(0, 0, 0, 0); // start of today (local midnight)

    const in30Days = new Date(today);
    in30Days.setDate(today.getDate() + 30);
    in30Days.setHours(23, 59, 59, 999); // inclusive: include all of the 30th day

    const upcomingRenewals = await Subscription.find({
      userId,
      renewalDate: { $gte: today, $lte: in30Days },
    }).lean();

    // ── AI insights (capped at 20) ────────────────────────────────────────────
    const insights = await aiService.getInsights(userId);

    return res.status(200).json({
      monthlySpend,
      activePlans,
      upcomingRenewals,
      savings,
      recentSubscriptions,
      insights,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

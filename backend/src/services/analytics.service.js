'use strict';

const Subscription = require('../models/Subscription');

/**
 * Returns a summary of the authenticated user's subscription analytics.
 *
 * @param {import('mongoose').Types.ObjectId} userId - The authenticated user's ObjectId
 * @returns {Promise<{
 *   monthlySpend: number,
 *   activePlans: number,
 *   upcomingRenewals: object[],
 *   savings: number
 * }>}
 */
async function getMonthlySummary(userId) {
  // ── Pipeline 1: monthly spend & active plan count ──────────────────────────
  const [spendResult] = await Subscription.aggregate([
    { $match: { userId, status: 'active' } },
    {
      $group: {
        _id: null,
        total: { $sum: '$monthlyCost' },
        count: { $sum: 1 },
      },
    },
  ]);

  const monthlySpend = spendResult ? Math.round(spendResult.total * 100) / 100 : 0;
  const activePlans = spendResult ? spendResult.count : 0;

  // ── Pipeline 2: upcoming renewals within the next 7 calendar days ──────────
  const today = new Date();
  today.setHours(0, 0, 0, 0); // start of today (local midnight)

  const in7 = new Date(today);
  in7.setDate(in7.getDate() + 7); // start of day 7 days from now
  in7.setHours(23, 59, 59, 999);  // inclusive: include all of that day

  const upcomingRenewals = await Subscription.find({
    userId,
    renewalDate: { $gte: today, $lte: in7 },
  }).lean();

  // ── Pipeline 3: savings (sum of inactive subscription costs) ───────────────
  const [savingsResult] = await Subscription.aggregate([
    { $match: { userId, status: 'inactive' } },
    {
      $group: {
        _id: null,
        total: { $sum: '$monthlyCost' },
      },
    },
  ]);

  const savings = savingsResult ? Math.round(savingsResult.total * 100) / 100 : 0;

  return { monthlySpend, activePlans, upcomingRenewals, savings };
}

/**
 * Returns a breakdown of monthly spend grouped by subscription category.
 *
 * @param {import('mongoose').Types.ObjectId} userId - The authenticated user's ObjectId
 * @returns {Promise<Array<{ category: string, totalSpend: number }>>}
 */
async function getCategoryBreakdown(userId) {
  const results = await Subscription.aggregate([
    { $match: { userId, status: 'active' } },
    {
      $group: {
        _id: { $ifNull: ['$category', 'Uncategorized'] },
        totalSpend: { $sum: '$monthlyCost' },
      },
    },
    {
      $project: {
        _id: 0,
        category: '$_id',
        totalSpend: { $round: ['$totalSpend', 2] },
      },
    },
    { $sort: { totalSpend: -1, category: 1 } },
  ]);

  return results;
}

/**
 * Returns the current month's spend and predicted spend for the next 3 months.
 *
 * If fewer than 2 completed calendar months of active subscription data exist,
 * the current total is projected flat (0% growth). Otherwise, month-over-month
 * growth rates are averaged and applied iteratively.
 *
 * @param {import('mongoose').Types.ObjectId} userId - The authenticated user's ObjectId
 * @returns {Promise<{
 *   currentMonthSpend: number,
 *   predictedMonths: Array<{ month: string, predictedSpend: number }>
 * }>}
 */
async function getSpendingPrediction(userId) {
  // Aggregate active subscriptions grouped by YYYY-MM of startDate
  const monthlyHistory = await Subscription.aggregate([
    { $match: { userId, status: 'active' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$startDate' } },
        total: { $sum: '$monthlyCost' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Current month spend: sum all active subscriptions' monthlyCost
  const [activeTotal] = await Subscription.aggregate([
    { $match: { userId, status: 'active' } },
    { $group: { _id: null, total: { $sum: '$monthlyCost' } } },
  ]);
  const currentMonthSpend = activeTotal
    ? Math.round(activeTotal.total * 100) / 100
    : 0;

  // Generate next 3 month labels in YYYY-MM format
  const now = new Date();
  const predictedMonthLabels = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    predictedMonthLabels.push(`${yyyy}-${mm}`);
  }

  if (monthlyHistory.length < 2) {
    // Flat projection — no growth data available
    const predictedMonths = predictedMonthLabels.map((month) => ({
      month,
      predictedSpend: currentMonthSpend,
    }));
    return { currentMonthSpend, predictedMonths };
  }

  // Compute month-over-month growth rates from historical data
  const growthRates = [];
  for (let i = 1; i < monthlyHistory.length; i++) {
    const prev = monthlyHistory[i - 1].total;
    const curr = monthlyHistory[i].total;
    if (prev > 0) {
      growthRates.push((curr - prev) / prev);
    }
  }

  const meanRate =
    growthRates.length > 0
      ? growthRates.reduce((sum, r) => sum + r, 0) / growthRates.length
      : 0;

  // Apply growth rate iteratively for 3 months
  let projected = currentMonthSpend;
  const predictedMonths = predictedMonthLabels.map((month) => {
    projected = Math.round(projected * (1 + meanRate) * 100) / 100;
    return { month, predictedSpend: projected };
  });

  return { currentMonthSpend, predictedMonths };
}

/**
 * Returns cost-saving recommendations based on duplicate subscriptions,
 * high-cost outliers, and inactive subscriptions.
 *
 * @param {import('mongoose').Types.ObjectId} userId - The authenticated user's ObjectId
 * @returns {Promise<Array<{
 *   type: string,
 *   description: string,
 *   serviceName: string,
 *   potentialSavings: number
 * }>>}
 */
async function getRecommendations(userId) {
  const recommendations = [];

  // ── Pass 1: Duplicate subscriptions ────────────────────────────────────────
  // Group active subscriptions by (lowercase serviceName, lowercase category).
  // For groups with more than 1 member, savings = sum of all costs minus the lowest.
  const duplicateGroups = await Subscription.aggregate([
    { $match: { userId, status: 'active' } },
    {
      $group: {
        _id: {
          serviceName: { $toLower: '$serviceName' },
          category: { $toLower: { $ifNull: ['$category', ''] } },
        },
        count: { $sum: 1 },
        totalCost: { $sum: '$monthlyCost' },
        minCost: { $min: '$monthlyCost' },
        // Keep a representative original-case serviceName for the description
        originalName: { $first: '$serviceName' },
        allCosts: { $push: '$monthlyCost' },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of duplicateGroups) {
    const potentialSavings =
      Math.round((group.totalCost - group.minCost) * 100) / 100;
    recommendations.push({
      type: 'duplicate',
      description: `You have ${group.count} active ${group.originalName} subscriptions`,
      serviceName: group.originalName,
      potentialSavings,
    });
  }

  // ── Pass 2: High-cost subscriptions (above the mean) ──────────────────────
  const [meanResult] = await Subscription.aggregate([
    { $match: { userId, status: 'active' } },
    { $group: { _id: null, mean: { $avg: '$monthlyCost' } } },
  ]);

  if (meanResult && meanResult.mean > 0) {
    const mean = meanResult.mean;
    const highCostSubs = await Subscription.find({
      userId,
      status: 'active',
      monthlyCost: { $gt: mean },
    }).lean();

    for (const sub of highCostSubs) {
      const potentialSavings = Math.round((sub.monthlyCost - mean) * 100) / 100;
      recommendations.push({
        type: 'high_cost',
        description: `${sub.serviceName} costs $${sub.monthlyCost.toFixed(2)}/mo, which is above your average of $${mean.toFixed(2)}/mo`,
        serviceName: sub.serviceName,
        potentialSavings,
      });
    }
  }

  // ── Pass 3: Inactive subscriptions ─────────────────────────────────────────
  const inactiveSubs = await Subscription.find({
    userId,
    status: 'inactive',
  }).lean();

  for (const sub of inactiveSubs) {
    recommendations.push({
      type: 'inactive',
      description: `${sub.serviceName} is inactive but costs $${sub.monthlyCost.toFixed(2)}/mo`,
      serviceName: sub.serviceName,
      potentialSavings: sub.monthlyCost,
    });
  }

  return recommendations;
}

module.exports = { getMonthlySummary, getCategoryBreakdown, getSpendingPrediction, getRecommendations };

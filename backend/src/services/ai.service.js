'use strict';

const Subscription = require('../models/Subscription');

/**
 * Generate AI-powered insights for a given user.
 *
 * Rules applied (in order):
 *   Rule 1 – High spending: sum of active monthlyCost > 5000
 *   Rule 2 – Renewal alert:  renewalDate ∈ [today, today + 3 days]
 *   Rule 3 – Unused service: status === 'inactive'
 *
 * The result array is capped at 20 items.
 *
 * @param {import('mongoose').Types.ObjectId|string} userId
 * @returns {Promise<Array<{ type: string, message: string, data: object }>>}
 */
async function getInsights(userId) {
  const insights = [];

  // -------------------------------------------------------------------------
  // Rule 1: high_spending — active monthly spend exceeds $5,000
  // -------------------------------------------------------------------------
  const spendAgg = await Subscription.aggregate([
    { $match: { userId: typeof userId === 'string'
        ? new (require('mongoose').Types.ObjectId)(userId)
        : userId, status: 'active' } },
    { $group: { _id: null, total: { $sum: '$monthlyCost' } } },
  ]);

  const activeTotal = spendAgg.length > 0 ? spendAgg[0].total : 0;

  if (activeTotal > 5000) {
    const roundedTotal = Math.round(activeTotal * 100) / 100;
    insights.push({
      type: 'high_spending',
      message: `Your monthly spend of $${roundedTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} exceeds the $5,000 threshold`,
      data: { total: roundedTotal },
    });
  }

  // -------------------------------------------------------------------------
  // Rule 2: renewal_alert — renewalDate falls within [today, today + 3 days]
  // -------------------------------------------------------------------------
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // start of today (local midnight)
  const in3Days = new Date(today);
  in3Days.setDate(today.getDate() + 3);
  // Make the upper bound inclusive by going to end of the 3rd day
  const in3DaysEnd = new Date(in3Days);
  in3DaysEnd.setHours(23, 59, 59, 999);

  const renewingSubs = await Subscription.find({
    userId,
    renewalDate: { $gte: today, $lte: in3DaysEnd },
  }).lean();

  for (const sub of renewingSubs) {
    // Calculate the number of days until renewal
    const renewalDate = new Date(sub.renewalDate);
    const renewalDay = new Date(renewalDate.getFullYear(), renewalDate.getMonth(), renewalDate.getDate());
    const diffMs = renewalDay.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    const dayLabel = diffDays === 0
      ? 'today'
      : diffDays === 1
        ? 'in 1 day'
        : `in ${diffDays} days`;

    insights.push({
      type: 'renewal_alert',
      message: `${sub.serviceName} renews ${dayLabel}`,
      data: sub,
    });
  }

  // -------------------------------------------------------------------------
  // Rule 3: unused_service — status is 'inactive'
  // -------------------------------------------------------------------------
  const inactiveSubs = await Subscription.find({
    userId,
    status: 'inactive',
  }).lean();

  for (const sub of inactiveSubs) {
    const cost = Math.round((sub.monthlyCost ?? 0) * 100) / 100;
    insights.push({
      type: 'unused_service',
      message: `${sub.serviceName} is inactive but costs $${cost.toFixed(2)}/mo`,
      data: sub,
    });
  }

  // -------------------------------------------------------------------------
  // Cap at 20 items
  // -------------------------------------------------------------------------
  return insights.slice(0, 20);
}

module.exports = { getInsights };

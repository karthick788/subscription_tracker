'use strict';

const cron = require('node-cron');
const Subscription = require('../models/Subscription');
const { sendRenewalReminder } = require('../services/email.service');
const logger = require('../utils/logger');

/**
 * Schedules a daily cron job at 09:00 AM UTC that sends renewal reminder
 * emails for subscriptions renewing within the next 1–3 days.
 *
 * Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6
 */
function scheduleRenewalReminders() {
  // Run every day at 09:00 AM UTC (Requirement 15.1)
  cron.schedule('0 9 * * *', async () => {
    logger.info('[reminders] Running renewal reminder job');

    // Compute date window: tomorrow and 3 days from now (Requirement 15.2)
    const now = new Date();

    const tomorrow = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
    );

    const in3 = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 3, 23, 59, 59, 999)
    );

    let subscriptions;
    try {
      // Query active subscriptions renewing within the window (Requirement 15.3)
      subscriptions = await Subscription.find({
        status: 'active',
        renewalDate: { $gte: tomorrow, $lte: in3 },
      }).populate('userId', 'name email');
    } catch (err) {
      logger.error(`[reminders] Failed to query subscriptions: ${err.message}`);
      return;
    }

    logger.info(`[reminders] Found ${subscriptions.length} subscription(s) due for reminder`);

    // Send a reminder email for each subscription (Requirement 15.4, 15.5, 15.6)
    for (const sub of subscriptions) {
      try {
        await sendRenewalReminder(sub.userId, sub);
        logger.info(
          `[reminders] Reminder sent to ${sub.userId.email} for "${sub.serviceName}"`
        );
      } catch (err) {
        // Log error and continue — one failure must not stop remaining reminders
        // (Requirement 15.6)
        logger.error(
          `[reminders] Failed to send reminder for "${sub.serviceName}" to ${sub.userId?.email}: ${err.message}`
        );
      }
    }

    logger.info('[reminders] Renewal reminder job completed');
  });

  logger.info('[reminders] Renewal reminder cron job scheduled (0 9 * * *)');
}

module.exports = { scheduleRenewalReminders };

'use strict';

const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

// ─── Transporter Initialization ───────────────────────────────────────────────
// All four SMTP vars are required.  If any is missing we disable the service
// gracefully rather than crashing the server (Requirement 16.1, 16.5).

const REQUIRED_VARS = ['EMAIL_HOST', 'EMAIL_PORT', 'EMAIL_USER', 'EMAIL_PASS'];

let transporter = null;

const missingVars = REQUIRED_VARS.filter((v) => !process.env[v]);

if (missingVars.length > 0) {
  logger.warn(`Email service misconfigured: ${missingVars.join(', ')}`);
} else {
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    // Use secure (TLS) when port is 465; otherwise use STARTTLS
    secure: Number(process.env.EMAIL_PORT) === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

// ─── Helper: format a Date (or date string) as YYYY-MM-DD ─────────────────────
function formatDateYMD(date) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ─── sendRenewalReminder ───────────────────────────────────────────────────────
/**
 * Sends an HTML email reminder to `user` about an upcoming `subscription` renewal.
 *
 * @param {{ email: string, name?: string }} user
 * @param {{ serviceName: string, renewalDate: Date|string, monthlyCost: number }} subscription
 * @returns {Promise<void>}
 */
async function sendRenewalReminder(user, subscription) {
  // If transporter was not initialized due to missing config, skip silently.
  // (Requirement 16.5)
  if (!transporter) {
    return;
  }

  const { serviceName, renewalDate, monthlyCost } = subscription;
  const formattedDate = formatDateYMD(renewalDate);
  const formattedCost = `$${Number(monthlyCost).toFixed(2)}`;

  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const to = user.email;
  const subject = `Subscription Renewal Reminder: ${serviceName}`;

  // HTML body includes serviceName, renewalDate (YYYY-MM-DD), and $monthlyCost
  // (Requirement 16.2, 16.4)
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 0;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0"
               style="background-color: #ffffff; border-radius: 8px; overflow: hidden;
                      box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background-color: #4f46e5; padding: 24px 32px;">
              <h1 style="color: #ffffff; margin: 0; font-size: 22px;">SubTrack AI</h1>
              <p style="color: #c7d2fe; margin: 4px 0 0; font-size: 14px;">Renewal Reminder</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <p style="font-size: 16px; color: #374151; margin: 0 0 16px;">
                ${user.name ? `Hi ${user.name},` : 'Hi there,'}
              </p>
              <p style="font-size: 15px; color: #374151; margin: 0 0 24px;">
                Your <strong>${serviceName}</strong> subscription is coming up for renewal soon.
                Here are the details:
              </p>
              <!-- Detail table -->
              <table width="100%" cellpadding="12" cellspacing="0"
                     style="background-color: #f9fafb; border-radius: 6px; margin-bottom: 24px;">
                <tr>
                  <td style="font-size: 14px; color: #6b7280; width: 50%;">Service</td>
                  <td style="font-size: 14px; color: #111827; font-weight: bold;">${serviceName}</td>
                </tr>
                <tr>
                  <td style="font-size: 14px; color: #6b7280;">Renewal Date</td>
                  <td style="font-size: 14px; color: #111827; font-weight: bold;">${formattedDate}</td>
                </tr>
                <tr>
                  <td style="font-size: 14px; color: #6b7280;">Monthly Cost</td>
                  <td style="font-size: 14px; color: #111827; font-weight: bold;">${formattedCost}</td>
                </tr>
              </table>
              <p style="font-size: 14px; color: #6b7280; margin: 0;">
                Log in to SubTrack AI to manage your subscriptions and stay on top of your spending.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 16px 32px; border-top: 1px solid #e5e7eb;">
              <p style="font-size: 12px; color: #9ca3af; margin: 0; text-align: center;">
                You are receiving this email because you have an active subscription tracked in SubTrack AI.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`.trim();

  try {
    await transporter.sendMail({ from, to, subject, html });
    // Requirement 16.5 (success log from cron context) / 15.5
    logger.info(`Reminder sent for ${serviceName} to ${to}`);
  } catch (err) {
    // Requirement 16.6: log and rethrow so the caller can decide how to handle
    logger.error(`Failed to send reminder for ${serviceName} to ${to}: ${err.message}`);
    throw err;
  }
}

module.exports = { sendRenewalReminder };

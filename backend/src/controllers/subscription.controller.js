'use strict';

const mongoose = require('mongoose');
const Subscription = require('../models/Subscription');
const asyncHandler = require('../utils/asyncHandler');

/**
 * POST /api/subscriptions
 *
 * Creates a new Subscription for the authenticated user.
 * Required fields: serviceName, monthlyCost, billingCycle, startDate
 * userId is set from req.user._id (populated by auth middleware).
 *
 * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5
 */
const createSubscription = asyncHandler(async (req, res) => {
  const { serviceName, category, monthlyCost, billingCycle, startDate, renewalDate, paymentMethod, notes } = req.body;

  // Requirement 8.3 — validate required fields are present
  const missing = [];
  if (!serviceName) missing.push('serviceName');
  if (monthlyCost === undefined || monthlyCost === null) missing.push('monthlyCost');
  if (!billingCycle) missing.push('billingCycle');
  if (!startDate) missing.push('startDate');

  if (missing.length > 0) {
    return res.status(400).json({
      errors: missing.map((field) => ({ field, message: `${field} is required` })),
    });
  }

  // Requirement 8.5 — userId comes from the authenticated user (JWT)
  const subscription = await Subscription.create({
    userId: req.user._id,
    serviceName,
    category,
    monthlyCost,
    billingCycle,
    startDate,
    renewalDate,
    paymentMethod,
    notes,
  });

  // Requirement 8.1 — return 201 with created doc; toJSON transform adds alias fields
  return res.status(201).json(subscription.toJSON());
});

/**
 * Escapes special regex characters in a string so it can be used safely
 * inside a MongoDB $regex expression.
 *
 * @param {string} str - Raw user-supplied string
 * @returns {string} String with regex special characters escaped
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/subscriptions
 *
 * Returns Subscription documents owned by the authenticated user with
 * optional filtering, search, and pagination.
 *
 * Query parameters:
 *   category (string)  – case-insensitive exact match on category
 *   status   (string)  – exact match on status; must be 'active' or 'inactive'
 *   search   (string)  – case-insensitive substring match on serviceName (max 100 chars)
 *   page     (integer) – page number, defaults to 1
 *   limit    (integer) – items per page, defaults to 10, clamped to max 100
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 18.1–18.7, 19.1–19.5
 */
const getSubscriptions = asyncHandler(async (req, res) => {
  const { category, status, search, page: pageParam, limit: limitParam } = req.query;

  // --- Requirement 18.5: validate status value if provided ---
  if (status !== undefined) {
    if (status !== 'active' && status !== 'inactive') {
      return res.status(400).json({ message: 'status must be one of: active, inactive' });
    }
  }

  // --- Build filter object (Requirements 18.1–18.4) ---
  // Start with ownership filter (Requirement 9.1)
  const filter = { userId: req.user._id };

  // Requirement 18.2 — exact status match
  if (status !== undefined) {
    filter.status = status;
  }

  // Requirement 18.1 — case-insensitive exact match on category
  if (category !== undefined) {
    const escapedCategory = escapeRegex(category);
    filter.category = { $regex: '^' + escapedCategory + '$', $options: 'i' };
  }

  // Requirement 18.3 — case-insensitive substring match on serviceName (max 100 chars)
  if (search !== undefined) {
    const truncatedSearch = search.slice(0, 100);
    const escapedSearch = escapeRegex(truncatedSearch);
    filter.serviceName = { $regex: escapedSearch, $options: 'i' };
  }

  // --- Parse and validate pagination params (Requirements 19.1–19.5) ---
  let page = parseInt(pageParam, 10);
  let limit = parseInt(limitParam, 10);

  // Requirement 19.2 — default page=1 for absent, non-integer, or out-of-range values
  if (isNaN(page) || page <= 0) {
    page = 1;
  }

  // Requirement 19.2, 19.5 — default limit=10 for absent, non-integer, or out-of-range values
  if (isNaN(limit) || limit <= 0) {
    limit = 10;
  }

  // Clamp limit to maximum of 100 (Requirement 19.1)
  if (limit > 100) {
    limit = 100;
  }

  // --- Execute queries (Requirement 19.3 — pagination applied after filter/sort) ---
  // Get total count for pagination metadata (Requirement 19.1)
  const total = await Subscription.countDocuments(filter);

  // Calculate total pages
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  // Requirement 9.2 — sort newest first; skip/limit for pagination
  const subscriptions = await Subscription.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  // Requirement 19.1, 19.4 — return data + pagination metadata
  // When page > totalPages && totalPages > 0, data will be empty array naturally
  return res.status(200).json({
    data: subscriptions.map((s) => s.toJSON()),
    pagination: {
      total,
      page,
      totalPages,
      limit,
    },
  });
});

/**
 * GET /api/subscriptions/:id
 *
 * Returns a single Subscription owned by the authenticated user.
 * Validates ObjectId format before querying; enforces ownership via userId filter.
 *
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
 */
const getSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Requirement 10.4 — validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid subscription ID format' });
  }

  // Requirement 10.1, 10.3 — ownership enforced by including userId in filter
  const subscription = await Subscription.findOne({ _id: id, userId: req.user._id });

  // Requirement 10.2 — 404 when not found or not owned
  if (!subscription) {
    return res.status(404).json({ message: 'Subscription not found' });
  }

  // Requirement 10.5 — return 200 with doc; toJSON transform adds alias fields
  return res.status(200).json(subscription.toJSON());
});

/**
 * PUT /api/subscriptions/:id
 *
 * Updates allowed fields on a Subscription owned by the authenticated user.
 * userId is not updatable. Rejects requests with no valid updatable fields.
 *
 * Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6
 */
const updateSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid subscription ID format' });
  }

  // Requirement 11.4 — ownership check; 404 if not owned or non-existent
  const existing = await Subscription.findOne({ _id: id, userId: req.user._id });
  if (!existing) {
    return res.status(404).json({ message: 'Subscription not found' });
  }

  // Requirement 11.1, 11.2 — build update from allowed fields only; userId is excluded
  const ALLOWED_FIELDS = [
    'serviceName',
    'category',
    'monthlyCost',
    'billingCycle',
    'startDate',
    'renewalDate',
    'status',
    'paymentMethod',
    'notes',
  ];

  const updateObj = {};
  for (const field of ALLOWED_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      updateObj[field] = req.body[field];
    }
  }

  // Requirement 11.3 — reject if no valid fields provided
  if (Object.keys(updateObj).length === 0) {
    return res.status(400).json({ message: 'No valid fields to update' });
  }

  // Requirement 11.5, 11.6 — apply update with validation, return updated doc
  const updated = await Subscription.findOneAndUpdate(
    { _id: id, userId: req.user._id },
    { $set: updateObj },
    { new: true, runValidators: true }
  );

  return res.status(200).json(updated.toJSON());
});

/**
 * DELETE /api/subscriptions/:id
 *
 * Deletes a Subscription owned by the authenticated user.
 * Enforces ownership via userId filter; 404 if not found or not owned.
 *
 * Requirements: 12.1, 12.2, 12.3, 12.4
 */
const deleteSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid subscription ID format' });
  }

  // Requirement 12.3 — ownership check; 404 if not owned or non-existent
  const existing = await Subscription.findOne({ _id: id, userId: req.user._id });
  if (!existing) {
    return res.status(404).json({ message: 'Subscription not found' });
  }

  // Requirement 12.1, 12.2 — delete and confirm removal
  await Subscription.findOneAndDelete({ _id: id, userId: req.user._id });

  // Requirement 12.4 — return 200 with confirmation message
  return res.status(200).json({ message: 'Subscription removed' });
});

module.exports = { createSubscription, getSubscriptions, getSubscription, updateSubscription, deleteSubscription };

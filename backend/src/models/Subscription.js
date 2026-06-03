'use strict';

const mongoose = require('mongoose');

const { Schema } = mongoose;

const subscriptionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    serviceName: {
      type: String,
      required: [true, 'Service name is required'],
      maxlength: [100, 'Service name cannot exceed 100 characters'],
      trim: true,
    },
    category: {
      type: String,
      maxlength: [50, 'Category cannot exceed 50 characters'],
      trim: true,
    },
    monthlyCost: {
      type: Number,
      required: [true, 'Monthly cost is required'],
      min: [0, 'Monthly cost cannot be negative'],
      max: [999999.99, 'Monthly cost cannot exceed 999999.99'],
      get: (v) => (v !== null && v !== undefined ? Math.round(v * 100) / 100 : v),
    },
    billingCycle: {
      type: String,
      required: [true, 'Billing cycle is required'],
      enum: {
        values: ['monthly', 'quarterly', 'yearly'],
        message: 'Billing cycle must be one of: monthly, quarterly, yearly',
      },
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    renewalDate: {
      type: Date,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'inactive'],
        message: 'Status must be either active or inactive',
      },
      default: 'active',
      index: true,
    },
    paymentMethod: {
      type: String,
      maxlength: [50, 'Payment method cannot exceed 50 characters'],
    },
    notes: {
      type: String,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
    // Enable getters so monthlyCost getter fires on toObject/toJSON
    toObject: { getters: true },
    toJSON: {
      getters: true,
      transform(doc, ret) {
        // Append frontend alias fields alongside canonical names
        ret.id = ret._id;
        ret.name = ret.serviceName;
        ret.cost = ret.monthlyCost;
        ret.nextBillingDate = ret.renewalDate;
        return ret;
      },
    },
  }
);

// Compound indexes for analytics query patterns
subscriptionSchema.index({ userId: 1, status: 1 });
subscriptionSchema.index({ userId: 1, renewalDate: 1 });

const Subscription = mongoose.model('Subscription', subscriptionSchema);

// ---------------------------------------------------------------------------
// Cascade-delete: when a User document is deleted via deleteOne(), remove all
// Subscription documents that belong to that user.
// ---------------------------------------------------------------------------
const User = require('./User');

User.schema.pre('deleteOne', { document: false, query: true }, async function cascadeDeleteSubscriptions() {
  // `this` is the Mongoose Query; retrieve the filter to find which user is
  // being deleted so we can cascade the delete to their subscriptions.
  const filter = this.getFilter();
  // Resolve the userId from the query filter — it may be stored under _id or id
  const userId = filter._id || filter.id;
  if (userId) {
    await Subscription.deleteMany({ userId });
  }
});

module.exports = Subscription;

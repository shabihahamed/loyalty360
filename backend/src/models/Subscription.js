const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    plan: { type: String, enum: ['free', 'pro'], default: 'pro' },
    // Polar's status strings are stored as received; we map them to "paid or not" in the billing service
    status: { type: String, default: 'incomplete' },
    polarCustomerId: { type: String },
    polarSubscriptionId: { type: String },
    productId: { type: String },
    polarModifiedAt: { type: Date }, // used to ignore webhook events that arrive out of order
    currentPeriodEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
  },
  { timestamps: true }
);

subscriptionSchema.index({ businessId: 1, createdAt: -1 });
subscriptionSchema.index({ polarSubscriptionId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Subscription', subscriptionSchema);

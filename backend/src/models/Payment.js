const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
    polarOrderId: { type: String },
    amount: { type: Number, min: 0 }, // minor units (cents), as Polar reports it
    currency: { type: String, default: 'usd', lowercase: true },
    status: { type: String, enum: ['pending', 'paid', 'refunded', 'failed'], default: 'pending' },
  },
  { timestamps: true }
);

paymentSchema.index({ businessId: 1, createdAt: -1 });
paymentSchema.index({ polarOrderId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Payment', paymentSchema);

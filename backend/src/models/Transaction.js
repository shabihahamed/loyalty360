const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    cashierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['purchase', 'redemption', 'adjustment'], required: true },
    amount: { type: Number, default: 0, min: 0 }, // money spent (purchases only)
    points: { type: Number, required: true }, // signed: + earned, - redeemed
    note: { type: String, trim: true },
  },
  { timestamps: true }
);

transactionSchema.index({ businessId: 1, createdAt: -1 });
transactionSchema.index({ businessId: 1, customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);

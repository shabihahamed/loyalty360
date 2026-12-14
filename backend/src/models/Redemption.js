const mongoose = require('mongoose');

const redemptionSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    rewardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reward', required: true },
    cashierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pointsSpent: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['completed', 'cancelled'], default: 'completed' },
  },
  { timestamps: true }
);

redemptionSchema.index({ businessId: 1, createdAt: -1 });

module.exports = mongoose.model('Redemption', redemptionSchema);

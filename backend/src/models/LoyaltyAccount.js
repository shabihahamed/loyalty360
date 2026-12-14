const mongoose = require('mongoose');

const isInt = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const loyaltyAccountSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, immutable: true },
    pointsBalance: { type: Number, default: 0, min: 0, validate: isInt },
    lifetimePoints: { type: Number, default: 0, min: 0, validate: isInt },
  },
  { timestamps: true }
);

// One loyalty account per customer per business
loyaltyAccountSchema.index({ businessId: 1, customerId: 1 }, { unique: true });

module.exports = mongoose.model('LoyaltyAccount', loyaltyAccountSchema);

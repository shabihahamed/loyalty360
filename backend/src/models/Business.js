const mongoose = require('mongoose');
const crypto = require('crypto');

// A Business is a TENANT. Its businessId is copied onto every tenant-owned document.
const businessSchema = new mongoose.Schema(
  {
    businessId: {
      type: String,
      unique: true,
      immutable: true,
      default: () => `biz_${crypto.randomBytes(4).toString('hex')}`,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    industry: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    plan: { type: String, enum: ['free', 'pro'], default: 'free' },
    loyaltyRules: {
      spendPerPoint: { type: Number, default: 100, min: 1 }, // spend 100 -> earn 1 point
      currency: { type: String, default: 'LKR' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Business', businessSchema);

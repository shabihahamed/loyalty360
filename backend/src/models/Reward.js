const mongoose = require('mongoose');

const rewardSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    pointsCost: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'pointsCost must be a whole number' },
    },
    stock: { type: Number, default: null, min: 0 }, // null = unlimited
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

rewardSchema.index({ businessId: 1, isActive: 1 });

module.exports = mongoose.model('Reward', rewardSchema);

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    // null only for platform admins, who do not belong to a tenant
    businessId: {
      type: String,
      index: true,
      default: null,
      required: function () {
        return this.role !== 'admin';
      },
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'owner', 'cashier', 'customer'], required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);

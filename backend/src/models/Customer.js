const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true }, // international format, e.g. +9477...
    email: { type: String, trim: true, lowercase: true },
    consent: {
      optedIn: { type: Boolean, default: false },
      channel: { type: String, enum: ['whatsapp', 'sms'], default: 'whatsapp' },
      optedInAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// A phone number is unique inside one business, but may repeat across businesses.
customerSchema.index({ businessId: 1, phone: 1 }, { unique: true });
customerSchema.index({ businessId: 1, name: 1 });

module.exports = mongoose.model('Customer', customerSchema);

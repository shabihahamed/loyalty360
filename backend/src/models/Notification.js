const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, immutable: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    channel: { type: String, enum: ['whatsapp', 'sms'], required: true },
    type: { type: String, enum: ['welcome', 'purchase', 'redemption', 'other'], default: 'other' },
    provider: { type: String, enum: ['whatsapp', 'console'], required: true }, // who really handled it
    to: { type: String, required: true },
    body: { type: String, required: true },
    status: {
      type: String,
      enum: ['queued', 'sent', 'delivered', 'read', 'failed', 'skipped'],
      default: 'queued',
    },
    skippedReason: { type: String }, // e.g. "no consent", "plan does not allow messaging"
    providerMessageId: { type: String },
    error: { type: String },
  },
  { timestamps: true }
);

notificationSchema.index({ businessId: 1, createdAt: -1 });
notificationSchema.index({ providerMessageId: 1 }, { sparse: true });

module.exports = mongoose.model('Notification', notificationSchema);

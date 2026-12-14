const mongoose = require('mongoose');

// Every incoming webhook is stored first. The unique index makes processing idempotent:
// if a provider re-sends the same event, the insert fails and we skip it.
const webhookEventSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ['polar', 'messaging'], required: true },
    eventId: { type: String, required: true },
    type: { type: String },
    businessId: { type: String }, // filled in once we know which tenant the event belongs to
    payload: { type: mongoose.Schema.Types.Mixed },
    processed: { type: Boolean, default: false },
    processedAt: { type: Date },
    error: { type: String },
  },
  { timestamps: true }
);

webhookEventSchema.index({ source: 1, eventId: 1 }, { unique: true });

module.exports = mongoose.model('WebhookEvent', webhookEventSchema);

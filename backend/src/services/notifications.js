const { Notification, WebhookEvent } = require('../models');
const { getProvider } = require('./whatsapp');
const { hasPaidPlan } = require('./billing');

// The texts customers receive
const messages = {
  welcome: (business, customer) =>
    `Welcome to ${business.name}, ${customer.name}! You are now part of our loyalty program. ` +
    `Earn 1 point for every ${business.loyaltyRules?.currency ?? 'LKR'} ${business.loyaltyRules?.spendPerPoint ?? 100} you spend.`,
  purchase: (business, customer, pointsEarned, balance) =>
    pointsEarned > 0
      ? `Thanks for shopping at ${business.name}, ${customer.name}! You earned ${pointsEarned} points. Your balance is now ${balance} points.`
      : `Thanks for shopping at ${business.name}, ${customer.name}! Your balance is ${balance} points.`,
  redemption: (business, customer, reward, balance) =>
    `Hi ${customer.name}, you redeemed "${reward.name}" for ${reward.pointsCost} points at ${business.name}. Your balance is now ${balance} points.`,
};

// Sends a message to a customer ONLY IF all checks pass (the two green boxes in the architecture diagram):
//   1) the customer opted in (consent)   2) the business plan includes messaging (paid entitlement)
// Every attempt, even a skipped one, is saved in `notifications`.
// This function never throws: a messaging problem must never break a purchase.
async function notifyCustomer({ business, customer, type, body, template }) {
  try {
    const provider = getProvider();
    const channel = customer.consent?.channel || 'whatsapp';
    const base = {
      businessId: business.businessId,
      customerId: customer._id,
      channel,
      type,
      provider: provider.name,
      to: customer.phone,
      body: template ? `[template: ${template.name}]` : body,
    };

    let skippedReason = null;
    if (!customer.consent?.optedIn) skippedReason = 'Customer has not opted in to messages';
    else if (!hasPaidPlan(business)) skippedReason = 'Business plan does not include messaging';
    else if (channel !== 'whatsapp') skippedReason = `Channel "${channel}" is not supported yet`;
    if (skippedReason) return await Notification.create({ ...base, status: 'skipped', skippedReason });

    const notification = await Notification.create({ ...base, status: 'queued' });
    try {
      const result = template
        ? await provider.sendTemplate(customer.phone, template.name, template.language)
        : await provider.sendText(customer.phone, body);
      return await Notification.findByIdAndUpdate(
        notification._id,
        { $set: { status: 'sent', providerMessageId: result.providerMessageId } },
        { returnDocument: 'after' }
      );
    } catch (err) {
      return await Notification.findByIdAndUpdate(
        notification._id,
        { $set: { status: 'failed', error: String(err.message).slice(0, 500) } },
        { returnDocument: 'after' }
      );
    }
  } catch (err) {
    console.error('Could not record notification:', err.message);
    return null;
  }
}

// Short version for API responses
const summarize = (n) =>
  n ? { id: String(n._id), status: n.status, provider: n.provider, skippedReason: n.skippedReason, error: n.error } : null;

// ---- delivery receipts coming back from WhatsApp (sent -> delivered -> read, or failed)
// A status may only move FORWARD, so a late "delivered" can never overwrite "read".
const CAN_MOVE_FROM = {
  sent: ['queued'],
  delivered: ['queued', 'sent'],
  read: ['queued', 'sent', 'delivered'],
  failed: ['queued', 'sent'],
};

async function applyDeliveryStatus(s) {
  const allowedFrom = CAN_MOVE_FROM[s.status];
  if (!allowedFrom || !s.id) return 'ignored';

  const eventId = `${s.id}:${s.status}`;
  let record;
  try {
    record = await WebhookEvent.create({ source: 'messaging', eventId, type: `message.${s.status}`, payload: s });
  } catch (err) {
    if (err.code !== 11000) throw err;
    record = await WebhookEvent.findOne({ source: 'messaging', eventId });
    if (record?.processed) return 'duplicate';
  }

  const set = { status: s.status };
  if (s.status === 'failed') {
    const e = s.errors?.[0] || {};
    set.error = [e.code, e.title || e.message, e.error_data?.details].filter(Boolean).join(' - ').slice(0, 500) || 'Delivery failed';
  }
  const updated = await Notification.findOneAndUpdate(
    { providerMessageId: s.id, status: { $in: allowedFrom } },
    { $set: set },
    { returnDocument: 'after' }
  );
  await WebhookEvent.updateOne(
    { _id: record._id },
    { $set: { processed: true, processedAt: new Date(), businessId: updated?.businessId } }
  );
  return updated ? 'updated' : 'no change';
}

module.exports = { messages, notifyCustomer, summarize, applyDeliveryStatus };

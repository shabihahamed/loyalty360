const { Notification, WebhookEvent } = require('../models');
const { getProvider } = require('./whatsapp');
const { hasPaidPlan } = require('./billing');

// Customer message templates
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

// Send a message only when consent and plan entitlement checks pass.
// Messaging failures must not interrupt the purchase flow.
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

    if (!customer.consent?.optedIn) {
      skippedReason = 'Customer has not opted in to messages';
    } else if (!hasPaidPlan(business)) {
      skippedReason = 'Business plan does not include messaging';
    } else if (channel !== 'whatsapp') {
      skippedReason = `Channel "${channel}" is not supported yet`;
    }

    if (skippedReason) {
      return await Notification.create({
        ...base,
        status: 'skipped',
        skippedReason,
      });
    }

    const notification = await Notification.create({
      ...base,
      status: 'queued',
    });

    let result;

    try {
      result = template
        ? await provider.sendTemplate(
            customer.phone,
            template.name,
            template.language
          )
        : await provider.sendText(customer.phone, body);
    } catch (err) {
      return await Notification.findByIdAndUpdate(
        notification._id,
        {
          $set: {
            status: 'failed',
            error: String(err.message).slice(0, 500),
          },
        },
        { returnDocument: 'after' }
      );
    }

    // Save the provider message ID before processing any pending receipts.
    await Notification.findOneAndUpdate(
      { _id: notification._id, status: 'queued' },
      {
        $set: {
          status: 'sent',
          providerMessageId: result.providerMessageId,
        },
      },
      { returnDocument: 'after' }
    );

    // Process receipts that arrived before the provider ID was saved.
    if (result.providerMessageId) {
      const pendingEvents = await WebhookEvent.find({
        source: 'messaging',
        'payload.id': result.providerMessageId,
        processed: false,
      }).lean();

      for (const event of pendingEvents) {
        try {
          await applyDeliveryStatus(event.payload);
        } catch (err) {
          console.error(
            'Could not process pending WhatsApp receipt:',
            err.message
          );
        }
      }
    }

    return await Notification.findById(notification._id);
  } catch (err) {
    console.error('Could not record notification:', err.message);
    return null;
  }
}

// Short version for API responses
const summarize = (n) =>
  n
    ? {
        id: String(n._id),
        status: n.status,
        provider: n.provider,
        skippedReason: n.skippedReason,
        error: n.error,
      }
    : null;

// Allowed transitions from the current notification status.
// Failed and read are terminal outcomes.
const CAN_MOVE_FROM = {
  sent: ['queued'],
  delivered: ['queued', 'sent'],
  read: ['queued', 'sent', 'delivered'],
  failed: ['queued', 'sent'],
};

// Mark a webhook event as processed.
async function markEventProcessed(record, businessId) {
  await WebhookEvent.updateOne(
    { _id: record._id },
    {
      $set: {
        processed: true,
        processedAt: new Date(),
        ...(businessId ? { businessId } : {}),
      },
    }
  );
}

// Process a WhatsApp delivery receipt.
async function applyDeliveryStatus(s) {
  const allowedFrom = CAN_MOVE_FROM[s.status];

  if (!allowedFrom || !s.id) {
    return 'ignored';
  }

  const eventId = `${s.id}:${s.status}`;
  let record;

  // Store the event first. The unique index prevents duplicate processing.
  try {
    record = await WebhookEvent.create({
      source: 'messaging',
      eventId,
      type: `message.${s.status}`,
      payload: s,
    });
  } catch (err) {
    if (err.code !== 11000) {
      throw err;
    }

    record = await WebhookEvent.findOne({
      source: 'messaging',
      eventId,
    });

    if (!record) {
      return 'pending';
    }

    if (record.processed) {
      return 'duplicate';
    }
  }

  const set = { status: s.status };

  if (s.status === 'failed') {
    const e = s.errors?.[0] || {};

    set.error =
      [
        e.code,
        e.title || e.message,
        e.error_data?.details,
      ]
        .filter(Boolean)
        .join(' - ')
        .slice(0, 500) || 'Delivery failed';
  }

  // Atomically apply the receipt only if the current status allows it.
  const updated = await Notification.findOneAndUpdate(
    {
      providerMessageId: s.id,
      status: { $in: allowedFrom },
    },
    { $set: set },
    { returnDocument: 'after' }
  );

  if (updated) {
    await markEventProcessed(record, updated.businessId);
    return 'updated';
  }

  // No update: determine whether the event is early, duplicate,
  // outdated or affected by a concurrent update.
  const existing = await Notification.findOne({
    providerMessageId: s.id,
  }).lean();

  if (!existing) {
    // Keep the event pending. notifyCustomer will retry it after
    // the provider message ID has been saved.
    return 'pending';
  }

  // Repeated status: this event has already had its effect.
  if (existing.status === s.status) {
    await markEventProcessed(record, existing.businessId);
    return 'no change';
  }

  // Read and failed are terminal outcomes. Do not overwrite them.
  if (existing.status === 'read' || existing.status === 'failed') {
    await markEventProcessed(record, existing.businessId);
    return 'no change';
  }

  // Older receipts must not reverse a more advanced delivery status.
  if (
    (s.status === 'sent' &&
      ['delivered', 'read'].includes(existing.status)) ||
    (s.status === 'delivered' &&
      existing.status === 'read') ||
    (s.status === 'failed' &&
      ['delivered', 'read'].includes(existing.status))
  ) {
    await markEventProcessed(record, existing.businessId);
    return 'no change';
  }

  // A concurrent update may have happened. Leave the event retryable.
  return 'pending';
}

module.exports = {
  messages,
  notifyCustomer,
  summarize,
  applyDeliveryStatus,
};

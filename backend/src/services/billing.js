const { Business, Subscription, Payment } = require('../models');

// A business gets the paid ("pro") plan only while Polar reports one of these statuses.
const PAID_STATUSES = ['active', 'trialing'];

const SUBSCRIPTION_EVENTS = new Set([
  'subscription.created',
  'subscription.active',
  'subscription.updated',
  'subscription.canceled',
  'subscription.uncanceled',
  'subscription.revoked',
  'subscription.past_due',
  'subscription.paused',
  'subscription.resumed',
  'subscription.cycled',
]);

const hasPaidPlan = (business) => business?.plan === 'pro';

// We tell Polar which business is buying in two ways (external customer id AND metadata),
// so either one is enough to find the tenant again when a webhook arrives.
function resolveBusinessId(payload) {
  const id = payload?.metadata?.businessId || payload?.customer?.external_id || payload?.customer_external_id;
  return typeof id === 'string' && id.startsWith('biz_') ? id : null;
}

// The plan is always RE-DERIVED from the stored subscriptions, so the order in which
// webhooks arrive can never leave a business on the wrong plan.
async function recomputePlan(businessId) {
  const paid = await Subscription.exists({ businessId, status: { $in: PAID_STATUSES } });
  const plan = paid ? 'pro' : 'free';
  await Business.updateOne({ businessId }, { $set: { plan } });
  return plan;
}

async function syncSubscription(sub, forcedBusinessId) {
  const businessId = forcedBusinessId || resolveBusinessId(sub);
  if (!businessId) return { note: 'subscription has no businessId, ignored' };
  if (!(await Business.exists({ businessId }))) return { businessId, note: 'unknown business, ignored' };

  const modifiedAt = new Date(sub.modified_at || sub.created_at || Date.now());
  const existing = await Subscription.findOne({ polarSubscriptionId: sub.id }).lean();
  if (existing?.polarModifiedAt && modifiedAt < existing.polarModifiedAt) {
    return { businessId, note: 'stale event (older than stored state), ignored' };
  }

  await Subscription.findOneAndUpdate(
    { polarSubscriptionId: sub.id },
    {
      $set: {
        status: sub.status,
        plan: 'pro',
        polarCustomerId: sub.customer_id,
        productId: sub.product_id,
        currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end) : undefined,
        cancelAtPeriodEnd: !!sub.cancel_at_period_end,
        polarModifiedAt: modifiedAt,
      },
      $setOnInsert: { businessId }, // businessId never changes after creation
    },
    { upsert: true, returnDocument: 'after' }
  );
  const plan = await recomputePlan(businessId);
  return { businessId, note: `plan is now ${plan}` };
}

async function recordPayment(order) {
  const linked = order.subscription_id
    ? await Subscription.findOne({ polarSubscriptionId: order.subscription_id }).lean()
    : null;
  const businessId = resolveBusinessId(order) || linked?.businessId;
  if (!businessId) return { note: 'order has no businessId, ignored' };

  const set = {
    amount: order.total_amount,
    currency: String(order.currency || 'usd').toLowerCase(),
    status: 'paid',
  };
  if (linked) set.subscriptionId = linked._id;
  await Payment.findOneAndUpdate(
    { polarOrderId: order.id },
    { $set: set, $setOnInsert: { businessId } },
    { upsert: true }
  );
  return { businessId, note: 'payment recorded' };
}

// Every handler below is IDEMPOTENT: running the same event twice gives the same result.
async function handlePolarEvent(event) {
  if (SUBSCRIPTION_EVENTS.has(event.type)) return syncSubscription(event.data);
  if (event.type === 'order.paid') return recordPayment(event.data);
  return { note: `event ${event.type} is not used, ignored` };
}

module.exports = { PAID_STATUSES, hasPaidPlan, resolveBusinessId, recomputePlan, syncSubscription, handlePolarEvent };

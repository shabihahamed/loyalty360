const express = require('express');
const { Subscription } = require('../models');
const polarConfig = require('../config/polar');
const { authenticate, authorize } = require('../middleware/auth');
const { PAID_STATUSES, hasPaidPlan, syncSubscription, recomputePlan } = require('../services/billing');
const { tenantQuery } = require('../utils/tenant');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate, authorize('owner'));

const statusPayload = async (req, plan) => {
  const subscription = await Subscription.findOne(tenantQuery(req)).sort({ createdAt: -1 }).lean();
  return { plan, messagingAllowed: plan === 'pro', subscription };
};

// Start a subscription: returns a Polar-hosted checkout URL for the frontend to redirect to.
// The tenant comes from the login (req.tenantId), never from the request body.
router.post('/checkout', async (req, res) => {
  if (!process.env.POLAR_PRODUCT_ID) {
    throw new HttpError(503, 'Billing is not configured: POLAR_PRODUCT_ID is missing in backend/.env');
  }
  if (await Subscription.exists(tenantQuery(req, { status: { $in: PAID_STATUSES } }))) {
    throw new HttpError(409, 'This business already has an active subscription');
  }

  const checkout = await polarConfig.getPolar().checkouts.create({
    products: [process.env.POLAR_PRODUCT_ID],
    external_customer_id: req.tenantId,
    metadata: { businessId: req.tenantId },
    success_url: `${process.env.CLIENT_URL || 'http://localhost:5173'}/billing?checkout=success`,
  });
  res.status(201).json({ url: checkout.url, checkoutId: checkout.id, expiresAt: checkout.expires_at });
});

router.get('/status', async (req, res) => {
  res.json(await statusPayload(req, req.business.plan));
});

// Safety net: asks Polar directly what this business has, in case a webhook was missed
// (for example while the webhook URL is not reachable from the internet).
router.post('/sync', async (req, res) => {
  let state = null;
  try {
    state = await polarConfig.getPolar().customers.getStateExternal(req.tenantId);
  } catch (err) {
    if (err?.statusCode !== 404 && err?.status !== 404 && !/not found|404/i.test(String(err?.message))) throw err;
    // 404 = Polar has no customer for this business yet, which simply means "no subscription"
  }

  const active = state?.active_subscriptions ?? [];
  for (const sub of active) {
    await syncSubscription({ ...sub, customer_id: state.id, product_id: sub.product_id }, req.tenantId);
  }
  await Subscription.updateMany(
    tenantQuery(req, { status: { $in: PAID_STATUSES }, polarSubscriptionId: { $nin: active.map((s) => s.id) } }),
    { $set: { status: 'canceled' } }
  );
  const plan = await recomputePlan(req.tenantId);
  res.json(await statusPayload(req, plan));
});

module.exports = router;

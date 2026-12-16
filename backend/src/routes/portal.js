const express = require('express');
const { Customer, LoyaltyAccount, Transaction, Reward } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { tenantQuery } = require('../utils/tenant');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate, authorize('customer'));

// Customer Portal: a customer sees ONLY their own balance, history and available rewards
router.get('/me', async (req, res) => {
  if (!req.user.customerId) throw new HttpError(403, 'No customer profile is linked to this account');
  const own = { customerId: req.user.customerId };

  const [customer, account, transactions, rewards] = await Promise.all([
    Customer.findOne(tenantQuery(req, { _id: req.user.customerId })).lean(),
    LoyaltyAccount.findOne(tenantQuery(req, own)).lean(),
    Transaction.find(tenantQuery(req, own)).sort({ createdAt: -1 }).limit(20).lean(),
    Reward.find(
  tenantQuery(req, {
    isActive: true,
    $or: [{ stock: null }, { stock: { $gt: 0 } }],
  })
).sort({ pointsCost: 1 }).lean(),
  ]);
  if (!customer) throw new HttpError(404, 'Customer profile not found');

  res.json({
    business: { businessId: req.business.businessId, name: req.business.name },
    customer: { id: String(customer._id), name: customer.name, phone: customer.phone },
    pointsBalance: account?.pointsBalance ?? 0,
    lifetimePoints: account?.lifetimePoints ?? 0,
    transactions,
    rewards,
  });
});

module.exports = router;

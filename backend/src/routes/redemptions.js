const express = require('express');
const { Redemption } = require('../models');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { redemptionSchema } = require('../validators/loyalty');
const { redeemReward } = require('../services/points');
const { messages, notifyCustomer, summarize } = require('../services/notifications');
const { tenantQuery } = require('../utils/tenant');
const { parsePagination } = require('../utils/pagination');

const router = express.Router();
router.use(authenticate, authorize('owner', 'cashier'));

router.post('/', validate(redemptionSchema), async (req, res) => {
  const { customer, reward, account, redemption } = await redeemReward(req, req.body);
  const notification = await notifyCustomer({
    business: req.business,
    customer,
    type: 'redemption',
    body: messages.redemption(req.business, customer, reward, account.pointsBalance),
  });
  res.status(201).json({
    notification: summarize(notification),
    redemption,
    reward: { id: String(reward._id), name: reward.name, pointsCost: reward.pointsCost },
    customer: { id: String(customer._id), name: customer.name },
    pointsBalance: account.pointsBalance,
  });
});

router.get('/', async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const query = tenantQuery(req);
  const [redemptions, total] = await Promise.all([
    Redemption.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('customerId', 'name phone')
      .populate('rewardId', 'name')
      .lean(),
    Redemption.countDocuments(query),
  ]);
  res.json({ page, limit, total, redemptions });
});

module.exports = router;

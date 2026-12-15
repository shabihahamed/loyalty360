const express = require('express');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { purchaseSchema } = require('../validators/loyalty');
const { recordPurchase } = require('../services/points');

const router = express.Router();

// Cashier POS: record a purchase and award points
router.post('/', authenticate, authorize('owner', 'cashier'), validate(purchaseSchema), async (req, res) => {
  const { customer, account, transaction, pointsEarned } = await recordPurchase(req, req.body);
  res.status(201).json({
    pointsEarned,
    pointsBalance: account.pointsBalance,
    customer: { id: String(customer._id), name: customer.name },
    transaction,
  });
});

module.exports = router;

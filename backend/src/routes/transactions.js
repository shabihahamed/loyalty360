const express = require('express');
const { Transaction } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');
const { tenantQuery } = require('../utils/tenant');
const { parsePagination, queryString } = require('../utils/pagination');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate, authorize('owner', 'cashier'));

// History, newest first. Optional filters: ?customerId=...&type=purchase|redemption|adjustment
router.get('/', async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  const customerId = queryString(req.query.customerId);
  const type = queryString(req.query.type);
  if (customerId) filter.customerId = customerId;
  if (type) {
    if (!['purchase', 'redemption', 'adjustment'].includes(type)) throw new HttpError(400, 'Invalid type');
    filter.type = type;
  }
  const query = tenantQuery(req, filter);
  const [transactions, total] = await Promise.all([
    Transaction.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('customerId', 'name phone').lean(),
    Transaction.countDocuments(query),
  ]);
  res.json({ page, limit, total, transactions });
});

module.exports = router;

const express = require('express');
const { z } = require('zod');
const { Business, Customer, Transaction, Subscription, Payment, User } = require('../models');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { parsePagination, queryString, escapeRegex } = require('../utils/pagination');
const HttpError = require('../utils/httpError');

// Platform admin area. This is the ONE place that reads across tenants on purpose,
// which is why every route here is locked to the "admin" role.
const router = express.Router();
router.use(authenticate, authorize('admin'));

const toMap = (rows, pick) => new Map(rows.map((r) => [r._id, pick(r)]));

router.get('/stats', async (req, res) => {
  const [businesses, active, pro, customers, purchases, paid] = await Promise.all([
    Business.countDocuments(),
    Business.countDocuments({ isActive: true }),
    Business.countDocuments({ plan: 'pro' }),
    Customer.countDocuments(),
    Transaction.aggregate([
      { $match: { type: 'purchase' } },
      { $group: { _id: null, count: { $sum: 1 }, sales: { $sum: '$amount' }, points: { $sum: '$points' } } },
    ]),
    Payment.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: '$currency', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);
  res.json({
    businesses: { total: businesses, active, inactive: businesses - active, pro, free: businesses - pro },
    customers,
    purchases: { count: purchases[0]?.count ?? 0, sales: purchases[0]?.sales ?? 0, pointsIssued: purchases[0]?.points ?? 0 },
    subscriptionRevenue: paid.map((p) => ({ currency: p._id, amountMinorUnits: p.total, payments: p.count })),
  });
});

router.get('/businesses', async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const search = queryString(req.query.search);
  const rx = search ? new RegExp(escapeRegex(search), 'i') : null;
  const filter = rx ? { $or: [{ name: rx }, { businessId: rx }, { email: rx }] } : {};

  const [businesses, total] = await Promise.all([
    Business.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Business.countDocuments(filter),
  ]);
  const ids = businesses.map((b) => b.businessId);
  const [customerRows, salesRows, subs] = await Promise.all([
    Customer.aggregate([{ $match: { businessId: { $in: ids } } }, { $group: { _id: '$businessId', n: { $sum: 1 } } }]),
    Transaction.aggregate([
      { $match: { businessId: { $in: ids }, type: 'purchase' } },
      { $group: { _id: '$businessId', purchases: { $sum: 1 }, sales: { $sum: '$amount' } } },
    ]),
    Subscription.find({ businessId: { $in: ids } }).sort({ createdAt: -1 }).lean(),
  ]);
  const customers = toMap(customerRows, (r) => r.n);
  const sales = toMap(salesRows, (r) => r);
  const latestSub = new Map();
  for (const s of subs) if (!latestSub.has(s.businessId)) latestSub.set(s.businessId, s);

  res.json({
    page,
    limit,
    total,
    businesses: businesses.map((b) => ({
      ...b,
      customers: customers.get(b.businessId) ?? 0,
      purchases: sales.get(b.businessId)?.purchases ?? 0,
      sales: sales.get(b.businessId)?.sales ?? 0,
      subscriptionStatus: latestSub.get(b.businessId)?.status ?? null,
    })),
  });
});

router.get('/businesses/:businessId', async (req, res) => {
  const business = await Business.findOne({ businessId: req.params.businessId }).lean();
  if (!business) throw new HttpError(404, 'Business not found');
  const { businessId } = business;
  const [owners, customers, subscriptions, payments] = await Promise.all([
    User.find({ businessId, role: { $in: ['owner', 'cashier'] } }).sort({ createdAt: 1 }).lean(),
    Customer.countDocuments({ businessId }),
    Subscription.find({ businessId }).sort({ createdAt: -1 }).lean(),
    Payment.find({ businessId }).sort({ createdAt: -1 }).limit(10).lean(),
  ]);
  res.json({
    business,
    staff: owners.map((u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, isActive: u.isActive })),
    customers,
    subscriptions,
    payments,
  });
});

// Activate / deactivate a tenant. Deactivated businesses are locked out immediately,
// because the login middleware checks Business.isActive on every request.
router.patch('/businesses/:businessId/status', validate(z.object({ isActive: z.boolean() })), async (req, res) => {
  const business = await Business.findOneAndUpdate(
    { businessId: req.params.businessId },
    { $set: { isActive: req.body.isActive } },
    { returnDocument: 'after' }
  );
  if (!business) throw new HttpError(404, 'Business not found');
  res.json({ business });
});

router.get('/subscriptions', async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const status = queryString(req.query.status);
  const match = status ? { status } : {};
  const [rows, total] = await Promise.all([
    Subscription.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: 'businesses', localField: 'businessId', foreignField: 'businessId', as: 'business' } },
      { $addFields: { businessName: { $arrayElemAt: ['$business.name', 0] } } },
      { $project: { business: 0 } },
    ]),
    Subscription.countDocuments(match),
  ]);
  res.json({ page, limit, total, subscriptions: rows });
});

module.exports = router;

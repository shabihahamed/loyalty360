const express = require('express');
const { Customer, LoyaltyAccount, Transaction, Redemption, Notification } = require('../models');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('owner'));

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000; // Sri Lanka has no daylight saving
const dayKey = (ms) => new Date(ms + COLOMBO_OFFSET_MS).toISOString().slice(0, 10);

// Business dashboard numbers. EVERY pipeline starts with { $match: { businessId } },
// taken from the login, so a business can only ever aggregate its own data.
router.get('/summary', async (req, res) => {
  const businessId = req.tenantId;
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [customers, newCustomers, purchaseTotals, redemptionTotals, balances, salesByDay, topCustomers, topRewards, messageRows] =
    await Promise.all([
      Customer.countDocuments({ businessId }),
      Customer.countDocuments({ businessId, createdAt: { $gte: since } }),
      Transaction.aggregate([
        { $match: { businessId, type: 'purchase' } },
        { $group: { _id: null, purchases: { $sum: 1 }, sales: { $sum: '$amount' }, pointsIssued: { $sum: '$points' } } },
      ]),
      Transaction.aggregate([
        { $match: { businessId, type: 'redemption' } },
        { $group: { _id: null, redemptions: { $sum: 1 }, pointsRedeemed: { $sum: { $abs: '$points' } } } },
      ]),
      LoyaltyAccount.aggregate([
        { $match: { businessId } },
        { $group: { _id: null, outstandingPoints: { $sum: '$pointsBalance' } } },
      ]),
      Transaction.aggregate([
        { $match: { businessId, type: 'purchase', createdAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Colombo' } },
            sales: { $sum: '$amount' },
            purchases: { $sum: 1 },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { businessId, type: 'purchase' } },
        { $group: { _id: '$customerId', spent: { $sum: '$amount' }, purchases: { $sum: 1 } } },
        { $sort: { spent: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },
        { $project: { _id: 0, customerId: '$_id', spent: 1, purchases: 1, name: { $arrayElemAt: ['$customer.name', 0] } } },
      ]),
      Redemption.aggregate([
        { $match: { businessId, status: 'completed' } },
        { $group: { _id: '$rewardId', redemptions: { $sum: 1 }, pointsSpent: { $sum: '$pointsSpent' } } },
        { $sort: { redemptions: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'rewards', localField: '_id', foreignField: '_id', as: 'reward' } },
        { $project: { _id: 0, rewardId: '$_id', redemptions: 1, pointsSpent: 1, name: { $arrayElemAt: ['$reward.name', 0] } } },
      ]),
      Notification.aggregate([{ $match: { businessId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);

  // fill days without sales with zeros so charts have no gaps
  const byDay = new Map(salesByDay.map((d) => [d._id, d]));
  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const key = dayKey(Date.now() - i * 24 * 60 * 60 * 1000);
    series.push({ date: key, sales: byDay.get(key)?.sales ?? 0, purchases: byDay.get(key)?.purchases ?? 0 });
  }
  const periodSales = series.reduce((sum, d) => sum + d.sales, 0);

  res.json({
    periodDays: days,
    customers: { total: customers, new: newCustomers },
    sales: {
      total: purchaseTotals[0]?.sales ?? 0,
      purchases: purchaseTotals[0]?.purchases ?? 0,
      periodTotal: periodSales,
    },
    points: {
      issued: purchaseTotals[0]?.pointsIssued ?? 0,
      redeemed: redemptionTotals[0]?.pointsRedeemed ?? 0,
      outstanding: balances[0]?.outstandingPoints ?? 0,
      redemptions: redemptionTotals[0]?.redemptions ?? 0,
    },
    salesByDay: series,
    topCustomers,
    topRewards,
    messages: Object.fromEntries(messageRows.map((m) => [m._id, m.n])),
  });
});

module.exports = router;

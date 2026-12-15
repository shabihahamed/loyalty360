const { Customer, LoyaltyAccount, Transaction, Reward, Redemption } = require('../models');
const HttpError = require('../utils/httpError');
const { tenantQuery } = require('../utils/tenant');

// Whole points earned for a purchase. Works in cents so 0.1 + 0.2 style float errors cannot happen.
function calcPoints(amount, spendPerPoint) {
  return Math.floor(Math.round(amount * 100) / Math.round(spendPerPoint * 100));
}

async function findCustomerOrFail(req, customerId) {
  const customer = await Customer.findOne(tenantQuery(req, { _id: customerId })).lean();
  if (!customer) throw new HttpError(404, 'Customer not found');
  return customer;
}

// PURCHASE -> POINTS
// The balance is changed with ONE atomic $inc, so two cashiers serving the same customer at the
// same moment can never overwrite each other's points. If saving the transaction record fails,
// the points are taken back (a compensating update).
async function recordPurchase(req, { customerId, amount, note }) {
  const customer = await findCustomerOrFail(req, customerId);
  const points = calcPoints(amount, req.business.loyaltyRules?.spendPerPoint ?? 100);
  const accountFilter = tenantQuery(req, { customerId: customer._id });

  const account =
    points > 0
      ? await LoyaltyAccount.findOneAndUpdate(
          accountFilter,
          { $inc: { pointsBalance: points, lifetimePoints: points } },
          { returnDocument: 'after' }
        )
      : await LoyaltyAccount.findOne(accountFilter);
  if (!account) throw new HttpError(404, 'Loyalty account not found');

  try {
    const transaction = await Transaction.create({
      businessId: req.tenantId,
      customerId: customer._id,
      cashierId: req.user.id,
      type: 'purchase',
      amount,
      points,
      note,
    });
    return { customer, account, transaction, pointsEarned: points };
  } catch (err) {
    if (points > 0) {
      await LoyaltyAccount.updateOne(accountFilter, {
        $inc: { pointsBalance: -points, lifetimePoints: -points },
      });
    }
    throw err;
  }
}

// REDEMPTION
// 1) reserve one unit of stock (only if stock is limited and > 0), 2) take the points ONLY IF the
// balance is high enough. Both are single conditional updates, so parallel requests cannot
// overspend points or oversell stock. Any later failure is rolled back by hand.
async function redeemReward(req, { customerId, rewardId }) {
  const customer = await findCustomerOrFail(req, customerId);
  const reward = await Reward.findOne(tenantQuery(req, { _id: rewardId, isActive: true })).lean();
  if (!reward) throw new HttpError(404, 'Reward not found or not active');

  let stockReserved = false;
  if (reward.stock != null) {
    const reserved = await Reward.findOneAndUpdate(
      tenantQuery(req, { _id: reward._id, stock: { $gt: 0 } }),
      { $inc: { stock: -1 } }
    );
    if (!reserved) throw new HttpError(409, 'This reward is out of stock');
    stockReserved = true;
  }

  const accountFilter = tenantQuery(req, { customerId: customer._id });
  const account = await LoyaltyAccount.findOneAndUpdate(
    { ...accountFilter, pointsBalance: { $gte: reward.pointsCost } },
    { $inc: { pointsBalance: -reward.pointsCost } },
    { returnDocument: 'after' }
  );

  const giveStockBack = () =>
    stockReserved
      ? Reward.updateOne(tenantQuery(req, { _id: reward._id }), { $inc: { stock: 1 } })
      : null;

  if (!account) {
    await giveStockBack();
    throw new HttpError(409, 'Not enough points for this reward');
  }

  let redemption;
  try {
    redemption = await Redemption.create({
      businessId: req.tenantId,
      customerId: customer._id,
      rewardId: reward._id,
      cashierId: req.user.id,
      pointsSpent: reward.pointsCost,
    });
    const transaction = await Transaction.create({
      businessId: req.tenantId,
      customerId: customer._id,
      cashierId: req.user.id,
      type: 'redemption',
      points: -reward.pointsCost,
      note: `Redeemed: ${reward.name}`,
    });
    return { customer, reward, account, redemption, transaction };
  } catch (err) {
    await LoyaltyAccount.updateOne(accountFilter, { $inc: { pointsBalance: reward.pointsCost } });
    await giveStockBack();
    if (redemption) await Redemption.deleteOne({ _id: redemption._id });
    throw err;
  }
}

module.exports = { calcPoints, recordPurchase, redeemReward };

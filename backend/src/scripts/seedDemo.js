// Fills the database with realistic DEMO data for presentations.
// Run:  node src/scripts/seedDemo.js        (safe to run again: it replaces only the demo businesses)
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const {
  Business, User, Customer, LoyaltyAccount, Transaction, Reward, Redemption, Subscription, Payment, Notification,
} = require('../models');

const DEMO_PASSWORD = 'Demo@12345';
const DAYS = 30;

const BUSINESSES = [
  {
    name: 'ABC Supermarket', industry: 'Retail', plan: 'pro', ownerEmail: 'owner@abc-demo.test', cashierEmail: 'cashier@abc-demo.test',
    rewards: [['Reusable Shopping Bag', 100], ['LKR 500 Voucher', 250], ['Soft Drink 6-Pack', 150, 12]],
    customers: ['Nimal Perera', 'Kamala Silva', 'Sunil Fernando', 'Nadeesha Jayawardena', 'Ruwan Bandara', 'Dilani Wijesinghe', 'Chaminda Gunasekara', 'Ishara Weerasinghe', 'Tharindu Senanayake', 'Sanduni Herath', 'Pradeep Kumara', 'Anoma Dissanayake'],
    amounts: [450, 3500], dailyPurchases: 5,
  },
  {
    name: 'Royal Restaurant', industry: 'Food & Beverage', plan: 'free', ownerEmail: 'owner@royal-demo.test', cashierEmail: 'cashier@royal-demo.test',
    rewards: [['Free Dessert', 80], ['Lunch Combo', 300, 5]],
    customers: ['Asanka Perera', 'Madhavi Rathnayake', 'Lakmal Jayasinghe', 'Hiruni Karunaratne', 'Dinesh Amarasinghe', 'Pavithra Wickramasinghe', 'Roshan Mendis', 'Thilini Abeysekera'],
    amounts: [800, 6500], dailyPurchases: 4,
  },
];

// small deterministic random generator so every run produces the same demo story
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function purge(emails) {
  const owners = await User.find({ email: { $in: emails } }).lean();
  for (const businessId of [...new Set(owners.map((o) => o.businessId).filter(Boolean))]) {
    await Promise.all(
      [Customer, LoyaltyAccount, Transaction, Reward, Redemption, Subscription, Payment, Notification, User].map((M) =>
        M.deleteMany({ businessId })
      )
    );
    await Business.deleteOne({ businessId });
  }
}

async function seedBusiness(def, index) {
  const rand = mulberry32(1000 + index);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const day = 24 * 60 * 60 * 1000;
  const start = Date.now() - DAYS * day;

  const business = await Business.create({
    name: def.name, industry: def.industry, email: def.ownerEmail, plan: def.plan, loyaltyRules: { spendPerPoint: 100, currency: 'LKR' },
  });
  const { businessId } = business;
  const [owner, cashier] = await User.create([
    { businessId, name: `${def.name} Owner`, email: def.ownerEmail, passwordHash, role: 'owner' },
    { businessId, name: `${def.name} Cashier`, email: def.cashierEmail, passwordHash, role: 'cashier' },
  ]);
  const rewards = await Reward.create(
    def.rewards.map(([name, pointsCost, stock]) => ({ businessId, name, pointsCost, stock: stock ?? null }))
  );
  const customers = await Customer.create(
    def.customers.map((name, i) => ({
      businessId, name, phone: `+94770${String(index * 100 + i + 1).padStart(6, '0')}`,
      consent: { optedIn: false, channel: 'whatsapp' }, // demo customers are never messaged
      createdAt: new Date(start + Math.floor(rand() * 8) * day),
    }))
  );

  const balance = new Map(customers.map((c) => [String(c._id), { points: 0, lifetime: 0 }]));
  const transactions = [];
  const redemptions = [];
  const stock = new Map(rewards.map((r) => [String(r._id), r.stock]));

  for (let d = 0; d < DAYS; d += 1) {
    const dayStart = start + d * day;
    const count = Math.max(0, Math.round(def.dailyPurchases * (0.5 + rand())) - (d % 7 === 0 ? 2 : 0));
    for (let i = 0; i < count; i += 1) {
      const customer = pick(customers);
      const when = new Date(dayStart + Math.floor((8 + rand() * 12) * 3600 * 1000));
      const [lo, hi] = def.amounts;
      const amount = Math.round((lo + rand() * (hi - lo)) / 50) * 50;
      const points = Math.floor(amount / 100);
      const acc = balance.get(String(customer._id));
      acc.points += points; acc.lifetime += points;
      transactions.push({ businessId, customerId: customer._id, cashierId: cashier._id, type: 'purchase', amount, points, createdAt: when, updatedAt: when });

      if (rand() < 0.12) {
        const reward = pick(rewards);
        const left = stock.get(String(reward._id));
        if (acc.points >= reward.pointsCost && (left === null || left > 0)) {
          acc.points -= reward.pointsCost;
          if (left !== null) stock.set(String(reward._id), left - 1);
          const at = new Date(when.getTime() + 5 * 60 * 1000);
          redemptions.push({ businessId, customerId: customer._id, rewardId: reward._id, cashierId: cashier._id, pointsSpent: reward.pointsCost, status: 'completed', createdAt: at, updatedAt: at });
          transactions.push({ businessId, customerId: customer._id, cashierId: cashier._id, type: 'redemption', amount: 0, points: -reward.pointsCost, note: `Redeemed: ${reward.name}`, createdAt: at, updatedAt: at });
        }
      }
    }
  }

  await Transaction.insertMany(transactions);
  await Redemption.insertMany(redemptions);
  await LoyaltyAccount.insertMany(
    customers.map((c) => ({ businessId, customerId: c._id, pointsBalance: balance.get(String(c._id)).points, lifetimePoints: balance.get(String(c._id)).lifetime }))
  );
  for (const [id, left] of stock) if (left !== null) await Reward.updateOne({ _id: id }, { $set: { stock: left } });

  if (def.plan === 'pro') {
    // clearly marked demo records (not real Polar ids)
    const sub = await Subscription.create({
      businessId, plan: 'pro', status: 'active', polarSubscriptionId: `demo-subscription-${businessId}`,
      currentPeriodEnd: new Date(Date.now() + 20 * day), polarModifiedAt: new Date(),
    });
    await Payment.create({ businessId, subscriptionId: sub._id, polarOrderId: `demo-order-${businessId}`, amount: 900, currency: 'usd', status: 'paid' });
  }
  console.log(`  ${def.name} (${businessId}): ${customers.length} customers, ${transactions.length} transactions, ${redemptions.length} redemptions`);
  return owner;
}

(async () => {
  try {
    if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env first');
    await connectDB(process.env.MONGODB_URI);
    await purge(BUSINESSES.flatMap((b) => [b.ownerEmail, b.cashierEmail]));
    console.log('Creating demo businesses...');
    for (const [i, def] of BUSINESSES.entries()) await seedBusiness(def, i);
    console.log(`\nDone. Demo logins (password for all: ${DEMO_PASSWORD})`);
    BUSINESSES.forEach((b) => console.log(`  ${b.name}: owner ${b.ownerEmail}  |  cashier ${b.cashierEmail}`));
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();

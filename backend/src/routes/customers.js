const express = require('express');
const bcrypt = require('bcryptjs');
const { Customer, LoyaltyAccount, Transaction, User } = require('../models');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const {
  createCustomerSchema,
  updateCustomerSchema,
  portalAccountSchema,
} = require('../validators/customers');
const { tenantQuery } = require('../utils/tenant');
const { parsePagination, queryString, escapeRegex } = require('../utils/pagination');
const { messages, notifyCustomer, summarize } = require('../services/notifications');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate, authorize('owner', 'cashier'));

const DUPLICATE_PHONE = 'A customer with this phone number already exists';

// Register a customer and open their (empty) loyalty account
router.post('/', validate(createCustomerSchema), async (req, res) => {
  const { name, phone, email, optedIn, channel } = req.body;

  let customer;
  try {
    customer = await Customer.create({
      businessId: req.tenantId,
      name,
      phone,
      email,
      consent: { optedIn: !!optedIn, channel: channel || 'whatsapp', optedInAt: optedIn ? new Date() : null },
    });
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, DUPLICATE_PHONE);
    throw err;
  }

  try {
    const account = await LoyaltyAccount.create({ businessId: req.tenantId, customerId: customer._id });
    const notification = optedIn
      ? await notifyCustomer({
          business: req.business,
          customer: customer.toObject(),
          type: 'welcome',
          body: messages.welcome(req.business, customer),
        })
      : null;
    res.status(201).json({ customer, account, notification: summarize(notification) });
  } catch (err) {
    await Customer.deleteOne(tenantQuery(req, { _id: customer._id }));
    throw err;
  }
});

// List and search customers (by name or phone), with their point balances
router.get('/', async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const search = queryString(req.query.search);
  const filter = search
    ? { $or: [{ name: new RegExp(escapeRegex(search), 'i') }, { phone: new RegExp(escapeRegex(search), 'i') }] }
    : {};
  const query = tenantQuery(req, filter);

  const [customers, total] = await Promise.all([
    Customer.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Customer.countDocuments(query),
  ]);
  const accounts = await LoyaltyAccount.find(
    tenantQuery(req, { customerId: { $in: customers.map((c) => c._id) } })
  ).lean();
  const balance = new Map(accounts.map((a) => [String(a.customerId), a.pointsBalance]));

  res.json({
    page,
    limit,
    total,
    customers: customers.map((c) => ({ ...c, pointsBalance: balance.get(String(c._id)) ?? 0 })),
  });
});

router.get('/:id', async (req, res) => {
  const customer = await Customer.findOne(tenantQuery(req, { _id: req.params.id })).lean();
  if (!customer) throw new HttpError(404, 'Customer not found');
  const [account, transactions] = await Promise.all([
    LoyaltyAccount.findOne(tenantQuery(req, { customerId: customer._id })).lean(),
    Transaction.find(tenantQuery(req, { customerId: customer._id })).sort({ createdAt: -1 }).limit(10).lean(),
  ]);
  res.json({ customer, account, recentTransactions: transactions });
});

router.patch('/:id', validate(updateCustomerSchema), async (req, res) => {
  const existing = await Customer.findOne(tenantQuery(req, { _id: req.params.id })).lean();
  if (!existing) throw new HttpError(404, 'Customer not found');

  const { name, phone, email, optedIn, channel } = req.body;
  const set = {};
  if (name !== undefined) set.name = name;
  if (phone !== undefined) set.phone = phone;
  if (email !== undefined) set.email = email;
  if (channel !== undefined) set['consent.channel'] = channel;
  if (optedIn !== undefined) {
    set['consent.optedIn'] = optedIn;
    if (optedIn && !existing.consent?.optedIn) set['consent.optedInAt'] = new Date();
    if (!optedIn) set['consent.optedInAt'] = null;
  }

  try {
    const customer = await Customer.findOneAndUpdate(
      tenantQuery(req, { _id: req.params.id }),
      { $set: set },
      { returnDocument: 'after', runValidators: true }
    );
    res.json({ customer });
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, DUPLICATE_PHONE);
    throw err;
  }
});

// Give a customer a login for the Customer Portal
router.post('/:id/portal-account', validate(portalAccountSchema), async (req, res) => {
  const customer = await Customer.findOne(tenantQuery(req, { _id: req.params.id })).lean();
  if (!customer) throw new HttpError(404, 'Customer not found');
  if (await User.exists({ customerId: customer._id })) {
    throw new HttpError(409, 'This customer already has a portal account');
  }
  if (await User.exists({ email: req.body.email })) {
    throw new HttpError(409, 'An account with this email already exists');
  }
  const user = await User.create({
    businessId: req.tenantId,
    name: customer.name,
    email: req.body.email,
    passwordHash: await bcrypt.hash(req.body.password, 10),
    role: 'customer',
    customerId: customer._id,
  });
  res.status(201).json({ user: { id: String(user._id), email: user.email, role: user.role } });
});

module.exports = router;

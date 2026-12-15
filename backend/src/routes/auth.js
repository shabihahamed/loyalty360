const express = require('express');
const bcrypt = require('bcryptjs');
const { Business, User } = require('../models');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { registerBusinessSchema, loginSchema } = require('../validators/auth');
const { signToken } = require('../utils/token');
const HttpError = require('../utils/httpError');

const router = express.Router();
const SALT_ROUNDS = 10;

const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  businessId: u.businessId,
});

// Creates a new tenant (Business) together with its first Owner account.
router.post('/register-business', validate(registerBusinessSchema), async (req, res) => {
  const { businessName, ownerName, email, password, phone, industry } = req.body;

  if (await User.exists({ email })) {
    throw new HttpError(409, 'An account with this email already exists');
  }

  const business = await Business.create({ name: businessName, email, phone, industry });
  try {
    const owner = await User.create({
      businessId: business.businessId,
      name: ownerName,
      email,
      passwordHash: await bcrypt.hash(password, SALT_ROUNDS),
      role: 'owner',
    });
    res.status(201).json({
      token: signToken(owner),
      user: publicUser(owner),
      business: { businessId: business.businessId, name: business.name, plan: business.plan },
    });
  } catch (err) {
    await Business.deleteOne({ _id: business._id }); // do not leave an owner-less business behind
    throw err;
  }
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  // The same message for "no such user" and "wrong password" so attackers cannot probe emails
  const valid = user && user.isActive && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw new HttpError(401, 'Invalid email or password');

  if (user.role !== 'admin') {
    const business = await Business.findOne({ businessId: user.businessId }).select('isActive').lean();
    if (!business || !business.isActive) throw new HttpError(403, 'This business is deactivated');
  }

  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user, business: req.business || null });
});

module.exports = router;

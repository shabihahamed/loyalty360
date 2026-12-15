const express = require('express');
const bcrypt = require('bcryptjs');
const { User } = require('../models');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { createStaffSchema, updateStaffSchema } = require('../validators/staff');
const { tenantQuery } = require('../utils/tenant');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate, authorize('owner'));

const view = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  isActive: u.isActive,
  createdAt: u.createdAt,
});

// Owner adds a cashier to their own business
router.post('/', validate(createStaffSchema), async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');
  const cashier = await User.create({
    businessId: req.tenantId,
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'cashier',
  });
  res.status(201).json({ staff: view(cashier) });
});

router.get('/', async (req, res) => {
  const staff = await User.find(tenantQuery(req, { role: { $in: ['owner', 'cashier'] } }))
    .sort({ createdAt: 1 })
    .lean();
  res.json({ staff: staff.map(view) });
});

// Activate / deactivate a cashier (owners cannot be changed here)
router.patch('/:id', validate(updateStaffSchema), async (req, res) => {
  const cashier = await User.findOneAndUpdate(
    tenantQuery(req, { _id: req.params.id, role: 'cashier' }),
    { $set: { isActive: req.body.isActive } },
    { returnDocument: 'after' }
  );
  if (!cashier) throw new HttpError(404, 'Cashier not found');
  res.json({ staff: view(cashier) });
});

module.exports = router;

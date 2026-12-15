const express = require('express');
const { Reward } = require('../models');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { createRewardSchema, updateRewardSchema } = require('../validators/loyalty');
const { tenantQuery } = require('../utils/tenant');
const HttpError = require('../utils/httpError');

const router = express.Router();
router.use(authenticate);

// Everyone in the business can browse. Only owners see inactive rewards.
router.get('/', async (req, res) => {
  const filter = req.user.role === 'owner' ? {} : { isActive: true };
  const rewards = await Reward.find(tenantQuery(req, filter)).sort({ pointsCost: 1 }).lean();
  res.json({ rewards });
});

router.post('/', authorize('owner'), validate(createRewardSchema), async (req, res) => {
  const reward = await Reward.create({ ...req.body, businessId: req.tenantId });
  res.status(201).json({ reward });
});

router.patch('/:id', authorize('owner'), validate(updateRewardSchema), async (req, res) => {
  const reward = await Reward.findOneAndUpdate(
    tenantQuery(req, { _id: req.params.id }),
    { $set: req.body },
    { returnDocument: 'after', runValidators: true }
  );
  if (!reward) throw new HttpError(404, 'Reward not found');
  res.json({ reward });
});

// "Delete" only switches the reward off, so old redemptions still point at a real reward
router.delete('/:id', authorize('owner'), async (req, res) => {
  const reward = await Reward.findOneAndUpdate(
    tenantQuery(req, { _id: req.params.id }),
    { $set: { isActive: false } },
    { returnDocument: 'after' }
  );
  if (!reward) throw new HttpError(404, 'Reward not found');
  res.json({ reward });
});

module.exports = router;

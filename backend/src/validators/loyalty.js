const { z } = require('zod');
const { objectId } = require('./common');

// Money has at most 2 decimal places
const amount = z
  .number()
  .positive()
  .max(100000000)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use at most 2 decimal places');

const purchaseSchema = z.object({
  customerId: objectId,
  amount,
  note: z.string().trim().max(200).optional(),
});

const redemptionSchema = z.object({ customerId: objectId, rewardId: objectId });

const rewardFields = {
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300),
  pointsCost: z.number().int().min(1).max(10000000),
  stock: z.number().int().min(0).nullable(), // null = unlimited
  isActive: z.boolean(),
};

const createRewardSchema = z.object({
  name: rewardFields.name,
  description: rewardFields.description.optional(),
  pointsCost: rewardFields.pointsCost,
  stock: rewardFields.stock.optional(),
});

const updateRewardSchema = z
  .object(rewardFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Send at least one field to update' });

module.exports = { purchaseSchema, redemptionSchema, createRewardSchema, updateRewardSchema };

const { z } = require('zod');
const { email, password } = require('./auth');

const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password,
});

const updateStaffSchema = z.object({ isActive: z.boolean() });

module.exports = { createStaffSchema, updateStaffSchema };

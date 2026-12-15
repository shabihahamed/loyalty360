const { z } = require('zod');
const { phone } = require('./common');
const { email, password } = require('./auth');

const channel = z.enum(['whatsapp', 'sms']);

const createCustomerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone,
  email: email.optional(),
  optedIn: z.boolean().optional(), // customer agreed to receive messages
  channel: channel.optional(),
});

const updateCustomerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone,
    email,
    optedIn: z.boolean(),
    channel,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Send at least one field to update' });

const portalAccountSchema = z.object({ email, password });

module.exports = { createCustomerSchema, updateCustomerSchema, portalAccountSchema };

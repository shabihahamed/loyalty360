const { z } = require('zod');

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address'));
// bcrypt only uses the first 72 bytes of a password, so we cap the length there
const password = z.string().min(8, 'Password must be at least 8 characters').max(72);

const registerBusinessSchema = z.object({
  businessName: z.string().trim().min(2).max(100),
  ownerName: z.string().trim().min(2).max(100),
  email,
  password,
  phone: z.string().trim().max(30).optional(),
  industry: z.string().trim().max(100).optional(),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

module.exports = { registerBusinessSchema, loginSchema, email, password };

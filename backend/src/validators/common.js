const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

// Accepts +94771234567, 0771234567, 94771234567 or "077 123 4567" and stores +94771234567
function normalizePhone(raw) {
  let p = raw.replace(/[\s\-().]/g, '');
  if (/^0\d{9}$/.test(p)) p = `+94${p.slice(1)}`; // Sri Lankan local format
  else if (/^94\d{9}$/.test(p)) p = `+${p}`;
  return p;
}

const phone = z
  .string()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, 'Enter the phone number like +94771234567'));

module.exports = { objectId, phone };

const jwt = require('jsonwebtoken');

function getSecret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in backend/.env');
  return process.env.JWT_SECRET;
}

function signToken(user) {
  return jwt.sign({ role: user.role, businessId: user.businessId || null }, getSecret(), {
    subject: String(user._id),
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
    algorithm: 'HS256',
  });
}

function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
}

module.exports = { signToken, verifyToken };

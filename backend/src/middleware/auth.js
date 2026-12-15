const { User, Business } = require('../models');
const { verifyToken } = require('../utils/token');
const HttpError = require('../utils/httpError');

// 1) Checks the JWT, 2) reloads the user from the database, 3) blocks deactivated users and tenants.
// Role and businessId come from the DATABASE, never from the token, so changes apply immediately.
async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Authentication required');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }

  const user = await User.findById(payload.sub).lean();
  if (!user || !user.isActive) throw new HttpError(401, 'Account not found or deactivated');

  if (user.role !== 'admin') {
    const business = await Business.findOne({ businessId: user.businessId })
      .select('businessId name isActive plan loyaltyRules')
      .lean();
    if (!business || !business.isActive) throw new HttpError(403, 'This business is deactivated');
    req.business = business;
  }

  req.user = {
    id: String(user._id),
    role: user.role,
    businessId: user.businessId,
    customerId: user.customerId,
  };
  req.tenantId = user.businessId; // every tenant query must use this value
  next();
}

// Allows only the listed roles, e.g. authorize('owner', 'cashier')
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new HttpError(403, 'You do not have permission to do this');
    }
    next();
  };
}

module.exports = { authenticate, authorize };

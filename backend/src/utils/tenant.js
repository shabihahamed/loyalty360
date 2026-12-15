const HttpError = require('./httpError');

// Builds a database filter that is ALWAYS limited to the logged-in user's business.
// businessId is placed last so a client-supplied filter can never override it.
function tenantQuery(req, filter = {}) {
  if (!req.tenantId) throw new HttpError(403, 'This action requires a business account');
  return { ...filter, businessId: req.tenantId };
}

module.exports = { tenantQuery };

const { createPolar } = require('@polar-sh/sdk/2026-10');
const HttpError = require('../utils/httpError');

let client;

// One Polar client for the whole app. It talks to the SANDBOX unless POLAR_ENVIRONMENT=production.
function getPolar() {
  if (!process.env.POLAR_ACCESS_TOKEN) {
    throw new HttpError(503, 'Billing is not configured: POLAR_ACCESS_TOKEN is missing in backend/.env');
  }
  if (!client) {
    client = createPolar({
      accessToken: process.env.POLAR_ACCESS_TOKEN,
      environment: process.env.POLAR_ENVIRONMENT === 'production' ? 'production' : 'sandbox',
    });
  }
  return client;
}

module.exports = { getPolar };

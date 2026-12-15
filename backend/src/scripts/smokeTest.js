// End-to-end check against the RUNNING server (npm run dev must be running in another terminal).
// Run:  node src/scripts/smokeTest.js
// It creates a throw-away business called "Smoke Test <time>" and walks through the main flow.
const BASE = process.env.API_URL || 'http://localhost:5000';
const stamp = Date.now();
let failures = 0;

async function call(method, path, token, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { status: res.status, data };
}

function check(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${condition ? '' : `  -> ${detail}`}`);
  if (!condition) failures += 1;
}

(async () => {
  const health = await call('get', '/api/health');
  check('server is up and connected to MongoDB', health.status === 200 && health.data.db === 'connected', JSON.stringify(health.data));

  const password = 'Passw0rd!';
  const reg = await call('post', '/api/auth/register-business', null, {
    businessName: `Smoke Test ${stamp}`, ownerName: 'Smoke Owner', email: `owner${stamp}@smoke.test`, password,
  });
  check('register business + owner', reg.status === 201, JSON.stringify(reg.data));
  const owner = reg.data.token;

  const staff = await call('post', '/api/staff', owner, { name: 'Smoke Cashier', email: `cashier${stamp}@smoke.test`, password });
  check('owner creates a cashier', staff.status === 201, JSON.stringify(staff.data));
  const login = await call('post', '/api/auth/login', null, { email: `cashier${stamp}@smoke.test`, password });
  const cashier = login.data.token;
  check('cashier logs in', login.status === 200);

  const reward = await call('post', '/api/rewards', owner, { name: 'Free Coffee', pointsCost: 50, stock: 5 });
  check('owner creates a reward', reward.status === 201, JSON.stringify(reward.data));

  const cust = await call('post', '/api/customers', cashier, { name: 'Smoke Customer', phone: '0771234567', optedIn: true });
  check('cashier registers a customer (phone normalised to +94771234567)', cust.status === 201 && cust.data.customer.phone === '+94771234567', JSON.stringify(cust.data));
  const customerId = cust.data.customer._id;

  const buy = await call('post', '/api/purchases', cashier, { customerId, amount: 7500 });
  check('purchase of 7500 earns 75 points', buy.status === 201 && buy.data.pointsEarned === 75 && buy.data.pointsBalance === 75, JSON.stringify(buy.data));

  const redeem = await call('post', '/api/redemptions', cashier, { customerId, rewardId: reward.data.reward._id });
  check('redeeming a 50-point reward leaves 25 points', redeem.status === 201 && redeem.data.pointsBalance === 25, JSON.stringify(redeem.data));

  const again = await call('post', '/api/redemptions', cashier, { customerId, rewardId: reward.data.reward._id });
  check('a second redemption is refused (not enough points)', again.status === 409, JSON.stringify(again.data));

  const other = await call('post', '/api/auth/register-business', null, {
    businessName: `Other Smoke ${stamp}`, ownerName: 'Other Owner', email: `other${stamp}@smoke.test`, password,
  });
  const peek = await call('get', `/api/customers/${customerId}`, other.data.token);
  check('another business cannot see this customer (tenant isolation)', peek.status === 404, JSON.stringify(peek.data));

  const portalAcc = await call('post', `/api/customers/${customerId}/portal-account`, owner, { email: `cust${stamp}@smoke.test`, password });
  const custLogin = await call('post', '/api/auth/login', null, { email: `cust${stamp}@smoke.test`, password });
  const portal = await call('get', '/api/portal/me', custLogin.data?.token);
  check('customer portal shows 25 points', portalAcc.status === 201 && portal.status === 200 && portal.data.pointsBalance === 25, JSON.stringify(portal.data));

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exitCode = failures === 0 ? 0 : 1;
})().catch((err) => {
  console.error('Could not run the smoke test. Is the server running?', err.message);
  process.exitCode = 1;
});

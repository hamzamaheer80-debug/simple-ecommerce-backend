// Run with: npm test   (needs a running MongoDB; uses a separate TEST database)
require('dotenv').config({ quiet: true });
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/swiftroute_test';
process.env.MONGO_URI = URI;
process.env.JWT_SECRET ||= 'test_secret';
const app = require('../src/app');
const User = require('../src/models/User');

const rows = [];
let server, base, admin, customer, other, riderId, ship, cancelShip;

async function api(label, method, url, expected, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  const shown = url.replace(/[a-f\d]{24}/g, ':id').replace(/TRK-\d+/, ':trackingId').replace(/\|/g, '%7C');
  rows.push(`| ${label} | ${method} | \`${shown}\` | ${expected} | ${res.status} | ${res.status === expected ? 'Pass' : 'FAIL'} |`);
  assert.equal(res.status, expected, `${label}: ${json.message}`);
  return json;
}

const party = (city) => ({ name: 'Test Person', phone: '03001112222', city, address: 'Secret Street 1' });
const booking = {
  sender: party('Karachi'),
  receiver: party('Lahore'),
  packageDetails: { category: 'Documents', weightKg: 2.5, deliveryType: 'Express' },
  paymentMethod: 'COD',
  codAmount: 1500,
  price: 1, // must be ignored by the server
};
const setStatus = (label, id, body, expected) =>
  api(label, 'PATCH', `/api/admin/shipments/${id}/status`, expected, { token: admin, body });

before(async () => {
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 });
  // Safety: this file wipes the database, so it must be a test database
  if (!mongoose.connection.name.endsWith('_test')) {
    await mongoose.disconnect();
    throw new Error('TEST_MONGO_URI database name must end with _test');
  }
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await User.create({ name: 'Admin', email: 'admin@test.com', password: 'Admin@123', phone: '03000000001', role: 'admin' });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

test('connects to MongoDB before handling requests', async () => {
  await mongoose.disconnect();
  await api('Reconnects before querying users', 'POST', '/api/auth/login', 401, {
    body: { email: 'missing@test.com', password: 'Secret123' },
  });
  assert.equal(mongoose.connection.readyState, 1);
});

after(async () => {
  const failed = rows.filter((r) => r.endsWith('FAIL |')).length;
  fs.writeFileSync(
    path.join(__dirname, '..', 'TESTING.md'),
    `# API Test Report\n\nRun date: ${new Date().toISOString().slice(0, 10)}. Command: \`npm test\`\n\n` +
      `**${rows.length} requests, ${rows.length - failed} passed, ${failed} failed.**\n\n` +
      `| Test case | Method | Endpoint | Expected | Got | Result |\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`
  );
  server?.close();
  if (mongoose.connection.readyState === 1 && mongoose.connection.name.endsWith('_test')) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});

test('auth', async () => {
  const user = { name: 'Customer', email: 'c@test.com', password: 'Secret123', phone: '03001234567' };
  const reg = await api('Register (role ignored)', 'POST', '/api/auth/register', 201, { body: { ...user, role: 'admin' } });
  assert.equal(reg.user.role, 'customer');
  assert.equal(reg.user.password, undefined);
  await api('Register duplicate email', 'POST', '/api/auth/register', 400, { body: user });
  await api('Register missing fields', 'POST', '/api/auth/register', 400, { body: {} });
  other = (await api('Register second customer', 'POST', '/api/auth/register', 201, { body: { ...user, email: 'o@test.com' } })).token;
  customer = (await api('Login customer', 'POST', '/api/auth/login', 200, { body: { email: user.email, password: user.password } })).token;
  admin = (await api('Login admin', 'POST', '/api/auth/login', 200, { body: { email: 'admin@test.com', password: 'Admin@123' } })).token;
  await api('Login wrong password', 'POST', '/api/auth/login', 401, { body: { email: user.email, password: 'wrong' } });
  await api('Profile', 'GET', '/api/auth/me', 200, { token: customer });
  await api('Profile without token', 'GET', '/api/auth/me', 401);
  await api('Profile with bad token', 'GET', '/api/auth/me', 401, { token: 'junk' });
});

test('customer and public shipment APIs', async () => {
  await api('Book without login', 'POST', '/api/shipments', 401, { body: booking });
  await api('Book invalid data', 'POST', '/api/shipments', 400, { token: customer, body: {} });
  ship = (await api('Book shipment', 'POST', '/api/shipments', 201, { token: customer, body: booking })).shipment;
  assert.equal(ship.price, 650);
  assert.match(ship.trackingId, /^TRK-\d{6}$/);
  assert.equal(ship.history[0].note, 'Booking confirmed');
  cancelShip = (await api('Book second shipment', 'POST', '/api/shipments', 201, { token: customer, body: booking })).shipment;

  const tracked = await api('Track parcel (public)', 'GET', `/api/shipments/track/${ship.trackingId}`, 200);
  assert.doesNotMatch(JSON.stringify(tracked), /03001112222|Secret Street|Test Person/);
  await api('Track unknown ID', 'GET', '/api/shipments/track/TRK-000000', 404);

  const mine = await api('My shipments', 'GET', '/api/shipments/my-shipments?status=Pending', 200, { token: customer });
  assert.equal(mine.count, 2);
  const theirs = await api('Other customer sees none', 'GET', '/api/shipments/my-shipments', 200, { token: other });
  assert.equal(theirs.count, 0);
  await api('Invalid status filter', 'GET', '/api/shipments/my-shipments?status=Nope', 400, { token: customer });
  await api("Cancel someone else's", 'PATCH', `/api/shipments/${cancelShip._id}/cancel`, 404, { token: other });
  await api('Cancel own Pending', 'PATCH', `/api/shipments/${cancelShip._id}/cancel`, 200, { token: customer });
  await api('Cancel twice', 'PATCH', `/api/shipments/${cancelShip._id}/cancel`, 400, { token: customer });
});

test('riders, delivery flow and COD', async () => {
  const rider = { name: 'Rider', phone: '03110000000', city: 'Lahore' };
  riderId = (await api('Create rider', 'POST', '/api/admin/riders', 201, { token: admin, body: rider })).rider._id;
  await api('Duplicate rider', 'POST', '/api/admin/riders', 400, { token: admin, body: rider });
  await api('List riders', 'GET', '/api/admin/riders', 200, { token: admin });

  await setStatus('Skip status steps', ship._id, { status: 'Delivered' }, 400);
  await setStatus('Picked Up', ship._id, { status: 'Picked Up' }, 200);
  await api('Cancel after pickup', 'PATCH', `/api/shipments/${ship._id}/cancel`, 400, { token: customer });
  await setStatus('In Transit', ship._id, { status: 'In Transit' }, 200);
  await setStatus('Dispatch without rider', ship._id, { status: 'Out for Delivery' }, 400);
  await api('Assign rider', 'PATCH', `/api/admin/shipments/${ship._id}/assign-rider`, 200, { token: admin, body: { riderId } });
  await setStatus('Out for Delivery', ship._id, { status: 'Out for Delivery' }, 200);
  const { otp } = await api('Get delivery OTP', 'GET', `/api/shipments/${ship._id}/otp`, 200, { token: customer });
  await setStatus('Deliver without OTP', ship._id, { status: 'Delivered' }, 400);
  await setStatus('Deliver with wrong OTP', ship._id, { status: 'Delivered', otp: otp === '1111' ? '2222' : '1111' }, 400);
  const done = await setStatus('Deliver with correct OTP', ship._id, { status: 'Delivered', otp }, 200);
  assert.equal(done.shipment.codStatus, 'Collected');
  await api('Delete with unsettled COD', 'DELETE', `/api/admin/shipments/${ship._id}`, 400, { token: admin });
  await api('Settle COD', 'PATCH', `/api/admin/shipments/${ship._id}/settle-cod`, 200, { token: admin });
  await api('Settle COD twice', 'PATCH', `/api/admin/shipments/${ship._id}/settle-cod`, 400, { token: admin });
});

test('admin APIs', async () => {
  await api('Customer on admin route', 'GET', '/api/admin/stats', 403, { token: customer });
  await api('Admin route without token', 'GET', '/api/admin/stats', 401);
  const { stats } = await api('Dashboard stats', 'GET', '/api/admin/stats', 200, { token: admin });
  assert.deepEqual([stats.total, stats.delivered, stats.cancelled, stats.revenue, stats.codSettled], [2, 1, 1, 650, 1500]);
  const list = await api('All shipments with filters', 'GET', '/api/admin/shipments?status=Delivered&search=lahore&page=1&limit=10', 200, { token: admin });
  assert.equal(list.total, 1);
  await api('Invalid page number', 'GET', '/api/admin/shipments?page=0', 400, { token: admin });
  await api('Delete shipment', 'DELETE', `/api/admin/shipments/${cancelShip._id}`, 200, { token: admin });
  await api('Delete again', 'DELETE', `/api/admin/shipments/${cancelShip._id}`, 404, { token: admin });
  await api('Invalid id', 'DELETE', '/api/admin/shipments/abc', 400, { token: admin });
  await api('Unknown route', 'GET', '/api/nothing', 404);
});

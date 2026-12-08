// Module Four: tests against a REAL MongoDB. Skipped automatically when mongod is not running.
// Uses a separate database (travlr_test) so your travlr data is never touched.
const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const Trip = require('../app_api/models/travlr');
const User = require('../app_api/models/user');
const db = require('../app_api/models/db');
const { seed, tripsFile } = require('../app_api/models/seed');
const records = JSON.parse(require('fs').readFileSync(tripsFile, 'utf8'));

const baseUri = process.env.MONGODB_URI || db.defaultUri;
const testUri = baseUri.replace(/\/[^/?]*(\?|$)/, '/travlr_test$1');
let up = false;

test.before(async () => {
  try {
    await db.connect(testUri);
    up = true;
  } catch (err) {
    console.log(`# MongoDB not reachable (${err.message.split('(')[0].trim()}): skipping integration tests`);
  }
});

test.after(async () => {
  if (up) await mongoose.connection.dropDatabase();
  await db.disconnect();
});

test('seeding loads every trip from trips.json', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  await Trip.init(); // build the unique index
  await seed(Trip, records);
  assert.strictEqual(await Trip.countDocuments(), records.length);
});

test('seeding twice does not create duplicates', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  await seed(Trip, records);
  assert.strictEqual(await Trip.countDocuments(), records.length);
});

test('listAll returns stored trips as plain JSON-able objects, soonest first', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  const trips = await Trip.listAll();
  assert.strictEqual(trips.length, records.length);
  assert.deepStrictEqual(trips.map((x) => x.code), ['GALR210314', 'DAWR210315', 'CLAR210621']);
  const json = JSON.parse(JSON.stringify(trips[0]));
  assert.strictEqual(json.name, 'Gale Reef');
  assert.strictEqual(json.perPerson, 799);
  assert.strictEqual(typeof json.start, 'string');
});

test('findByCode finds one trip and returns null for an unknown code', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  assert.strictEqual((await Trip.findByCode('dawr210315')).name, "Dawson's Reef");
  assert.strictEqual(await Trip.findByCode('ZZZZ999999'), null);
});

test('the unique index on code rejects a duplicate trip', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  await assert.rejects(() => Trip.create(records[0]), (err) => err.code === 11000);
});

test('the database refuses an invalid trip', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  await assert.rejects(() => Trip.create({ ...records[0], code: 'BAD' }), { name: 'ValidationError' });
});

// ---- Module Six: write operations against the real database ---------------------

test('addTrip, updateByCode and deleteByCode round-trip through MongoDB', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  const added = await Trip.addTrip({ ...records[0], code: 'ADDT220101', name: 'Added Trip' });
  assert.strictEqual(added.code, 'ADDT220101');
  assert.strictEqual((await Trip.findByCode('addt220101')).name, 'Added Trip');

  const updated = await Trip.updateByCode('ADDT220101', { name: 'Renamed Trip', perPerson: 123.45 });
  assert.strictEqual(updated.name, 'Renamed Trip');
  assert.strictEqual((await Trip.findByCode('ADDT220101')).perPerson, 123.45);
  assert.strictEqual(await Trip.updateByCode('NOPE000000', { name: 'x' }), null);

  assert.strictEqual(await Trip.deleteByCode('ADDT220101'), true);
  assert.strictEqual(await Trip.findByCode('ADDT220101'), null);
  assert.strictEqual(await Trip.deleteByCode('ADDT220101'), false);
});

test('addTrip rejects a duplicate code and an invalid trip', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  await assert.rejects(() => Trip.addTrip(records[0]), (err) => err.code === 11000);
  await assert.rejects(() => Trip.addTrip({ ...records[0], code: 'OKAY220101', perPerson: -1 }), { name: 'ValidationError' });
});

test('users: register stores a hash (not the password), login lookup works, duplicate email is refused', async (t) => {
  if (!up) return t.skip('MongoDB not running');
  await User.init();
  await User.deleteMany({});
  assert.strictEqual(await User.countAll(), 0);
  const u = await User.register({ name: 'Admin', email: 'Admin@Example.com', password: 'a long password' });
  assert.strictEqual(await User.countAll(), 1);
  const found = await User.findByEmail('admin@example.com');
  assert.strictEqual(String(found._id), String(u._id));
  assert.ok(found.hash && found.salt && found.hash !== 'a long password');
  assert.strictEqual(await found.validPassword('a long password'), true);
  assert.strictEqual(await found.validPassword('wrong'), false);
  await assert.rejects(() => User.register({ name: 'Again', email: 'admin@example.com', password: 'another long one' }), (e) => e.code === 11000);
  await assert.rejects(() => User.register({ name: 'Weak', email: 'weak@example.com', password: 'short' }), (e) => e.status === 400);
});

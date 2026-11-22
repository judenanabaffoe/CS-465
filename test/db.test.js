// Module Four checks that need no running database:
// schema validation, seed data, seeding logic, and the JSON API's behaviour.
const test = require('node:test');
const assert = require('node:assert');
const { mock } = require('node:test');
const http = require('http');
const fs = require('fs');
const app = require('../app');
const Trip = require('../app_api/models/travlr');
const { seed, tripsFile } = require('../app_api/models/seed');

const records = JSON.parse(fs.readFileSync(tripsFile, 'utf8'));
const valid = () => ({ ...records[0] });

let server;
let base;
test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  mock.restoreAll();
  server.close();
});

// ---- schema -------------------------------------------------------------

test('every record in trips.json passes the Trip schema', () => {
  assert.ok(records.length >= 3);
  for (const r of records) {
    assert.strictEqual(new Trip(r).validateSync(), undefined, r.code);
  }
});

test('trips.json has unique codes and images that exist in /public/images', () => {
  const codes = records.map((r) => r.code);
  assert.strictEqual(new Set(codes).size, codes.length);
  for (const r of records) {
    assert.ok(fs.existsSync(`${__dirname}/../public/images/${r.image}`), r.image);
  }
});

test('schema casts the string price to a number and the start to a Date', () => {
  const t = new Trip(valid());
  assert.strictEqual(typeof t.perPerson, 'number');
  assert.strictEqual(t.perPerson, 799);
  assert.ok(t.start instanceof Date);
});

test('schema rejects missing required fields', () => {
  const err = new Trip({}).validateSync();
  for (const f of ['code', 'name', 'length', 'start', 'resort', 'perPerson', 'image', 'description']) {
    assert.ok(err.errors[f], `${f} should be required`);
  }
});

test('schema rejects a bad code, a negative price, a bad image and empty descriptions', () => {
  assert.ok(new Trip({ ...valid(), code: 'bad' }).validateSync().errors.code);
  assert.ok(new Trip({ ...valid(), perPerson: -5 }).validateSync().errors.perPerson);
  assert.ok(new Trip({ ...valid(), perPerson: 'abc' }).validateSync().errors.perPerson);
  assert.ok(new Trip({ ...valid(), image: 'reef1.gif' }).validateSync().errors.image);
  assert.ok(new Trip({ ...valid(), description: [] }).validateSync().errors.description);
  assert.ok(new Trip({ ...valid(), description: ['  '] }).validateSync().errors.description);
});

test('schema normalises the code (trim + uppercase)', () => {
  assert.strictEqual(new Trip({ ...valid(), code: ' galr210314 ' }).code, 'GALR210314');
});

test('code is a unique index on the trips collection', () => {
  assert.strictEqual(Trip.collection.name, 'trips');
  const unique = Trip.schema.indexes().some(([fields, opts]) => fields.code === 1 && opts.unique);
  assert.ok(unique);
});

// ---- seeding ------------------------------------------------------------

test('seed clears the collection, then inserts every record', async () => {
  const calls = [];
  const fake = {
    deleteMany: async (f) => { calls.push(['deleteMany', f]); },
    insertMany: async (r) => { calls.push(['insertMany', r.length]); return r; }
  };
  const out = await seed(fake, records);
  assert.deepStrictEqual(calls, [['deleteMany', {}], ['insertMany', records.length]]);
  assert.strictEqual(out.length, records.length);
});

// ---- API (database stood in for, so the JSON contract can be checked) ----

test('GET /api/trips returns every trip as JSON', async () => {
  const docs = records.map((r) => new Trip(r).toObject());
  mock.method(Trip, 'listAll', async () => docs);
  const res = await fetch(base + '/api/trips');
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.strictEqual(body.length, records.length);
  assert.strictEqual(body[0].code, 'GALR210314');
  assert.strictEqual(body[0].perPerson, 799);
  assert.ok(Array.isArray(body[0].description));
  mock.restoreAll();
});

test('GET /api/trips/:tripCode returns one trip, and 404 JSON for an unknown code', async () => {
  mock.method(Trip, 'findByCode', async (c) => (c === 'GALR210314' ? new Trip(records[0]).toObject() : null));
  const ok = await fetch(base + '/api/trips/GALR210314');
  assert.strictEqual(ok.status, 200);
  assert.strictEqual((await ok.json()).name, 'Gale Reef');

  const missing = await fetch(base + '/api/trips/NOPE000000');
  assert.strictEqual(missing.status, 404);
  assert.match(missing.headers.get('content-type'), /application\/json/);
  assert.match((await missing.json()).message, /No trip/);
  mock.restoreAll();
});

test('API answers 503 JSON (not a hang) when MongoDB is not connected', async () => {
  // no mock here: the real model checks the connection state
  const res = await fetch(base + '/api/trips');
  assert.strictEqual(res.status, 503);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.match((await res.json()).message, /not available/);
});

test('API answers 500 JSON when a query fails unexpectedly', async () => {
  mock.method(Trip, 'listAll', async () => { throw new Error('boom'); });
  const res = await fetch(base + '/api/trips');
  assert.strictEqual(res.status, 500);
  assert.deepStrictEqual(await res.json(), { message: 'Could not read trips' });
  mock.restoreAll();
});

test('the /travel page shows the error page with 503 when MongoDB is down', async () => {
  const res = await fetch(base + '/travel');
  assert.strictEqual(res.status, 503);
  assert.match(await res.text(), /not available/);
});

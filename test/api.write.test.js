// Module Six checks: POST, PUT and DELETE on /api/trips, plus CORS for the Angular app.
// No database needed: validation is real (Mongoose runs it before any write), and the
// part that would touch MongoDB is stood in for.
const test = require('node:test');
const assert = require('node:assert');
const { mock } = require('node:test');
const http = require('http');
const fs = require('fs');
const app = require('../app');
const Trip = require('../app_api/models/travlr');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../app_api/config');

// Since Module 7 these endpoints need a login token; these tests are about the trip
// behaviour, so every request here carries a valid one. (test/auth.test.js covers what
// happens without it.)
const token = () => jwt.sign({ sub: 'u1', email: 'admin@example.com' }, jwtSecret(), { algorithm: 'HS256', expiresIn: '5m' });

const records = JSON.parse(fs.readFileSync(`${__dirname}/../data/trips.json`, 'utf8'));
const valid = { ...records[0], code: 'NEWT220101' };

let server;
let base;
test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterEach(() => mock.restoreAll());
test.after(() => server.close());

const send = (method, path, body, headers = {}) => fetch(base + path, {
  method,
  headers: { Authorization: `Bearer ${token()}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
  body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
});

// Pretend the database connection is up so the model reaches the validation / save step.
const connected = () => Object.defineProperty(Trip.db, 'readyState', { get: () => 1, configurable: true });
test.afterEach(() => { delete Trip.db.readyState; });

// ---- POST ---------------------------------------------------------------------

test('POST /api/trips -> 201, the saved trip, and a Location header', async () => {
  connected();
  mock.method(Trip.prototype, 'save', async function () { return this; });
  const res = await send('POST', '/api/trips', valid);
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.headers.get('location'), '/api/trips/NEWT220101');
  const body = await res.json();
  assert.strictEqual(body.code, 'NEWT220101');
  assert.strictEqual(body.perPerson, 799);
});

test('POST /api/trips with invalid data -> 400 naming each bad field', async () => {
  connected();
  const res = await send('POST', '/api/trips', { ...valid, code: 'BAD', perPerson: -5, image: 'x.gif', description: [] });
  assert.strictEqual(res.status, 400);
  const body = await res.json();
  assert.deepStrictEqual(Object.keys(body.errors).sort(), ['code', 'description', 'image', 'perPerson']);
});

test('POST /api/trips with a missing body -> 400 listing the required fields', async () => {
  connected();
  const res = await send('POST', '/api/trips', {});
  assert.strictEqual(res.status, 400);
  const body = await res.json();
  assert.ok(body.errors.code && body.errors.name && body.errors.start);
});

test('POST /api/trips with a code that exists -> 409', async () => {
  connected();
  mock.method(Trip.prototype, 'save', async () => { throw Object.assign(new Error('dup'), { code: 11000 }); });
  assert.strictEqual((await send('POST', '/api/trips', valid)).status, 409);
});

test('POST /api/trips with a body that is not JSON -> 400 JSON (not the HTML error page)', async () => {
  const res = await send('POST', '/api/trips', '{"name": ');
  assert.strictEqual(res.status, 400);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.match((await res.json()).message, /not valid JSON/);
});

test('POST /api/trips while the database is down -> 503', async () => {
  const res = await send('POST', '/api/trips', valid);
  assert.strictEqual(res.status, 503);
});

// ---- PUT ----------------------------------------------------------------------

const stored = () => new Trip(records[0]);

test('PUT /api/trips/:tripCode -> 200 with the updated values; the code cannot change', async () => {
  connected();
  mock.method(Trip, 'findOne', async () => stored());
  mock.method(Trip.prototype, 'save', async function () { return this; });
  const res = await send('PUT', '/api/trips/galr210314', { name: 'Gale Reef Deluxe', perPerson: '899.50', code: 'HACK000000' });
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.name, 'Gale Reef Deluxe');
  assert.strictEqual(body.perPerson, 899.5);
  assert.strictEqual(body.code, 'GALR210314');
});

test('PUT with invalid data -> 400 and nothing is saved', async () => {
  connected();
  mock.method(Trip, 'findOne', async () => stored());
  const res = await send('PUT', '/api/trips/GALR210314', { perPerson: -1 });
  assert.strictEqual(res.status, 400);
  assert.ok((await res.json()).errors.perPerson);
});

test('PUT for a trip that does not exist -> 404', async () => {
  connected();
  mock.method(Trip, 'findOne', async () => null);
  assert.strictEqual((await send('PUT', '/api/trips/NOPE000000', { name: 'x' })).status, 404);
});

test('PUT with a malformed trip code -> 400', async () => {
  assert.strictEqual((await send('PUT', '/api/trips/bad', { name: 'x' })).status, 400);
});

// ---- DELETE -------------------------------------------------------------------

test('DELETE /api/trips/:tripCode -> 204 with no body', async () => {
  connected();
  mock.method(Trip, 'deleteOne', async () => ({ deletedCount: 1 }));
  const res = await send('DELETE', '/api/trips/GALR210314');
  assert.strictEqual(res.status, 204);
  assert.strictEqual(await res.text(), '');
});

test('DELETE for a trip that does not exist -> 404', async () => {
  connected();
  mock.method(Trip, 'deleteOne', async () => ({ deletedCount: 0 }));
  assert.strictEqual((await send('DELETE', '/api/trips/NOPE000000')).status, 404);
});

test('DELETE with a malformed trip code -> 400', async () => {
  assert.strictEqual((await send('DELETE', '/api/trips/bad')).status, 400);
});

// ---- CORS ---------------------------------------------------------------------

test('the Angular dev server origin is allowed, including the preflight request', async () => {
  const pre = await send('OPTIONS', '/api/trips', undefined, {
    Origin: 'http://localhost:4200', 'Access-Control-Request-Method': 'PUT'
  });
  assert.strictEqual(pre.status, 204);
  assert.strictEqual(pre.headers.get('access-control-allow-origin'), 'http://localhost:4200');
  assert.match(pre.headers.get('access-control-allow-methods'), /PUT/);
  assert.match(pre.headers.get('access-control-allow-methods'), /DELETE/);
  assert.match(pre.headers.get('access-control-allow-headers'), /Content-Type/);
});

test('other methods stay at 405 with the right Allow header', async () => {
  const a = await send('PATCH', '/api/trips');
  assert.strictEqual(a.status, 405);
  assert.strictEqual(a.headers.get('allow'), 'GET, POST');
  const b = await send('POST', '/api/trips/GALR210314', {});
  assert.strictEqual(b.status, 405);
  assert.strictEqual(b.headers.get('allow'), 'GET, PUT, DELETE');
});

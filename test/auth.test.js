// Module Seven checks: the login endpoints, the token gate on the admin endpoints, and the
// User model's password and token handling. No database needed: User methods that would
// read or write MongoDB are stood in for, everything else is real.
const test = require('node:test');
const assert = require('node:assert');
const { mock } = require('node:test');
const http = require('http');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../app_api/models/user');
const Trip = require('../app_api/models/travlr');
const { jwtSecret } = require('../app_api/config');

let server;
let base;
test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterEach(() => { mock.restoreAll(); delete Trip.db.readyState; });
test.after(() => server.close());

const send = (method, path, body, headers = {}) => fetch(base + path, {
  method,
  headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
  body: body === undefined ? undefined : JSON.stringify(body)
});
const sign = (opts = {}, secret = jwtSecret()) =>
  jwt.sign({ sub: 'u1', email: 'admin@example.com' }, secret, { algorithm: 'HS256', expiresIn: '5m', ...opts });
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
async function userWithPassword(password = 'correct horse') {
  const u = new User({ name: 'Admin', email: 'Admin@Example.com' });
  await u.setPassword(password);
  return u;
}
const connected = () => Object.defineProperty(Trip.db, 'readyState', { get: () => 1, configurable: true });

// ---- User model ---------------------------------------------------------------

test('passwords are salted and hashed, never stored', async () => {
  const a = await userWithPassword('correct horse');
  const b = await userWithPassword('correct horse');
  assert.ok(!JSON.stringify(a.toObject()).includes('correct horse'));
  assert.notStrictEqual(a.salt, b.salt, 'each user gets their own salt');
  assert.notStrictEqual(a.hash, b.hash, 'same password, different hash');
  assert.strictEqual(a.hash.length, 128);
});

test('validPassword accepts the right password and rejects wrong, empty and non-string input', async () => {
  const u = await userWithPassword('correct horse');
  assert.strictEqual(await u.validPassword('correct horse'), true);
  assert.strictEqual(await u.validPassword('Correct horse'), false);
  assert.strictEqual(await u.validPassword(''), false);
  assert.strictEqual(await u.validPassword(undefined), false);
  assert.strictEqual(await u.validPassword({ $ne: '' }), false);
});

test('a short password is refused', async () => {
  const u = new User({ name: 'A', email: 'a@example.com' });
  await assert.rejects(() => u.setPassword('short'), (e) => e.status === 400 && e.field === 'password');
});

test('the email is lower-cased and must look like an email', async () => {
  const u = await userWithPassword();
  assert.strictEqual(u.email, 'admin@example.com');
  const bad = new User({ name: 'A', email: 'not-an-email', hash: 'x', salt: 'y' });
  assert.ok(bad.validateSync().errors.email);
});

test('generateJwt makes a signed token that expires', async () => {
  const u = await userWithPassword();
  const payload = jwt.verify(u.generateJwt(), jwtSecret(), { algorithms: ['HS256'] });
  assert.strictEqual(payload.email, 'admin@example.com');
  assert.ok(payload.exp > payload.iat);
  assert.strictEqual(payload.hash, undefined);
  assert.strictEqual(payload.salt, undefined);
});

// ---- POST /api/login ----------------------------------------------------------

test('login with the right password -> 200 and a token that works', async () => {
  const u = await userWithPassword('correct horse');
  mock.method(User, 'findByEmail', async () => u);
  const res = await send('POST', '/api/login', { email: 'admin@example.com', password: 'correct horse' });
  assert.strictEqual(res.status, 200);
  const { token } = await res.json();
  assert.strictEqual(jwt.verify(token, jwtSecret()).email, 'admin@example.com');
});

test('login with a wrong password and login for an unknown email give the SAME 401', async () => {
  const u = await userWithPassword('correct horse');
  mock.method(User, 'findByEmail', async (email) => (email === 'admin@example.com' ? u : null));
  const wrong = await send('POST', '/api/login', { email: 'admin@example.com', password: 'nope nope' });
  const unknown = await send('POST', '/api/login', { email: 'nobody@example.com', password: 'whatever1' });
  assert.strictEqual(wrong.status, 401);
  assert.strictEqual(unknown.status, 401);
  assert.deepStrictEqual(await wrong.json(), await unknown.json());
});

test('login with missing or non-string fields -> 400 (no query object can get through)', async () => {
  const lookup = mock.method(User, 'findByEmail', async () => null);
  assert.strictEqual((await send('POST', '/api/login', {})).status, 400);
  assert.strictEqual((await send('POST', '/api/login', { email: 'a@example.com' })).status, 400);
  assert.strictEqual((await send('POST', '/api/login', { email: { $gt: '' }, password: { $gt: '' } })).status, 400);
  assert.strictEqual(lookup.mock.callCount(), 0);
});

test('login while the database is down -> 503', async () => {
  const res = await send('POST', '/api/login', { email: 'admin@example.com', password: 'correct horse' });
  assert.strictEqual(res.status, 503);
});

test('the token response never includes the hash or salt', async () => {
  const u = await userWithPassword('correct horse');
  mock.method(User, 'findByEmail', async () => u);
  const text = await (await send('POST', '/api/login', { email: 'admin@example.com', password: 'correct horse' })).text();
  assert.ok(!text.includes(u.hash) && !text.includes(u.salt));
});

// ---- POST /api/register -------------------------------------------------------

test('register works for the very first user, without a token', async () => {
  connected();
  mock.method(User, 'countAll', async () => 0);
  mock.method(User.prototype, 'save', async function () { return this; });
  const res = await send('POST', '/api/register', { name: 'First Admin', email: 'first@example.com', password: 'a long password' });
  assert.strictEqual(res.status, 201);
  assert.ok((await res.json()).token);
});

test('once a user exists, register without a token -> 401', async () => {
  mock.method(User, 'countAll', async () => 1);
  const create = mock.method(User, 'register', async () => { throw new Error('should not run'); });
  const res = await send('POST', '/api/register', { name: 'Intruder', email: 'x@example.com', password: 'a long password' });
  assert.strictEqual(res.status, 401);
  assert.strictEqual(create.mock.callCount(), 0);
});

test('once a user exists, register with a valid token -> 201', async () => {
  connected();
  mock.method(User, 'countAll', async () => 1);
  mock.method(User.prototype, 'save', async function () { return this; });
  const res = await send('POST', '/api/register', { name: 'Second', email: 'second@example.com', password: 'a long password' }, bearer(sign()));
  assert.strictEqual(res.status, 201);
});

test('register rejects a weak password (400), bad email (400) and a duplicate (409)', async () => {
  connected();
  mock.method(User, 'countAll', async () => 0);
  const weak = await send('POST', '/api/register', { name: 'A', email: 'a@example.com', password: 'short' });
  assert.strictEqual(weak.status, 400);
  assert.ok((await weak.json()).errors.password);
  const badEmail = await send('POST', '/api/register', { name: 'A', email: 'nope', password: 'a long password' });
  assert.strictEqual(badEmail.status, 400);
  mock.method(User.prototype, 'save', async () => { throw Object.assign(new Error('dup'), { code: 11000 }); });
  const dup = await send('POST', '/api/register', { name: 'A', email: 'a@example.com', password: 'a long password' });
  assert.strictEqual(dup.status, 409);
});

// ---- the gate on the trip endpoints -------------------------------------------

const trip = { code: 'NEWT220101', name: 'T', length: '1', start: '2022-01-01T08:00:00Z', resort: 'r', perPerson: 1, image: 'reef1.jpg', description: ['d'] };
const secured = [
  ['POST', '/api/trips', trip],
  ['PUT', '/api/trips/GALR210314', { name: 'x' }],
  ['DELETE', '/api/trips/GALR210314', undefined]
];

for (const [method, path, body] of secured) {
  test(`${method} ${path} without a token -> 401 and nothing is written`, async () => {
    connected();
    const add = mock.method(Trip, 'addTrip', async () => trip);
    const upd = mock.method(Trip, 'updateByCode', async () => trip);
    const del = mock.method(Trip, 'deleteByCode', async () => true);
    const res = await send(method, path, body);
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.headers.get('www-authenticate'), 'Bearer');
    assert.strictEqual(add.mock.callCount() + upd.mock.callCount() + del.mock.callCount(), 0);
  });

  test(`${method} ${path} rejects a bad token (garbage, wrong secret, expired, alg none, wrong scheme)`, async () => {
    connected();
    mock.method(Trip, 'addTrip', async () => trip);
    mock.method(Trip, 'updateByCode', async () => trip);
    mock.method(Trip, 'deleteByCode', async () => true);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from('{"sub":"u1"}').toString('base64url')}.`;
    const bad = [
      bearer('not.a.token'),
      bearer(sign({}, 'some other secret')),
      bearer(sign({ expiresIn: -60 })),
      bearer(none),
      { Authorization: `Basic ${sign()}` },
      { Authorization: 'Bearer' }
    ];
    for (const headers of bad) {
      const res = await send(method, path, body, headers);
      assert.strictEqual(res.status, 401, JSON.stringify(headers));
    }
  });
}

test('an expired token says so', async () => {
  const res = await send('DELETE', '/api/trips/GALR210314', undefined, bearer(sign({ expiresIn: -60 })));
  assert.strictEqual(res.status, 401);
  assert.match((await res.json()).message, /expired/i);
});

test('with a valid token the write endpoints work', async () => {
  connected();
  mock.method(Trip, 'deleteOne', async () => ({ deletedCount: 1 }));
  assert.strictEqual((await send('DELETE', '/api/trips/GALR210314', undefined, bearer(sign()))).status, 204);
});

test('reading trips stays public: GET needs no token', async () => {
  mock.method(Trip, 'listAll', async () => []);
  mock.method(Trip, 'findByCode', async () => null);
  assert.strictEqual((await send('GET', '/api/trips')).status, 200);
  assert.strictEqual((await send('GET', '/api/trips/GALR210314')).status, 404);
});

test('the CORS preflight is answered without a token', async () => {
  const res = await send('OPTIONS', '/api/trips', undefined, { Origin: 'http://localhost:4200', 'Access-Control-Request-Method': 'POST' });
  assert.strictEqual(res.status, 204);
  assert.match(res.headers.get('access-control-allow-headers'), /Authorization/);
});

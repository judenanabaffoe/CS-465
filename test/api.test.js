// Module Five checks: REST routes, HTTP status codes, and the Express site consuming the API.
// No database needed: the model is stood in for where a record is required.
const test = require('node:test');
const assert = require('node:assert');
const { mock } = require('node:test');
const http = require('http');
const fs = require('fs');
const app = require('../app');
const Trip = require('../app_api/models/travlr');

const records = JSON.parse(fs.readFileSync(`${__dirname}/../data/trips.json`, 'utf8'));
const docs = records.map((r) => new Trip(r).toObject());

let server;
let base;
const listen = (s) => new Promise((resolve) => s.listen(0, '127.0.0.1', resolve));

test.before(async () => {
  server = http.createServer(app);
  await listen(server);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterEach(() => {
  mock.restoreAll();
  delete process.env.API_URL;
});
test.after(() => server.close());

const isJson = (res) => assert.match(res.headers.get('content-type'), /application\/json/);

// ---- routes and status codes ------------------------------------------------

test('GET /api/trips -> 200 with a JSON array of every trip', async () => {
  mock.method(Trip, 'listAll', async () => docs);
  const res = await fetch(base + '/api/trips');
  assert.strictEqual(res.status, 200);
  isJson(res);
  const body = await res.json();
  assert.ok(Array.isArray(body));
  assert.strictEqual(body.length, records.length);
  assert.deepStrictEqual(body.map((t) => t.code), records.map((r) => r.code));
});

test('GET /api/trips/:tripCode -> 200 with one trip object (not an array)', async () => {
  const find = mock.method(Trip, 'findByCode', async (c) => docs.find((d) => d.code === c.toUpperCase()) || null);
  const res = await fetch(base + '/api/trips/DAWR210315');
  assert.strictEqual(res.status, 200);
  isJson(res);
  const body = await res.json();
  assert.ok(!Array.isArray(body));
  assert.strictEqual(body.code, 'DAWR210315');
  assert.strictEqual(body.name, "Dawson's Reef");
  assert.strictEqual(body.perPerson, 1199);
  assert.strictEqual(find.mock.callCount(), 1);
});

test('trip codes are matched case-insensitively', async () => {
  mock.method(Trip, 'findByCode', async (c) => docs.find((d) => d.code === c.toUpperCase()) || null);
  const res = await fetch(base + '/api/trips/galr210314');
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).code, 'GALR210314');
});

test('unknown trip code -> 404 JSON', async () => {
  mock.method(Trip, 'findByCode', async () => null);
  const res = await fetch(base + '/api/trips/NOPE000000');
  assert.strictEqual(res.status, 404);
  isJson(res);
  assert.match((await res.json()).message, /No trip with code NOPE000000/);
});

test('malformed trip code -> 400 JSON, and the database is never asked', async () => {
  const find = mock.method(Trip, 'findByCode', async () => null);
  for (const bad of ['bad', '12345', 'GALR21', 'GALR2103144', 'GAL%20R210314']) {
    const res = await fetch(`${base}/api/trips/${bad}`);
    assert.strictEqual(res.status, 400, bad);
    isJson(res);
    assert.match((await res.json()).message, /Invalid trip code/);
  }
  assert.strictEqual(find.mock.callCount(), 0);
});

test('wrong HTTP method -> 405 JSON with an Allow header', async () => {
  for (const [method, path] of [['PATCH', '/api/trips'], ['DELETE', '/api/trips'], ['PUT', '/api/trips'], ['POST', '/api/trips/GALR210314'], ['PATCH', '/api/trips/GALR210314']]) {
    const res = await fetch(base + path, { method });
    assert.strictEqual(res.status, 405, `${method} ${path}`);
    assert.strictEqual(res.headers.get('allow'), path === '/api/trips' ? 'GET, POST' : 'GET, PUT, DELETE');
    isJson(res);
  }
});

test('unknown /api path -> 404 JSON (not the HTML error page)', async () => {
  const res = await fetch(base + '/api/nothing-here');
  assert.strictEqual(res.status, 404);
  isJson(res);
  assert.match((await res.json()).message, /No API route/);
});

test('/API is accepted in upper case too (Express routing is case-insensitive)', async () => {
  mock.method(Trip, 'listAll', async () => docs);
  assert.strictEqual((await fetch(base + '/API/trips')).status, 200);
});

test('database errors map to 503 (down) and 500 (unexpected), both JSON', async () => {
  // real model, no connection -> 503
  let res = await fetch(base + '/api/trips/GALR210314');
  assert.strictEqual(res.status, 503);
  isJson(res);
  mock.method(Trip, 'findByCode', async () => { throw new Error('boom'); });
  res = await fetch(base + '/api/trips/GALR210314');
  assert.strictEqual(res.status, 500);
  assert.deepStrictEqual(await res.json(), { message: 'Could not read trips' });
});

// ---- the Express site requests and processes JSON from the API --------------

// A stand-in API on its own port, so we can prove /travel really goes over HTTP.
const stubApi = async (handler) => {
  const s = http.createServer(handler);
  await listen(s);
  process.env.API_URL = `http://127.0.0.1:${s.address().port}`;
  return s;
};

test('/travel renders whatever JSON the API returns', async () => {
  const hits = [];
  const s = await stubApi((req, res) => {
    hits.push(req.url);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify([{
      code: 'TEST000001', name: 'Stub Lagoon', length: '2 nights / 3 days',
      start: '2030-01-02T08:00:00Z', resort: 'Test Resort', perPerson: 2500,
      image: 'reef1.jpg', description: ['From the stub API']
    }]));
  });
  try {
    const res = await fetch(base + '/travel');
    const html = await res.text();
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(hits, ['/api/trips']);
    assert.match(html, /Stub Lagoon/);
    assert.match(html, /\$2,500\.00 per person/);
    assert.match(html, /Starts January 2, 2030/);
    assert.match(html, /From the stub API/);
  } finally {
    s.close();
  }
});

test('/travel shows a 503 error page when the API cannot be reached', async () => {
  const s = await stubApi(() => {});
  s.close(); // port is now closed
  await new Promise((r) => setTimeout(r, 50));
  const res = await fetch(base + '/travel');
  assert.strictEqual(res.status, 503);
  assert.match(await res.text(), /not available/);
});

test('/travel shows a 502 error page when the API fails or sends bad data', async () => {
  const cases = {
    'API answers 500': (req, res) => { res.statusCode = 500; res.end('{}'); },
    'API sends non-JSON': (req, res) => { res.setHeader('Content-Type', 'text/html'); res.end('<html>oops</html>'); },
    'API sends an object, not a list': (req, res) => { res.setHeader('Content-Type', 'application/json'); res.end('{"a":1}'); }
  };
  for (const [name, handler] of Object.entries(cases)) {
    const s = await stubApi(handler);
    try {
      const res = await fetch(base + '/travel');
      assert.strictEqual(res.status, 502, name);
      assert.match(await res.text(), /trip service/, name);
    } finally {
      s.close();
    }
  }
});

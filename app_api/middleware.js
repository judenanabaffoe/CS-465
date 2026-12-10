// MODULE 6 middleware for the API.
//
// cors: the Angular admin app runs on its own origin (http://localhost:4200 with `ng serve`),
// so the browser only lets it call this API if the API says that origin is allowed.
// Set CORS_ORIGIN to allow a different origin (for example where the SPA is deployed).
const allowedOrigin = () => process.env.CORS_ORIGIN || 'http://localhost:4200';

const cors = (req, res, next) => {
  res.set('Access-Control-Allow-Origin', allowedOrigin());
  res.set('Vary', 'Origin');
  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  // the browser's "preflight" question before a POST/PUT/DELETE with a JSON body
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
};

// Errors raised before a route runs (for example a request body that is not valid JSON)
// come back as JSON like every other API response, not as the site's HTML error page.
// eslint-disable-next-line no-unused-vars
const jsonErrors = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const message = err.type === 'entity.parse.failed'
    ? 'The request body is not valid JSON'
    : status < 500 ? err.message : 'The request could not be completed';
  res.status(status).json({ message });
};

module.exports = { cors, jsonErrors };

// MODULE 7: the gate in front of the admin endpoints.
//
// A client proves who it is by sending the token it got from /api/login:
//   Authorization: Bearer <token>
// requireAuth checks the signature and the expiry. Without a valid token the request
// stops here with 401 and the route's controller never runs.
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('./config');

const deny = (res, message) =>
  res.status(401).set('WWW-Authenticate', 'Bearer').json({ message });

function requireAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (!/^Bearer$/i.test(scheme || '') || !token) {
    return deny(res, 'Authentication required. Log in and send the token as "Authorization: Bearer <token>".');
  }
  try {
    // algorithms is pinned so a token cannot pick a weaker one (e.g. "none")
    req.auth = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] });
    next();
  } catch (err) {
    deny(res, err.name === 'TokenExpiredError'
      ? 'Your login has expired. Please log in again.'
      : 'Invalid token. Please log in again.');
  }
}

module.exports = { requireAuth };

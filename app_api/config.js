// Secrets and token settings for authentication (Module 7).
//
// JWT_SECRET signs every login token. Anyone who knows it can create a valid token, so it
// must come from the environment and never be committed to the repository:
//   PowerShell:  $env:JWT_SECRET = "a long random phrase"; npm start
// If it is not set, a random secret is made when the server starts. That is safe, but
// every token stops working when the server restarts, so you log in again.
const crypto = require('crypto');

let fallback;

function jwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (!fallback) {
    fallback = crypto.randomBytes(48).toString('hex');
    console.warn('JWT_SECRET is not set: using a random secret for this run. Logins end when the server restarts.');
  }
  return fallback;
}

// How long a login lasts. Short on purpose: a stolen token stops working soon.
const TOKEN_LIFETIME = process.env.JWT_EXPIRES_IN || '1h';

module.exports = { jwtSecret, TOKEN_LIFETIME };

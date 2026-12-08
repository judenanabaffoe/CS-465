// MODULE 7: the User model. Users are the people allowed to administer trips.
//
// Passwords are never stored. Each user keeps a random salt and a hash made with scrypt
// (a slow, memory-hungry hash built into Node, designed to make password guessing costly).
const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { jwtSecret, TOKEN_LIFETIME } = require('../config');

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;
const MIN_PASSWORD_LENGTH = 8;

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name must be 100 characters or fewer']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,           // two accounts cannot share an email
    index: true,
    trim: true,
    lowercase: true,        // logins are not case-sensitive
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email must look like name@example.com']
  },
  hash: { type: String, required: true },
  salt: { type: String, required: true }
});

// Hashing is async so a login never freezes the server while it computes.
async function derive(password, salt) {
  return (await scrypt(password, salt, KEY_LENGTH)).toString('hex');
}

userSchema.methods.setPassword = async function (password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw Object.assign(new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`), { status: 400, field: 'password' });
  }
  this.salt = crypto.randomBytes(16).toString('hex');
  this.hash = await derive(password, this.salt);
};

userSchema.methods.validPassword = async function (password) {
  if (typeof password !== 'string' || !this.hash || !this.salt) return false;
  const candidate = Buffer.from(await derive(password, this.salt), 'hex');
  const stored = Buffer.from(this.hash, 'hex');
  // constant-time comparison: the time taken does not reveal how much matched
  return candidate.length === stored.length && crypto.timingSafeEqual(candidate, stored);
};

// The token carries who the user is and when it stops working. It is signed (HS256), so
// the server can tell if anyone changed it. It is NOT encrypted, so no secrets go in it.
userSchema.methods.generateJwt = function () {
  return jwt.sign(
    { sub: String(this._id), email: this.email, name: this.name },
    jwtSecret(),
    { algorithm: 'HS256', expiresIn: TOKEN_LIFETIME }
  );
};

const assertConnected = (model) => {
  if (model.db.readyState !== 1) {
    throw Object.assign(new Error('The database is not available right now. Please try again shortly.'), { status: 503 });
  }
};

userSchema.statics.findByEmail = function (email) {
  assertConnected(this);
  return this.findOne({ email: String(email || '').trim().toLowerCase() });
};

userSchema.statics.countAll = function () {
  assertConnected(this);
  return this.countDocuments({});
};

// Create a user from { name, email, password }. Rejects with a ValidationError (bad data),
// a status 400 error (weak password) or code 11000 (email already used).
userSchema.statics.register = async function ({ name, email, password } = {}) {
  assertConnected(this);
  const user = new this({ name, email });
  await user.setPassword(password);
  await user.save();
  return user;
};

module.exports = mongoose.models.User || mongoose.model('User', userSchema, 'users');
module.exports.MIN_PASSWORD_LENGTH = MIN_PASSWORD_LENGTH;

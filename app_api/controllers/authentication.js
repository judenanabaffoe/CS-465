// MODULE 7: register and login.
//   POST /api/login     { email, password }        -> 200 { token }
//   POST /api/register  { name, email, password }  -> 201 { token }
const User = require('../models/user');

const fail = (res, err) => {
  if (err && err.name === 'ValidationError') {
    const errors = {};
    for (const [field, e] of Object.entries(err.errors)) errors[field] = e.message;
    return res.status(400).json({ message: 'User data is not valid', errors });
  }
  if (err && err.status === 400) {
    return res.status(400).json({ message: err.message, errors: err.field ? { [err.field]: err.message } : {} });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ message: 'An account with that email already exists' });
  }
  const status = err && err.status === 503 ? 503 : 500;
  res.status(status).json({ message: status === 503 ? err.message : 'The request could not be completed' });
};

const login = async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  try {
    const user = await User.findByEmail(email);
    // One message for "no such user" and "wrong password", so a visitor cannot use the
    // login form to find out which emails have accounts.
    if (!user || !(await user.validPassword(password))) {
      return res.status(401).json({ message: 'Incorrect email or password' });
    }
    res.status(200).json({ token: user.generateJwt() });
  } catch (err) {
    fail(res, err);
  }
};

const register = async (req, res) => {
  try {
    const user = await User.register(req.body);
    res.status(201).json({ token: user.generateJwt() });
  } catch (err) {
    fail(res, err);
  }
};

// Open registration would let anyone create an admin account. So registration is open
// only while there are no users at all (to create the very first admin); after that,
// only a logged-in user can add another.
const registerGate = (requireAuth) => async (req, res, next) => {
  try {
    if ((await User.countAll()) === 0) return next();
  } catch (err) {
    return fail(res, err);
  }
  requireAuth(req, res, next);
};

module.exports = { login, register, registerGate };

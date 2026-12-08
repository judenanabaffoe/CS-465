// RESTful routes for the API. Mounted at /api in app.js.
//   GET    /api/trips            -> every trip                 (public)
//   POST   /api/trips            -> add a trip                 (needs a token)
//   GET    /api/trips/:tripCode  -> one trip by its code       (public)
//   PUT    /api/trips/:tripCode  -> update a trip              (needs a token)
//   DELETE /api/trips/:tripCode  -> remove a trip              (needs a token)
//   POST   /api/login            -> exchange email + password for a token
//   POST   /api/register         -> create a user              (first user, or needs a token)
// Naming: plural nouns for collections, one :tripCode parameter for a single trip.
const express = require('express');
const router = express.Router();
const tripsController = require('../controllers/trips');
const authController = require('../controllers/authentication');
const { requireAuth } = require('../auth');

// 405 tells a client the URL exists but not for that HTTP method
const methodNotAllowed = (allowed) => (req, res) => {
  res.set('Allow', allowed).status(405).json({
    message: `${req.method} is not allowed on ${req.originalUrl}. Allowed: ${allowed}`
  });
};

router.route('/trips')
  .get(tripsController.tripsList)
  .post(requireAuth, tripsController.tripsAdd)
  .all(methodNotAllowed('GET, POST'));

router.route('/trips/:tripCode')
  .get(tripsController.tripsFindByCode)
  .put(requireAuth, tripsController.tripsUpdate)
  .delete(requireAuth, tripsController.tripsDelete)
  .all(methodNotAllowed('GET, PUT, DELETE'));

router.route('/login')
  .post(authController.login)
  .all(methodNotAllowed('POST'));

router.route('/register')
  .post(authController.registerGate(requireAuth), authController.register)
  .all(methodNotAllowed('POST'));

// Anything else under /api answers in JSON (not the site's HTML error page)
router.use((req, res) => {
  res.status(404).json({ message: `No API route for ${req.method} ${req.originalUrl}` });
});

module.exports = router;

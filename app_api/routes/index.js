// RESTful routes for the API. Mounted at /api in app.js.
//   GET    /api/trips            -> every trip
//   POST   /api/trips            -> add a trip
//   GET    /api/trips/:tripCode  -> one trip by its code
//   PUT    /api/trips/:tripCode  -> update a trip
//   DELETE /api/trips/:tripCode  -> remove a trip
// Naming: plural nouns for collections, one :tripCode parameter for a single trip.
const express = require('express');
const router = express.Router();
const tripsController = require('../controllers/trips');

// 405 tells a client the URL exists but not for that HTTP method
const methodNotAllowed = (allowed) => (req, res) => {
  res.set('Allow', allowed).status(405).json({
    message: `${req.method} is not allowed on ${req.originalUrl}. Allowed: ${allowed}`
  });
};

router.route('/trips')
  .get(tripsController.tripsList)
  .post(tripsController.tripsAdd)
  .all(methodNotAllowed('GET, POST'));

router.route('/trips/:tripCode')
  .get(tripsController.tripsFindByCode)
  .put(tripsController.tripsUpdate)
  .delete(tripsController.tripsDelete)
  .all(methodNotAllowed('GET, PUT, DELETE'));

// Anything else under /api answers in JSON (not the site's HTML error page)
router.use((req, res) => {
  res.status(404).json({ message: `No API route for ${req.method} ${req.originalUrl}` });
});

module.exports = router;

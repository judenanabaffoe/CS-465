// MODULE 4: API controller. Returns trip data from MongoDB (through Mongoose) as JSON.
const Trip = require('../models/travlr');

// Turn an error into a JSON response; 503 when the database is down.
const fail = (res, err) => {
  res.status(err.status || 500).json({ message: err.status === 503 ? err.message : 'Could not read trips' });
};

/* GET /api/trips - every trip */
const tripsList = async (req, res) => {
  try {
    res.status(200).json(await Trip.listAll());
  } catch (err) {
    fail(res, err);
  }
};

/* GET /api/trips/:tripCode - a single trip */
const tripsFindByCode = async (req, res) => {
  try {
    const trip = await Trip.findByCode(req.params.tripCode);
    if (!trip) {
      return res.status(404).json({ message: `No trip with code ${req.params.tripCode}` });
    }
    res.status(200).json(trip);
  } catch (err) {
    fail(res, err);
  }
};

module.exports = { tripsList, tripsFindByCode };

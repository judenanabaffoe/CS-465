// MODULE 5: API controller. Returns trip data from MongoDB (through Mongoose) as JSON,
// using HTTP status codes to tell clients what happened:
//   200 OK, 400 bad trip code, 404 no such trip, 500 unexpected error, 503 database down.
const Trip = require('../models/travlr');

// 4 letters + 6 digits, e.g. GALR210314 (same rule the Trip schema enforces)
const codePattern = /^[A-Za-z]{4}\d{6}$/;

// Turn an error into a JSON response; 503 when the database is down.
const fail = (res, err) => {
  const status = err.status === 503 ? 503 : 500;
  res.status(status).json({ message: status === 503 ? err.message : 'Could not read trips' });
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
  const { tripCode } = req.params;
  if (!codePattern.test(tripCode)) {
    return res.status(400).json({
      message: `Invalid trip code "${tripCode}". Use 4 letters followed by 6 digits, for example GALR210314.`
    });
  }
  try {
    const trip = await Trip.findByCode(tripCode);
    if (!trip) {
      return res.status(404).json({ message: `No trip with code ${tripCode.toUpperCase()}` });
    }
    res.status(200).json(trip);
  } catch (err) {
    fail(res, err);
  }
};

module.exports = { tripsList, tripsFindByCode };

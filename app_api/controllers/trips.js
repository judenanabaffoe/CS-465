// API controller. Reads and writes trip data in MongoDB (through Mongoose) as JSON,
// using HTTP status codes to tell clients what happened:
//   200 OK, 201 Created, 204 No Content (deleted), 400 bad trip code or invalid data,
//   404 no such trip, 409 duplicate trip code, 500 unexpected error, 503 database down.
const Trip = require('../models/travlr');

// 4 letters + 6 digits, e.g. GALR210314 (same rule the Trip schema enforces)
const codePattern = /^[A-Za-z]{4}\d{6}$/;

// Turn an error into a JSON response; 503 when the database is down.
const fail = (res, err, unexpected = 'The trip request could not be completed') => {
  // MODULE 6: bad data from a client is a 400 with one message per invalid field
  if (err && err.name === 'ValidationError') {
    const errors = {};
    for (const [field, e] of Object.entries(err.errors)) errors[field] = e.message;
    return res.status(400).json({ message: 'Trip data is not valid', errors });
  }
  // a second trip with the same code hits the unique index
  if (err && err.code === 11000) {
    return res.status(409).json({ message: 'A trip with that code already exists' });
  }
  const status = err.status === 503 ? 503 : 500;
  res.status(status).json({ message: status === 503 ? err.message : unexpected });
};

const badCode = (res, tripCode) => res.status(400).json({
  message: `Invalid trip code "${tripCode}". Use 4 letters followed by 6 digits, for example GALR210314.`
});

/* GET /api/trips - every trip */
const tripsList = async (req, res) => {
  try {
    res.status(200).json(await Trip.listAll());
  } catch (err) {
    fail(res, err, 'Could not read trips');
  }
};

/* GET /api/trips/:tripCode - a single trip */
const tripsFindByCode = async (req, res) => {
  const { tripCode } = req.params;
  if (!codePattern.test(tripCode)) return badCode(res, tripCode);
  try {
    const trip = await Trip.findByCode(tripCode);
    if (!trip) {
      return res.status(404).json({ message: `No trip with code ${tripCode.toUpperCase()}` });
    }
    res.status(200).json(trip);
  } catch (err) {
    fail(res, err, 'Could not read trips');
  }
};

/* POST /api/trips - add a trip; 201 with the saved trip and a Location header */
const tripsAdd = async (req, res) => {
  try {
    const trip = await Trip.addTrip(req.body);
    res.status(201).location(`/api/trips/${trip.code}`).json(trip);
  } catch (err) {
    fail(res, err);
  }
};

/* PUT /api/trips/:tripCode - replace a trip's details; 200 with the updated trip */
const tripsUpdate = async (req, res) => {
  const { tripCode } = req.params;
  if (!codePattern.test(tripCode)) return badCode(res, tripCode);
  try {
    const trip = await Trip.updateByCode(tripCode, req.body);
    if (!trip) return res.status(404).json({ message: `No trip with code ${tripCode.toUpperCase()}` });
    res.status(200).json(trip);
  } catch (err) {
    fail(res, err);
  }
};

/* DELETE /api/trips/:tripCode - remove a trip; 204 with no body */
const tripsDelete = async (req, res) => {
  const { tripCode } = req.params;
  if (!codePattern.test(tripCode)) return badCode(res, tripCode);
  try {
    const removed = await Trip.deleteByCode(tripCode);
    if (!removed) return res.status(404).json({ message: `No trip with code ${tripCode.toUpperCase()}` });
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
};

module.exports = { tripsList, tripsFindByCode, tripsAdd, tripsUpdate, tripsDelete };

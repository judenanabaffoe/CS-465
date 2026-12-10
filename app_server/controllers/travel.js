// MODULE 5: the Express site no longer touches the database. It asks the REST API
// (app_api, mounted at /api) for trips over HTTP and renders the JSON it gets back.
const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});

// Where the API lives. By default it is the same server that handled this request;
// set API_URL (e.g. http://localhost:3000) to point at a separately hosted API.
const apiBase = (req) => process.env.API_URL || `${req.protocol}://${req.get('host')}`;

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Shape a raw trip record into what the view displays.
const toViewModel = (trip) => ({
  ...trip,
  startDisplay: dateFmt.format(new Date(trip.start)),
  // 1199 -> 1,199.00
  perPerson: Number(trip.perPerson).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
});

// GET /api/trips and make sure what comes back really is a JSON list of trips.
const fetchTrips = async (req) => {
  let response;
  try {
    response = await fetch(`${apiBase(req)}/api/trips`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    });
  } catch (err) {
    throw httpError(503, 'The trip service is not available right now');
  }
  if (response.status === 503) {
    throw httpError(503, 'The trip service is not available right now');
  }
  if (!response.ok) {
    throw httpError(502, 'The trip service could not provide the trips');
  }
  let trips;
  try {
    trips = await response.json();
  } catch (err) {
    throw httpError(502, 'The trip service sent a response that was not valid JSON');
  }
  if (!Array.isArray(trips)) {
    throw httpError(502, 'The trip service sent an unexpected response');
  }
  return trips;
};

/* GET travel view */
const travel = async (req, res, next) => {
  try {
    const trips = (await fetchTrips(req)).map(toViewModel);
    res.render('travel', {
      title: 'Travlr Getaways - Travel',
      trips
    });
  } catch (err) {
    next(err); // renders the error page with the status above
  }
};

module.exports = {
  travel
};

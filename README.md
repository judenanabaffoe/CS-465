# Travlr Getaways (CS 465)

Modules Four and Five: MongoDB database, Mongoose schema, seed data, and a RESTful JSON API (`app_api`) that the Express site (`app_server`) consumes over HTTP.

## Folder map

- `app_api/models/db.js` opens the Mongoose connection, logs events, closes it on Ctrl+C
- `app_api/models/travlr.js` the Trip schema (validation, unique code) and model
- `app_api/models/seed.js` loads `data/trips.json` into the `trips` collection
- `app_api/controllers/trips.js` and `app_api/routes/index.js` the REST API (separation of concerns: the only code that talks to MongoDB)
- `app_server/` the customer-facing site (routes, controllers, Handlebars views). Its travel controller requests `/api/trips` and renders the JSON; it never queries the database itself
- `postman/collections/travlr-api.postman_collection.json` Postman tests for the API
- `data/trips.json` the sample trips used for seeding

## Run it

1. Install and start MongoDB (Community Server) on the default port 27017.
2. `npm install`
3. `npm run seed` (clears and reloads the `trips` collection in the `travlr` database)
4. `npm start`, then open:
   - http://localhost:3000/travel (page built from MongoDB)
   - http://localhost:3000/api/trips (all trips as JSON)
   - http://localhost:3000/api/trips/GALR210314 (one trip as JSON)

To use a different database, set `MONGODB_URI` (for example `mongodb://127.0.0.1:27017/travlr`).

## Verify the data with an inspection tool

MongoDB Compass:
1. Connect to `mongodb://127.0.0.1:27017`.
2. Open database `travlr`, collection `trips`. You should see 3 documents.
3. Check each document has: code, name, length, start (Date), resort, perPerson (Double/Number), image, description (Array of 2 strings).
4. Open the Indexes tab: there should be a unique index on `code` and an index on `name`.

mongosh:

    use travlr
    db.trips.countDocuments()
    db.trips.find({}, { code: 1, name: 1, perPerson: 1, _id: 0 })
    db.trips.getIndexes()

## Tests

`npm test` runs everything. The database tests that need a running MongoDB use a separate `travlr_test` database and skip themselves when MongoDB is not running.

## REST API (Module Five)

| Method and URL | Success | Errors |
|---|---|---|
| GET /api/trips | 200, JSON array of every trip, soonest first | 503 database down, 500 unexpected |
| GET /api/trips/:tripCode | 200, one trip object (e.g. GALR210314, case-insensitive) | 400 malformed code, 404 no such trip, 503, 500 |
| any other method on those URLs | | 405 with an Allow: GET header |
| any other URL under /api | | 404 JSON |

Every response, including errors, is JSON with a `message` field. If the API is hosted somewhere else, set `API_URL` (for example `http://localhost:3000`) before `npm start` and the site will request trips from there.

## Test the API with Postman

1. Start MongoDB, run `npm run seed`, then `npm start`.
2. In Postman choose Import and pick `postman/collections/travlr-api.postman_collection.json`.
3. Open the collection and click Run. All 9 requests and their 28 checks should pass.
4. Or send single requests, for example GET http://localhost:3000/api/trips/GALR210314.

The collection checks the status code, JSON content type, the shape of the data (list for all trips, one object for a single trip) and the error cases (404, 400, 405).

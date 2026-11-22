# Travlr Getaways (CS 465)

Module Four: MongoDB database, Mongoose schema, seed data and a JSON API.

## Folder map

- `app_api/models/db.js` opens the Mongoose connection, logs events, closes it on Ctrl+C
- `app_api/models/travlr.js` the Trip schema (validation, unique code) and model
- `app_api/models/seed.js` loads `data/trips.json` into the `trips` collection
- `app_api/controllers/trips.js` and `app_api/routes/index.js` the JSON API (`/api/trips`, `/api/trips/:tripCode`)
- `app_server/` the customer-facing site (routes, controllers, Handlebars views)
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

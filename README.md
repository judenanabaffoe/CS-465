# Travlr Getaways (CS 465)

Modules Four to Six: MongoDB database, Mongoose schema, seed data, a RESTful JSON API (`app_api`) with full CRUD, the Express customer site (`app_server`) that consumes it over HTTP, and an Angular admin single-page app (`app_admin`).

## Folder map

- `app_api/models/db.js` opens the Mongoose connection, logs events, closes it on Ctrl+C
- `app_api/models/travlr.js` the Trip schema (validation, unique code) and model
- `app_api/models/seed.js` loads `data/trips.json` into the `trips` collection
- `app_api/controllers/trips.js` and `app_api/routes/index.js` the REST API (separation of concerns: the only code that talks to MongoDB)
- `app_api/middleware.js` CORS for the Angular app and JSON error responses under /api
- `app_admin/` the Angular admin SPA (its own `package.json`; see "Admin SPA" below)
- `app_server/` the customer-facing site (routes, controllers, Handlebars views). Its travel controller requests `/api/trips` and renders the JSON; it never queries the database itself
- `postman/collections/travlr-api.postman_collection.json` Postman tests for the API
- `data/trips.json` the sample trips used for seeding

## Run it

1. Install and start MongoDB (Community Server) on the default port 27017.
2. `npm install`
3. `npm run seed` (clears and reloads the `trips` collection in the `travlr` database)
4. Create the first admin account (Module Seven): `npm run create-admin -- "Your Name" you@example.com "a long password"` (password at least 8 characters). Set `JWT_SECRET` to a long random string first, or tokens stop working every time the server restarts.
5. `npm start`, then open:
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

## REST API (Modules Five and Six)

| Method and URL | Success | Errors |
|---|---|---|
| GET /api/trips | 200, JSON array of every trip, soonest first | 503 database down, 500 unexpected |
| POST /api/trips (login required) | 201, the saved trip, with a Location header | 401 no or bad token, 400 invalid data (one message per field), 409 code already exists, 503 |
| GET /api/trips/:tripCode | 200, one trip object (e.g. GALR210314, case-insensitive) | 400 malformed code, 404 no such trip, 503, 500 |
| PUT /api/trips/:tripCode (login required) | 200, the updated trip (the code cannot change) | 401, 400 malformed code or invalid data, 404, 503 |
| DELETE /api/trips/:tripCode (login required) | 204, no body | 401, 400 malformed code, 404, 503 |
| POST /api/login | 200, `{ token }` | 400 missing email or password, 401 incorrect email or password (same answer for both), 503 |
| POST /api/register | 201, `{ token }` | 400 invalid, 401 not allowed, 409 email taken, 503 |
| any other method on those URLs | | 405 with an Allow header listing the supported methods |
| any other URL under /api | | 404 JSON |

Every response, including errors, is JSON with a `message` field. If the API is hosted somewhere else, set `API_URL` (for example `http://localhost:3000`) before `npm start` and the site will request trips from there.

## Test the API with Postman

1. Start MongoDB, run `npm run seed`, then `npm start`.
2. In Postman choose Import and pick `postman/collections/travlr-api.postman_collection.json`.
3. In the collection's Variables tab set `adminEmail` and `adminPassword` to the admin you created with `npm run create-admin`. Open the collection and click Run, keeping the requests in order. All 34 requests and their 83 checks should pass. The first requests log in and store the token; the collection sends it as a Bearer token on everything else. The collection adds a trip, edits it, then deletes it, so it can be run again.
4. Or send single requests, for example GET http://localhost:3000/api/trips/GALR210314.

The collection checks the status code, JSON content type, the shape of the data (list for all trips, one object for a single trip) and the error cases (404, 400, 409, 405). Requests 7 to 15 exercise POST, PUT and DELETE.

## Security (Module Seven)

How it works:

- **Passwords** are never stored. Each user gets a random salt and the password is hashed with scrypt (Node's built-in `crypto`); login compares in constant time. Minimum length is 8.
- **Login** (`POST /api/login`) checks the password and returns a signed JSON Web Token (HS256, expires after `JWT_EXPIRES_IN`, default 1h). A wrong password and an unknown email give the identical 401 so the API does not reveal which emails exist.
- **Protected endpoints** (`POST`, `PUT`, `DELETE` on `/api/trips`) run `requireAuth` first (`app_api/auth.js`). It needs an `Authorization: Bearer <token>` header, verifies the signature and expiry, and pins the algorithm to HS256 so "alg: none" tokens are refused. Missing, expired and invalid tokens all get 401. Reading trips (GET) stays public because the customer site needs it.
- **Registration** is open only while there are no users (so the first admin can be created); after that `POST /api/register` needs an admin's token. `npm run create-admin` does the same thing from the command line.
- **Angular app**: `AuthService` keeps the token (localStorage) and works out whether it has expired; an HTTP interceptor adds it to API calls (to our API only) and signs the user out on a 401; a route guard keeps logged-out visitors off the add and edit screens; the navbar, trip cards and listing hide Add, Edit and Delete until you are logged in. The guard and hidden buttons are convenience: the API refuses unauthenticated writes by itself, which is what actually protects the data.

Settings: `JWT_SECRET` (required in real use; if unset the server makes a random one at startup and warns, so logins end at every restart), `JWT_EXPIRES_IN`, `CORS_ORIGIN`.

Known limits: no login rate limiting or account lockout; the token is in localStorage so a cross-site-scripting bug could expose it (the app never renders HTML from data); every account is an admin (one role); use HTTPS in production, since a bearer token sent over plain HTTP can be read in transit.

## Admin SPA (Module Six)

`app_admin` is an Angular app (standalone components, TypeScript, Bootstrap) for managing trips.

- `src/app/models/trip.ts` the Trip type
- `src/app/services/trip-data.service.ts` the only code that talks to the API: GET, POST, PUT, DELETE
- `src/app/trip-listing/` loads every trip and shows one card each
- `src/app/trip-card/` one trip as a reusable card with Edit and Delete
- `src/app/trip-form/` the form shared by the add and edit screens
- `src/app/add-trip/` and `src/app/edit-trip/` the Add trip and Edit trip screens
- `src/app/api.config.ts` where the API and the images live (default http://localhost:3000)

To run it (the Express app must be running too, with MongoDB seeded):

1. `cd app_admin`
2. `npm install`
3. `npm start`, then open http://localhost:4200

Add a trip, then check it in three places: the card list in the SPA, http://localhost:3000/api/trips, and the public site at http://localhost:3000/travel. Edit and delete work from the cards.

Angular tests (mock data, no API or database needed): `cd app_admin` then `npm test -- --watch=false`. The Express server allows the SPA's origin through CORS; set `CORS_ORIGIN` if the SPA is served from somewhere other than http://localhost:4200.

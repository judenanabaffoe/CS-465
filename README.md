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
## CS 465 Module Eight Journal: Reflection on the Travlr Getaways Full Stack Project

### Architecture

**Express HTML, JavaScript and the SPA.** Travlr has two front ends, and they work very differently. The customer site is server-rendered. When someone opens a page like /travel, Express (in `app_server`) asks the API for the trips, fills in a Handlebars template on the server, and sends back finished HTML. The browser does very little work, the page is easy for search engines to read, and every action is a full page request. JavaScript is the common language underneath everything: Node and Express on the server, and the Angular code (written in TypeScript and compiled to JavaScript) in the browser. The admin site (`app_admin`) is a single-page application. Angular loads once, then talks to the API and redraws only the parts of the page that change, so adding, editing or deleting a trip updates the card list with no reload. The trade-off is more setup (a second project, a build tool, CORS) and a bigger first download. That is why the public site stays server-rendered and only the admin area is an SPA.

**Why MongoDB.** A trip is a self-contained record: code, name, resort, price, description and so on. It does not need joins, so a document fits it naturally. MongoDB stores documents that look like JSON, which matches the JavaScript used in the rest of the stack, and Mongoose lets me add validation (required fields, a unique trip code) while keeping the schema flexible if the trip data changes later. The same database also holds the admin users, with salted password hashes instead of plain passwords. Only the Express API (`app_api`) touches the database. Both front ends go through the API.

### Functionality

**JSON versus JavaScript.** JavaScript is a programming language. JSON is a plain-text data format that came from JavaScript's object syntax but is much stricter: keys need double quotes, and there are no functions, comments or undefined values. JSON is what ties the front end and back end together. MongoDB documents become JSON in the Express API, the API sends JSON over HTTP, and Angular's HttpClient turns it into typed Trip objects. When the browser sends a new trip, it goes the other way. Even the login response (a JWT in a JSON body) and the error messages use the same format. That makes the API a clear contract between the pieces.

**Refactoring and reusable components.** I refactored several times, and each change made the next step easier:
- Early on, the customer site was changed to read its data from the REST API instead of the database, so only one layer talks to MongoDB.
- In Angular, I moved every HTTP call into one data service, so components never build URLs themselves.
- The Add trip and Edit trip screens share one trip form component, and the trip card is reused for every trip in the list.
- For Module Seven, I added a `requireAuth` middleware on the protected routes instead of checking tokens inside each controller, and an HTTP interceptor that attaches the token to API calls instead of adding the header to every request. Central settings (the JWT secret and expiry) live in one config file.
- The trip card takes a `canEdit` input, so the same component shows or hides the Edit and Delete buttons depending on whether the admin is logged in.

Reusable components mean less duplicated code, fewer bugs (a fix happens in one place), consistent look and behavior, and simpler tests.

### Testing

**Methods, endpoints and security.** The API uses the standard HTTP methods. GET reads trips, POST creates one, PUT updates one, and DELETE removes one. Each method is tied to an endpoint, such as /api/trips and /api/trips/:code, and returns a status code that tells the client what happened: 200 and 201 for success, 400 for invalid data, 401 for a missing or bad token, 404 for a trip that does not exist, and 409 for a duplicate code. Testing each method means checking both the happy path and the failures.

Security adds another layer. Reading trips is public, but POST, PUT and DELETE now require a valid JWT, so every test has to log in first, keep the token, and send it as a Bearer header. I also had to test the cases that should fail: no token, a garbage token, a token signed with the wrong secret, an expired token and a token using the "none" algorithm all have to return 401. Login has to give the same generic error for a wrong password and an unknown email, so it does not reveal which emails exist. The hard part is that tests now depend on state (an account, a token, and the right order), so a setup mistake looks like a bug in the code. I hit this myself. My first Postman run had 58 checks pass and 25 fail because the collection still had placeholder admin credentials. After I set a real admin email and password, all 83 checks across 34 requests passed, and I got the same result in Newman on the command line. I also wrote Angular tests for the auth service, the interceptor, the route guard and the login screen, plus backend tests for the user model and the 401 gate, and checked everything in the browser: logging in, adding, editing and deleting a trip, and logging out.

### Reflection

This course took me from knowing the pieces separately to building and securing a complete application. I can now build a MEAN stack app from the database up: a Mongoose model, a REST API in Express, a server-rendered site, and an Angular admin SPA. I learned to design an API contract, protect it with JWT authentication and salted password hashing, and test it at several levels (unit tests, API tests, Postman and Newman collections, and end-to-end checks in the browser). I also got practice with things employers expect: working on a branch per module in Git, writing a software design document with component and sequence diagrams, and documenting the setup in a README so someone else can run the project. I also know where the project is still limited: there is no login rate limiting or lockout, the token is kept in localStorage, there is only a single admin role, and a real deployment must use HTTPS. Knowing what a project does not yet protect against is part of what I want to carry into professional work. I run my own software company, and I am heading into a cybersecurity master's program. Secure authentication, careful testing and clear documentation are the skills I will use most.

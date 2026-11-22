// MODULE 4: loads data/trips.json into the trips collection.
// Run with:  npm run seed
// Safe to run more than once: it clears the collection first, then inserts.
const fs = require('fs').promises;
const path = require('path');
const db = require('./db');
const Trip = require('./travlr');

const tripsFile = path.join(__dirname, '..', '..', 'data', 'trips.json');

// Separated from the CLI part below so tests can run it with a stand-in model.
const seed = async (Model, records) => {
  // Build the schema's indexes (unique code, name) before writing, so they
  // are not cut short when the script disconnects right after inserting.
  if (typeof Model.init === 'function') await Model.init();
  await Model.deleteMany({});
  // insertMany validates every record against the schema before writing it
  return Model.insertMany(records);
};

const main = async () => {
  const records = JSON.parse(await fs.readFile(tripsFile, 'utf8'));
  await db.connect();
  const inserted = await seed(Trip, records);
  console.log(`Seeded ${inserted.length} trips into the "${Trip.collection.name}" collection:`);
  inserted.forEach((t) => console.log(`  ${t.code}  ${t.name}`));
};

if (require.main === module) {
  main()
    .then(() => db.disconnect())
    .catch(async (err) => {
      console.error('Seeding failed:', err.message);
      await db.disconnect();
      process.exit(1);
    });
}

module.exports = { seed, tripsFile };

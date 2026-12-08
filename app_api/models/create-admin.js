// Create an admin user from the command line (no password in your shell history if you
// use the prompt-free form below only on your own machine):
//   node app_api/models/create-admin.js "Jude" jude@example.com "a long password"
//   npm run create-admin -- "Jude" jude@example.com "a long password"
const db = require('./db');
const User = require('./user');

async function main([name, email, password]) {
  if (!name || !email || !password) {
    console.error('Usage: node app_api/models/create-admin.js "<name>" <email> "<password>"');
    return 1;
  }
  await db.connect();
  await User.init(); // build the unique email index before inserting
  try {
    await User.register({ name, email, password });
    console.log(`Created admin user ${email.toLowerCase()}`);
    return 0;
  } catch (err) {
    if (err.code === 11000) console.error(`A user with the email ${email} already exists.`);
    else if (err.name === 'ValidationError') console.error(Object.values(err.errors).map((e) => e.message).join('; '));
    else console.error(err.message);
    return 1;
  } finally {
    await db.disconnect();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}

module.exports = { main };

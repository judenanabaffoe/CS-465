// MODULE 4: database access module.
// Opens the Mongoose connection to MongoDB, logs connection events, and closes
// the connection cleanly when the process stops.
const mongoose = require('mongoose');

// Local MongoDB by default; set MONGODB_URI to point somewhere else.
const defaultUri = 'mongodb://127.0.0.1:27017/travlr';

// Connection events: logging them makes a missing or stopped mongod easy to spot.
mongoose.connection.on('connected', () => {
  console.log(`Mongoose connected to ${mongoose.connection.name}`);
});
mongoose.connection.on('error', (err) => {
  console.error('Mongoose connection error:', err.message);
});
mongoose.connection.on('disconnected', () => {
  console.log('Mongoose disconnected');
});

// Fail fast (5 s) instead of the 30 s default when MongoDB is not running.
const connect = async (uri = process.env.MONGODB_URI || defaultUri) => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    return mongoose.connection;
  } catch (err) {
    // Re-throw with a hint; the caller decides whether this is fatal.
    err.message = `Could not connect to MongoDB at ${uri}. Is mongod running? (${err.message})`;
    throw err;
  }
};

const disconnect = async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
};

// true only while a live connection is open
const isConnected = () => mongoose.connection.readyState === 1;

// Close the connection when the app is stopped (Ctrl+C or a process manager).
const closeOnExit = () => {
  ['SIGINT', 'SIGTERM'].forEach((signal) => {
    process.once(signal, async () => {
      await disconnect();
      console.log(`Mongoose disconnected through ${signal}`);
      process.exit(0);
    });
  });
};

// Make sure the Trip model is registered whenever this module is loaded.
require('./travlr');
require('./user');

module.exports = { connect, disconnect, isConnected, closeOnExit, defaultUri };

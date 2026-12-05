// MODULE 4: Trip schema and model (MongoDB collection: trips).
const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
  // e.g. GALR210314: four letters for the destination + YYMMDD start date
  code: {
    type: String,
    required: [true, 'A trip code is required'],
    unique: true,
    index: true,
    trim: true,
    uppercase: true,
    match: [/^[A-Z]{4}\d{6}$/, 'Trip code must be 4 letters followed by 6 digits (e.g. GALR210314)']
  },
  name: {
    type: String,
    required: [true, 'A trip name is required'],
    index: true,
    trim: true,
    minlength: 2,
    maxlength: 100
  },
  length: {
    type: String,
    required: [true, 'A trip length is required'],
    trim: true
  },
  start: {
    type: Date,
    required: [true, 'A start date is required']
  },
  resort: {
    type: String,
    required: [true, 'A resort is required'],
    trim: true
  },
  // The JSON file stores prices as strings ("799.00"); Mongoose casts them to numbers.
  perPerson: {
    type: Number,
    required: [true, 'A price per person is required'],
    min: [0, 'Price cannot be negative']
  },
  image: {
    type: String,
    required: [true, 'An image file name is required'],
    trim: true,
    match: [/\.(jpe?g|png)$/i, 'Image must be a .jpg, .jpeg or .png file name']
  },
  description: {
    type: [String],
    validate: {
      validator: (v) => Array.isArray(v) && v.length > 0 && v.every((p) => typeof p === 'string' && p.trim().length > 0),
      message: 'A trip needs at least one non-empty description paragraph'
    }
  }
});

// All trips, soonest first. Plain objects (lean) are what the API and views need.
tripSchema.statics.listAll = function () {
  assertConnected(this);
  return this.find({}).sort({ start: 1 }).lean().exec();
};

// One trip by its code, or null when there is no match.
tripSchema.statics.findByCode = function (code) {
  assertConnected(this);
  return this.findOne({ code: String(code).toUpperCase() }).lean().exec();
};

// MODULE 6: write operations. Each one loads or builds a document and calls save(),
// so every schema validator (code pattern, price >= 0, image extension, ...) runs.
const EDITABLE = ['name', 'length', 'start', 'resort', 'perPerson', 'image', 'description'];

// Only these fields may come from a client; anything else in the body is ignored.
function pick(data) {
  const out = {};
  for (const key of EDITABLE) if (data && data[key] !== undefined) out[key] = data[key];
  return out;
}

// Add a new trip. Rejects with ValidationError (bad data) or code 11000 (duplicate code).
tripSchema.statics.addTrip = async function (data) {
  assertConnected(this);
  const doc = new this({ ...pick(data), code: data && data.code });
  await doc.save();
  return doc.toObject();
};

// Update a trip found by its code. The code itself is the identifier and cannot change.
// Resolves to null when there is no such trip.
tripSchema.statics.updateByCode = async function (code, data) {
  assertConnected(this);
  const doc = await this.findOne({ code: String(code).toUpperCase() });
  if (!doc) return null;
  doc.set(pick(data));
  await doc.save();
  return doc.toObject();
};

// Delete a trip by code. Resolves to true when one was removed, false when none matched.
tripSchema.statics.deleteByCode = async function (code) {
  assertConnected(this);
  const result = await this.deleteOne({ code: String(code).toUpperCase() });
  return result.deletedCount === 1;
};

// Without this check Mongoose waits ~10 s before failing; throw a clear 503 right away.
function assertConnected(model) {
  if (model.db.readyState !== 1) {
    const err = new Error('The database is not available right now');
    err.status = 503;
    throw err;
  }
}

module.exports = mongoose.models.Trip || mongoose.model('Trip', tripSchema, 'trips');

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

// Without this check Mongoose waits ~10 s before failing; throw a clear 503 right away.
function assertConnected(model) {
  if (model.db.readyState !== 1) {
    const err = new Error('The database is not available right now');
    err.status = 503;
    throw err;
  }
}

module.exports = mongoose.models.Trip || mongoose.model('Trip', tripSchema, 'trips');

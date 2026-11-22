// MODULE 4: trips now come from MongoDB through the Mongoose Trip model
const Trip = require('../../app_api/models/travlr');

const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});

// Shape a raw trip record into what the view displays.
const toViewModel = (trip) => ({
  ...trip,
  startDisplay: dateFmt.format(new Date(trip.start)),
  // 1199.00 -> 1,199.00
  perPerson: Number(trip.perPerson).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
});

/* GET travel view */
const travel = async (req, res, next) => {
  try {
    const trips = (await Trip.listAll()).map(toViewModel);
    res.render('travel', {
      title: 'Travlr Getaways - Travel',
      trips
    });
  } catch (err) {
    next(err); // a 503 from the model renders the error page
  }
};

module.exports = {
  travel
};

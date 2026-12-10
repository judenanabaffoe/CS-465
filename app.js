var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var hbs = require('hbs');

// MODULE 3: shared locals (brand, navigation) for every page
var site = require('./app_server/middleware/site');

// routers live in app_server/routes (MVC structure)
var indexRouter = require('./app_server/routes/index');
var usersRouter = require('./app_server/routes/users');
var travelRouter = require('./app_server/routes/travel');
var roomsRouter = require('./app_server/routes/rooms');
var mealsRouter = require('./app_server/routes/meals');
var newsRouter = require('./app_server/routes/news');
var aboutRouter = require('./app_server/routes/about');
var contactRouter = require('./app_server/routes/contact');

// MODULE 4: JSON API backed by MongoDB (Mongoose models live in app_api/models)
var apiRouter = require('./app_api/routes/index');
// MODULE 6: CORS for the Angular admin app and JSON error responses under /api
var apiMiddleware = require('./app_api/middleware');

var app = express();

// view engine setup - views live in app_server/views
app.set('views', path.join(__dirname, 'app_server', 'views'));

// register the path for Handlebars partials (header, footer, cards)
hbs.registerPartials(path.join(__dirname, 'app_server', 'views', 'partials'));
app.set('view engine', 'hbs');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// MODULE 3: runs for every page request so header/footer partials have their data
app.use(site);

app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/travel', travelRouter);
app.use('/rooms', roomsRouter);
app.use('/meals', mealsRouter);
app.use('/news', newsRouter);
app.use('/about', aboutRouter);
app.use('/contact', contactRouter);

// MODULE 4: /api/trips and /api/trips/:tripCode return JSON
app.use('/api', apiMiddleware.cors, apiRouter, apiMiddleware.jsonErrors);

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render('error', { title: 'Travlr Getaways - Error' });
});

module.exports = app;

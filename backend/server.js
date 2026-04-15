const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const swaggerUi = require('swagger-ui-express');
const path = require('path');

dotenv.config();

const connectDB = require('./config/db');
const errorHandler = require('./utils/errorHandler');
const swaggerSpec = require('./swagger');

// import route files
const authRoutes = require('./routes/v1/authRoutes');
const taskRoutes = require('./routes/v1/taskRoutes');

const app = express();

// connect to mongo
connectDB();

// security stuff
app.use(helmet({ contentSecurityPolicy: false }));
app.use(mongoSanitize());
app.use(cors({ origin: '*', credentials: true }));

// rate limiter - 100 requests per 15 min window per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    success: false,
    message: 'Too many requests from this IP, try again after 15 minutes',
  },
});
app.use('/api/', limiter);

// body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// logging in dev mode only
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// serve frontend static files from the frontend folder
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// swagger docs
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Task Manager API Docs',
}));

// mount routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/tasks', taskRoutes);

// health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// catch-all: serve frontend for any non-api route
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
  }
});

// global error handler (has to be last)
app.use(errorHandler);

// start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\nServer running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  console.log(`API Docs: http://localhost:${PORT}/api-docs`);
  console.log(`Frontend: http://localhost:${PORT}`);
  console.log(`Health:   http://localhost:${PORT}/api/health\n`);
});

module.exports = app;

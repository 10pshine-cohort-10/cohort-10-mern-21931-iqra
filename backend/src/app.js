const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const pinoHttp = require('pino-http');

const authRoutes = require('./routes/auth.routes');
const noteRoutes = require('./routes/note.routes');
const {
  notFoundHandler,
  errorHandler,
} = require('./middleware/error.middleware');

const app = express();

/**
 * Express application instance.
 * @type {import('express').Express}
 */

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : process.env.NODE_ENV !== 'production';

// Security and request middleware
app.use(helmet());
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(
  pinoHttp({
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
    ],
  })
);

/**
 * Health check endpoint.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {void}
 */
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Notes API is running',
  });
});

app.use('/api/auth', express.json({ limit: '10kb' }), authRoutes);
app.use('/api/notes', express.json({ limit: '128kb' }), noteRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
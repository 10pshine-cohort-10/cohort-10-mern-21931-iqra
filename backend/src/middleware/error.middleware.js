const AppError = require('../utils/appError');

/**
 * Handles requests to undefined routes.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function notFoundHandler(req, res, next) {
  next(new AppError('Route not found', 404, 'NOT_FOUND'));
}

/**
 * Global error-handling middleware that prevents leaking internal or database errors.
 * @param {unknown} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 * @returns {void}
 */
function errorHandler(err, req, res, _next) {
  if (
    err instanceof SyntaxError &&
    'status' in err &&
    err.status === 400 &&
    'body' in err
  ) {
    res.status(400).json({
      status: 'error',
      code: 'INVALID_JSON',
      message: 'Invalid JSON payload',
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: 'error',
      code: err.code,
      message: err.message,
    });
    return;
  }

  if (req.log && typeof req.log.error === 'function') {
    req.log.error({ err }, 'Unhandled server error');
  }

  res.status(500).json({
    status: 'error',
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};

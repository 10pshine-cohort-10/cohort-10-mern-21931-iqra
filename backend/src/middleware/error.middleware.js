const AppError = require('../utils/appError');

const BODY_PARSER_ERROR_MAP = {
  'entity.too.large': {
    statusCode: 413,
    code: 'PAYLOAD_TOO_LARGE',
    message: 'Request payload is too large',
  },
  'charset.unsupported': {
    statusCode: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
    message: 'Unsupported request charset',
  },
  'encoding.unsupported': {
    statusCode: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
    message: 'Unsupported content encoding',
  },
  'entity.parse.failed': {
    statusCode: 400,
    code: 'INVALID_JSON',
    message: 'Invalid JSON payload',
  },
  'request.aborted': {
    statusCode: 400,
    code: 'BAD_REQUEST',
    message: 'Invalid request body',
  },
  'request.size.invalid': {
    statusCode: 400,
    code: 'BAD_REQUEST',
    message: 'Invalid request content length',
  },
};

/**
 * Extracts a safe client-facing error response for known body-parser / JSON errors.
 * @param {unknown} err
 * @returns {{ statusCode: number, code: string, message: string } | null}
 */
function mapBodyParserError(err) {
  if (!err || typeof err !== 'object') {
    return null;
  }

  const errorRecord = /** @type {{ type?: unknown, status?: unknown, statusCode?: unknown }} */ (
    err
  );

  if (
    typeof errorRecord.type === 'string' &&
    Object.prototype.hasOwnProperty.call(BODY_PARSER_ERROR_MAP, errorRecord.type)
  ) {
    return BODY_PARSER_ERROR_MAP[errorRecord.type];
  }

  const status =
    typeof errorRecord.statusCode === 'number'
      ? errorRecord.statusCode
      : errorRecord.status;

  if (status === 413) {
    return BODY_PARSER_ERROR_MAP['entity.too.large'];
  }

  if (status === 415) {
    return BODY_PARSER_ERROR_MAP['charset.unsupported'];
  }

  if (err instanceof SyntaxError && status === 400 && 'body' in err) {
    return BODY_PARSER_ERROR_MAP['entity.parse.failed'];
  }

  return null;
}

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
  const bodyParserError = mapBodyParserError(err);
  if (bodyParserError) {
    res.status(bodyParserError.statusCode).json({
      status: 'error',
      code: bodyParserError.code,
      message: bodyParserError.message,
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

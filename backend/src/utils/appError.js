/**
 * Operational application error with HTTP status and machine-readable code.
 */
class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} [statusCode=500]
   * @param {string} [code='INTERNAL_SERVER_ERROR']
   * @param {unknown} [cause]
   */
  constructor(
    message,
    statusCode = 500,
    code = 'INTERNAL_SERVER_ERROR',
    cause = undefined
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'AppError';
    /** @type {number} */
    this.statusCode = statusCode;
    /** @type {string} */
    this.code = code;
    /** @type {boolean} */
    this.isOperational = true;
  }
}

module.exports = AppError;

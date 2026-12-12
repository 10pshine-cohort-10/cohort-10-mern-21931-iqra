const rateLimit = require('express-rate-limit');

/**
 * Rate limiter applied to authentication endpoints to mitigate brute-force attacks.
 */
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    status: 'error',
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many authentication attempts. Please try again later.',
  },
});

/**
 * Rate limiter applied to refresh-token rotation endpoint.
 */
const refreshRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.REFRESH_RATE_LIMIT_MAX) || 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    status: 'error',
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many token refresh attempts. Please try again later.',
  },
});

module.exports = {
  authRateLimiter,
  refreshRateLimiter,
};

const rateLimit = require('express-rate-limit');

/**
 * @param {string} name
 * @param {number} defaultValue
 * @returns {number}
 */
function readPositiveIntegerSetting(name, defaultValue) {
  const configured = process.env[name];
  if (configured === undefined) {
    return defaultValue;
  }

  const value = configured.trim();
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer when configured.`);
  }

  return parsed;
}

const refreshRateLimitMax = readPositiveIntegerSetting(
  'REFRESH_RATE_LIMIT_MAX',
  60
);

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
  limit: refreshRateLimitMax,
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

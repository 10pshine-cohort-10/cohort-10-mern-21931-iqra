const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const AppError = require('./appError');

const AUTH_COOKIE_NAME = 'token';
const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_PATH = '/api/auth';
const DEFAULT_JWT_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_TOKEN_EXPIRES_IN = '7d';
const MIN_JWT_SECRET_LENGTH = 32;
const MAX_BIGINT_UNSIGNED = 18446744073709551615n;
const MAX_JS_DATE_MS = 8640000000000000;
const MAX_MYSQL_DATETIME_MS = Date.UTC(9999, 11, 31, 23, 59, 59, 499);
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const REFRESH_TOKEN_BYTES = 32;

/**
 * @typedef {Object} AuthTokenPayload
 * @property {string} sub
 * @property {string} email
 * @property {number} [iat]
 * @property {number} [exp]
 */

/**
 * Returns the JWT signing secret from environment variables after strength validation.
 * @returns {string}
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (
    typeof secret !== 'string' ||
    secret.trim().length < MIN_JWT_SECRET_LENGTH ||
    secret.length < MIN_JWT_SECRET_LENGTH
  ) {
    throw new AppError(
      'Server authentication configuration is incomplete',
      500,
      'CONFIG_ERROR'
    );
  }
  return secret;
}

/**
 * Returns the configured JWT expiration string.
 * @returns {string}
 */
function getJwtExpiresIn() {
  const configured = process.env.JWT_EXPIRES_IN;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }
  return DEFAULT_JWT_EXPIRES_IN;
}

/**
 * Returns the configured refresh token expiration string.
 * @returns {string}
 */
function getRefreshTokenExpiresIn() {
  const configured = process.env.REFRESH_TOKEN_EXPIRES_IN;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }
  return DEFAULT_REFRESH_TOKEN_EXPIRES_IN;
}

/**
 * Validates computed expiration seconds and cookie maxAge against safe integer and JS Date bounds.
 * @param {number} expiresInSeconds
 * @returns {{ expiresInSeconds: number, maxAgeMs: number }}
 */
function buildValidatedExpiration(expiresInSeconds) {
  const maxAgeMs = expiresInSeconds * 1000;
  const expiresAtMs = Date.now() + maxAgeMs;

  if (
    !Number.isSafeInteger(expiresInSeconds) ||
    expiresInSeconds <= 0 ||
    !Number.isSafeInteger(maxAgeMs) ||
    maxAgeMs <= 0 ||
    !Number.isFinite(expiresAtMs) ||
    expiresAtMs > MAX_JS_DATE_MS ||
    Number.isNaN(new Date(expiresAtMs).getTime())
  ) {
    throw new AppError(
      'Server authentication configuration is invalid',
      500,
      'CONFIG_ERROR'
    );
  }

  return {
    expiresInSeconds,
    maxAgeMs,
  };
}

/**
 * Parses and validates a duration string into aligned second and millisecond values.
 * @param {string} raw
 * @returns {{ expiresInSeconds: number, maxAgeMs: number }}
 */
function parseValidatedDuration(raw) {
  if (POSITIVE_INT_PATTERN.test(raw)) {
    return buildValidatedExpiration(Number(raw));
  }

  const match = /^([1-9]\d*)([smhdw])$/i.exec(raw);
  if (!match) {
    throw new AppError(
      'Server authentication configuration is invalid',
      500,
      'CONFIG_ERROR'
    );
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const secondsPerUnit = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 24 * 60 * 60,
    w: 7 * 24 * 60 * 60,
  };

  return buildValidatedExpiration(amount * secondsPerUnit[unit]);
}

/**
 * Parses and validates JWT_EXPIRES_IN into aligned second and millisecond values.
 * @returns {{ expiresInSeconds: number, maxAgeMs: number }}
 */
function getJwtExpiration() {
  return parseValidatedDuration(getJwtExpiresIn());
}

/**
 * Parses and validates REFRESH_TOKEN_EXPIRES_IN into aligned second and millisecond values.
 * @returns {{ expiresInSeconds: number, maxAgeMs: number }}
 */
function getRefreshTokenExpiration() {
  const expiration = parseValidatedDuration(getRefreshTokenExpiresIn());
  if (Date.now() + expiration.maxAgeMs > MAX_MYSQL_DATETIME_MS) {
    throw new AppError(
      'Server authentication configuration is invalid',
      500,
      'CONFIG_ERROR'
    );
  }
  return expiration;
}

/**
 * Returns the JS Date timestamp when a newly issued refresh token expires.
 * @returns {Date}
 */
function getRefreshTokenExpiresAt() {
  const { maxAgeMs } = getRefreshTokenExpiration();
  return new Date(Date.now() + maxAgeMs);
}

/**
 * Validates required authentication environment configuration at startup.
 * @returns {void}
 */
function validateAuthConfig() {
  getJwtSecret();
  getJwtExpiration();
  getRefreshTokenExpiration();
}

/**
 * Generates a cryptographically secure random refresh token.
 * @returns {string}
 */
function generateRefreshToken() {
  return crypto.randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
}

/**
 * Generates a UUID v4 identifier for a refresh-token rotation family.
 * @returns {string}
 */
function generateTokenFamilyId() {
  return crypto.randomUUID();
}

/**
 * Computes the SHA-256 hex digest of a raw refresh token for database storage/lookup.
 * @param {string} rawToken
 * @returns {string}
 */
function hashRefreshToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

/**
 * Validates that a JWT subject represents a valid BIGINT UNSIGNED user ID.
 * @param {unknown} subject
 * @returns {boolean}
 */
function isValidUserIdSubject(subject) {
  if (typeof subject !== 'string' || !POSITIVE_INT_PATTERN.test(subject)) {
    return false;
  }

  try {
    const parsed = BigInt(subject);
    return parsed >= 1n && parsed <= MAX_BIGINT_UNSIGNED;
  } catch {
    return false;
  }
}

/**
 * Signs a JWT for an authenticated user with aligned expiration.
 * @param {{ userId: number | string | bigint, email: string }} params
 * @returns {string}
 */
function signAuthToken({ userId, email }) {
  const { expiresInSeconds } = getJwtExpiration();
  return jwt.sign(
    {
      sub: String(userId),
      email,
    },
    getJwtSecret(),
    {
      expiresIn: expiresInSeconds,
      algorithm: 'HS256',
    }
  );
}

/**
 * Verifies a JWT and validates its subject and email claims.
 * @param {string} token
 * @returns {AuthTokenPayload}
 */
function verifyAuthToken(token) {
  const decoded = jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
  });

  if (
    !decoded ||
    typeof decoded !== 'object' ||
    !isValidUserIdSubject(decoded.sub) ||
    typeof decoded.email !== 'string' ||
    decoded.email.trim().length === 0
  ) {
    throw new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
  }

  return /** @type {AuthTokenPayload} */ (decoded);
}

/**
 * Returns base cookie attributes shared when setting or clearing the access-token cookie.
 * @returns {import('express').CookieOptions}
 */
function getClearCookieOptions() {
  /** @type {import('express').CookieOptions} */
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };

  if (
    typeof process.env.COOKIE_DOMAIN === 'string' &&
    process.env.COOKIE_DOMAIN.trim().length > 0
  ) {
    options.domain = process.env.COOKIE_DOMAIN.trim();
  }

  return options;
}

/**
 * Returns cookie attributes used when issuing an access-token cookie.
 * @returns {import('express').CookieOptions}
 */
function getAuthCookieOptions() {
  const { maxAgeMs } = getJwtExpiration();
  return {
    ...getClearCookieOptions(),
    maxAge: maxAgeMs,
  };
}

/**
 * Returns base cookie attributes shared when setting or clearing the refresh-token cookie.
 * @returns {import('express').CookieOptions}
 */
function getClearRefreshCookieOptions() {
  return {
    ...getClearCookieOptions(),
    path: REFRESH_COOKIE_PATH,
  };
}

/**
 * Returns cookie attributes used when issuing a refresh-token cookie.
 * @returns {import('express').CookieOptions}
 */
function getRefreshCookieOptions() {
  const { maxAgeMs } = getRefreshTokenExpiration();
  return {
    ...getClearRefreshCookieOptions(),
    maxAge: maxAgeMs,
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  MIN_JWT_SECRET_LENGTH,
  getJwtSecret,
  getJwtExpiresIn,
  getJwtExpiration,
  getRefreshTokenExpiresIn,
  getRefreshTokenExpiration,
  getRefreshTokenExpiresAt,
  validateAuthConfig,
  generateRefreshToken,
  generateTokenFamilyId,
  hashRefreshToken,
  signAuthToken,
  verifyAuthToken,
  getAuthCookieOptions,
  getClearCookieOptions,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
};

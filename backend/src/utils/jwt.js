const jwt = require('jsonwebtoken');
const AppError = require('./appError');

const AUTH_COOKIE_NAME = 'token';
const DEFAULT_JWT_EXPIRES_IN = '1d';
const MIN_JWT_SECRET_LENGTH = 32;
const MAX_BIGINT_UNSIGNED = 18446744073709551615n;
const MAX_JS_DATE_MS = 8640000000000000;
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;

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
 * Parses and validates JWT_EXPIRES_IN into aligned second and millisecond values.
 * Supports positive integer seconds (e.g. "900") or timespans with s/m/h/d/w units.
 * @returns {{ expiresInSeconds: number, maxAgeMs: number }}
 */
function getJwtExpiration() {
  const raw = getJwtExpiresIn();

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
 * Validates required authentication environment configuration at startup.
 * @returns {void}
 */
function validateAuthConfig() {
  getJwtSecret();
  getJwtExpiration();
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
 * Returns base cookie attributes shared when setting or clearing the auth cookie.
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
 * Returns cookie attributes used when issuing an authenticated session cookie.
 * @returns {import('express').CookieOptions}
 */
function getAuthCookieOptions() {
  const { maxAgeMs } = getJwtExpiration();
  return {
    ...getClearCookieOptions(),
    maxAge: maxAgeMs,
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  MIN_JWT_SECRET_LENGTH,
  getJwtSecret,
  getJwtExpiresIn,
  getJwtExpiration,
  validateAuthConfig,
  signAuthToken,
  verifyAuthToken,
  getAuthCookieOptions,
  getClearCookieOptions,
};

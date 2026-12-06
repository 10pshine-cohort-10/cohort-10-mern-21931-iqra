const AppError = require('../utils/appError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;
const MIN_FULL_NAME_LENGTH = 2;
const MAX_FULL_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 255;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

/**
 * @typedef {Object} SanitizedRegisterInput
 * @property {string} fullName
 * @property {string} email
 * @property {string} password
 */

/**
 * @typedef {Object} SanitizedLoginInput
 * @property {string} email
 * @property {string} password
 */

/**
 * Ensures the request body is a plain object.
 * @param {unknown} payload
 * @returns {Record<string, unknown>}
 */
function assertPlainObject(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Invalid request payload', 400, 'VALIDATION_ERROR');
  }
  return /** @type {Record<string, unknown>} */ (payload);
}

/**
 * Normalizes a raw email address by trimming surrounding whitespace and lowercasing.
 * @param {string} email
 * @returns {string}
 */
function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

/**
 * Validates an email address format and ensures domain labels are non-empty.
 * @param {string} email
 * @returns {void}
 */
function validateEmail(email) {
  if (
    email.length === 0 ||
    email.length > MAX_EMAIL_LENGTH ||
    CONTROL_CHAR_PATTERN.test(email) ||
    !EMAIL_PATTERN.test(email)
  ) {
    throw new AppError('Valid email is required', 400, 'VALIDATION_ERROR');
  }

  const [, domain] = email.split('@');
  const domainLabels = domain.split('.');
  if (
    domainLabels.length < 2 ||
    domainLabels.some((label) => label.length === 0)
  ) {
    throw new AppError('Valid email is required', 400, 'VALIDATION_ERROR');
  }
}

/**
 * Validates and normalizes an email address.
 * @param {unknown} rawEmail
 * @returns {string}
 */
function validateAndNormalizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string') {
    throw new AppError('Valid email is required', 400, 'VALIDATION_ERROR');
  }

  const normalized = normalizeEmail(rawEmail);
  validateEmail(normalized);

  return normalized;
}

/**
 * Validates and sanitizes a user's full name.
 * @param {unknown} rawFullName
 * @returns {string}
 */
function validateAndSanitizeFullName(rawFullName) {
  if (typeof rawFullName !== 'string') {
    throw new AppError('Full name is required', 400, 'VALIDATION_ERROR');
  }

  const sanitized = rawFullName.trim().replace(/\s+/g, ' ');
  if (
    sanitized.length < MIN_FULL_NAME_LENGTH ||
    sanitized.length > MAX_FULL_NAME_LENGTH ||
    CONTROL_CHAR_PATTERN.test(sanitized)
  ) {
    throw new AppError(
      `Full name must be between ${MIN_FULL_NAME_LENGTH} and ${MAX_FULL_NAME_LENGTH} characters`,
      400,
      'VALIDATION_ERROR'
    );
  }

  return sanitized;
}

/**
 * Validates registration input fields.
 * @param {unknown} payload
 * @returns {SanitizedRegisterInput}
 */
function validateRegisterInput(payload) {
  const body = assertPlainObject(payload);
  const fullName = validateAndSanitizeFullName(body.fullName);
  const email = validateAndNormalizeEmail(body.email);

  if (typeof body.password !== 'string') {
    throw new AppError('Password is required', 400, 'VALIDATION_ERROR');
  }

  const password = body.password;
  if (
    password.trim().length === 0 ||
    password.length < MIN_PASSWORD_LENGTH ||
    Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
  ) {
    throw new AppError(
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters and at most ${MAX_PASSWORD_BYTES} bytes`,
      400,
      'VALIDATION_ERROR'
    );
  }

  return { fullName, email, password };
}

/**
 * Validates login input fields.
 * @param {unknown} payload
 * @returns {SanitizedLoginInput}
 */
function validateLoginInput(payload) {
  const body = assertPlainObject(payload);
  const email = validateAndNormalizeEmail(body.email);

  if (
    typeof body.password !== 'string' ||
    body.password.length === 0 ||
    Buffer.byteLength(body.password, 'utf8') > MAX_PASSWORD_BYTES
  ) {
    throw new AppError(
      'Email and password are required',
      400,
      'VALIDATION_ERROR'
    );
  }

  return { email, password: body.password };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
};

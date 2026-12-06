const AppError = require('../utils/appError');

const MAX_TITLE_LENGTH = 200;
const TITLE_CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const NON_NEGATIVE_INT_PATTERN = /^\d+$/;
const MAX_BIGINT_UNSIGNED = 18446744073709551615n;

const DEFAULT_LIMIT = 20;
const MIN_LIMIT = 1;
const MAX_LIMIT = 100;
const DEFAULT_OFFSET = 0;

const ALLOWED_NOTE_FIELDS = new Set(['title', 'content']);

/**
 * @typedef {Object} ValidatedCreateNoteInput
 * @property {string} title
 * @property {string | null} content
 */

/**
 * @typedef {Object} ValidatedUpdateNoteInput
 * @property {string} [title]
 * @property {string | null} [content]
 */

/**
 * @typedef {Object} ValidatedPaginationQuery
 * @property {number} limit
 * @property {number} offset
 */

/**
 * Ensures the input is a plain non-array object.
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
 * Rejects unexpected keys on note payloads to prevent mass-assignment or client userId injection.
 * @param {Record<string, unknown>} body
 * @returns {void}
 */
function assertNoUnexpectedFields(body) {
  const unexpectedKeys = Object.keys(body).filter(
    (key) => !ALLOWED_NOTE_FIELDS.has(key)
  );
  if (unexpectedKeys.length > 0) {
    throw new AppError(
      `Unexpected field(s): ${unexpectedKeys.join(', ')}`,
      400,
      'VALIDATION_ERROR'
    );
  }
}

/**
 * Validates and trims a note title.
 * @param {unknown} rawTitle
 * @returns {string}
 */
function validateTitle(rawTitle) {
  if (typeof rawTitle !== 'string') {
    throw new AppError('Title is required', 400, 'VALIDATION_ERROR');
  }

  const trimmed = rawTitle.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_TITLE_LENGTH ||
    TITLE_CONTROL_CHAR_PATTERN.test(trimmed)
  ) {
    throw new AppError(
      `Title must be between 1 and ${MAX_TITLE_LENGTH} characters`,
      400,
      'VALIDATION_ERROR'
    );
  }

  return trimmed;
}

/**
 * Validates note content as a string or null.
 * @param {unknown} rawContent
 * @returns {string | null}
 */
function validateContent(rawContent) {
  if (rawContent === null) {
    return null;
  }

  if (typeof rawContent !== 'string') {
    throw new AppError(
      'Content must be a string or null',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (rawContent.includes('\u0000')) {
    throw new AppError(
      'Content contains invalid null bytes',
      400,
      'VALIDATION_ERROR'
    );
  }

  return rawContent;
}

/**
 * Validates a note ID as a positive BIGINT UNSIGNED decimal string without unsafe Number conversion.
 * @param {unknown} rawId
 * @returns {string}
 */
function validateNoteId(rawId) {
  /** @type {string} */
  let candidate;

  if (typeof rawId === 'string') {
    candidate = rawId;
  } else if (typeof rawId === 'bigint') {
    candidate = rawId.toString();
  } else if (typeof rawId === 'number' && Number.isSafeInteger(rawId)) {
    candidate = String(rawId);
  } else {
    throw new AppError('Invalid note ID', 400, 'VALIDATION_ERROR');
  }

  if (!POSITIVE_INT_PATTERN.test(candidate)) {
    throw new AppError('Invalid note ID', 400, 'VALIDATION_ERROR');
  }

  try {
    const parsed = BigInt(candidate);
    if (parsed < 1n || parsed > MAX_BIGINT_UNSIGNED) {
      throw new AppError('Invalid note ID', 400, 'VALIDATION_ERROR');
    }
    return parsed.toString();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Invalid note ID', 400, 'VALIDATION_ERROR');
  }
}

/**
 * Validates the request payload for creating a note.
 * @param {unknown} payload
 * @returns {ValidatedCreateNoteInput}
 */
function validateCreateNoteInput(payload) {
  const body = assertPlainObject(payload);
  assertNoUnexpectedFields(body);

  const title = validateTitle(body.title);
  const content =
    body.content === undefined ? null : validateContent(body.content);

  return { title, content };
}

/**
 * Validates the partial request payload for updating a note (PATCH).
 * @param {unknown} payload
 * @returns {ValidatedUpdateNoteInput}
 */
function validateUpdateNoteInput(payload) {
  const body = assertPlainObject(payload);
  assertNoUnexpectedFields(body);

  const hasTitle =
    Object.prototype.hasOwnProperty.call(body, 'title') &&
    body.title !== undefined;
  const hasContent =
    Object.prototype.hasOwnProperty.call(body, 'content') &&
    body.content !== undefined;

  if (!hasTitle && !hasContent) {
    throw new AppError(
      'At least one updatable field (title or content) must be provided',
      400,
      'VALIDATION_ERROR'
    );
  }

  /** @type {ValidatedUpdateNoteInput} */
  const updates = {};

  if (hasTitle) {
    updates.title = validateTitle(body.title);
  }

  if (hasContent) {
    updates.content = validateContent(body.content);
  }

  return updates;
}

/**
 * Parses and validates an integer query parameter.
 * @param {unknown} rawValue
 * @param {string} fieldName
 * @returns {number}
 */
function parseStrictNonNegativeInt(rawValue, fieldName) {
  /** @type {string} */
  let candidate;

  if (typeof rawValue === 'string') {
    candidate = rawValue;
  } else if (typeof rawValue === 'number' && Number.isSafeInteger(rawValue)) {
    candidate = String(rawValue);
  } else {
    throw new AppError(
      `Invalid pagination parameter: ${fieldName}`,
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!NON_NEGATIVE_INT_PATTERN.test(candidate)) {
    throw new AppError(
      `Invalid pagination parameter: ${fieldName}`,
      400,
      'VALIDATION_ERROR'
    );
  }

  const parsed = Number(candidate);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new AppError(
      `Invalid pagination parameter: ${fieldName}`,
      400,
      'VALIDATION_ERROR'
    );
  }

  return parsed;
}

/**
 * Validates pagination query parameters (`limit` and `offset`).
 * @param {unknown} query
 * @returns {ValidatedPaginationQuery}
 */
function validatePaginationQuery(query) {
  if (query === undefined || query === null) {
    return { limit: DEFAULT_LIMIT, offset: DEFAULT_OFFSET };
  }

  const params = assertPlainObject(query);

  let limit = DEFAULT_LIMIT;
  if (params.limit !== undefined) {
    limit = parseStrictNonNegativeInt(params.limit, 'limit');
    if (limit < MIN_LIMIT || limit > MAX_LIMIT) {
      throw new AppError(
        `Pagination limit must be between ${MIN_LIMIT} and ${MAX_LIMIT}`,
        400,
        'VALIDATION_ERROR'
      );
    }
  }

  let offset = DEFAULT_OFFSET;
  if (params.offset !== undefined) {
    offset = parseStrictNonNegativeInt(params.offset, 'offset');
  }

  return { limit, offset };
}

module.exports = {
  MAX_TITLE_LENGTH,
  DEFAULT_LIMIT,
  MIN_LIMIT,
  MAX_LIMIT,
  DEFAULT_OFFSET,
  validateNoteId,
  validateCreateNoteInput,
  validateUpdateNoteInput,
  validatePaginationQuery,
};

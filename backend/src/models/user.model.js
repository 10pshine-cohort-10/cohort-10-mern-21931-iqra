const pool = require('../config/database');

/**
 * Input payload for creating a user record.
 * @typedef {Object} CreateUserInput
 * @property {string} fullName
 * @property {string} email
 * @property {string | null} [passwordHash]
 * @property {string | null} [googleId]
 */

/**
 * Public user row returned without sensitive credentials.
 * @typedef {Object} UserRecord
 * @property {number | string | bigint} id
 * @property {string} full_name
 * @property {string} email
 * @property {string | null} google_id
 * @property {Date} created_at
 * @property {Date} updated_at
 */

/**
 * Full user row including password hash for authentication verification.
 * @typedef {UserRecord & { password_hash: string | null }} UserWithPasswordRecord
 */

/**
 * @typedef {Error & { code: string }} ModelError
 */

const PUBLIC_USER_COLUMNS =
  'id, full_name, email, google_id, created_at, updated_at';

const EMAIL_KEY_PATTERN = /for key '(?:[^']+\.)?email'/i;
const GOOGLE_ID_KEY_PATTERN = /for key '(?:[^']+\.)?google_id'/i;

/**
 * Creates a model-level error with a standardized error code.
 * @param {string} message
 * @param {string} code
 * @param {unknown} cause
 * @returns {ModelError}
 */
function createModelError(message, code, cause) {
  const error = /** @type {ModelError} */ (new Error(message, { cause }));
  error.code = code;
  return error;
}

/**
 * Maps MySQL duplicate-entry errors on unique user columns to model error codes.
 * @param {unknown} error
 * @returns {never}
 */
function rethrowCreateUserError(error) {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'ER_DUP_ENTRY' &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    if (EMAIL_KEY_PATTERN.test(error.message)) {
      throw createModelError('Email already exists', 'DUPLICATE_EMAIL', error);
    }
    if (GOOGLE_ID_KEY_PATTERN.test(error.message)) {
      throw createModelError(
        'Google ID already exists',
        'DUPLICATE_GOOGLE_ID',
        error
      );
    }
  }

  throw error;
}

/**
 * Inserts a new user into the database and returns the created public record.
 * @param {CreateUserInput} userData
 * @returns {Promise<UserRecord>}
 */
async function createUser({
  fullName,
  email,
  passwordHash = null,
  googleId = null,
}) {
  const sql = `
    INSERT INTO users (full_name, email, password_hash, google_id)
    VALUES (?, ?, ?, ?)
  `;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    /** @type {[import('mysql2/promise').ResultSetHeader, unknown]} */
    const [result] = await connection.execute(sql, [
      fullName,
      email,
      passwordHash,
      googleId,
    ]);

    const createdUser = await findUserById(result.insertId, connection);
    if (!createdUser) {
      throw new Error('Failed to retrieve newly created user');
    }

    await connection.commit();
    return createdUser;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Preserve the original insert/lookup error.
    }
    rethrowCreateUserError(error);
  } finally {
    connection.release();
  }
}

/**
 * Finds a user by email, including password_hash for authentication verification.
 * @param {string} email
 * @returns {Promise<UserWithPasswordRecord | null>}
 */
async function findUserByEmail(email) {
  if (email === null || email === undefined) {
    return null;
  }

  const sql = `
    SELECT ${PUBLIC_USER_COLUMNS}, password_hash
    FROM users
    WHERE email = ?
    LIMIT 1
  `;

  /** @type {[import('mysql2/promise').RowDataPacket[], unknown]} */
  const [rows] = await pool.execute(sql, [email]);

  if (rows.length === 0) {
    return null;
  }

  return /** @type {UserWithPasswordRecord} */ (rows[0]);
}

/**
 * Finds a user by primary key ID without exposing password_hash.
 * @param {number | string | bigint} id
 * @param {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} [executor=pool]
 * @returns {Promise<UserRecord | null>}
 */
async function findUserById(id, executor = pool) {
  if (id === null || id === undefined) {
    return null;
  }

  const sql = `
    SELECT ${PUBLIC_USER_COLUMNS}
    FROM users
    WHERE id = ?
    LIMIT 1
  `;

  /** @type {[import('mysql2/promise').RowDataPacket[], unknown]} */
  const [rows] = await executor.execute(sql, [id]);

  if (rows.length === 0) {
    return null;
  }

  return /** @type {UserRecord} */ (rows[0]);
}

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
};

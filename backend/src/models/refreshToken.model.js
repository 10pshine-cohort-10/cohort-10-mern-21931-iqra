const pool = require('../config/database');

/**
 * @typedef {import('mysql2/promise').Pool | import('mysql2/promise').PoolConnection} DbExecutor
 */

/**
 * Persisted refresh token record from `refresh_tokens`.
 * @typedef {import('mysql2/promise').RowDataPacket & {
 *   id: number | string | bigint,
 *   user_id: number | string | bigint,
 *   token_hash: string,
 *   token_family_id: string,
 *   expires_at: Date,
 *   used_at: Date | null,
 *   revoked_at: Date | null,
 *   created_at: Date
 * }} RefreshTokenRecord
 */

/**
 * @typedef {Object} CreateRefreshTokenInput
 * @property {number | string | bigint} userId
 * @property {string} tokenHash
 * @property {string} tokenFamilyId
 * @property {Date} expiresAt
 */

const REFRESH_TOKEN_COLUMNS =
  'id, user_id, token_hash, token_family_id, expires_at, used_at, revoked_at, created_at';

/**
 * Runs a callback inside a MySQL transaction on a single pooled connection.
 * @template T
 * @param {(connection: import('mysql2/promise').PoolConnection) => Promise<T>} work
 * @returns {Promise<T>}
 */
async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      // Preserve the original failure.
    }
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Inserts a hashed refresh token record.
 * @param {CreateRefreshTokenInput} input
 * @param {DbExecutor} [executor=pool]
 * @returns {Promise<number | string | bigint>}
 */
async function createRefreshToken(
  { userId, tokenHash, tokenFamilyId, expiresAt },
  executor = pool
) {
  const sql = `
    INSERT INTO refresh_tokens (user_id, token_hash, token_family_id, expires_at)
    VALUES (?, ?, ?, ?)
  `;

  /** @type {[import('mysql2/promise').ResultSetHeader, unknown]} */
  const [result] = await executor.execute(sql, [
    userId,
    tokenHash,
    tokenFamilyId,
    expiresAt,
  ]);

  return result.insertId;
}

/**
 * Finds a refresh token row by SHA-256 hash, optionally locking the row for update.
 * @param {string} tokenHash
 * @param {DbExecutor} [executor=pool]
 * @param {{ forUpdate?: boolean }} [options]
 * @returns {Promise<RefreshTokenRecord | null>}
 */
async function findRefreshTokenByHash(
  tokenHash,
  executor = pool,
  { forUpdate = false } = {}
) {
  if (!tokenHash) {
    return null;
  }

  const lockClause = forUpdate ? ' FOR UPDATE' : '';
  const sql = `
    SELECT ${REFRESH_TOKEN_COLUMNS}
    FROM refresh_tokens
    WHERE token_hash = ?
    LIMIT 1${lockClause}
  `;

  /** @type {[RefreshTokenRecord[], unknown]} */
  const [rows] = await executor.execute(sql, [tokenHash]);

  return rows.length > 0 ? rows[0] : null;
}

/**
 * Marks a single refresh token as used.
 * @param {number | string | bigint} id
 * @param {DbExecutor} [executor=pool]
 * @returns {Promise<boolean>}
 */
async function markRefreshTokenUsed(id, executor = pool) {
  const sql = `
    UPDATE refresh_tokens
    SET used_at = UTC_TIMESTAMP(6)
    WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL
  `;

  /** @type {[import('mysql2/promise').ResultSetHeader, unknown]} */
  const [result] = await executor.execute(sql, [id]);

  return result.affectedRows > 0;
}

/**
 * Revokes all unrevoked refresh tokens belonging to a token family.
 * @param {string} tokenFamilyId
 * @param {DbExecutor} [executor=pool]
 * @returns {Promise<number>}
 */
async function revokeRefreshTokenFamily(tokenFamilyId, executor = pool) {
  if (!tokenFamilyId) {
    return 0;
  }

  const sql = `
    UPDATE refresh_tokens
    SET revoked_at = UTC_TIMESTAMP(6)
    WHERE token_family_id = ? AND revoked_at IS NULL
  `;

  /** @type {[import('mysql2/promise').ResultSetHeader, unknown]} */
  const [result] = await executor.execute(sql, [tokenFamilyId]);

  return result.affectedRows;
}

module.exports = {
  withTransaction,
  createRefreshToken,
  findRefreshTokenByHash,
  markRefreshTokenUsed,
  revokeRefreshTokenFamily,
};

const bcrypt = require('bcrypt');
const userModel = require('../models/user.model');
const refreshTokenModel = require('../models/refreshToken.model');
const AppError = require('../utils/appError');
const {
  signAuthToken,
  generateRefreshToken,
  generateTokenFamilyId,
  hashRefreshToken,
  getRefreshTokenExpiresAt,
} = require('../utils/jwt');

const SALT_ROUNDS = 10;
// Precomputed dummy bcrypt hash used to keep timing consistent when user does not exist.
const DUMMY_BCRYPT_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8z3J6H9Q2p8Y3w1K0g9M4X8v1Z2y6K';
const REFRESH_TOKEN_FORMAT = /^[a-f0-9]{64}$/i;

/**
 * @typedef {Object} PublicUser
 * @property {number | string | bigint} id
 * @property {string} fullName
 * @property {string} email
 * @property {Date} createdAt
 * @property {Date} updatedAt
 */

/**
 * Maps a database user row to a public response object without password_hash.
 * @param {import('../models/user.model').UserRecord} user
 * @returns {PublicUser}
 */
function toPublicUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    createdAt: user.created_at,
    updatedAt: user.updated_at,
  };
}

/**
 * Registers a new local user account.
 * @param {{ fullName: string, email: string, password: string }} input
 * @returns {Promise<PublicUser>}
 */
async function registerUser({ fullName, email, password }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const createdUser = await userModel.createUser({
      fullName,
      email,
      passwordHash,
      googleId: null,
    });

    return toPublicUser(createdUser);
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'DUPLICATE_EMAIL'
    ) {
      throw new AppError(
        'An account with this email already exists',
        409,
        'DUPLICATE_EMAIL'
      );
    }

    throw error;
  }
}

/**
 * Authenticates a local user and generates an access JWT and refresh token session.
 * @param {{ email: string, password: string }} input
 * @returns {Promise<{ user: PublicUser, token: string, refreshToken: string }>}
 */
async function loginUser({ email, password }) {
  const user = await userModel.findUserByEmail(email);

  const hashToCompare =
    user && typeof user.password_hash === 'string'
      ? user.password_hash
      : DUMMY_BCRYPT_HASH;

  const isPasswordValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !user.password_hash || !isPasswordValid) {
    throw new AppError(
      'Invalid email or password',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const token = signAuthToken({
    userId: user.id,
    email: user.email,
  });

  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const tokenFamilyId = generateTokenFamilyId();
  const expiresAt = getRefreshTokenExpiresAt();

  await refreshTokenModel.createRefreshToken({
    userId: user.id,
    tokenHash,
    tokenFamilyId,
    expiresAt,
  });

  return {
    user: toPublicUser(user),
    token,
    refreshToken,
  };
}

/**
 * Validates and rotates a refresh token inside a transaction, revoking the family on reuse.
 * @param {unknown} rawRefreshToken
 * @returns {Promise<{ user: PublicUser, token: string, refreshToken: string }>}
 */
async function refreshSession(rawRefreshToken) {
  if (
    typeof rawRefreshToken !== 'string' ||
    rawRefreshToken.trim().length === 0
  ) {
    throw new AppError('Refresh token required', 401, 'UNAUTHORIZED');
  }

  if (!REFRESH_TOKEN_FORMAT.test(rawRefreshToken)) {
    throw new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);

  const outcome = await refreshTokenModel.withTransaction(async (connection) => {
    const tokenRow = await refreshTokenModel.findRefreshTokenByHash(
      tokenHash,
      connection,
      { forUpdate: true }
    );

    if (!tokenRow) {
      return /** @type {const} */ ({ status: 'invalid' });
    }

    if (tokenRow.revoked_at !== null) {
      return /** @type {const} */ ({ status: 'revoked' });
    }

    if (tokenRow.used_at !== null) {
      await refreshTokenModel.revokeRefreshTokenFamily(
        tokenRow.token_family_id,
        connection
      );
      return /** @type {const} */ ({ status: 'reuse_detected' });
    }

    if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      return /** @type {const} */ ({ status: 'expired' });
    }

    const user = await userModel.findUserById(tokenRow.user_id, connection);
    if (!user) {
      await refreshTokenModel.revokeRefreshTokenFamily(
        tokenRow.token_family_id,
        connection
      );
      return /** @type {const} */ ({ status: 'invalid' });
    }

    const markedUsed = await refreshTokenModel.markRefreshTokenUsed(
      tokenRow.id,
      connection
    );
    if (!markedUsed) {
      await refreshTokenModel.revokeRefreshTokenFamily(
        tokenRow.token_family_id,
        connection
      );
      return /** @type {const} */ ({ status: 'reuse_detected' });
    }

    const newRefreshToken = generateRefreshToken();
    const newTokenHash = hashRefreshToken(newRefreshToken);
    const newExpiresAt = getRefreshTokenExpiresAt();

    await refreshTokenModel.createRefreshToken(
      {
        userId: user.id,
        tokenHash: newTokenHash,
        tokenFamilyId: tokenRow.token_family_id,
        expiresAt: newExpiresAt,
      },
      connection
    );

    const accessToken = signAuthToken({
      userId: user.id,
      email: user.email,
    });

    return /** @type {const} */ ({
      status: 'rotated',
      user,
      token: accessToken,
      refreshToken: newRefreshToken,
    });
  });

  if (outcome.status === 'invalid') {
    throw new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');
  }

  if (outcome.status === 'revoked') {
    throw new AppError(
      'Refresh token has been revoked',
      401,
      'REFRESH_TOKEN_REVOKED'
    );
  }

  if (outcome.status === 'reuse_detected') {
    throw new AppError(
      'Refresh token reuse detected',
      401,
      'TOKEN_REUSE_DETECTED'
    );
  }

  if (outcome.status === 'expired') {
    throw new AppError('Refresh token has expired', 401, 'TOKEN_EXPIRED');
  }

  return {
    user: toPublicUser(outcome.user),
    token: outcome.token,
    refreshToken: outcome.refreshToken,
  };
}

/**
 * Revokes the refresh-token family associated with the given refresh token.
 * @param {unknown} rawRefreshToken
 * @returns {Promise<void>}
 */
async function logoutUser(rawRefreshToken) {
  if (
    typeof rawRefreshToken !== 'string' ||
    !REFRESH_TOKEN_FORMAT.test(rawRefreshToken)
  ) {
    return;
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const tokenRow = await refreshTokenModel.findRefreshTokenByHash(tokenHash);

  if (tokenRow) {
    await refreshTokenModel.revokeRefreshTokenFamily(tokenRow.token_family_id);
  }
}

module.exports = {
  registerUser,
  loginUser,
  refreshSession,
  logoutUser,
  toPublicUser,
};

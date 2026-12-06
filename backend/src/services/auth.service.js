const bcrypt = require('bcrypt');
const userModel = require('../models/user.model');
const AppError = require('../utils/appError');
const { signAuthToken } = require('../utils/jwt');

const SALT_ROUNDS = 10;
// Precomputed dummy bcrypt hash used to keep timing consistent when user does not exist.
const DUMMY_BCRYPT_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8z3J6H9Q2p8Y3w1K0g9M4X8v1Z2y6K';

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
 * Authenticates a local user and generates an access JWT.
 * @param {{ email: string, password: string }} input
 * @returns {Promise<{ user: PublicUser, token: string }>}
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

  return {
    user: toPublicUser(user),
    token,
  };
}

module.exports = {
  registerUser,
  loginUser,
  toPublicUser,
};

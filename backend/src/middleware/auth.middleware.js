const userModel = require('../models/user.model');
const { toPublicUser } = require('../services/auth.service');
const AppError = require('../utils/appError');
const { AUTH_COOKIE_NAME, verifyAuthToken } = require('../utils/jwt');

/**
 * Express request augmented with the verified public user attached by `authenticate`.
 * @typedef {import('express').Request & { user: import('../services/auth.service').PublicUser }} AuthenticatedRequest
 */

/**
 * Verifies the JWT cookie, loads the authenticated user, and attaches it to req.user.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    if (typeof token !== 'string' || token.trim().length === 0) {
      return next(
        new AppError('Authentication required', 401, 'UNAUTHORIZED')
      );
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (error) {
      if (error instanceof AppError) {
        return next(error);
      }

      if (
        error &&
        typeof error === 'object' &&
        'name' in error &&
        error.name === 'TokenExpiredError'
      ) {
        return next(
          new AppError(
            'Authentication token has expired',
            401,
            'TOKEN_EXPIRED'
          )
        );
      }

      return next(
        new AppError('Invalid authentication token', 401, 'INVALID_TOKEN')
      );
    }

    const user = await userModel.findUserById(decoded.sub);
    if (!user || user.email !== decoded.email) {
      return next(
        new AppError('Invalid authentication token', 401, 'INVALID_TOKEN')
      );
    }

    /** @type {AuthenticatedRequest} */ (req).user = toPublicUser(user);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  authenticate,
};

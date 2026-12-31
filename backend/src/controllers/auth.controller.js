const authService = require('../services/auth.service');
const {
  validateRegisterInput,
  validateLoginInput,
} = require('../validators/auth.validator');
const {
  AUTH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
} = require('../utils/jwt');

/**
 * Handles local user registration (POST /api/auth/register).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function register(req, res, next) {
  try {
    const input = validateRegisterInput(req.body);
    const user = await authService.registerUser(input);
    req.log?.info({ userId: user.id }, 'User registered');

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      user,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles local user login and sets HTTP-only access and refresh cookies (POST /api/auth/login).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function login(req, res, next) {
  try {
    const input = validateLoginInput(req.body);
    const { user, token, refreshToken } = await authService.loginUser(input);
    req.log?.info({ userId: user.id }, 'User logged in');

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

    res.status(200).json({
      status: 'success',
      message: 'Login successful',
      user,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Rotates the refresh token and issues fresh HTTP-only access and refresh cookies (POST /api/auth/refresh).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function refresh(req, res, next) {
  try {
    const { user, token, refreshToken } = await authService.refreshSession(
      req.cookies?.[REFRESH_COOKIE_NAME]
    );
    req.log?.info({ userId: user.id }, 'Authentication session refreshed');

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

    res.status(200).json({
      status: 'success',
      message: 'Token refreshed successfully',
      user,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Revokes the refresh-token family and clears authentication cookies (POST /api/auth/logout).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function logout(req, res, next) {
  try {
    await authService.logoutUser(req.cookies?.[REFRESH_COOKIE_NAME]);
    req.log?.info('Logout request processed');

    res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

    res.status(200).json({
      status: 'success',
      message: 'Logout successful',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Returns the authenticated user's profile attached by auth middleware (GET /api/auth/me).
 * @param {import('../middleware/auth.middleware').AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @returns {void}
 */
function getCurrentUser(req, res) {
  res.status(200).json({
    status: 'success',
    user: req.user,
  });
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getCurrentUser,
};

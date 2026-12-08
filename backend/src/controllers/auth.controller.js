const authService = require('../services/auth.service');
const {
  validateRegisterInput,
  validateLoginInput,
} = require('../validators/auth.validator');
const {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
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
 * Handles local user login and sets an HTTP-only JWT cookie (POST /api/auth/login).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function login(req, res, next) {
  try {
    const input = validateLoginInput(req.body);
    const { user, token } = await authService.loginUser(input);

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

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
 * Clears the authentication cookie (POST /api/auth/logout).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {void}
 */
function logout(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());

  res.status(200).json({
    status: 'success',
    message: 'Logout successful',
  });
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
  logout,
  getCurrentUser,
};

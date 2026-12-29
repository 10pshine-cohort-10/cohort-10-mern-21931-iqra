import apiClient, { runWithAuthRefreshLock } from './apiClient.js';

/**
 * @typedef {Object} LoginCredentials
 * @property {string} email
 * @property {string} password
 */

/**
 * @typedef {Object} AuthenticatedUser
 * @property {number | string} id
 * @property {string} fullName
 * @property {string} email
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} LoginResponse
 * @property {'success'} status
 * @property {string} message
 * @property {AuthenticatedUser} user
 */

export async function registerUser({ fullName, email, password }) {
  const response = await apiClient.post('/api/auth/register', {
    fullName,
    email,
    password,
  });
  return response.data;
}

/**
 * @param {LoginCredentials} credentials
 * @returns {Promise<LoginResponse>}
 */
export async function loginUser({ email, password }) {
  const response = await apiClient.post('/api/auth/login', {
    email,
    password,
  });
  return response.data;
}

/**
 * Logs in while holding the shared cross-tab authentication lock.
 * @param {LoginCredentials} credentials
 * @returns {Promise<LoginResponse>}
 */
export function loginUserWithAuthLock(credentials) {
  return runWithAuthRefreshLock(() => loginUser(credentials));
}

export async function logoutUser() {
  const response = await apiClient.post('/api/auth/logout');
  return response.data;
}

export function getApiErrorMessage(error, fallbackMessage) {
  const serverMessage = error?.response?.data?.message;
  if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
    return serverMessage;
  }
  return fallbackMessage;
}

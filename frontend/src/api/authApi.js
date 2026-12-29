import apiClient, { runWithAuthRefreshLock } from './apiClient.js';

export async function registerUser({ fullName, email, password }) {
  const response = await apiClient.post('/api/auth/register', {
    fullName,
    email,
    password,
  });
  return response.data;
}

export async function loginUser({ email, password }) {
  const response = await apiClient.post('/api/auth/login', {
    email,
    password,
  });
  return response.data;
}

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

import apiClient from './apiClient.js';

export async function getNotes(params) {
  const response = await apiClient.get('/api/notes', { params });
  return response.data;
}

export async function getNoteById(id) {
  const response = await apiClient.get(`/api/notes/${id}`);
  return response.data;
}

function sessionRequestConfig({ expectedAuthSessionVersion, expectedOwnerId } = {}) {
  if (expectedAuthSessionVersion === undefined && expectedOwnerId === undefined) {
    return undefined;
  }
  return {
    ...(expectedAuthSessionVersion === undefined
      ? {}
      : { _expectedAuthSessionVersion: expectedAuthSessionVersion }),
    ...(expectedOwnerId === undefined
      ? {}
      : { headers: { 'X-Expected-User-Id': String(expectedOwnerId) } }),
  };
}

export async function createNote(data, requestContext) {
  const response = await apiClient.post(
    '/api/notes',
    data,
    sessionRequestConfig(requestContext)
  );
  return response.data;
}

export async function updateNote(id, data, requestContext) {
  const response = await apiClient.patch(
    `/api/notes/${id}`,
    data,
    sessionRequestConfig(requestContext)
  );
  return response.data;
}

export async function deleteNote(id) {
  const response = await apiClient.delete(`/api/notes/${id}`);
  return response.data;
}

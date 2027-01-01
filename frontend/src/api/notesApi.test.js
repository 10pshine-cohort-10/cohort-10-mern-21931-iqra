import assert from 'node:assert/strict';
import { test } from '@jest/globals';
import apiClient from './apiClient.js';
import { advanceAuthSessionVersion, getAuthSessionVersion } from './apiClient.js';
import {
  createNote,
  deleteNote,
  getNoteById,
  getNotes,
  updateNote,
} from './notesApi.js';

test('notes API methods use the configured client and return response data', async () => {
  const previousAdapter = apiClient.defaults.adapter;
  const requests = [];
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    return {
      config,
      data: { request: requests.length },
      headers: {},
      status: 200,
      statusText: 'OK',
    };
  };

  try {
    const params = { limit: 10, offset: 20 };
    const createData = { title: 'Created', content: 'New note' };
    const updateData = { content: 'Updated note' };

    assert.deepEqual(await getNotes(params), { request: 1 });
    assert.deepEqual(await getNoteById(12), { request: 2 });
    assert.deepEqual(await createNote(createData), { request: 3 });
    assert.deepEqual(await updateNote(12, updateData), { request: 4 });
    assert.deepEqual(await deleteNote(12), { request: 5 });

    assert.deepEqual(
      requests.map(({ method, url }) => [method, url]),
      [
        ['get', '/api/notes'],
        ['get', '/api/notes/12'],
        ['post', '/api/notes'],
        ['patch', '/api/notes/12'],
        ['delete', '/api/notes/12'],
      ]
    );
    assert.deepEqual(requests[0].params, params);
    assert.deepEqual(JSON.parse(requests[2].data), createData);
    assert.deepEqual(JSON.parse(requests[3].data), updateData);
  } finally {
    apiClient.defaults.adapter = previousAdapter;
  }
});

test('a note save bound to an earlier account session is rejected before transport', async () => {
  const previousAdapter = apiClient.defaults.adapter;
  let transportCalls = 0;
  apiClient.defaults.adapter = async (config) => {
    transportCalls += 1;
    return {
      config,
      data: { note: { id: 1 } },
      headers: {},
      status: 200,
      statusText: 'OK',
    };
  };

  try {
    const draftOwnerSession = getAuthSessionVersion();
    advanceAuthSessionVersion();

    await assert.rejects(
      createNote(
        { title: 'Account A draft', content: '' },
        {
          expectedAuthSessionVersion: draftOwnerSession,
          expectedOwnerId: 'account-a',
        }
      ),
      (error) => error.code === 'ERR_CANCELED'
    );
    assert.equal(transportCalls, 0);
  } catch (error) {
    error.testContext = 'stale note save must fail before transport';
    throw error;
  } finally {
    apiClient.defaults.adapter = previousAdapter;
  }
});

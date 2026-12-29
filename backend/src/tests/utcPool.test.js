const assert = require('node:assert/strict');
const configureUtcPool = require('../config/utcPool');

const UTC_SETUP_QUERY = "SET time_zone = '+00:00'";

function createPool(connection) {
  return {
    getConnection: async () => connection,
    query: async () => {
      throw new Error('Pool query should use the guarded connection');
    },
    execute: async () => {
      throw new Error('Pool execute should use the guarded connection');
    },
    end: async () => {},
  };
}

describe('UTC database pool initialization', function () {
  it('does not execute application queries before timezone setup succeeds', async function () {
    let finishSetup;
    const setup = new Promise((resolve) => {
      finishSetup = resolve;
    });
    const statements = [];
    const connection = {
      query: async (sql) => {
        statements.push(sql);
        if (sql === UTC_SETUP_QUERY) {
          await setup;
          return [[], []];
        }
        return [[{ result: 1 }], []];
      },
      execute: async () => [[], []],
      release() {},
      destroy() {
        throw new Error('A successfully initialized connection was destroyed');
      },
    };
    const pool = configureUtcPool(createPool(connection));

    const queryResult = pool.query('SELECT 1');
    await Promise.resolve();

    assert.deepEqual(statements, [UTC_SETUP_QUERY]);

    finishSetup();
    const [rows] = await queryResult;

    assert.equal(rows[0].result, 1);
    assert.deepEqual(statements, [UTC_SETUP_QUERY, 'SELECT 1']);
  });

  it('destroys a connection and rejects the application query when timezone setup fails', async function () {
    const setupError = new Error('Timezone setup failed');
    const statements = [];
    let destroyed = false;
    const connection = {
      query: async (sql) => {
        statements.push(sql);
        if (sql === UTC_SETUP_QUERY) {
          throw setupError;
        }
        return [[], []];
      },
      execute: async () => [[], []],
      release() {},
      destroy() {
        destroyed = true;
      },
    };
    const pool = configureUtcPool(createPool(connection));

    await assert.rejects(pool.query('SELECT 1'), setupError);

    assert.equal(destroyed, true);
    assert.deepEqual(statements, [UTC_SETUP_QUERY]);
  });
});

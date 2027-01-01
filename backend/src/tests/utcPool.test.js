const assert = require('node:assert/strict');
const configureUtcPool = require('../config/utcPool');

const UTC_SETUP_QUERY = "SET time_zone = '+00:00'";

/**
 * @typedef {Object} ConnectionFixture
 * @property {object} [connection]
 * @property {(sql: string, values?: unknown) => Promise<[unknown, unknown]>} query
 * @property {(sql: string, values?: unknown) => Promise<[unknown, unknown]>} execute
 * @property {() => void} release
 * @property {() => void} destroy
 */

/**
 * @typedef {Object} PoolFixture
 * @property {() => Promise<ConnectionFixture>} getConnection
 * @property {(sql: string, values?: unknown) => Promise<never>} query
 * @property {(sql: string, values?: unknown) => Promise<never>} execute
 * @property {() => Promise<void>} end
 */

/**
 * @param {ConnectionFixture} connection
 * @returns {PoolFixture}
 */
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
    try {
      let finishSetup;
      const setup = new Promise((resolve) => {
        finishSetup = resolve;
      });
      const statements = [];
      /** @type {ConnectionFixture} */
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
    } catch (error) {
      throw error;
    }
  });

  it('initializes each underlying physical connection only once across checkout wrappers', async function () {
    try {
      const physicalConnection = {};
      let setupCount = 0;
      let releaseCount = 0;
      const applicationStatements = [];
      const createCheckout = () => ({
        connection: physicalConnection,
        query: async (sql) => {
          if (sql === UTC_SETUP_QUERY) {
            setupCount += 1;
          } else {
            applicationStatements.push(sql);
          }
          return [[], []];
        },
        execute: async (sql) => {
          applicationStatements.push(sql);
          return [[], []];
        },
        release() {
          releaseCount += 1;
        },
        destroy() {
          throw new Error('A successfully initialized connection was destroyed');
        },
      });
      const checkouts = [createCheckout(), createCheckout()];
      const pool = createPool(checkouts[0]);
      pool.getConnection = async () => checkouts.shift();
      const guardedPool = configureUtcPool(pool);

      await guardedPool.query('SELECT 1');
      await guardedPool.execute('SELECT 2');

      assert.equal(setupCount, 1);
      assert.equal(releaseCount, 2);
      assert.deepEqual(applicationStatements, ['SELECT 1', 'SELECT 2']);
    } catch (error) {
      throw error;
    }
  });

  it('destroys a connection and rejects the application query when timezone setup fails', async function () {
    try {
      const setupError = new Error('Timezone setup failed');
      const statements = [];
      let destroyed = false;
      /** @type {ConnectionFixture} */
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
    } catch (error) {
      throw error;
    }
  });

  it('releases the connection when an application query or execute fails', async function () {
    let releaseCount = 0;

    /** @type {ConnectionFixture} */
    const connection = {
      query: async (sql) => {
        if (sql === UTC_SETUP_QUERY) {
          return [[], []];
        }
        throw new Error('Application query failed');
      },
      execute: async () => {
        throw new Error('Application execute failed');
      },
      release() {
        releaseCount += 1;
      },
      destroy() {
        throw new Error('Initialized connection should not be destroyed');
      },
    };

    const pool = configureUtcPool(createPool(connection));

    await assert.rejects(pool.query('SELECT 1'), /Application query failed/);
    await assert.rejects(pool.execute('SELECT 2'), /Application execute failed/);

    assert.equal(releaseCount, 2);
  });
});

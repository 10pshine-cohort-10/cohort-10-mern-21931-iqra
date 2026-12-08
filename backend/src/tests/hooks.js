const pool = require('../config/database');

/**
 * Mocha root hooks to close shared resources after all suites complete.
 * @type {import('mocha').RootHookObject}
 */
exports.mochaHooks = {
  async afterAll() {
    await pool.end();
  },
};

/**
 * Prevents application work from using a pooled connection until its session
 * timezone has been initialized.
 * @param {import('mysql2/promise').Pool} pool
 * @returns {import('mysql2/promise').Pool}
 */
function configureUtcPool(pool) {
  const initializedConnections = new WeakSet();
  const getConnection = pool.getConnection.bind(pool);

  pool.getConnection = async function () {
    const connection = await getConnection();
    const physicalConnection = connection.connection ?? connection;
    if (!initializedConnections.has(physicalConnection)) {
      try {
        await connection.query("SET time_zone = '+00:00'");
        initializedConnections.add(physicalConnection);
      } catch (error) {
        connection.destroy();
        throw error;
      }
    }
    return connection;
  };

  /**
   * @param {'query' | 'execute'} method
   * @param {string} sql
   * @param {import('mysql2').QueryValues | import('mysql2').ExecuteValues} [values]
   * @returns {Promise<[import('mysql2').QueryResult, import('mysql2').FieldPacket[]]>}
   */
  async function runOnConnection(method, sql, values) {
    const connection = await pool.getConnection();
    try {
      return await connection[method](sql, values);
    } finally {
      connection.release();
    }
  }

  pool.query = function (sql, values) {
    return runOnConnection('query', sql, values);
  };

  pool.execute = function (sql, values) {
    return runOnConnection('execute', sql, values);
  };

  return pool;
}

module.exports = configureUtcPool;

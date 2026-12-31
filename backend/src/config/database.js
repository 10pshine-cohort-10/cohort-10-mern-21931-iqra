const mysql = require('mysql2/promise');
const configureUtcPool = require('./utcPool');

/**
 * MySQL connection pool configuration.
 * @type {import('mysql2/promise').Pool}
 */
const pool = configureUtcPool(
  mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    timezone: 'Z',
    supportBigNumbers: true,
    bigNumberStrings: false,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  })
);

module.exports = pool;

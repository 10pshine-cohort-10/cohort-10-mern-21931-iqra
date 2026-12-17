require('dotenv').config();

const app = require('./app');
const logger = require('pino')();
const pool = require('./config/database');
const { validateAuthConfig } = require('./utils/jwt');

if (process.env.NODE_ENV === 'production') {
  try {
    validateAuthConfig();
  } catch (err) {
    logger.fatal({ err }, 'Invalid authentication configuration for production');
    process.exit(1);
  }
}

/**
 * Server port configuration.
 * @type {number}
 */
const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await pool.query('SELECT 1 FROM refresh_tokens LIMIT 0');
  } catch (err) {
    logger.fatal(
      { err },
      'Database unavailable or refresh-token migration is missing; apply backend/database/migrations/001_create_refresh_tokens.sql'
    );
    process.exit(1);
    return;
  }

  const server = app.listen(PORT);

  server.on('listening', () => {
    logger.info(`Server is running on port ${PORT}`);
  });

  server.on('error', (err) => {
    logger.error({ err }, 'Failed to start server');
    process.exit(1);
  });
}

startServer();

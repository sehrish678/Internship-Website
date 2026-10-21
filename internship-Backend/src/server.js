'use strict';
const env = require('./config/env'); // validates configuration first and exits with a clear message if invalid
const app = require('./app');
const { pool } = require('./db/pool');

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('PostgreSQL connection OK');
  } catch (err) {
    console.error(`Cannot connect to PostgreSQL: ${err.message}`);
    console.error('Check DATABASE_URL, that PostgreSQL is running, and that "npm run db:setup" has been run.');
    process.exit(1);
  }
  const server = app.listen(env.PORT, () => console.log(`API listening on port ${env.PORT} (${env.NODE_ENV})`));

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();

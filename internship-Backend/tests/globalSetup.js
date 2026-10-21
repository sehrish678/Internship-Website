'use strict';
// Applies migrations and seeds the five domains in the TEST database once before the suite.
module.exports = async () => {
  require('./setupEnv');
  const { runMigrations } = require('../src/db/migrate');
  const { runSeeds } = require('../src/db/seed');
  const { pool } = require('../src/db/pool');
  await runMigrations({ log: () => {} });
  await runSeeds();
  await pool.end();
};

'use strict';
const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

const SEEDS_DIR = path.join(__dirname, 'seeds');

// Seed files are idempotent (ON CONFLICT DO NOTHING) and safe to run repeatedly.
async function runSeeds() {
  const files = fs.readdirSync(SEEDS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) await pool.query(fs.readFileSync(path.join(SEEDS_DIR, file), 'utf8'));
  return files.length;
}

if (require.main === module) {
  runSeeds()
    .then((n) => {
      console.log(`Seeded ${n} file(s): domains are up to date.`);
      return pool.end();
    })
    .catch((err) => {
      console.error('Seeding failed:', err.message);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = { runSeeds };

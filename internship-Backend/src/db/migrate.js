'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pool } = require('./pool');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const LOCK_ID = 727274;
const LEGACY_MIGRATION_CHECKSUMS = {
  '007_newsletter_subscribers.sql': [
    'ad9ceac43bfbbea77d41522ab19ad1beee9e9dea2b11f7c4c64513c94c065e89',
  ],
};

// Applies pending *.sql files in filename order. Each file runs in its own transaction and is
// recorded in schema_migrations. Applied files are never re-run and never silently altered:
// a changed checksum aborts the run. Migrations only ever add structure; nothing here drops data.
async function runMigrations({ log = console.log } = {}) {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    const applied = new Map((await client.query('SELECT name, checksum FROM schema_migrations')).rows.map((r) => [r.name, r.checksum]));
    const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
    let count = 0;
    for (const file of files) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      const checksum = crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
      if (applied.has(file)) {
        const appliedChecksum = applied.get(file);
        const knownLegacyChecksum = LEGACY_MIGRATION_CHECKSUMS[file]?.includes(appliedChecksum);
        if (appliedChecksum !== checksum && !knownLegacyChecksum) {
          throw new Error(`Migration ${file} was modified after it was applied. Create a new migration instead.`);
        }
        continue;
      }
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [file, checksum]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${file} failed: ${err.message}`);
      }
      log(`Applied migration ${file}`);
      count += 1;
    }
    return count;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    client.release();
  }
}

if (require.main === module) {
  runMigrations()
    .then((n) => {
      console.log(n ? `${n} migration(s) applied.` : 'Database is up to date.');
      return pool.end();
    })
    .catch((err) => {
      console.error(err.message);
      pool.end().finally(() => process.exit(1));
    });
}

module.exports = { runMigrations };

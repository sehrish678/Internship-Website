'use strict';
// Creates the single manager account. Credentials come from MANAGER_* environment variables
// or from an interactive prompt. The password is hashed before saving and is never printed.
const readline = require('readline');
const { pool, withTransaction } = require('./pool');
const env = require('../config/env');
const { hashPassword } = require('../utils/password');
const { writeAudit } = require('../utils/audit');
const { passwordSchema, emailSchema } = require('../validators/auth.validator');

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const writeOut = rl._writeToOutput;
    rl.question(question, (answer) => {
      rl._writeToOutput = writeOut;
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
    if (hidden) rl._writeToOutput = () => {};
  });
}

async function main() {
  const existing = await pool.query(`SELECT 1 FROM users WHERE role = 'manager' LIMIT 1`);
  if (existing.rows.length) {
    console.log('A manager account already exists. Only one manager is allowed; nothing was changed.');
    return;
  }

  const fullName = env.MANAGER_NAME || (await ask('Manager full name: '));
  const email = env.MANAGER_EMAIL || (await ask('Manager email: '));
  const password = env.MANAGER_PASSWORD || (await ask('Manager password (hidden): ', { hidden: true }));

  const emailResult = emailSchema.safeParse(email);
  if (!emailResult.success) throw new Error('Invalid email address.');
  const passwordResult = passwordSchema.safeParse(password);
  if (!passwordResult.success) throw new Error(`Weak password: ${passwordResult.error.issues[0].message}`);
  if (fullName.length < 2) throw new Error('Full name must be at least 2 characters.');

  const passwordHash = await hashPassword(password);
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, account_status)
       VALUES ($1, lower($2), $3, 'manager', 'active') RETURNING id`,
      [fullName, emailResult.data, passwordHash]
    );
    await writeAudit(client, { actorId: rows[0].id, action: 'manager.bootstrap', entityType: 'user', entityId: rows[0].id });
  });
  console.log(`Manager account created for ${emailResult.data}.`);
  if (env.MANAGER_PASSWORD) console.log('Remove MANAGER_PASSWORD from your .env file now.');
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

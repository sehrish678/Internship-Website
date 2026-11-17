'use strict';

const { query } = require('../db/pool');

async function subscribe(email) {
  await query(
    'INSERT INTO newsletter_subscribers (email) VALUES ($1) ON CONFLICT DO NOTHING',
    [email]
  );
}

module.exports = { subscribe };

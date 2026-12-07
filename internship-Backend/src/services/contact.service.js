'use strict';

const { query } = require('../db/pool');

async function submit({ name, email, topic, message }) {
  const { rows } = await query(
    `INSERT INTO contact_messages (name, email, topic, message)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, topic, created_at`,
    [name, email, topic, message]
  );
  return rows[0];
}

module.exports = { submit };

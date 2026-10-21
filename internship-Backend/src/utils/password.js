'use strict';
const bcrypt = require('bcryptjs');
const env = require('../config/env');

const hashPassword = (plain) => bcrypt.hash(plain, env.bcryptRounds);
const comparePassword = (plain, hash) => bcrypt.compare(plain, hash);
// Used to keep login timing similar when the email does not exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.bcryptRounds);

module.exports = { hashPassword, comparePassword, DUMMY_HASH };

'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const corsOptions = require('./config/cors');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

if (env.TRUST_PROXY) app.set('trust proxy', 1); // needed behind a reverse proxy so rate limiting sees real IPs
app.disable('x-powered-by');
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(cookieParser());

// Note: the storage directory is deliberately NOT served statically. Files are only
// reachable through authorized download endpoints.
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;

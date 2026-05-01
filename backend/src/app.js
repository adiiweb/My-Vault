'use strict';

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { HttpError } = require('./utils/errors');
const metaRoutes = require('./routes/meta-routes');
const accountRoutes = require('./routes/account-routes');
const vaultRoutes = require('./routes/vault-routes');

const app = express();

const extraOrigins = (env.corsExtraOrigins || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const defaultLocalFrontends = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  env.frontendUrl
]);

function isAllowedCorsOrigin(origin) {
  if (!origin) return true;
  
  try {
    const url = new URL(origin);
    const hostname = url.hostname;
    
    // Allow exact localhost and 127.0.0.1 (any port)
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    
    // Allow exact matches from config
    if (defaultLocalFrontends.has(origin)) return true;
    if (extraOrigins.includes(origin)) return true;
    
    // Allow browser extensions
    if (origin.startsWith('chrome-extension://')) return true;
    if (origin.startsWith('moz-extension://')) return true;
  } catch (e) {
    return false;
  }
  
  return false;
}

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - Origin: ${req.headers.origin}`);
  next();
});

// app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      if (isAllowedCorsOrigin(origin)) {
        return callback(null, origin);
      }
      return callback(null, false);
    },
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    name: 'PassChain API',
    status: 'running',
    mode: 'hosted-personal-account',
    zeroKnowledge: true,
    version: '1.0.0'
  });
});

// Versioned API Routes
app.use('/api/v1', metaRoutes);
app.use('/api/v1/account', accountRoutes);
app.use('/api/v1/vault', vaultRoutes);

// Backward Compatibility
app.use('/api', metaRoutes);
app.use('/api', accountRoutes);
app.use('/api', vaultRoutes);

app.use((req, res, next) => {
  next(new HttpError(404, `Route not found: ${req.path}`));
});

app.use((error, req, res, next) => {
  const status = error.status || 500;
  const isProd = env.nodeEnv === 'production';
  const message = status >= 500 && isProd ? 'Internal Server Error' : (error.message || 'Internal Server Error');
  const details = isProd ? null : (error.details || null);
  res.status(status).json({
    error: message,
    details
  });
});

module.exports = app;

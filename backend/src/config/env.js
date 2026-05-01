'use strict';

const path = require('path');

const jwtSecret = process.env.JWT_SECRET;
const weakSecretPattern = /(change|default|example|secret|password|test|dev)/i;
const hasEnoughVariety = jwtSecret
  ? new Set(jwtSecret.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()).size >= 10
  : false;

if (!jwtSecret || jwtSecret.length < 32 || weakSecretPattern.test(jwtSecret) || !hasEnoughVariety) {
  throw new Error(
    'JWT_SECRET is missing or weak. Use a random secret with 32+ chars and avoid common words.'
  );
}

module.exports = {
  /** Comma-separated extra browser origins for CORS (e.g. custom tunnel URL). */
  corsExtraOrigins: process.env.CORS_EXTRA_ORIGINS || '',
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 30),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  dataFile: process.env.DATA_FILE || path.join(__dirname, '..', '..', 'data', 'vault-db.json')
};

'use strict';

const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

async function hashSecret(secret) {
  return bcrypt.hash(secret, 12);
}

async function verifySecret(secret, hash) {
  return bcrypt.compare(secret, hash);
}

function randomId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`;
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(`${env.jwtSecret}:${token}`).digest('hex');
}

function signAccessToken(account, device) {
  return jwt.sign(
    {
      sub: account.id,
      email: account.email,
      deviceId: device.id
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

module.exports = {
  hashSecret,
  verifySecret,
  hashRefreshToken,
  randomId,
  randomToken,
  signAccessToken,
  verifyAccessToken
};

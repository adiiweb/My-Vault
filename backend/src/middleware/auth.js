'use strict';

const { verifyAccessToken } = require('../services/auth-service');
const { HttpError } = require('../utils/errors');

function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      throw new HttpError(401, 'Authorization token is required.');
    }

    req.auth = verifyAccessToken(token);
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new HttpError(401, 'Access token expired.'));
    }
    if (error.name === 'JsonWebTokenError') {
      return next(new HttpError(401, 'Invalid access token.'));
    }
    next(new HttpError(401, error.message || 'Authorization failed.'));
  }
}

module.exports = {
  requireAuth
};

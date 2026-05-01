'use strict';

const { HttpError } = require('../utils/errors');

const buckets = new Map();

function pruneOld(now) {
  for (const [key, value] of buckets.entries()) {
    if (value.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

function createRateLimit({ windowMs, maxRequests, keyPrefix }) {
  return function rateLimit(req, res, next) {
    const now = Date.now();
    pruneOld(now);
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown-ip';
    const routeKey = `${keyPrefix}:${clientIp}`;
    const current = buckets.get(routeKey);

    if (!current || current.resetAt <= now) {
      buckets.set(routeKey, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (current.count >= maxRequests) {
      const retryAfterSeconds = Math.ceil((current.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return next(new HttpError(429, 'Too many attempts. Please wait and try again.'));
    }

    current.count += 1;
    buckets.set(routeKey, current);
    return next();
  };
}

module.exports = {
  createRateLimit
};

'use strict';

const express = require('express');
const {
  approveEnrollment,
  bootstrap,
  changeMasterPassword,
  completeEmailVerification,
  completeRecovery,
  emailAvailability,
  getDevices,
  getMe,
  getPendingEnrollments,
  getRecoveryStart,
  login,
  logout,
  refreshSession,
  requestEnrollment,
  startEmailVerification,
  revokeDevice
} = require('../services/account-service');
const { requireAuth } = require('../middleware/auth');
const { createRateLimit } = require('../middleware/rate-limit');

const router = express.Router();
const authRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyPrefix: 'auth'
});
const bootstrapRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  keyPrefix: 'bootstrap'
});

router.get('/account/available', (req, res, next) => {
  try {
    res.json(emailAvailability(req.query.email));
  } catch (error) {
    next(error);
  }
});

router.post('/account/bootstrap', bootstrapRateLimit, async (req, res, next) => {
  try {
    res.status(201).json(await bootstrap(req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/account/verify/start', authRateLimit, (req, res, next) => {
  try {
    res.json(startEmailVerification(req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/account/verify/complete', authRateLimit, (req, res, next) => {
  try {
    res.json(completeEmailVerification(req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/account/change-master-password', requireAuth, async (req, res, next) => {
  try {
    res.json(await changeMasterPassword(req.auth.sub, req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/auth/login', authRateLimit, async (req, res, next) => {
  try {
    res.json(await login(req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/auth/refresh', async (req, res, next) => {
  try {
    res.json(refreshSession(req.body.accountId, req.body.refreshToken));
  } catch (error) {
    next(error);
  }
});

router.post('/auth/logout', requireAuth, async (req, res, next) => {
  try {
    logout(req.auth.sub, req.body.refreshToken);
    res.json({ message: 'Logged out.' });
  } catch (error) {
    next(error);
  }
});

router.get('/auth/me', requireAuth, (req, res, next) => {
  try {
    res.json(getMe(req.auth.sub));
  } catch (error) {
    next(error);
  }
});

router.post('/recovery/start', (req, res, next) => {
  try {
    res.json(getRecoveryStart(req.body.email));
  } catch (error) {
    next(error);
  }
});

router.post('/recovery/complete', async (req, res, next) => {
  try {
    res.json(await completeRecovery(req.body));
  } catch (error) {
    next(error);
  }
});

router.get('/devices', requireAuth, (req, res, next) => {
  try {
    res.json({ devices: getDevices(req.auth.sub) });
  } catch (error) {
    next(error);
  }
});

router.get('/devices/enroll/pending', requireAuth, (req, res, next) => {
  try {
    res.json({ pending: getPendingEnrollments(req.auth.sub) });
  } catch (error) {
    next(error);
  }
});

router.post('/devices/enroll/request', requireAuth, (req, res, next) => {
  try {
    res.status(201).json(requestEnrollment(req.auth.sub, req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/devices/enroll/approve', requireAuth, (req, res, next) => {
  try {
    res.json({ device: approveEnrollment(req.auth.sub, req.body.enrollmentId) });
  } catch (error) {
    next(error);
  }
});

router.post('/devices/revoke', requireAuth, (req, res, next) => {
  try {
    revokeDevice(req.auth.sub, req.body.deviceId);
    res.json({ message: 'Device revoked.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

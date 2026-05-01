'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  deleteEntry,
  getEntry,
  getSettings,
  listEntries,
  syncRead,
  syncWrite,
  updateSettings,
  upsertEntry
} = require('../services/vault-service');

const router = express.Router();

router.get('/vault', requireAuth, (req, res, next) => {
  try {
    res.json(listEntries(req.auth.sub));
  } catch (error) {
    next(error);
  }
});

router.get('/vault/sync', requireAuth, (req, res, next) => {
  try {
    res.json(syncRead(req.auth.sub, req.query.cursor));
  } catch (error) {
    next(error);
  }
});

router.post('/vault/sync', requireAuth, (req, res, next) => {
  try {
    res.json(syncWrite(req.auth.sub, req.body));
  } catch (error) {
    next(error);
  }
});

router.post('/vault/entries', requireAuth, (req, res, next) => {
  try {
    res.status(201).json({ entry: upsertEntry(req.auth.sub, req.body) });
  } catch (error) {
    next(error);
  }
});

router.get('/vault/entries/:id', requireAuth, (req, res, next) => {
  try {
    res.json({ entry: getEntry(req.auth.sub, req.params.id) });
  } catch (error) {
    next(error);
  }
});

router.put('/vault/entries/:id', requireAuth, (req, res, next) => {
  try {
    res.json({ entry: upsertEntry(req.auth.sub, { ...req.body, id: req.params.id }) });
  } catch (error) {
    next(error);
  }
});

router.delete('/vault/entries/:id', requireAuth, (req, res, next) => {
  try {
    deleteEntry(req.auth.sub, req.params.id);
    res.json({ message: 'Entry deleted.' });
  } catch (error) {
    next(error);
  }
});

router.get('/settings', requireAuth, (req, res, next) => {
  try {
    res.json(getSettings(req.auth.sub));
  } catch (error) {
    next(error);
  }
});

router.put('/settings', requireAuth, (req, res, next) => {
  try {
    res.json(updateSettings(req.auth.sub, req.body));
  } catch (error) {
    next(error);
  }
});

module.exports = router;

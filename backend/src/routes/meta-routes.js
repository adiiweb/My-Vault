'use strict';

const express = require('express');
const { getAliasDelta, getAliasVersion } = require('../services/alias-service');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    mode: 'zero-knowledge-metadata-only',
    timestamp: new Date().toISOString()
  });
});

router.get('/aliases/version', (req, res) => {
  res.json(getAliasVersion());
});

router.get('/aliases/delta', (req, res) => {
  res.json(getAliasDelta());
});

module.exports = router;

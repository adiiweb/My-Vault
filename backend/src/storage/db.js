'use strict';

const fs = require('fs');
const path = require('path');
const { createDefaultAccount, nowIso } = require('../../../packages/core/contracts');
const { aliasFamilies } = require('../../../packages/core/alias-map');
const env = require('../config/env');
const backupService = require('../services/backup-service');

function ensureDbFile() {
  const dir = path.dirname(env.dataFile);
  fs.mkdirSync(dir, { recursive: true });

  if (!fs.existsSync(env.dataFile)) {
    const base = createDefaultAccount();
    base.aliasFamilies = aliasFamilies;
    base.updatedAt = nowIso();
    fs.writeFileSync(env.dataFile, JSON.stringify(base, null, 2));
  }
}

function loadDb() {
  ensureDbFile();
  const raw = fs.readFileSync(env.dataFile, 'utf8');
  const parsed = JSON.parse(raw);

  if (!parsed.aliasFamilies || !parsed.aliasFamilies.length) {
    parsed.aliasFamilies = aliasFamilies;
    parsed.aliasVersion = 1;
  }

  return parsed;
}

function saveDb(db) {
  db.updatedAt = nowIso();
  const tempFile = `${env.dataFile}.tmp`;
  
  // Perform backup before overwriting
  backupService.performBackup().catch(err => {
    console.error('[DB] Backup failed during save:', err.message);
  });

  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2));
  fs.renameSync(tempFile, env.dataFile);
}

function updateDb(mutator) {
  const db = loadDb();
  const result = mutator(db) || db;
  saveDb(result);
  return result;
}

module.exports = {
  loadDb,
  saveDb,
  updateDb
};

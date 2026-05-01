'use strict';

const ENTRY_TYPES = ['login', 'service', 'developer', 'secure-note'];
const BLOCK_TYPES = ['password', 'passkey', 'totp', 'api-secret', 'secure-note', 'custom-field'];

function nowIso() {
  return new Date().toISOString();
}

function createDefaultSettings() {
  return {
    autoLockMinutes: 15,
    localSearchEnabled: true,
    encryptedExportEnabled: true,
    passkeySupportMode: 'platform-dependent'
  };
}

function createDefaultAccount() {
  return {
    accounts: [],
    aliasVersion: 1,
    aliasFamilies: [],
    updatedAt: nowIso()
  };
}

module.exports = {
  BLOCK_TYPES,
  ENTRY_TYPES,
  createDefaultAccount,
  createDefaultSettings,
  nowIso
};

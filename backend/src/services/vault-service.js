'use strict';

const { nowIso } = require('../../../packages/core/contracts');
const { loadDb, updateDb } = require('../storage/db');
const { assert } = require('../utils/errors');

function getAccount(db, accountId) {
  return db.accounts.find((account) => account.id === accountId);
}

function bumpCursor(account) {
  account.vault.cursor += 1;
  return account.vault.cursor;
}

function pushSyncLog(account, action, entryId) {
  account.vault.syncLog.push({
    cursor: bumpCursor(account),
    action,
    entryId,
    timestamp: nowIso()
  });
}

function listEntries(accountId) {
  const db = loadDb();
  const account = getAccount(db, accountId);
  assert(account, 404, 'Account not found.');

  return {
    entries: account.vault.entries,
    tombstones: account.vault.tombstones,
    cursor: account.vault.cursor
  };
}

function getEntry(accountId, entryId) {
  const db = loadDb();
  const account = getAccount(db, accountId);
  assert(account, 404, 'Account not found.');
  const entry = account.vault.entries.find((item) => item.id === entryId);
  assert(entry, 404, 'Entry not found.');
  return entry;
}

function upsertEntry(accountId, entry) {
  assert(entry && entry.id, 400, 'Entry id is required.');
  // Defensive: never store decrypted blocks
  delete entry.secretBlocks;
  assert(typeof entry.id === 'string' && entry.id.length <= 128, 400, 'Invalid entry id.');
  assert(typeof entry.serviceName === 'string' && entry.serviceName.trim().length > 0, 400, 'Service name is required.');
  assert(entry.serviceName.length <= 160, 400, 'Service name is too long.');
  assert(typeof entry.encryptedPayload === 'string' && entry.encryptedPayload.length > 0, 400, 'Encrypted payload is required.');
  assert(entry.encryptedPayload.length <= 20000, 400, 'Encrypted payload is too large.');

  let savedEntry;
  updateDb((db) => {
    const account = getAccount(db, accountId);
    assert(account, 404, 'Account not found.');

    const existingIndex = account.vault.entries.findIndex((item) => item.id === entry.id);
    const now = nowIso();

    savedEntry = {
      ...entry,
      ownerAccountId: account.id,
      updatedAt: now,
      createdAt: existingIndex >= 0 ? account.vault.entries[existingIndex].createdAt : now
    };

    if (existingIndex >= 0) {
      account.vault.history.push({
        entryId: entry.id,
        action: 'updated',
        snapshot: account.vault.entries[existingIndex],
        timestamp: now
      });
      account.vault.entries[existingIndex] = savedEntry;
      pushSyncLog(account, 'updated', entry.id);
    } else {
      account.vault.entries.push(savedEntry);
      pushSyncLog(account, 'created', entry.id);
    }

    account.vault.tombstones = account.vault.tombstones.filter((item) => item.entryId !== entry.id);
    return db;
  });

  return savedEntry;
}

function deleteEntry(accountId, entryId) {
  updateDb((db) => {
    const account = getAccount(db, accountId);
    assert(account, 404, 'Account not found.');

    const index = account.vault.entries.findIndex((item) => item.id === entryId);
    assert(index >= 0, 404, 'Entry not found.');

    const [removed] = account.vault.entries.splice(index, 1);
    account.vault.history.push({
      entryId,
      action: 'deleted',
      snapshot: removed,
      timestamp: nowIso()
    });
    account.vault.tombstones.push({
      entryId,
      deletedAt: nowIso()
    });
    pushSyncLog(account, 'deleted', entryId);
    return db;
  });
}

function syncRead(accountId, cursor) {
  const db = loadDb();
  const account = getAccount(db, accountId);
  assert(account, 404, 'Account not found.');

  const since = Number(cursor || 0);
  assert(Number.isFinite(since) && since >= 0, 400, 'Cursor must be a non-negative number.');
  const changedIds = new Set(account.vault.syncLog.filter((item) => item.cursor > since).map((item) => item.entryId));

  return {
    cursor: account.vault.cursor,
    entries: account.vault.entries.filter((entry) => changedIds.has(entry.id)),
    tombstones: account.vault.tombstones.filter((item) => {
      const log = account.vault.syncLog.find((syncItem) => syncItem.entryId === item.entryId && syncItem.action === 'deleted');
      return log && log.cursor > since;
    })
  };
}

function syncWrite(accountId, payload) {
  const { upserts = [], deletes = [] } = payload || {};
  assert(Array.isArray(upserts), 400, 'upserts must be an array.');
  assert(Array.isArray(deletes), 400, 'deletes must be an array.');
  assert(upserts.length <= 200, 400, 'Too many upserts in one sync.');
  assert(deletes.length <= 200, 400, 'Too many deletes in one sync.');
  updateDb((db) => {
    const account = getAccount(db, accountId);
    assert(account, 404, 'Account not found.');

    const now = nowIso();

    upserts.forEach((entry) => {
      assert(entry && entry.id, 400, 'Entry id is required.');
      delete entry.secretBlocks;
      const existingIndex = account.vault.entries.findIndex((item) => item.id === entry.id);
      const savedEntry = {
        ...entry,
        ownerAccountId: account.id,
        updatedAt: now,
        createdAt: existingIndex >= 0 ? account.vault.entries[existingIndex].createdAt : now
      };

      if (existingIndex >= 0) {
        account.vault.history.push({
          entryId: entry.id,
          action: 'updated',
          snapshot: account.vault.entries[existingIndex],
          timestamp: now
        });
        account.vault.entries[existingIndex] = savedEntry;
        pushSyncLog(account, 'updated', entry.id);
      } else {
        account.vault.entries.push(savedEntry);
        pushSyncLog(account, 'created', entry.id);
      }
      account.vault.tombstones = account.vault.tombstones.filter((item) => item.entryId !== entry.id);
    });

    deletes.forEach((entryId) => {
      const index = account.vault.entries.findIndex((item) => item.id === entryId);
      assert(index >= 0, 404, 'Entry not found.');
      const [removed] = account.vault.entries.splice(index, 1);
      account.vault.history.push({
        entryId,
        action: 'deleted',
        snapshot: removed,
        timestamp: nowIso()
      });
      account.vault.tombstones.push({
        entryId,
        deletedAt: nowIso()
      });
      pushSyncLog(account, 'deleted', entryId);
    });
    return db;
  });
  return listEntries(accountId);
}

function getSettings(accountId) {
  const db = loadDb();
  const account = getAccount(db, accountId);
  assert(account, 404, 'Account not found.');
  return account.settings;
}

function updateSettings(accountId, patch) {
  let settings;
  updateDb((db) => {
    const account = getAccount(db, accountId);
    assert(account, 404, 'Account not found.');
    const next = { ...account.settings, ...(patch || {}) };
    const minutes = Number(next.autoLockMinutes);
    assert(Number.isFinite(minutes) && minutes >= 1 && minutes <= 120, 400, 'autoLockMinutes must be between 1 and 120.');
    assert(typeof next.localSearchEnabled === 'boolean', 400, 'localSearchEnabled must be boolean.');
    account.settings = { ...next, autoLockMinutes: Math.round(minutes) };
    settings = account.settings;
    return db;
  });
  return settings;
}

module.exports = {
  deleteEntry,
  getEntry,
  getSettings,
  listEntries,
  syncRead,
  syncWrite,
  updateSettings,
  upsertEntry
};

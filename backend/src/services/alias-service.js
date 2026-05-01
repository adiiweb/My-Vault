'use strict';

const { loadDb } = require('../storage/db');

function getAliasVersion() {
  const db = loadDb();
  return {
    version: db.aliasVersion,
    count: db.aliasFamilies.length
  };
}

function getAliasDelta() {
  const db = loadDb();
  return {
    version: db.aliasVersion,
    families: db.aliasFamilies
  };
}

module.exports = {
  getAliasDelta,
  getAliasVersion
};

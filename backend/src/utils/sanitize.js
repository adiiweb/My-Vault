'use strict';

function pickAccountPublic(account) {
  return {
    id: account.id,
    email: account.email,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    settings: account.settings,
    crypto: account.crypto,
    deviceCount: account.devices.filter((device) => device.status === 'active').length
  };
}

function pickDevicePublic(device) {
  return {
    id: device.id,
    name: device.name,
    platform: device.platform,
    appKind: device.appKind,
    status: device.status,
    enrolledAt: device.enrolledAt,
    lastSeenAt: device.lastSeenAt,
    approvedAt: device.approvedAt || null
  };
}

module.exports = {
  pickAccountPublic,
  pickDevicePublic
};

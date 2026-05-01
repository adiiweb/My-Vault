'use strict';

const { nowIso, createDefaultSettings } = require('../../../packages/core/contracts');
const validator = require('validator');
const { loadDb, updateDb } = require('../storage/db');
const { assert } = require('../utils/errors');
const {
  hashSecret,
  verifySecret,
  hashRefreshToken,
  randomId,
  randomToken,
  signAccessToken
} = require('./auth-service');
const { pickAccountPublic, pickDevicePublic } = require('../utils/sanitize');

function getAccountByEmail(db, email) {
  return db.accounts.find((account) => account.email.toLowerCase() === String(email).toLowerCase());
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function assertValidEmail(email) {
  assert(validator.isEmail(normalizeEmail(email)), 400, 'A valid email is required.');
}

function assertStrongEnoughPassword(password, fieldName = 'Password') {
  const value = String(password || '');
  assert(value.length >= 8, 400, `${fieldName} must be at least 8 characters.`);
  assert(value.length <= 256, 400, `${fieldName} is too long.`);
}

function getAccountById(db, id) {
  return db.accounts.find((account) => account.id === id);
}

function emailAvailability(email) {
  assertValidEmail(email);
  const trimmed = normalizeEmail(email);
  const db = loadDb();
  return { available: !getAccountByEmail(db, trimmed) };
}

function getActiveDevice(account, deviceId) {
  return account.devices.find((device) => device.id === deviceId && device.status === 'active');
}

function getActiveSessionByRefreshToken(account, refreshToken) {
  const tokenHash = hashRefreshToken(refreshToken);
  return account.sessions.find((item) => {
    if (item.status !== 'active') return false;
    if (item.refreshTokenHash) return item.refreshTokenHash === tokenHash;
    // Legacy compatibility for older data shape.
    return item.refreshToken === refreshToken;
  });
}

function revokeAllSessions(account) {
  const revokedAt = nowIso();
  account.sessions.forEach((session) => {
    session.status = 'revoked';
    session.lastSeenAt = revokedAt;
  });
}

function createEmailVerificationChallenge() {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const now = nowIso();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  return {
    code,
    state: {
      verified: false,
      codeHash: hashRefreshToken(code),
      requestedAt: now,
      expiresAt
    }
  };
}

async function bootstrap(payload) {
  const {
    email,
    password,
    passwordSalt,
    recoverySalt,
    wrappedVaultKey,
    wrappedVaultKeyRecovery,
    recoveryKey,
    deviceName,
    platform = 'web',
    appKind = 'web'
  } = payload;

  assertValidEmail(email);
  assertStrongEnoughPassword(password, 'Password');
  assert(recoveryKey, 400, 'Recovery key is required.');
  assert(passwordSalt && recoverySalt && wrappedVaultKey && wrappedVaultKeyRecovery, 400, 'Missing required cryptographic setup fields.');

  const db = loadDb();
  const normalizedEmail = normalizeEmail(email);
  assert(!getAccountByEmail(db, normalizedEmail), 409, 'An account with this email already exists.');

  const createdAt = nowIso();
  const deviceId = randomId('device');
  const sessionId = randomId('session');
  const refreshToken = randomToken();
  const verification = createEmailVerificationChallenge();

  const account = {
    id: randomId('acct'),
    email: normalizedEmail,
    passwordHash: await hashSecret(password),
    recoveryKeyHash: await hashSecret(recoveryKey),
    createdAt,
    updatedAt: createdAt,
    settings: createDefaultSettings(),
    emailVerification: {
      verified: true,
      verifiedAt: createdAt
    },
    crypto: {
      passwordSalt,
      recoverySalt,
      wrappedVaultKey,
      wrappedVaultKeyRecovery,
      kdf: 'pbkdf2-sha256',
      cipher: 'aes'
    },
    devices: [
      {
        id: deviceId,
        name: deviceName || 'Primary Web Device',
        platform,
        appKind,
        status: 'active',
        enrolledAt: createdAt,
        approvedAt: createdAt,
        lastSeenAt: createdAt
      }
    ],
    pendingEnrollments: [],
    sessions: [
      {
        id: sessionId,
        deviceId,
        refreshTokenHash: hashRefreshToken(refreshToken),
        createdAt,
        lastSeenAt: createdAt,
        status: 'active'
      }
    ],
    vault: {
      entries: [],
      tombstones: [],
      history: [],
      syncLog: [],
      cursor: 0
    }
  };

  updateDb((mutableDb) => {
    mutableDb.accounts.push(account);
    return mutableDb;
  });

  const accessToken = signAccessToken(account, account.devices[0]);

  return {
    account: pickAccountPublic(account),
    device: pickDevicePublic(account.devices[0]),
    tokens: {
      accessToken,
      refreshToken
    },
    verificationRequired: false
  };
}

async function login(payload) {
  const { email, password, deviceName, platform = 'web', appKind = 'web' } = payload;
  assertValidEmail(email);
  assertStrongEnoughPassword(password, 'Password');
  const db = loadDb();
  const normalizedEmail = normalizeEmail(email);
  const account = getAccountByEmail(db, normalizedEmail);

  assert(account, 401, 'Invalid credentials.');
  assert(await verifySecret(password, account.passwordHash), 401, 'Invalid credentials.');
  assert(account.emailVerification?.verified, 403, 'Email not verified. Please verify your email first.');

  const now = nowIso();
  let device = account.devices.find(
    (item) =>
      item.name === (deviceName || 'Primary Web Device') &&
      item.platform === platform &&
      item.appKind === appKind &&
      item.status === 'active'
  );

  if (!device) {
    const deviceLabel = deviceName || `Web Device ${account.devices.length + 1}`;
    const existingPending = account.pendingEnrollments.find(
      (item) => item.deviceName === deviceLabel && item.status === 'pending'
    );

    if (!existingPending) {
      account.pendingEnrollments.push({
        id: randomId('enroll'),
        deviceName: deviceLabel,
        platform,
        appKind,
        requestedAt: now,
        status: 'pending'
      });
    }
    assert(false, 403, 'New device detected. Please approve this enrollment request on your existing active device.');
  }

  device.lastSeenAt = now;

  const session = {
    id: randomId('session'),
    deviceId: device.id,
    refreshTokenHash: '',
    createdAt: now,
    lastSeenAt: now,
    status: 'active'
  };
  const refreshToken = randomToken();
  session.refreshTokenHash = hashRefreshToken(refreshToken);
  account.sessions.push(session);
  account.updatedAt = now;

  updateDb((mutableDb) => {
    const mutableAccount = getAccountByEmail(mutableDb, normalizedEmail);
    Object.assign(mutableAccount, account);
    return mutableDb;
  });

  return {
    account: pickAccountPublic(account),
    device: pickDevicePublic(device),
    tokens: {
      accessToken: signAccessToken(account, device),
      refreshToken
    }
  };
}

function refreshSession(accountId, refreshToken) {
  const db = loadDb();
  const account = getAccountById(db, accountId);
  assert(account, 404, 'Account not found.');

  const session = getActiveSessionByRefreshToken(account, refreshToken);
  assert(session, 401, 'Refresh token is invalid.');

  const device = getActiveDevice(account, session.deviceId);
  assert(device, 401, 'Session device is not active.');

  session.lastSeenAt = nowIso();
  device.lastSeenAt = session.lastSeenAt;
  const nextRefreshToken = randomToken();
  // Migrate any legacy plaintext token shape to hash-only.
  if (session.refreshToken) {
    delete session.refreshToken;
  }
  session.refreshTokenHash = hashRefreshToken(nextRefreshToken);

  updateDb((mutableDb) => {
    const mutableAccount = getAccountById(mutableDb, accountId);
    Object.assign(mutableAccount, account);
    return mutableDb;
  });

  return {
    accessToken: signAccessToken(account, device),
    refreshToken: nextRefreshToken
  };
}

function logout(accountId, refreshToken) {
  updateDb((db) => {
    const account = getAccountById(db, accountId);
    if (!account) {
      return db;
    }

    const session = getActiveSessionByRefreshToken(account, refreshToken);
    if (session) {
      session.status = 'revoked';
      session.lastSeenAt = nowIso();
      if (session.refreshToken) {
        delete session.refreshToken;
      }
    }

    return db;
  });
}

function getMe(accountId) {
  const db = loadDb();
  const account = getAccountById(db, accountId);
  assert(account, 404, 'Account not found.');
  return pickAccountPublic(account);
}

function getDevices(accountId) {
  const db = loadDb();
  const account = getAccountById(db, accountId);
  assert(account, 404, 'Account not found.');
  return account.devices.map(pickDevicePublic);
}

function getPendingEnrollments(accountId) {
  const db = loadDb();
  const account = getAccountById(db, accountId);
  assert(account, 404, 'Account not found.');
  return account.pendingEnrollments.filter((item) => item.status === 'pending');
}

function revokeDevice(accountId, deviceId) {
  updateDb((db) => {
    const account = getAccountById(db, accountId);
    assert(account, 404, 'Account not found.');

    const device = account.devices.find((item) => item.id === deviceId);
    assert(device, 404, 'Device not found.');

    device.status = 'revoked';
    device.lastSeenAt = nowIso();
    account.sessions.forEach((session) => {
      if (session.deviceId === deviceId) {
        session.status = 'revoked';
      }
    });

    return db;
  });
}

function requestEnrollment(accountId, payload) {
  const { deviceName, platform = 'web', appKind = 'web' } = payload;

  const enrollmentId = randomId('enroll');
  updateDb((db) => {
    const account = getAccountById(db, accountId);
    assert(account, 404, 'Account not found.');
    account.pendingEnrollments.push({
      id: enrollmentId,
      deviceName,
      platform,
      appKind,
      requestedAt: nowIso(),
      status: 'pending'
    });
    return db;
  });

  return { enrollmentId };
}

function approveEnrollment(accountId, enrollmentId) {
  const now = nowIso();
  let approvedDevice;

  updateDb((db) => {
    const account = getAccountById(db, accountId);
    assert(account, 404, 'Account not found.');

    const request = account.pendingEnrollments.find((item) => item.id === enrollmentId && item.status === 'pending');
    assert(request, 404, 'Enrollment request not found.');

    approvedDevice = {
      id: randomId('device'),
      name: request.deviceName || `Approved Device ${account.devices.length + 1}`,
      platform: request.platform,
      appKind: request.appKind,
      status: 'active',
      enrolledAt: now,
      approvedAt: now,
      lastSeenAt: now
    };

    request.status = 'approved';
    request.approvedAt = now;
    account.devices.push(approvedDevice);
    return db;
  });

  return pickDevicePublic(approvedDevice);
}

function getRecoveryStart(email) {
  assertValidEmail(email);
  const db = loadDb();
  const account = getAccountByEmail(db, normalizeEmail(email));
  assert(account, 401, 'Invalid recovery request.');

  return {
    email: account.email,
    crypto: {
      recoverySalt: account.crypto.recoverySalt,
      wrappedVaultKeyRecovery: account.crypto.wrappedVaultKeyRecovery,
      passwordSalt: account.crypto.passwordSalt
    }
  };
}

function startEmailVerification(payload) {
  const email = normalizeEmail(payload?.email);
  assertValidEmail(email);
  let verificationCode = null;

  updateDb((db) => {
    const account = getAccountByEmail(db, email);
    assert(account, 404, 'Account not found.');
    if (account.emailVerification?.verified) {
      return db;
    }
    const verification = createEmailVerificationChallenge();
    account.emailVerification = verification.state;
    account.updatedAt = nowIso();
    verificationCode = verification.code;
    return db;
  });

  return {
    message: 'Verification code generated.',
    ...(process.env.NODE_ENV === 'production' ? {} : { verificationCode })
  };
}

function completeEmailVerification(payload) {
  const email = normalizeEmail(payload?.email);
  const code = String(payload?.code || '').trim();
  assertValidEmail(email);
  assert(code.length === 6, 400, 'Verification code must be 6 digits.');

  updateDb((db) => {
    const account = getAccountByEmail(db, email);
    assert(account, 404, 'Account not found.');
    assert(account.emailVerification && !account.emailVerification.verified, 400, 'Email already verified.');
    assert(new Date(account.emailVerification.expiresAt).getTime() > Date.now(), 400, 'Verification code expired.');
    assert(account.emailVerification.codeHash === hashRefreshToken(code), 401, 'Invalid verification code.');
    account.emailVerification = {
      verified: true,
      verifiedAt: nowIso()
    };
    account.updatedAt = nowIso();
    return db;
  });

  return { message: 'Email verified successfully.' };
}

async function changeMasterPassword(accountId, payload) {
  const { currentPassword, newPassword, newPasswordSalt, newWrappedVaultKey } = payload;

  assert(
    currentPassword && newPassword && newPasswordSalt && newWrappedVaultKey,
    400,
    'Current password, new password, and cryptographic fields are required.'
  );
  assertStrongEnoughPassword(currentPassword, 'Current password');
  assertStrongEnoughPassword(newPassword, 'New password');

  const db = loadDb();
  const account = getAccountById(db, accountId);
  assert(account, 404, 'Account not found.');
  assert(await verifySecret(currentPassword, account.passwordHash), 401, 'Current master password is incorrect.');

  account.passwordHash = await hashSecret(newPassword);
  account.crypto.passwordSalt = newPasswordSalt;
  account.crypto.wrappedVaultKey = newWrappedVaultKey;
  revokeAllSessions(account);
  account.updatedAt = nowIso();

  updateDb((mutableDb) => {
    const mutableAccount = getAccountById(mutableDb, accountId);
    Object.assign(mutableAccount, account);
    return mutableDb;
  });

  return { account: pickAccountPublic(account) };
}

async function completeRecovery(payload) {
  const {
    email,
    recoveryKey,
    newPassword,
    newPasswordSalt,
    newWrappedVaultKey
  } = payload;

  assert(email && recoveryKey && newPassword && newPasswordSalt && newWrappedVaultKey, 400, 'Missing required recovery payload.');
  assertValidEmail(email);
  assertStrongEnoughPassword(newPassword, 'New password');

  updateDb((db) => {
    const account = getAccountByEmail(db, normalizeEmail(email));
    assert(account, 404, 'Account not found.');
    return db;
  });

  const db = loadDb();
  const normalizedEmail = normalizeEmail(email);
  const account = getAccountByEmail(db, normalizedEmail);
  assert(await verifySecret(recoveryKey, account.recoveryKeyHash), 401, 'Recovery key is invalid.');

  account.passwordHash = await hashSecret(newPassword);
  account.crypto.passwordSalt = newPasswordSalt;
  account.crypto.wrappedVaultKey = newWrappedVaultKey;
  revokeAllSessions(account);
  account.updatedAt = nowIso();

  updateDb((mutableDb) => {
    const mutableAccount = getAccountByEmail(mutableDb, normalizedEmail);
    Object.assign(mutableAccount, account);
    return mutableDb;
  });

  return {
    message: 'Recovery complete. Use the new master password to unlock your vault.'
  };
}

module.exports = {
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
};

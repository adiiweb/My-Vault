import CryptoJS from 'crypto-js';

const ITERATIONS = 150000;

function randomBase64(bytes = 32) {
  return CryptoJS.lib.WordArray.random(bytes).toString(CryptoJS.enc.Base64);
}

function deriveRootKey(password, salt) {
  return CryptoJS.PBKDF2(password, salt, {
    keySize: 256 / 32,
    iterations: ITERATIONS,
    hasher: CryptoJS.algo.SHA256
  }).toString();
}

function encryptWithKey(value, key) {
  return CryptoJS.AES.encrypt(JSON.stringify(value), key).toString();
}

function decryptWithKey(ciphertext, key) {
  const bytes = CryptoJS.AES.decrypt(ciphertext, key);
  const plaintext = bytes.toString(CryptoJS.enc.Utf8);
  if (!plaintext) {
    throw new Error('Unable to decrypt data with the provided key.');
  }
  return JSON.parse(plaintext);
}

function generateRecoveryKey() {
  const token = randomBase64(24).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
  return `${token.slice(0, 6)}-${token.slice(6, 12)}-${token.slice(12, 18)}-${token.slice(18, 24)}`;
}

function bootstrapCrypto(password) {
  const passwordSalt = randomBase64(16);
  const recoverySalt = randomBase64(16);
  const recoveryKey = generateRecoveryKey();
  const rootKey = deriveRootKey(password, passwordSalt);
  const recoveryRoot = deriveRootKey(recoveryKey, recoverySalt);
  const vaultKey = randomBase64(32);

  return {
    recoveryKey,
    passwordSalt,
    recoverySalt,
    wrappedVaultKey: encryptWithKey(vaultKey, rootKey),
    wrappedVaultKeyRecovery: encryptWithKey(vaultKey, recoveryRoot),
    vaultKey
  };
}

function unlockVaultKey({ password, passwordSalt, wrappedVaultKey }) {
  const rootKey = deriveRootKey(password, passwordSalt);
  return decryptWithKey(wrappedVaultKey, rootKey);
}

function rewrapVaultKeyForPassword({ vaultKey, password, passwordSalt }) {
  const rootKey = deriveRootKey(password, passwordSalt);
  return encryptWithKey(vaultKey, rootKey);
}

function decryptSecretBlocks(entry, vaultKey) {
  return {
    ...entry,
    secretBlocks: decryptWithKey(entry.encryptedPayload, vaultKey)
  };
}

function encryptSecretBlocks(entry, vaultKey) {
  const { secretBlocks, ...rest } = entry;
  return {
    ...rest,
    encryptedPayload: encryptWithKey(secretBlocks, vaultKey)
  };
}

function encryptLocalCache(payload, vaultKey) {
  return encryptWithKey(payload, vaultKey);
}

function decryptLocalCache(ciphertext, vaultKey) {
  return decryptWithKey(ciphertext, vaultKey);
}

function hashPasswordForAuth(password, salt) {
  // Use SHA256 to hash the password with its salt before sending to server.
  // This ensures the server never sees the raw master password.
  return CryptoJS.SHA256(password + salt).toString();
}

export {
  bootstrapCrypto,
  decryptLocalCache,
  decryptSecretBlocks,
  deriveRootKey,
  encryptLocalCache,
  encryptSecretBlocks,
  generateRecoveryKey,
  hashPasswordForAuth,
  randomBase64,
  rewrapVaultKeyForPassword,
  unlockVaultKey
};

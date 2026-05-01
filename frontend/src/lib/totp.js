import CryptoJS from 'crypto-js';

/**
 * Decodes a base32 string into a Uint8Array.
 * @param {string} base32 - The base32 encoded string.
 * @returns {Uint8Array} - The decoded bytes.
 */
function decodeBase32(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let cleanBase32 = base32.replace(/=+$/, '').toUpperCase();
  let bits = '';
  let bytes = [];

  for (let i = 0; i < cleanBase32.length; i++) {
    let val = alphabet.indexOf(cleanBase32[i]);
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, '0');
  }

  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.substring(i, i + 8), 2));
  }

  return new Uint8Array(bytes);
}

/**
 * Generates a TOTP code from a base32 secret.
 * @param {string} secret - The base32 encoded secret.
 * @returns {string} - The 6-digit TOTP code.
 */
export function generateTOTP(secret) {
  if (!secret) return '';
  try {
    const key = decodeBase32(secret);
    const epoch = Math.floor(Date.now() / 1000);
    const time = Math.floor(epoch / 30);
    
    // Time must be 8 bytes long (64-bit big-endian)
    const timeHex = time.toString(16).padStart(16, '0');
    const timeWords = CryptoJS.enc.Hex.parse(timeHex);
    
    // Convert Uint8Array to Hex string for reliable CryptoJS parsing
    const keyHex = Array.from(key).map(b => b.toString(16).padStart(2, '0')).join('');
    const keyWords = CryptoJS.enc.Hex.parse(keyHex);

    const hmac = CryptoJS.HmacSHA1(timeWords, keyWords);
    const hmacHex = CryptoJS.enc.Hex.stringify(hmac);
    
    // Dynamic Truncation
    const offset = parseInt(hmacHex.slice(-1), 16);
    const binary = parseInt(hmacHex.slice(offset * 2, offset * 2 + 8), 16) & 0x7fffffff;
    
    const otp = binary % 1000000;
    return otp.toString().padStart(6, '0');
  } catch (err) {
    console.error('TOTP Generation Error:', err);
    return 'ERR';
  }
}

/**
 * Returns the seconds remaining in the current 30-second window.
 * @returns {number}
 */
export function getTOTPRemainingSeconds() {
  return 30 - (Math.floor(Date.now() / 1000) % 30);
}

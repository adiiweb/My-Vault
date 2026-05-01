
const CryptoJS = require('crypto-js');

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

function generateTOTP_Local(secret, nowOverride) {
  if (!secret) return '';
  try {
    const key = decodeBase32(secret);
    const epoch = Math.floor((nowOverride !== undefined ? nowOverride : Date.now()) / 1000);
    const time = Math.floor(epoch / 30);
    
    const timeHex = time.toString(16).padStart(16, '0');
    const timeWords = CryptoJS.enc.Hex.parse(timeHex);
    
    const keyHex = Array.from(key).map(b => b.toString(16).padStart(2, '0')).join('');
    const keyWords = CryptoJS.enc.Hex.parse(keyHex);

    const hmac = CryptoJS.HmacSHA1(timeWords, keyWords);
    const hmacHex = CryptoJS.enc.Hex.stringify(hmac);
    
    const offset = parseInt(hmacHex.slice(-1), 16);
    const binary = parseInt(hmacHex.slice(offset * 2, offset * 2 + 8), 16) & 0x7fffffff;
    
    const otp = binary % 1000000;
    return otp.toString().padStart(6, '0');
  } catch (err) {
    console.error('TOTP Generation Error:', err);
    return 'ERR';
  }
}

const seed = 'JBSWY3DPEHPK3PXP';
const codeAt0 = generateTOTP_Local(seed, 0);
console.log('TOTP at T=0 (Expected 282760):', codeAt0);

if (codeAt0 === '282760') {
  console.log('✅ TOTP Calculation is correct!');
} else {
  console.log('❌ TOTP Calculation failed!');
}

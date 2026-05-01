/**
 * WebAuthn helpers for registering a passkey in the browser (local / HTTPS only).
 * Relying Party ID must match the current hostname (e.g. localhost for dev).
 */

function bufferToBase64url(buffer) {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : buffer;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isWebAuthnSupported() {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    window.PublicKeyCredential &&
    typeof navigator?.credentials?.create === 'function'
  );
}

/**
 * Creates a passkey tied to rpId (usually window.location.hostname).
 */
export async function createPasskeyCredential({ rpId, serviceName }) {
  if (!isWebAuthnSupported()) {
    throw new Error('WebAuthn is not available (use HTTPS or localhost, and a supported browser).');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const publicKey = {
    challenge,
    rp: { name: 'Nexious PassChain', id: rpId },
    user: {
      id: userId,
      name: serviceName || 'passchain-entry',
      displayName: serviceName || 'PassChain entry'
    },
    pubKeyCredParams: [
      { type: 'public-key', alg: -7 },
      { type: 'public-key', alg: -257 }
    ],
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred'
    },
    timeout: 60000,
    attestation: 'none'
  };

  const cred = await navigator.credentials.create({ publicKey });
  if (!cred || cred.type !== 'public-key') {
    throw new Error('No passkey was created.');
  }

  const credentialId = bufferToBase64url(cred.rawId);
  let transports = [];
  if (cred.response && typeof cred.response.getTransports === 'function') {
    transports = cred.response.getTransports() || [];
  }

  return {
    credentialId,
    rpId,
    transports
  };
}

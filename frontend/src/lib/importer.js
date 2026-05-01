import CryptoJS from 'crypto-js';

/**
 * Maps Bitwarden JSON export to Nexious PassChain Entry format
 */
export function mapBitwardenToPassChain(bwItem) {
  const now = new Date().toISOString();
  const entry = {
    id: '', // Will be generated on save
    type: bwItem.type === 1 ? 'login' : 'note',
    serviceName: bwItem.name || 'Imported Service',
    serviceFamilyId: '',
    linkedOrigins: [],
    linkedAliasIds: [],
    credentialIdentities: [],
    tags: bwItem.folderId ? ['imported'] : [],
    status: 'active',
    revision: 1,
    lastUsedAt: null,
    createdAt: now,
    updatedAt: now,
    expiryDate: '',
    secretBlocks: {
      passwords: [],
      passkeys: [],
      totps: [],
      apiSecrets: [],
      notes: [],
      pins: [],
      membershipIds: [],
      history: []
    }
  };

  if (bwItem.login) {
    if (bwItem.login.username) {
      entry.credentialIdentities.push(bwItem.login.username);
    }
    if (bwItem.login.password) {
      entry.secretBlocks.passwords.push({
        id: `pw-${Date.now()}`,
        label: 'Primary Password',
        value: bwItem.login.password,
        createdAt: now
      });
    }
    if (bwItem.login.totp) {
      entry.secretBlocks.totps.push({
        id: `totp-${Date.now()}`,
        label: 'Imported TOTP',
        secret: bwItem.login.totp,
        createdAt: now
      });
    }
    if (bwItem.login.uris && bwItem.login.uris.length > 0) {
      entry.linkedOrigins = bwItem.login.uris.map((u, idx) => ({
        id: `origin-${idx}-${Date.now()}`,
        origin: u.uri,
        domain: extractDomain(u.uri),
        source: 'import'
      }));
    }
  }

  if (bwItem.notes) {
    entry.secretBlocks.notes.push({
      id: `note-${Date.now()}`,
      label: 'Imported Notes',
      content: bwItem.notes,
      createdAt: now
    });
  }

  return entry;
}

function extractDomain(url) {
  try {
    if (!url) return '';
    const cleanUrl = url.includes('://') ? url : `http://${url}`;
    const domain = new URL(cleanUrl).hostname;
    return domain.replace('www.', '');
  } catch {
    return url || '';
  }
}

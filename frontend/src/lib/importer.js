import CryptoJS from 'crypto-js';

/**
 * Extracts a clean domain from a URL for alignment
 */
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

/**
 * Maps Bitwarden JSON export to PassChain Entry format
 */
export function mapBitwardenToPassChain(bwItem) {
  const now = new Date().toISOString();
  const entry = {
    id: `bw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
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

/**
 * Parses CSV string and maps it to PassChain entries
 */
export function parseCSVToPassChain(csvContent) {
  const lines = csvContent.split(/\r?\n/);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const entries = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    
    const values = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(v => v.trim().replace(/^"|"$/g, ''));
    const row = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] || '';
    });

    const now = new Date().toISOString();
    const entry = {
      id: `imported-csv-${Date.now()}-${i}`,
      type: 'login',
      serviceName: row.name || row.title || row.url || 'Imported Service',
      credentialIdentities: [row.username || row.login_username || ''],
      linkedOrigins: row.url ? [{ id: `origin-${Date.now()}`, origin: row.url, domain: extractDomain(row.url), source: 'import' }] : [],
      status: 'active',
      secretBlocks: {
        passwords: row.password ? [{ id: `pw-${Date.now()}`, label: 'Primary Password', value: row.password, createdAt: now }] : [],
        notes: row.notes || row.note ? [{ id: `note-${Date.now()}`, label: 'Imported Note', content: row.notes || row.note, createdAt: now }] : [],
        totps: [],
        passkeys: [],
        apiSecrets: [],
        pins: [],
        membershipIds: [],
        history: []
      }
    };
    entries.push(entry);
  }
  return entries;
}

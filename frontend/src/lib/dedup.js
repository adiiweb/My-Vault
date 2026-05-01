function normalizeOrigin(value) {
  return String(value || '').trim().toLowerCase();
}

function getServiceFamily(entry, aliasFamilies) {
  const origins = (entry.linkedOrigins || []).map((item) => normalizeOrigin(item.origin || item.domain || item.rpId));
  for (const family of aliasFamilies) {
    const familyOrigins = [...(family.origins || []), ...(family.domains || [])].map(normalizeOrigin);
    if (origins.some((origin) => familyOrigins.includes(origin))) {
      return family.id;
    }
  }
  return entry.serviceFamilyId || normalizeOrigin(entry.serviceName).replace(/\s+/g, '-');
}

function findExistingEntry(entries, draft, aliasFamilies) {
  const draftOrigins = (draft.linkedOrigins || []).map((item) => normalizeOrigin(item.origin || item.domain || item.rpId));
  const draftIdentity = normalizeOrigin((draft.credentialIdentities || [])[0] || '');
  const draftFamily = getServiceFamily(draft, aliasFamilies);

  return entries.find((entry) => {
    const entryOrigins = (entry.linkedOrigins || []).map((item) => normalizeOrigin(item.origin || item.domain || item.rpId));
    const entryFamily = getServiceFamily(entry, aliasFamilies);
    const entryIdentity = normalizeOrigin((entry.credentialIdentities || [])[0] || '');
    
    // 1. Strict Match: Same Family and Same Identity (User)
    // This handles adding 2FA to an existing GitHub account perfectly.
    const sameFamilyAndUser = draftFamily && entryFamily === draftFamily && draftIdentity && entryIdentity === draftIdentity;
    
    // 2. Origin Match: Same specific URL/Domain and Same Identity
    const sameOriginAndUser = draftOrigins.some((origin) => entryOrigins.includes(origin)) && draftIdentity && entryIdentity === draftIdentity;
    
    // 3. Name Match: If no family, check service name and identity
    const sameNameAndUser = normalizeOrigin(entry.serviceName) === normalizeOrigin(draft.serviceName) && draftIdentity && entryIdentity === draftIdentity;

    return sameFamilyAndUser || sameOriginAndUser || sameNameAndUser;
  });
}

/**
 * Finds all exact duplicates in the vault for cleanup
 */
export function findDuplicates(entries) {
  const seen = new Map();
  const duplicates = [];

  entries.forEach(entry => {
    const username = normalizeOrigin((entry.credentialIdentities || [])[0] || '');
    const service = normalizeOrigin(entry.serviceName);
    // Create a fingerprint of the entry
    const fingerprint = `${service}|${username}`;
    
    if (seen.has(fingerprint)) {
      duplicates.push(entry);
    } else {
      seen.set(fingerprint, entry.id);
    }
  });

  return duplicates;
}

function buildLinkedOrigin(origin) {
  return {
    id: `origin-${Math.random().toString(36).slice(2, 10)}`,
    origin: origin.trim(),
    domain: origin.trim(),
    source: 'manual'
  };
}

export {
  buildLinkedOrigin,
  findExistingEntry,
  getServiceFamily
};

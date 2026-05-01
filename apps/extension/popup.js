'use strict';

const VAULT_ORIGIN = 'http://localhost:3000';
let vaultCache = [];

const el = {
  status: document.getElementById('status'),
  search: document.getElementById('searchInput'),
  results: document.getElementById('results'),
  openVault: document.getElementById('openVault')
};

function setStatus(msg, type = '') {
  el.status.textContent = msg;
  el.status.className = `status ${type}`;
}

el.openVault.addEventListener('click', () => {
  chrome.tabs.create({ url: VAULT_ORIGIN });
});

async function fetchVaultFromTab() {
  const tabs = await chrome.tabs.query({ url: `${VAULT_ORIGIN}/*` });
  if (tabs.length === 0) {
    setStatus('Web Vault is not open. Please open and unlock it first.', 'err');
    return null;
  }

  try {
    // We use scripting.executeScript or message passing. 
    // For now, let's try a simple message passing.
    // NOTE: This requires the web app to have a listener.
    const response = await chrome.tabs.sendMessage(tabs[0].id, { type: 'PC_GET_ENTRIES' });
    if (response && response.entries) {
      vaultCache = response.entries;
      return vaultCache;
    }
    throw new Error('Vault is locked or web app not responding.');
  } catch (err) {
    setStatus('Failed to get vault data. Is it unlocked?', 'err');
    console.error(err);
    return null;
  }
}

function renderResults(query = '') {
  el.results.innerHTML = '';
  const filtered = vaultCache.filter(e => {
    const searchStr = `${e.serviceName} ${e.credentialIdentities?.join(' ')}`.toLowerCase();
    return searchStr.includes(query.toLowerCase());
  });

  if (filtered.length === 0) {
    el.results.innerHTML = `<div class="empty">${query ? 'No matches found.' : 'Vault is empty or locked.'}</div>`;
    return;
  }

  filtered.forEach(entry => {
    const div = document.createElement('div');
    div.className = 'entry';
    div.innerHTML = `
      <div class="entry-info">
        <div class="entry-name">${entry.serviceName}</div>
        <div class="entry-meta">${entry.credentialIdentities?.[0] || 'No identity'}</div>
      </div>
      <div class="entry-actions">
        <button class="primary copy-pw" data-id="${entry.id}">Password</button>
        <button class="ghost copy-user" data-id="${entry.id}">User</button>
      </div>
    `;
    el.results.appendChild(div);
  });
}

el.search.addEventListener('input', (e) => {
  renderResults(e.target.value);
});

document.addEventListener('click', async (e) => {
  if (e.target.classList.contains('copy-pw') || e.target.classList.contains('copy-user')) {
    const id = e.target.dataset.id;
    const entry = vaultCache.find(v => v.id === id);
    if (!entry) return;

    const type = e.target.classList.contains('copy-pw') ? 'password' : 'username';
    let text = '';
    
    if (type === 'username') {
      text = entry.credentialIdentities?.[0] || '';
    } else {
      // Assuming decrypted entries have secretBlocks
      text = entry.secretBlocks?.passwords?.[0]?.value || '';
    }

    if (text) {
      await navigator.clipboard.writeText(text);
      const originalText = e.target.textContent;
      e.target.textContent = 'Copied!';
      setTimeout(() => e.target.textContent = originalText, 1500);
    }
  }
});

// Initial load
fetchVaultFromTab().then(data => {
  if (data) {
    setStatus('Vault connected.', 'ok');
    renderResults();
  }
});

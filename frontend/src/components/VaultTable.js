import React from 'react';

function VaultTable({ entries, onSelect, selectedId }) {
  if (!entries.length) {
    return (
      <div className="panel empty-state">
        <h3>No secure entries yet</h3>
        <p>Create your first service record and keep passwords, OTPs, passkeys, API keys, and notes together.</p>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="vault-table">
        {entries.map((entry) => (
          <button
            key={entry.id}
            className={`vault-row ${selectedId === entry.id ? 'selected' : ''}`}
            onClick={() => onSelect(entry)}
          >
            <div>
              <strong>{entry.serviceName}</strong>
              <span>{(entry.linkedOrigins || []).map((item) => item.origin || item.domain).join(', ') || 'No origin linked'}</span>
            </div>
            <div>
              <span>{entry.type}</span>
              <small>{(entry.credentialIdentities || []).join(', ') || 'No identity'}</small>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export default VaultTable;

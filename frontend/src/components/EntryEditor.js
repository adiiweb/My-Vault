import React, { useState } from 'react';
import FormField from './FormField';
import { createPasskeyCredential, isWebAuthnSupported } from '../lib/webauthn';
import { generatePassword } from '../lib/passGen';

function EntryEditor({
  draft,
  onChange,
  onSave,
  onCancel,
  saveLabel = 'Save Entry',
  webAuthnRpId = 'localhost'
}) {
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyMsg, setPasskeyMsg] = useState('');
  const [showValues, setShowValues] = useState({ password: false, totp: false, api: false });

  const update = (field, value) => onChange({ ...draft, [field]: value });
  const updateBlock = (field, value) => onChange({ ...draft, secretBlocks: { ...draft.secretBlocks, [field]: value } });
  
  const toggleVisibility = (field) => setShowValues(prev => ({ ...prev, [field]: !prev[field] }));

  const handleGeneratePassword = () => {
    const newPass = generatePassword(16);
    updateBlock('passwords', [{ id: 'password-primary', label: 'Primary Password', value: newPass }]);
  };

  return (
    <div className="panel stack-lg">
      <div className="section-head">
        <div>
          <h3>{draft.id ? 'Edit Secure Entry' : 'Create Secure Entry'}</h3>
          <p>Keep passwords, passkeys, OTPs, API keys, and notes inside one service record.</p>
        </div>
      </div>

      <div className="grid two-col">
        <FormField label="Service Name">
          <input value={draft.serviceName} onChange={(event) => update('serviceName', event.target.value)} />
        </FormField>
        <FormField label="Entry Type">
          <select value={draft.type} onChange={(event) => update('type', event.target.value)}>
            <option value="login">Login</option>
            <option value="service">Service</option>
            <option value="developer">Developer</option>
            <option value="secure-note">Secure Note</option>
          </select>
        </FormField>
      </div>

      <div className="grid two-col">
        <FormField label="Primary Identity" hint="Email or username used for matching and update-first autosave.">
          <input
            value={(draft.credentialIdentities || [''])[0]}
            onChange={(event) => update('credentialIdentities', [event.target.value])}
          />
        </FormField>
        <FormField label="Linked Origins" hint="Comma separated origins or service domains.">
          <input
            value={(draft.linkedOrigins || []).map((item) => item.origin || item.domain).join(', ')}
            onChange={(event) =>
              update(
                'linkedOrigins',
                event.target.value
                  .split(',')
                  .map((value) => value.trim())
                  .filter(Boolean)
                  .map((value) => ({ id: `origin-${value}`, origin: value, domain: value, source: 'manual' }))
              )
            }
          />
        </FormField>
      </div>

      <div className="grid two-col">
        <FormField label="Password">
          <div className="input-with-actions">
            <input
              type={showValues.password ? 'text' : 'password'}
              value={draft.secretBlocks.passwords[0]?.value || ''}
              onChange={(event) =>
                updateBlock('passwords', [{ id: 'password-primary', label: 'Primary Password', value: event.target.value }])
              }
            />
            <button type="button" className="ghost tiny" onClick={() => toggleVisibility('password')}>
              {showValues.password ? 'Hide' : 'Show'}
            </button>
            <button type="button" className="ghost tiny" onClick={handleGeneratePassword}>
              Gen
            </button>
          </div>
        </FormField>
        <FormField label="TOTP / OTP Seed">
          <div className="input-with-actions">
            <input
              type={showValues.totp ? 'text' : 'password'}
              value={draft.secretBlocks.totps[0]?.secret || ''}
              onChange={(event) =>
                updateBlock('totps', [{ id: 'totp-primary', label: 'Authenticator', secret: event.target.value }])
              }
            />
            <button type="button" className="ghost tiny" onClick={() => toggleVisibility('totp')}>
              {showValues.totp ? 'Hide' : 'Show'}
            </button>
          </div>
        </FormField>
      </div>

      <div className="grid two-col">
        <FormField label="API Key / Token">
          <div className="input-with-actions">
            <input
              type={showValues.api ? 'text' : 'password'}
              value={draft.secretBlocks.apiSecrets[0]?.secret || ''}
              onChange={(event) =>
                updateBlock('apiSecrets', [{ id: 'api-primary', label: 'Primary API Secret', secret: event.target.value }])
              }
            />
            <button type="button" className="ghost tiny" onClick={() => toggleVisibility('api')}>
              {showValues.api ? 'Hide' : 'Show'}
            </button>
          </div>
        </FormField>
        <FormField label="PIN / Secure Code">
          <input
            type="password"
            value={draft.secretBlocks.pins[0]?.value || ''}
            onChange={(event) =>
              updateBlock('pins', [{ id: 'pin-primary', label: 'Primary PIN', value: event.target.value }])
            }
          />
        </FormField>
      </div>

      <div className="grid two-col">
        <FormField label="Membership / Account ID">
          <input
            value={draft.secretBlocks.membershipIds[0]?.value || ''}
            onChange={(event) =>
              updateBlock('membershipIds', [{ id: 'mem-primary', label: 'Account ID', value: event.target.value }])
            }
          />
        </FormField>
        <FormField label="Expiry / Reminder Date">
          <input
            type="date"
            value={draft.expiryDate || ''}
            onChange={(event) => update('expiryDate', event.target.value)}
          />
        </FormField>
      </div>

      <div className="grid one-col">
        <FormField
          label="Passkey"
          hint="Browser mein naya passkey banao (rpId = current site)."
        >
          <div className="input-with-actions">
            <input
              value={draft.secretBlocks.passkeys[0]?.credentialId || ''}
              onChange={(event) =>
                updateBlock('passkeys', [
                  {
                    id: 'passkey-primary',
                    label: 'Primary Passkey',
                    credentialId: event.target.value,
                    rpId: draft.secretBlocks.passkeys[0]?.rpId || webAuthnRpId
                  }
                ])
              }
            />
            <button
              type="button"
              className="ghost tiny"
              disabled={passkeyBusy || !isWebAuthnSupported()}
              onClick={async () => {
                setPasskeyMsg('');
                setPasskeyBusy(true);
                try {
                  const meta = await createPasskeyCredential({
                    rpId: webAuthnRpId,
                    serviceName: draft.serviceName || 'PassChain entry'
                  });
                  onChange((prev) => ({
                    ...prev,
                    secretBlocks: {
                      ...prev.secretBlocks,
                      passkeys: [
                        {
                          id: 'passkey-primary',
                          label: 'Primary Passkey',
                          credentialId: meta.credentialId,
                          rpId: meta.rpId,
                          transports: meta.transports
                        }
                      ]
                    }
                  }));
                  setPasskeyMsg('Passkey saved.');
                } catch (err) {
                  setPasskeyMsg(err.message || 'Passkey failed.');
                } finally {
                  setPasskeyBusy(false);
                }
              }}
            >
              {passkeyBusy ? 'Creating…' : 'Create Passkey'}
            </button>
          </div>
          {passkeyMsg ? <span className="passkey-note">{passkeyMsg}</span> : null}
        </FormField>
      </div>

      <FormField label="Secure Note">
        <textarea
          rows="5"
          value={draft.secretBlocks.notes[0]?.content || ''}
          onChange={(event) => updateBlock('notes', [{ id: 'note-primary', label: 'Secure Note', content: event.target.value }])}
        />
      </FormField>

      <FormField label="Tags" hint="Comma separated tags for local search and filtering.">
        <input
          value={(draft.tags || []).join(', ')}
          onChange={(event) =>
            update(
              'tags',
              event.target.value
                .split(',')
                .map((value) => value.trim())
                .filter(Boolean)
            )
          }
        />
      </FormField>

      <div className="actions">
        <button className="primary" onClick={onSave}>
          {saveLabel}
        </button>
        <button className="ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export default EntryEditor;


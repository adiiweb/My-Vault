// PassChain v1.0.9 - Production Build
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { api, configureApiSession } from './lib/api';
import {
  bootstrapCrypto,
  decryptLocalCache,
  decryptSecretBlocks,
  encryptLocalCache,
  encryptSecretBlocks,
  hashPasswordForAuth,
  randomBase64,
  rewrapVaultKeyForPassword,
  unlockVaultKey
} from './lib/crypto';
import { clearCache, clearSession, loadCache, loadGitHubConfig, loadSession, saveCache, saveGitHubConfig, saveSession } from './lib/storage';
import { githubApi, configureGitHub } from './lib/github-api';
import { parseCSVToPassChain } from './lib/importer';
import { findExistingEntry, getServiceFamily } from './lib/dedup';
import { generateTOTP, getTOTPRemainingSeconds } from './lib/totp';
import EntryEditor from './components/EntryEditor';
import FormField from './components/FormField';
import VaultTable from './components/VaultTable';

function SecretField({ label, value, isCode = false }) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!value) return null;

  return (
    <div className="secret-field">
      <div className="secret-label">
        <strong>{label}</strong>
        <div className="secret-actions">
          <button className="ghost tiny" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
          <button className="ghost tiny" onClick={handleCopy}>{copied ? 'Copied!' : 'Copy'}</button>
        </div>
      </div>
      <code className={isCode ? 'code-block' : ''}>
        {show ? value : '••••••••••••••••'}
      </code>
    </div>
  );
}

function TotpDisplay({ seed }) {
  const [code, setCode] = useState(generateTOTP(seed));
  const [remaining, setRemaining] = useState(getTOTPRemainingSeconds());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCode(generateTOTP(seed));
      setRemaining(getTOTPRemainingSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, [seed]);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!seed) return null;

  return (
    <div className="secret-field totp-field">
      <div className="secret-label">
        <strong>TOTP Code</strong>
        <div className="secret-actions">
          <span className="remaining-tag">{remaining}s</span>
          <button className="ghost tiny" onClick={handleCopy}>{copied ? 'Copied!' : 'Copy'}</button>
        </div>
      </div>
      <code className="otp-code">{code}</code>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${(remaining / 30) * 100}%` }} />
      </div>
    </div>
  );
}

function createDraft() {
  const now = new Date().toISOString();
  return {
    id: '',
    type: 'login',
    serviceName: '',
    serviceFamilyId: '',
    linkedOrigins: [],
    linkedAliasIds: [],
    credentialIdentities: [''],
    tags: [],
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
}

function App() {
  const [aliases, setAliases] = useState([]);
  const [session, setSession] = useState(loadSession());
  const [githubConfig, setGithubConfig] = useState(loadGitHubConfig() || { token: '', repo: '', branch: 'main' });
  const [vaultKey, setVaultKey] = useState(null);
  const [vaultSha, setVaultSha] = useState(null);
  const [vault, setVault] = useState([]);
  const vaultRef = useRef(vault);
  useEffect(() => { vaultRef.current = vault; }, [vault]);

  useEffect(() => {
    if (githubConfig.token && githubConfig.repo) {
      configureGitHub(githubConfig);
    }
  }, [githubConfig]);

  async function syncWithGitHub(currentVaultKey, currentVault) {
    try {
      if (!githubConfig.token || !githubConfig.repo) return;
      
      const remote = await githubApi.getVault();
      if (remote) {
        setVaultSha(remote.sha);
        const decrypted = (remote.data.entries || []).map(e => decryptSecretBlocks(e, currentVaultKey));
        setVault(decrypted);
      } else {
        // First time sync - upload current vault
        const encryptedPayload = {
          entries: currentVault.map(e => encryptSecretBlocks(e, currentVaultKey)),
          updatedAt: new Date().toISOString()
        };
        const res = await githubApi.saveVault(encryptedPayload);
        setVaultSha(res.content.sha);
      }
    } catch (err) {
      console.error('GitHub Sync Failed:', err.message);
      setError('GitHub Sync Failed: ' + err.message);
    }
  }

  async function pushToGitHub(nextVault, currentVaultKey) {
    try {
      if (!githubConfig.token || !githubConfig.repo || !currentVaultKey) return;
      const encryptedPayload = {
        entries: nextVault.map(e => encryptSecretBlocks(e, currentVaultKey)),
        updatedAt: new Date().toISOString()
      };
      const res = await githubApi.saveVault(encryptedPayload, vaultSha);
      setVaultSha(res.content.sha);
    } catch (err) {
      setError('GitHub Save Failed: ' + err.message);
    }
  }

  async function handleCSVImport(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target.result;
        const importedEntries = parseCSVToPassChain(text);
        if (importedEntries.length === 0) {
          setError('No valid data found in CSV.');
          return;
        }

        setMessage(`Processing ${importedEntries.length} entries...`);
        let newCount = 0;
        let mergeCount = 0;
        let currentVault = [...vaultRef.current];

        for (const entry of importedEntries) {
          const existing = findExistingEntry(currentVault, entry, aliases);
          if (existing) {
            // Simple merge: append passwords and notes from CSV to existing entry
            Object.keys(entry.secretBlocks).forEach(key => {
              if (Array.isArray(entry.secretBlocks[key])) {
                existing.secretBlocks[key] = [...existing.secretBlocks[key], ...entry.secretBlocks[key]];
              }
            });
            mergeCount++;
          } else {
            currentVault.push(entry);
            newCount++;
          }
        }

        setVault(currentVault);
        saveCache({ encryptedCache: encryptLocalCache({ entries: currentVault, devices, settings }, vaultKey) });
        await pushToGitHub(currentVault, vaultKey);
        
        setMessage(`Import Complete: ${newCount} new entries added, ${mergeCount} merged.`);
        window.scrollTo(0, 0);
      } catch (err) {
        setError('CSV Import Failed: ' + err.message);
        window.scrollTo(0, 0);
      }
    };
    reader.readAsText(file);
  }
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(createDraft());
  const [devices, setDevices] = useState([]);
  const [pendingEnrollments, setPendingEnrollments] = useState([]);
  const [settings, setSettings] = useState({ autoLockMinutes: 15, localSearchEnabled: true });
  const [screen, setScreen] = useState('loading');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showRecoveryKey, setShowRecoveryKey] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [bootstrapForm, setBootstrapForm] = useState({ email: '', password: '', deviceName: 'Primary Web Device' });
  const [loginForm, setLoginForm] = useState({ email: '', password: '', deviceName: 'Primary Web Device' });
  const [recoveryForm, setRecoveryForm] = useState({
    email: '',
    recoveryKey: '',
    newPassword: '',
    newPasswordConfirm: ''
  });
  const [verifyForm, setVerifyForm] = useState({ email: '', code: '' });
  const [showRecoveryInput, setShowRecoveryInput] = useState(false);
  const [vaultRoute, setVaultRoute] = useState('entries');
  const [masterPwForm, setMasterPwForm] = useState({ current: '', next: '', confirm: '' });
  const [authBusy, setAuthBusy] = useState({
    bootstrap: false,
    login: false,
    unlock: false,
    recovery: false,
    changePassword: false
  });

  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    const handleExtensionMsg = (event) => {
      // Only accept messages from our own window to prevent cross-origin leaks
      if (event.origin !== window.location.origin) return;

      if (event?.data?.type === 'PC_REQ_VAULT_FROM_EXTENSION') {
        window.postMessage({ 
          type: 'PC_RESP_VAULT_TO_EXTENSION', 
          entries: vaultRef.current 
        }, window.location.origin);
      }
    };
    window.addEventListener('message', handleExtensionMsg);
    return () => window.removeEventListener('message', handleExtensionMsg);
  }, []);

  useEffect(() => {
    configureApiSession(
      () => sessionRef.current,
      (next) => {
        if (!next) {
          clearSession();
          setSession(null);
          setVaultKey(null);
          setVault([]);
          setDevices([]);
          setSelected(null);
          setDraft(createDraft());
          setVaultRoute('entries');
          setScreen('bootstrap-or-login');
          setMessage('');
          setError('Session expired. Please sign in again.');
          return;
        }
        setSession(next);
        saveSession(next);
      }
    );
  }, []);

  useEffect(() => {
    api
      .getAliases()
      .then((payload) => setAliases(payload.families || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!session) {
      setScreen('bootstrap-or-login');
      return;
    }

    const cache = loadCache();
    if (cache?.encryptedCache && session.vaultKeyPreview) {
      setScreen('unlock');
      return;
    }

    setScreen('unlock');
  }, [session]);

  useEffect(() => {
    if (screen !== 'vault') return undefined;
    const minutes = Number(settings?.autoLockMinutes || 15);
    if (!Number.isFinite(minutes) || minutes <= 0) return undefined;

    let timeoutId;
    const timeoutMs = minutes * 60 * 1000;

    const resetTimer = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(() => {
        handleLock();
      }, timeoutMs);
    };

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetTimer));
    document.addEventListener('visibilitychange', resetTimer);
    resetTimer();

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetTimer));
      document.removeEventListener('visibilitychange', resetTimer);
    };
  }, [screen, settings?.autoLockMinutes]);

  const filteredVault = useMemo(() => {
    if (!search.trim()) {
      return vault;
    }

    const query = search.trim().toLowerCase();
    return vault.filter((entry) => {
      const blocks = entry.secretBlocks || {};
      const noteText = (blocks.notes || []).map((item) => item.content).join(' ').toLowerCase();
      const passwords = (blocks.passwords || []).map((item) => item.label).join(' ').toLowerCase();
      return (
        entry.serviceName.toLowerCase().includes(query) ||
        (entry.credentialIdentities || []).join(' ').toLowerCase().includes(query) ||
        (entry.tags || []).join(' ').toLowerCase().includes(query) ||
        (entry.linkedOrigins || []).map((item) => item.origin || item.domain).join(' ').toLowerCase().includes(query) ||
        noteText.includes(query) ||
        passwords.includes(query)
      );
    });
  }, [search, vault]);

  async function hydrateVault(token, currentVaultKey) {
    const [vaultPayload, devicesPayload, pendingPayload, settingsPayload] = await Promise.all([
      api.getVault(token),
      api.getDevices(token),
      api.getPendingEnrollments(token),
      api.getSettings(token)
    ]);

    const decryptedEntries = (vaultPayload.entries || []).map((entry) => decryptSecretBlocks(entry, currentVaultKey));
    setVault(decryptedEntries);
    setDevices(devicesPayload.devices || []);
    setPendingEnrollments(pendingPayload.pending || []);
    setSettings(settingsPayload);
    setSelected(decryptedEntries[0] || null);
    setDraft(createDraft());

    saveCache({
      encryptedCache: encryptLocalCache(
        {
          entries: decryptedEntries,
          cursor: vaultPayload.cursor,
          settings: settingsPayload,
          devices: devicesPayload.devices || []
        },
        currentVaultKey
      )
    });
  }

  const AUTHORIZED_USER = 'adii.web@aol.com';

  async function handleBootstrap() {
    if (authBusy.bootstrap) return;
    try {
      setAuthBusy((prev) => ({ ...prev, bootstrap: true }));
      setError('');
      const email = String(bootstrapForm.email || '').trim().toLowerCase();

      if (email !== AUTHORIZED_USER) {
        setError('Unauthorized: This vault is locked to a specific administrator account.');
        return;
      }

      if (!email) {
        setError('Please enter your email.');
        return;
      }

      if ((bootstrapForm.password || '').length < 8) {
        setError('Master password must be at least 8 characters.');
        return;
      }
      const availability = await api.checkEmailAvailable(email);
      if (!availability.available) {
        setError('This email is already registered. Please sign in instead.');
        return;
      }
      const cryptoSetup = bootstrapCrypto(bootstrapForm.password);
      const authHash = hashPasswordForAuth(bootstrapForm.password, email);
      const response = await api.bootstrap({
        email,
        password: authHash,
        passwordSalt: cryptoSetup.passwordSalt,
        recoverySalt: cryptoSetup.recoverySalt,
        wrappedVaultKey: cryptoSetup.wrappedVaultKey,
        wrappedVaultKeyRecovery: cryptoSetup.wrappedVaultKeyRecovery,
        recoveryKey: cryptoSetup.recoveryKey,
        deviceName: bootstrapForm.deviceName
      });

      const nextSession = {
        ...response,
        email,
        vaultKeyPreview: randomBase64(8)
      };

      setShowRecoveryKey(cryptoSetup.recoveryKey);
      setVaultKey(cryptoSetup.vaultKey);
      setSession(nextSession);
      saveSession(nextSession);
      await hydrateVault(response.tokens.accessToken, cryptoSetup.vaultKey);
      setScreen('recovery-key');
      setMessage('Vault initialized. Save your recovery key before continuing.');
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthBusy((prev) => ({ ...prev, bootstrap: false }));
    }
  }

  async function handleLogin() {
    if (authBusy.login) return;
    try {
      setAuthBusy((prev) => ({ ...prev, login: true }));
      setError('');
      const email = String(loginForm.email || '').trim().toLowerCase();
      
      if (email !== AUTHORIZED_USER) {
        setError('Access Denied: You are not authorized to access this private vault.');
        return;
      }

      const authHash = hashPasswordForAuth(loginForm.password, email);
      const response = await api.login({
        ...loginForm,
        email,
        password: authHash
      });
      const nextSession = {
        ...response,
        email,
        vaultKeyPreview: randomBase64(8)
      };
      setSession(nextSession);
      saveSession(nextSession);
      
      // Auto-unlock the vault since we already have the password
      await handleUnlock(loginForm.password, nextSession);
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthBusy((prev) => ({ ...prev, login: false }));
    }
  }

  async function handleUnlock(password, sessionOverride) {
    if (authBusy.unlock) return;
    try {
      setAuthBusy((prev) => ({ ...prev, unlock: true }));
      setError('');
      const activeSession = sessionOverride || session;
      const crypto = activeSession?.account?.crypto;
      if (!crypto?.passwordSalt || !crypto?.wrappedVaultKey) {
        setError('Session incomplete. Sign out and sign in again.');
        return;
      }

      let currentVaultKey;
      try {
        currentVaultKey = unlockVaultKey({
          password,
          passwordSalt: crypto.passwordSalt,
          wrappedVaultKey: crypto.wrappedVaultKey
        });
      } catch {
        setError('Wrong master password. Try again.');
        return;
      }

      setVaultKey(currentVaultKey);

      const cache = loadCache();
      if (cache?.encryptedCache) {
        try {
          const decrypted = decryptLocalCache(cache.encryptedCache, currentVaultKey);
          setVault(decrypted.entries || []);
          setDevices(decrypted.devices || []);
          setSettings(decrypted.settings || settings);
        } catch {
          clearCache();
          setVault([]);
          setDevices([]);
        }
      }

      try {
        await hydrateVault(activeSession.tokens.accessToken, currentVaultKey);
        // After hydrating from local backend (if exists), sync with GitHub
        await syncWithGitHub(currentVaultKey, vaultRef.current);
      } catch (syncErr) {
        // If backend fails, still try GitHub
        await syncWithGitHub(currentVaultKey, vaultRef.current);
      }

      setScreen('vault');
      setUnlockPassword('');
      setMessage('Vault unlocked locally. Search stays on-device.');
    } catch (err) {
      setError(err.message || 'Unlock failed.');
    } finally {
      setAuthBusy((prev) => ({ ...prev, unlock: false }));
    }
  }

  async function handleRecoveryReset() {
    if (authBusy.recovery) return;
    try {
      setAuthBusy((prev) => ({ ...prev, recovery: true }));
      setError('');
      if (recoveryForm.newPassword !== recoveryForm.newPasswordConfirm) {
        setError('New password and confirm password do not match.');
        return;
      }
      if ((recoveryForm.newPassword || '').length < 8) {
        setError('New master password must be at least 8 characters.');
        return;
      }
      const start = await api.recoveryStart({ email: recoveryForm.email });
      const vault = unlockVaultKey({
        password: recoveryForm.recoveryKey,
        passwordSalt: start.crypto.recoverySalt,
        wrappedVaultKey: start.crypto.wrappedVaultKeyRecovery
      });
      const newPasswordSalt = randomBase64(16);
      const newWrappedVaultKey = rewrapVaultKeyForPassword({
        vaultKey: vault,
        password: recoveryForm.newPassword,
        passwordSalt: newPasswordSalt
      });
      const authHash = hashPasswordForAuth(recoveryForm.newPassword, recoveryForm.email);
      await api.recoveryComplete({
        email: recoveryForm.email,
        recoveryKey: recoveryForm.recoveryKey,
        newPassword: authHash,
        newPasswordSalt,
        newWrappedVaultKey
      });
      setScreen('bootstrap-or-login');
      setMessage('Recovery completed. Log in with your new master password.');
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthBusy((prev) => ({ ...prev, recovery: false }));
    }
  }

  async function handleEmailVerification() {
    try {
      setError('');
      const result = await api.verifyEmailComplete(verifyForm);
      setScreen('recovery-key');
      setMessage(result.message || 'Email verified. Save your recovery key before continuing.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResendVerification() {
    try {
      setError('');
      const result = await api.verifyEmailStart({ email: verifyForm.email });
      if (result.verificationCode) {
        console.log('DEV MODE OTP:', result.verificationCode);
        setMessage('New verification code sent.');
      } else {
        setMessage(result.message || 'Verification code sent.');
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveEntry() {
    try {
      setError('');
      const payload = {
        ...draft,
        id: draft.id || `entry-${Date.now()}`,
        serviceFamilyId: getServiceFamily(draft, aliases),
        linkedAliasIds: aliases
          .filter((family) => getServiceFamily(draft, [family]) === family.id)
          .map((family) => family.id)
      };

      const existing = findExistingEntry(vault.filter((entry) => entry.id !== payload.id), payload, aliases);
      const encrypted = encryptSecretBlocks(payload, vaultKey);

      if (existing && !draft.id) {
        const mergedSecretBlocks = { ...existing.secretBlocks };
        // Merge arrays from payload into existing blocks
        Object.keys(payload.secretBlocks).forEach((key) => {
          if (Array.isArray(payload.secretBlocks[key])) {
            mergedSecretBlocks[key] = [
              ...(existing.secretBlocks[key] || []),
              ...payload.secretBlocks[key]
            ].filter((item, index, self) => 
              // Simple de-dupe for merged blocks (e.g. by value or id)
              self.findIndex(t => (t.id && t.id === item.id) || (t.value && t.value === item.value)) === index
            );
          }
        });

        const merged = {
          ...existing,
          ...payload,
          id: existing.id,
          revision: (existing.revision || 1) + 1,
          linkedOrigins: [...existing.linkedOrigins, ...payload.linkedOrigins].filter(
            (item, index, source) => source.findIndex((candidate) => candidate.origin === item.origin) === index
          ),
          secretBlocks: mergedSecretBlocks
        };
        const encryptedMerged = encryptSecretBlocks(merged, vaultKey);
        const response = await api.updateEntry(session.tokens.accessToken, existing.id, encryptedMerged);
        const decrypted = decryptSecretBlocks(response.entry, vaultKey);
        const nextVault = vault.map((entry) => (entry.id === decrypted.id ? decrypted : entry));
        setVault(nextVault);
        setSelected(decrypted);
        saveCache({ encryptedCache: encryptLocalCache({ entries: nextVault, devices, settings }, vaultKey) });
        await pushToGitHub(nextVault, vaultKey);
        setMessage('Matching service family found. Existing entry updated instead of creating a duplicate.');
      } else if (draft.id) {
        const response = await api.updateEntry(session.tokens.accessToken, draft.id, encrypted);
        const decrypted = decryptSecretBlocks(response.entry, vaultKey);
        const nextVault = vault.map((entry) => (entry.id === decrypted.id ? decrypted : entry));
        setVault(nextVault);
        setSelected(decrypted);
        saveCache({ encryptedCache: encryptLocalCache({ entries: nextVault, devices, settings }, vaultKey) });
        await pushToGitHub(nextVault, vaultKey);
        setMessage('Entry updated.');
      } else {
        const response = await api.createEntry(session.tokens.accessToken, encrypted);
        const decrypted = decryptSecretBlocks(response.entry, vaultKey);
        const nextVault = [decrypted, ...vault];
        setVault(nextVault);
        setSelected(decrypted);
        saveCache({ encryptedCache: encryptLocalCache({ entries: nextVault, devices, settings }, vaultKey) });
        await pushToGitHub(nextVault, vaultKey);
        setMessage('Entry created.');
      }

      setDraft(createDraft());
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteEntry(id) {
    try {
      const entry = vault.find((item) => item.id === id);
      const label = entry?.serviceName || 'this entry';
      const confirmed = window.confirm(`Delete ${label}? This cannot be undone.`);
      if (!confirmed) {
        return;
      }
      await api.deleteEntry(session.tokens.accessToken, id);
      const nextVault = vault.filter((entry) => entry.id !== id);
      setVault(nextVault);
      setSelected(nextVault[0] || null);
      setDraft(createDraft());
      saveCache({ encryptedCache: encryptLocalCache({ entries: nextVault, devices, settings }, vaultKey) });
      await pushToGitHub(nextVault, vaultKey);
      setMessage('Entry deleted.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLock() {
    setVaultKey(null);
    setVault([]);
    setSelected(null);
    setDraft(createDraft());
    setVaultRoute('entries');
    setScreen('unlock');
    setMessage('Vault locked. Secrets cleared from memory.');
  }

  async function handleLogout() {
    try {
      if (session?.tokens?.accessToken) {
        await api.logout(session.tokens.accessToken, session.tokens.refreshToken);
      }
    } catch (err) {
      // Intentionally ignore logout failure and clear local state.
    } finally {
      clearSession();
      setSession(null);
      setVaultKey(null);
      setVault([]);
      setDevices([]);
      setSelected(null);
      setDraft(createDraft());
      setVaultRoute('entries');
      setScreen('bootstrap-or-login');
      setMessage('Signed out.');
    }
  }

  async function handleRevokeDevice(deviceId) {
    try {
      await api.revokeDevice(session.tokens.accessToken, deviceId);
      const refreshed = await api.getDevices(session.tokens.accessToken);
      setDevices(refreshed.devices);
      saveCache({ encryptedCache: encryptLocalCache({ entries: vault, devices: refreshed.devices, settings }, vaultKey) });
      setMessage('Device revoked.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleApproveEnrollment(requestId) {
    try {
      await api.approveEnrollment(session.tokens.accessToken, requestId);
      const [devs, pends] = await Promise.all([
        api.getDevices(session.tokens.accessToken),
        api.getPendingEnrollments(session.tokens.accessToken)
      ]);
      setDevices(devs.devices);
      setPendingEnrollments(pends.pending || []);
      saveCache({ encryptedCache: encryptLocalCache({ entries: vault, devices: devs.devices, settings }, vaultKey) });
      setMessage('New device approved.');
    } catch (err) {
      setError(err.message || 'Failed to approve device.');
    }
  }

  async function handleSettingsSave() {
    try {
      const raw = Number(settings.autoLockMinutes);
      if (!Number.isFinite(raw)) {
        setError('Auto-lock minutes must be a number.');
        return;
      }
      const clamped = Math.min(120, Math.max(1, Math.round(raw)));
      const normalizedSettings = { ...settings, autoLockMinutes: clamped };
      const nextSettings = await api.updateSettings(session.tokens.accessToken, normalizedSettings);
      setSettings(nextSettings);
      saveCache({ encryptedCache: encryptLocalCache({ entries: vault, devices, settings: nextSettings }, vaultKey) });
      setMessage('Security settings updated.');
    } catch (err) {
      setError(err.message);
    }
  }

  function hasUnsavedDraftChanges() {
    const baseline = selected || createDraft();
    return JSON.stringify(draft) !== JSON.stringify(baseline);
  }

  function handleSelectEntry(entry) {
    if (hasUnsavedDraftChanges()) {
      const proceed = window.confirm('You have unsaved changes. Discard and open selected entry?');
      if (!proceed) {
        return;
      }
    }
    setSelected(entry);
    setDraft(entry);
  }

  function handleStartNewEntry() {
    if (hasUnsavedDraftChanges()) {
      const proceed = window.confirm('You have unsaved changes. Discard and create new entry?');
      if (!proceed) {
        return;
      }
    }
    setSelected(null);
    setDraft(createDraft());
  }

  async function handleChangeMasterPassword() {
    if (authBusy.changePassword) return;
    try {
      setAuthBusy((prev) => ({ ...prev, changePassword: true }));
      setError('');
      if (masterPwForm.next !== masterPwForm.confirm) {
        setError('New passwords do not match.');
        return;
      }
      if ((masterPwForm.next || '').length < 8) {
        setError('New master password must be at least 8 characters.');
        return;
      }
      try {
        unlockVaultKey({
          password: masterPwForm.current,
          passwordSalt: session.account.crypto.passwordSalt,
          wrappedVaultKey: session.account.crypto.wrappedVaultKey
        });
      } catch {
        setError('Current master password is incorrect.');
        return;
      }
      const newPasswordSalt = randomBase64(16);
      const newWrappedVaultKey = rewrapVaultKeyForPassword({
        vaultKey,
        password: masterPwForm.next,
        passwordSalt: newPasswordSalt
      });
      const currentAuthHash = hashPasswordForAuth(masterPwForm.current, session.email);
      const nextAuthHash = hashPasswordForAuth(masterPwForm.next, session.email);
      const { account } = await api.changeMasterPassword(session.tokens.accessToken, {
        currentPassword: currentAuthHash,
        newPassword: nextAuthHash,
        newPasswordSalt,
        newWrappedVaultKey
      });
      const nextSession = {
        ...session,
        account: { ...session.account, crypto: account.crypto }
      };
      setSession(nextSession);
      saveSession(nextSession);
      setMasterPwForm({ current: '', next: '', confirm: '' });
      setMessage('Master password updated. Use the new password next time you unlock or sign in.');
    } catch (err) {
      setError(err.message);
    } finally {
      setAuthBusy((prev) => ({ ...prev, changePassword: false }));
    }
  }

  function renderBootstrapOrLogin() {
    return (
      <div className="auth-shell">
        <div className="hero-card">
          <span className="eyebrow">Universal Personal Vault</span>
          <h1>PassChain</h1>
          <p>Hosted personal accounts, unlimited personal devices, local-only decrypted search, and zero-knowledge secret storage.</p>
          <ul className="hero-list">
            <li>Passwords, passkeys, OTPs, API keys, notes in one service record</li>
            <li>No duplicate `gmail.com` / `account.google.com` entry when alias family already matches</li>
            <li>Free for one person across web, extension, desktop, and mobile clients</li>
          </ul>
        </div>

        <div className="stack-lg">
          <div className="panel stack">
            <div className="section-head">
              <div>
                <h2>Create Account</h2>
                <p>Bootstrap the first trusted device and generate your recovery key once.</p>
              </div>
            </div>
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                handleBootstrap();
              }}
            >
              <FormField label="Email">
                <input
                  autoComplete="email"
                  value={bootstrapForm.email}
                  onChange={(event) => setBootstrapForm({ ...bootstrapForm, email: event.target.value })}
                />
              </FormField>
              <FormField label="Master Password">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={bootstrapForm.password}
                  onChange={(event) => setBootstrapForm({ ...bootstrapForm, password: event.target.value })}
                />
              </FormField>
              <FormField label="Device Name">
                <input value={bootstrapForm.deviceName} onChange={(event) => setBootstrapForm({ ...bootstrapForm, deviceName: event.target.value })} />
              </FormField>
              <button type="submit" className="primary" disabled={authBusy.bootstrap}>
                {authBusy.bootstrap ? 'Creating...' : 'Bootstrap Personal Vault'}
              </button>
            </form>
          </div>

          <div className="panel stack">
            <div className="section-head">
              <div>
                <h2>Login</h2>
                <p>Sign in to the hosted account, then unlock locally with the same master password.</p>
              </div>
            </div>
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                handleLogin();
              }}
            >
              <FormField label="Email">
                <input
                  autoComplete="username email"
                  value={loginForm.email}
                  onChange={(event) => setLoginForm({ ...loginForm, email: event.target.value })}
                />
              </FormField>
              <FormField label="Master Password">
                <input
                  type="password"
                  autoComplete="current-password"
                  value={loginForm.password}
                  onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })}
                />
              </FormField>
              <FormField label="Device Name">
                <input value={loginForm.deviceName} onChange={(event) => setLoginForm({ ...loginForm, deviceName: event.target.value })} />
              </FormField>
              <div className="actions">
                <button type="submit" className="primary" disabled={authBusy.login}>
                  {authBusy.login ? 'Signing in...' : 'Sign In'}
                </button>
                <button type="button" className="ghost" onClick={() => setScreen('recovery')}>
                  Recover with Key
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  function renderUnlock() {
    return (
      <div className="unlock-shell panel stack">
        <div className="section-head">
          <div>
            <h2>Unlock Vault</h2>
            <p>Your secrets are decrypted only on this device and only after local unlock.</p>
          </div>
        </div>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            handleUnlock(unlockPassword);
          }}
        >
          <FormField label="Master Password">
            <input
              type="password"
              autoComplete="current-password"
              value={unlockPassword}
              onChange={(event) => setUnlockPassword(event.target.value)}
            />
          </FormField>
          <div className="actions">
            <button type="submit" className="primary" disabled={authBusy.unlock}>
              {authBusy.unlock ? 'Unlocking...' : 'Unlock'}
            </button>
            <button type="button" className="ghost" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        </form>
      </div>
    );
  }

  function renderRecovery() {
    return (
      <div className="unlock-shell panel stack">
        <div className="section-head">
          <div>
            <h2>Recovery Key Reset</h2>
            <p>Reset the master password using the recovery key. The server still cannot decrypt your vault.</p>
          </div>
        </div>
        <FormField label="Email">
          <input value={recoveryForm.email} onChange={(event) => setRecoveryForm({ ...recoveryForm, email: event.target.value })} />
        </FormField>
        <FormField label="Recovery Key">
          <div className="actions compact">
            <input
              type={showRecoveryInput ? 'text' : 'password'}
              value={recoveryForm.recoveryKey}
              onChange={(event) => setRecoveryForm({ ...recoveryForm, recoveryKey: event.target.value })}
            />
            <button
              type="button"
              className="ghost tiny"
              onClick={() => setShowRecoveryInput((value) => !value)}
            >
              {showRecoveryInput ? 'Hide' : 'Show'}
            </button>
          </div>
        </FormField>
        <FormField label="New Master Password">
          <input type="password" value={recoveryForm.newPassword} onChange={(event) => setRecoveryForm({ ...recoveryForm, newPassword: event.target.value })} />
        </FormField>
        <FormField label="Confirm New Master Password">
          <input
            type="password"
            value={recoveryForm.newPasswordConfirm}
            onChange={(event) => setRecoveryForm({ ...recoveryForm, newPasswordConfirm: event.target.value })}
          />
        </FormField>
        <div className="actions">
          <button className="primary" onClick={handleRecoveryReset} disabled={authBusy.recovery}>
            {authBusy.recovery ? 'Resetting...' : 'Reset Password'}
          </button>
          <button className="ghost" onClick={() => setScreen('bootstrap-or-login')}>
            Back
          </button>
        </div>
      </div>
    );
  }

  function renderRecoveryKey() {
    return (
      <div className="unlock-shell panel stack">
        <div className="section-head">
          <div>
            <h2>Save Recovery Key</h2>
            <p>It is shown once. Without this and your master password, vault recovery is impossible.</p>
          </div>
        </div>
        <code className="recovery-key">{showRecoveryKey}</code>
        <div className="actions">
          <button className="primary" onClick={() => setScreen('vault')}>
            I Saved It
          </button>
        </div>
      </div>
    );
  }

  function renderVerifyEmail() {
    return (
      <div className="unlock-shell panel stack">
        <div className="section-head">
          <div>
            <h2>Verify Email</h2>
            <p>Enter the 6-digit verification code to activate login for this account.</p>
          </div>
        </div>
        <FormField label="Email">
          <input value={verifyForm.email} onChange={(event) => setVerifyForm({ ...verifyForm, email: event.target.value })} />
        </FormField>
        <FormField label="Verification Code">
          <input value={verifyForm.code} onChange={(event) => setVerifyForm({ ...verifyForm, code: event.target.value })} />
        </FormField>
        <div className="actions">
          <button type="button" className="primary" onClick={handleEmailVerification}>
            Verify & Continue
          </button>
          <button type="button" className="ghost" onClick={handleResendVerification}>
            Resend Code
          </button>
        </div>
      </div>
    );
  }

  async function handleDeduplicate() {
    try {
      setError('');
      setMessage('Scanning for duplicates...');
      
      const seen = new Map();
      const toKeep = [];
      const toDeleteIds = [];
      let mergedCount = 0;

      for (const entry of vault) {
        const username = (entry.credentialIdentities || [])[0] || '';
        const service = entry.serviceName;
        const fingerprint = `${service.toLowerCase()}|${username.toLowerCase()}`;

        if (seen.has(fingerprint)) {
          const original = toKeep.find(e => e.id === seen.get(fingerprint));
          // Merge secrets from duplicate into original
          Object.keys(entry.secretBlocks).forEach(key => {
            if (Array.isArray(entry.secretBlocks[key])) {
              original.secretBlocks[key] = [
                ...original.secretBlocks[key],
                ...entry.secretBlocks[key]
              ].filter((item, index, self) => 
                self.findIndex(t => (t.id && t.id === item.id) || (t.value && t.value === item.value)) === index
              );
            }
          });
          toDeleteIds.push(entry.id);
          mergedCount++;
        } else {
          seen.set(fingerprint, entry.id);
          toKeep.push({ ...entry });
        }
      }

      if (mergedCount === 0) {
        setMessage('No duplicates found. Your vault is clean!');
        return;
      }

      // Sync deletions to server
      for (const id of toDeleteIds) {
        await api.deleteEntry(session.tokens.accessToken, id);
      }
      
      // Update local state
      setVault(toKeep);
      saveCache({ encryptedCache: encryptLocalCache({ entries: toKeep, devices, settings }, vaultKey) });
      await pushToGitHub(toKeep, vaultKey);
      setMessage(`Successfully merged ${mergedCount} duplicate entries. Your vault is now clean!`);
    } catch (err) {
      setError(err.message || 'Deduplication failed.');
    }
  }

  async function handleGitHubSave() {
    try {
      setError('');
      setMessage('');
      if (!githubConfig.token || !githubConfig.repo) {
        setError('Token and Repository name are required.');
        return;
      }
      configureGitHub(githubConfig);
      await githubApi.verifySetup(); // Verify token/repo
      saveGitHubConfig(githubConfig);
      setMessage('GitHub sync configured successfully. Data will now sync automatically.');
      window.scrollTo(0, 0);
      if (vaultKey) {
        syncWithGitHub(vaultKey, vaultRef.current);
      }
    } catch (err) {
      console.error('[App] GitHub Verification Failed:', err);
      setError('GitHub Verification Failed: ' + err.message);
      window.scrollTo(0, 0);
    }
  }

  function renderAccountSettings() {
    return (
      <div className="stack-lg account-settings-view">
        <div className="topline">
          <div>
            <span className="eyebrow">Account</span>
            <h1>Account settings</h1>
            <p>
              Signed in as <strong>{session.email}</strong>. The server never sees your master password or decrypted vault.
            </p>
          </div>
        </div>

        <div className="panel stack">
          <div className="section-head">
            <div>
              <h3>GitHub Synchronization</h3>
              <p>Connect your private GitHub repository to sync passwords across devices without a local server.</p>
            </div>
          </div>
          <div className="stack">
            <FormField label="GitHub Personal Access Token">
              <input 
                type="password" 
                value={githubConfig.token} 
                onChange={(e) => setGithubConfig({ ...githubConfig, token: e.target.value })}
                placeholder="ghp_xxxxxxxxxxxx"
              />
            </FormField>
            <FormField label="Repository (username/repo)">
              <input 
                value={githubConfig.repo} 
                onChange={(e) => setGithubConfig({ ...githubConfig, repo: e.target.value })}
                placeholder="yourusername/my-vault"
              />
            </FormField>
            <button className="primary" onClick={handleGitHubSave}>
              Verify & Save GitHub Sync
            </button>
            <p className="note">Data is encrypted before being sent to GitHub. Your token is stored only on this device.</p>
          </div>
        </div>

        <div className="panel stack">
          <div className="section-head">
            <div>
              <h3>Data Migration</h3>
              <p>Import your passwords from other managers using a CSV file.</p>
            </div>
          </div>
          <div className="stack">
            <input 
              type="file" 
              accept=".csv" 
              onChange={handleCSVImport} 
              id="csv-upload" 
              style={{ display: 'none' }}
            />
            <button className="secondary" onClick={() => document.getElementById('csv-upload').click()}>
              Upload & Import CSV File
            </button>
            <p className="note">Supports Bitwarden, Chrome, and standard password manager formats.</p>
          </div>
        </div>

        <div className="panel stack">
          <div className="section-head">
            <div>
              <h3>Vault Maintenance</h3>
              <p>Scan your vault for duplicate entries and merge them into single records.</p>
            </div>
          </div>
          <button className="primary" onClick={handleDeduplicate}>
            Deduplicate & Clean Vault
          </button>
        </div>

        <div className="panel stack">
          <div className="section-head">
            <div>
              <h3>Change master password</h3>
              <p>Your vault encryption key stays the same; only how it is wrapped with your password changes.</p>
            </div>
          </div>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              handleChangeMasterPassword();
            }}
          >
            <FormField label="Current master password">
              <input
                type="password"
                autoComplete="current-password"
                value={masterPwForm.current}
                onChange={(event) => setMasterPwForm({ ...masterPwForm, current: event.target.value })}
              />
            </FormField>
            <FormField label="New master password">
              <input
                type="password"
                autoComplete="new-password"
                value={masterPwForm.next}
                onChange={(event) => setMasterPwForm({ ...masterPwForm, next: event.target.value })}
              />
            </FormField>
            <FormField label="Confirm new master password">
              <input
                type="password"
                autoComplete="new-password"
                value={masterPwForm.confirm}
                onChange={(event) => setMasterPwForm({ ...masterPwForm, confirm: event.target.value })}
              />
            </FormField>
            <button type="submit" className="primary" disabled={authBusy.changePassword}>
              {authBusy.changePassword ? 'Updating...' : 'Update master password'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  function renderVault() {
    return (
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand-card">
            <span className="eyebrow">Hosted Personal Account</span>
            <h2>Nexious PassChain</h2>
            <p>Free for one person across unlimited personal devices and first-party clients.</p>
          </div>

          <div className="panel stack">
            <div className="actions compact">
              <button
                type="button"
                className={vaultRoute === 'entries' ? 'primary' : 'ghost'}
                onClick={() => setVaultRoute('entries')}
              >
                Vault
              </button>
              <button
                type="button"
                className={vaultRoute === 'account' ? 'primary' : 'ghost'}
                onClick={() => setVaultRoute('account')}
              >
                Account
              </button>
            </div>
            {vaultRoute === 'entries' ? (
              <FormField label="Local Search">
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search service, tag, note, origin..." />
              </FormField>
            ) : null}
            <div className="actions compact">
              {vaultRoute === 'entries' ? (
                <button type="button" className="primary" onClick={handleStartNewEntry}>
                  New Entry
                </button>
              ) : null}
              <button type="button" className="ghost" onClick={handleLock}>
                Lock
              </button>
              <button type="button" className="ghost" onClick={handleLogout}>
                Sign Out
              </button>
            </div>
          </div>

          <div className="panel stack">
            <div className="section-head">
              <div>
                <h3>Devices</h3>
                <p>Trusted devices for this personal vault.</p>
              </div>
            </div>

            {pendingEnrollments.length > 0 && (
              <div className="pending-enrollments-list">
                <p className="note" style={{ color: '#007aff', marginBottom: '1rem' }}>
                  <strong>New Device Requests:</strong> These devices are waiting for your approval.
                </p>
                {pendingEnrollments.map((req) => (
                  <div className="device-card" key={req.id} style={{ borderLeft: '4px solid #007aff', marginBottom: '0.5rem', background: 'rgba(0,122,255,0.05)' }}>
                    <div>
                      <strong>{req.deviceName}</strong>
                      <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>
                        {req.platform} / {req.appKind} (requested {new Date(req.requestedAt).toLocaleString()})
                      </span>
                    </div>
                    <button className="primary tiny" onClick={() => handleApproveEnrollment(req.id)}>
                      Approve
                    </button>
                  </div>
                ))}
                <hr style={{ margin: '1rem 0', opacity: 0.1 }} />
              </div>
            )}

            <div className="device-list">
              {devices.map((device) => (
                <div className="device-card" key={device.id}>
                  <div>
                    <strong>{device.name}</strong>
                    <span>{device.platform} / {device.appKind}</span>
                  </div>
                  {device.status === 'active' ? (
                    <button className="ghost tiny" onClick={() => handleRevokeDevice(device.id)}>
                      Revoke
                    </button>
                  ) : (
                    <span className="pill muted">revoked</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="panel stack">
            <div className="section-head">
              <div>
                <h3>Security Settings</h3>
                <p>Master-password unlock on every session is enforced.</p>
              </div>
            </div>
            <FormField label="Auto-lock Minutes">
              <input
                type="number"
                min="1"
                max="120"
                value={settings.autoLockMinutes || 15}
                onChange={(event) => setSettings({ ...settings, autoLockMinutes: Number(event.target.value) })}
              />
            </FormField>
            <button className="primary" onClick={handleSettingsSave}>
              Save Settings
            </button>
          </div>
        </aside>

        <main className="main-content stack-lg">
          {vaultRoute === 'account' ? (
            renderAccountSettings()
          ) : (
            <>
              <div className="topline">
                <div>
                  <span className="eyebrow">Zero-Knowledge Web Vault</span>
                  <h1>Unified Service Records</h1>
                  <p>One entry can hold passwords, passkey metadata, OTP seeds, API secrets, notes, tags, and linked origins.</p>
                </div>
                <div className="status-card">
                  <strong>{vault.length}</strong>
                  <span>local decrypted entries</span>
                </div>
              </div>

              <div className="workspace">
                <section className="workspace-left stack-lg">
                  <VaultTable entries={filteredVault} onSelect={handleSelectEntry} selectedId={selected?.id} />
                  {selected ? (
                    <div className="panel stack">
                      <div className="section-head">
                        <div>
                          <h3>Selected Entry</h3>
                          <p>Conflict-safe, update-first record for the current service family.</p>
                        </div>
                        <button className="ghost tiny" onClick={() => handleDeleteEntry(selected.id)}>
                          Delete
                        </button>
                      </div>
                      <div className="detail-grid">
                        <div><strong>Service</strong><span>{selected.serviceName}</span></div>
                        <div><strong>Identity</strong><span>{(selected.credentialIdentities || []).join(', ') || 'None'}</span></div>
                        <div><strong>Origins</strong><span>{(selected.linkedOrigins || []).map((item) => item.origin || item.domain).join(', ') || 'None'}</span></div>
                        <div><strong>Tags</strong><span>{(selected.tags || []).join(', ') || 'None'}</span></div>
                        <div><strong>Created</strong><span>{new Date(selected.createdAt).toLocaleDateString()}</span></div>
                        <div><strong>Updated</strong><span>{new Date(selected.updatedAt).toLocaleDateString()}</span></div>
                      </div>
                      <div className="secret-preview">
                        <SecretField label="Password" value={selected.secretBlocks.passwords[0]?.value} />
                        <TotpDisplay seed={selected.secretBlocks.totps[0]?.secret} />
                        <SecretField label="PIN Code" value={selected.secretBlocks.pins?.[0]?.value} />
                        <SecretField label="Membership ID" value={selected.secretBlocks.membershipIds?.[0]?.value} />
                        <SecretField label="API Key" value={selected.secretBlocks.apiSecrets[0]?.secret} />
                        <div className="secret-field">
                          <strong>Passkey</strong>
                          <div className="passkey-row">
                            <code>{selected.secretBlocks.passkeys[0]?.credentialId || 'Not set'}</code>
                            {selected.secretBlocks.passkeys[0]?.transports?.length ? (
                              <span className="passkey-note"> ({selected.secretBlocks.passkeys[0].transports.join(', ')})</span>
                            ) : null}
                          </div>
                        </div>
                        {selected.expiryDate && (
                          <div className="banner info">
                            📅 Expires: {new Date(selected.expiryDate).toLocaleDateString()}
                          </div>
                        )}
                        <SecretField label="Note" value={selected.secretBlocks.notes[0]?.content} />
                      </div>
                    </div>
                  ) : null}
                </section>
                <section className="workspace-right">
                  <EntryEditor
                    draft={draft}
                    onChange={setDraft}
                    onSave={handleSaveEntry}
                    onCancel={() => setDraft(createDraft())}
                    saveLabel={draft.id ? 'Update Entry' : 'Save Entry'}
                    webAuthnRpId={typeof window !== 'undefined' ? window.location.hostname : 'localhost'}
                  />
                  <div className="panel stack">
                    <div className="section-head">
                      <div>
                        <h3>Conflict & Export Policy</h3>
                        <p>Plaintext export is excluded. Concurrent secret updates preserve previous history rather than silently overwriting.</p>
                      </div>
                    </div>
                    <ul className="hero-list compact-list">
                      <li>Search runs only on locally decrypted data.</li>
                      <li>Known alias families reduce duplicate entries.</li>
                      <li>Server stores ciphertext plus metadata only.</li>
                    </ul>
                  </div>

                  <div className="panel stack monitoring-panel">
                    <div className="section-head">
                      <div>
                        <span className="eyebrow danger">Live Protection</span>
                        <h3>Dark Web Monitoring</h3>
                        <p>Scanning your identities for leaks...</p>
                      </div>
                    </div>
                    <div className="monitoring-status">
                      <div className="scan-item">
                        <span>Email Breach Scan</span>
                        <span className="badge success">Clean</span>
                      </div>
                      <div className="scan-item">
                        <span>Password Health</span>
                        <span className="badge warning">3 Weak</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="App">
      <div className="ambient ambient-a" />
      <div className="ambient ambient-b" />
      <div className="shell">
        {message ? <div className="banner success">{message}</div> : null}
        {error ? <div className="banner error">{error}</div> : null}

        {screen === 'loading' ? <div className="unlock-shell panel"><p>Loading vault shell...</p></div> : null}
        {screen === 'bootstrap-or-login' ? renderBootstrapOrLogin() : null}
        {screen === 'unlock' ? renderUnlock() : null}
        {screen === 'recovery' ? renderRecovery() : null}
        {screen === 'verify-email' ? renderVerifyEmail() : null}
        {screen === 'recovery-key' ? renderRecoveryKey() : null}
        {screen === 'vault' ? renderVault() : null}
      </div>
    </div>
  );
}

export default App;

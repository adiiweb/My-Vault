const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

/** Set from App so 401 can refresh access token using refresh token + account id. */
let sessionSync = {
  getSession: () => null,
  setSession: () => {}
};

export function configureApiSession(getSession, setSession) {
  sessionSync = { getSession, setSession };
}

async function request(path, options = {}) {
  const { token, ...rest } = options;
  const versionedPath = path.startsWith('/api/') ? path.replace('/api/', '/api/v1/') : path;

  const buildInit = (accessToken) => ({
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(rest.headers || {})
    }
  });

  let response = await fetch(`${API_URL}${versionedPath}`, buildInit(token));

  if (response.status === 401 && token) {
    const session = sessionSync.getSession?.();
    if (session?.tokens?.refreshToken && session?.account?.id) {
      const refRes = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: session.account.id,
          refreshToken: session.tokens.refreshToken
        })
      });
      const data = await refRes.json().catch(() => ({}));
      if (refRes.ok && data.accessToken) {
        const nextSession = {
          ...session,
          tokens: {
            ...session.tokens,
            accessToken: data.accessToken,
            ...(data.refreshToken ? { refreshToken: data.refreshToken } : {})
          }
        };
        sessionSync.setSession?.(nextSession);
        response = await fetch(`${API_URL}${path}`, buildInit(data.accessToken));
      } else {
        sessionSync.setSession?.(null);
      }
    } else {
      sessionSync.setSession?.(null);
    }
  }

  const responseData = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(responseData.error || 'Request failed.');
  }
  return responseData;
}

const api = {
  checkEmailAvailable: async (email) => {
    try {
      return await request(`/api/account/available?email=${encodeURIComponent(email)}`);
    } catch (error) {
      // Backward compatibility: older backend may not have this route yet.
      if (String(error.message || '').includes('Route not found')) {
        return { available: true };
      }
      throw error;
    }
  },
  bootstrap: (body) => request('/api/account/bootstrap', { method: 'POST', body: JSON.stringify(body) }),
  verifyEmailStart: (body) =>
    request('/api/account/verify/start', { method: 'POST', body: JSON.stringify(body) }),
  verifyEmailComplete: (body) =>
    request('/api/account/verify/complete', { method: 'POST', body: JSON.stringify(body) }),
  changeMasterPassword: (token, body) =>
    request('/api/account/change-master-password', { method: 'POST', token, body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: (token, refreshToken) => request('/api/auth/logout', { method: 'POST', token, body: JSON.stringify({ refreshToken }) }),
  me: (token) => request('/api/auth/me', { token }),
  getVault: (token) => request('/api/vault', { token }),
  createEntry: (token, body) => request('/api/vault/entries', { method: 'POST', token, body: JSON.stringify(body) }),
  updateEntry: (token, id, body) => request(`/api/vault/entries/${id}`, { method: 'PUT', token, body: JSON.stringify(body) }),
  deleteEntry: (token, id) => request(`/api/vault/entries/${id}`, { method: 'DELETE', token }),
  getDevices: (token) => request('/api/devices', { token }),
  getPendingEnrollments: (token) => request('/api/devices/enroll/pending', { token }),
  approveEnrollment: (token, enrollmentId) =>
    request('/api/devices/enroll/approve', { method: 'POST', token, body: JSON.stringify({ enrollmentId }) }),
  revokeDevice: (token, deviceId) =>
    request('/api/devices/revoke', { method: 'POST', token, body: JSON.stringify({ deviceId }) }),
  recoveryStart: (body) => request('/api/recovery/start', { method: 'POST', body: JSON.stringify(body) }),
  recoveryComplete: (body) => request('/api/recovery/complete', { method: 'POST', body: JSON.stringify(body) }),
  getAliases: () => request('/api/aliases/delta'),
  getSettings: (token) => request('/api/settings', { token }),
  updateSettings: (token, body) => request('/api/settings', { method: 'PUT', token, body: JSON.stringify(body) }),
  syncRead: (token, cursor) => request(`/api/vault/sync?cursor=${cursor || 0}`, { token })
};

export { api, API_URL };

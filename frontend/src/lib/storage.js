const SESSION_KEY = 'nexious-session';
const CACHE_KEY = 'nexious-cache';

function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function loadSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function clearCache() {
  localStorage.removeItem(CACHE_KEY);
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(CACHE_KEY);
}

function saveCache(cache) {
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
}

function loadCache() {
  const raw = localStorage.getItem(CACHE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    localStorage.removeItem(CACHE_KEY);
    return null;
  }
}

function saveGitHubConfig(config) {
  localStorage.setItem('PC_GITHUB_CONFIG', JSON.stringify(config));
}

function loadGitHubConfig() {
  const raw = localStorage.getItem('PC_GITHUB_CONFIG');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export {
  clearCache,
  clearSession,
  loadCache,
  loadGitHubConfig,
  loadSession,
  saveCache,
  saveGitHubConfig,
  saveSession
};

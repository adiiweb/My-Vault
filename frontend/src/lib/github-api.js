
/**
 * GitHub API Client for Nexious PassChain
 * This replaces the local backend with direct GitHub repository synchronization.
 */

let githubConfig = {
  token: '',
  repo: '', // format: "username/repo"
  branch: 'main',
  path: 'vault-data.json'
};

export function configureGitHub(config) {
  githubConfig = { ...githubConfig, ...config };
}

async function githubRequest(path, options = {}) {
  const url = `https://api.github.com${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `token ${githubConfig.token}`,
      'Accept': 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  if (response.status === 401) {
    throw new Error('GitHub Token is invalid or expired.');
  }

  if (response.status === 404 && options.method === 'GET') {
    return null; // File doesn't exist yet
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // If the repo is empty (no commits yet), GitHub returns 404 or 409 with this message.
    if (data.message === 'This repository is empty.') {
      return null;
    }
    throw new Error(data.message || 'GitHub API error.');
  }
  return data;
}

export const githubApi = {
  /**
   * Fetches the encrypted vault from GitHub
   */
  async getVault() {
    if (!githubConfig.token || !githubConfig.repo) return null;
    
    const fileData = await githubRequest(`/repos/${githubConfig.repo}/contents/${githubConfig.path}?ref=${githubConfig.branch}`);
    if (!fileData) return null;

    const content = atob(fileData.content.replace(/\n/g, ''));
    return {
      data: JSON.parse(content),
      sha: fileData.sha
    };
  },

  /**
   * Saves the encrypted vault to GitHub
   */
  async saveVault(encryptedPayload, sha) {
    if (!githubConfig.token || !githubConfig.repo) {
      throw new Error('GitHub not configured.');
    }

    const content = btoa(JSON.stringify(encryptedPayload));
    const body = {
      message: `Vault Sync: ${new Date().toISOString()}`,
      content: content,
      branch: githubConfig.branch,
      sha: sha // Required for updating existing file
    };

    return await githubRequest(`/repos/${githubConfig.repo}/contents/${githubConfig.path}`, {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  },

  /**
   * Verifies if the token and repo are valid
   */
  async verifySetup() {
    return await githubRequest(`/repos/${githubConfig.repo}`);
  }
};

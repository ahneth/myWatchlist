import { STORAGE_KEYS, detectGitHubPagesRepo } from './config.js';
import { toBase64Utf8, fromBase64Utf8, sleep } from './utils.js';

const API_BASE = 'https://api.github.com';

export function getGitHubSettings() {
    const detected = detectGitHubPagesRepo();
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.GITHUB_SETTINGS);
        if (!raw) return { ...detected, token: '' };
        const parsed = JSON.parse(raw);
        return {
            owner: (parsed.owner || detected.owner || '').trim(),
            repo: (parsed.repo || detected.repo || '').trim(),
            branch: (parsed.branch || detected.branch || 'main').trim(),
            token: (parsed.token || '').trim()
        };
    } catch {
        return { ...detected, token: '' };
    }
}

export function saveGitHubSettings(settings) {
    const clean = {
        owner: (settings.owner || '').trim(),
        repo: (settings.repo || '').trim(),
        branch: (settings.branch || 'main').trim(),
        token: (settings.token || '').trim()
    };
    localStorage.setItem(STORAGE_KEYS.GITHUB_SETTINGS, JSON.stringify(clean));
    return clean;
}

export function clearGitHubToken() {
    const current = getGitHubSettings();
    current.token = '';
    saveGitHubSettings(current);
    return current;
}

export function isGitHubConfigured() {
    const { owner, repo, token } = getGitHubSettings();
    return Boolean(owner && repo && token);
}

async function apiRequest(path, options = {}) {
    const { token } = getGitHubSettings();
    if (!token) {
        throw new Error('GitHub token is not configured. Open the GitHub Sync tab first.');
    }

    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'X-GitHub-Api-Version': '2022-11-28',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...(options.headers || {})
        }
    });

    if (res.status === 204) return null;

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg = data.message || `GitHub API error (${res.status})`;
        throw new Error(msg);
    }
    return data;
}

export async function testGitHubConnection() {
    const { owner, repo } = getGitHubSettings();
    if (!owner || !repo) {
        throw new Error('Please fill in both GitHub Owner and Repository Name.');
    }
    const repoInfo = await apiRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
    return {
        fullName: repoInfo.full_name,
        defaultBranch: repoInfo.default_branch,
        private: repoInfo.private
    };
}

export async function fetchRepoJsonFile(filePath) {
    const { owner, repo, branch } = getGitHubSettings();
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const data = await apiRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`
    );
    const decoded = fromBase64Utf8(data.content);
    return {
        sha: data.sha,
        json: JSON.parse(decoded)
    };
}

export async function commitRepoJsonFile(filePath, jsonData, commitMessage) {
    const { owner, repo, branch } = getGitHubSettings();
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');

    let existingSha = undefined;
    try {
        const existing = await apiRequest(
            `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`
        );
        existingSha = existing.sha;
    } catch {
        // File does not exist yet; create it cleanly
    }

    const content = toBase64Utf8(`${JSON.stringify(jsonData, null, 2)}\n`);
    return apiRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
        {
            method: 'PUT',
            body: JSON.stringify({
                message: commitMessage,
                content,
                branch,
                ...(existingSha ? { sha: existingSha } : {})
            })
        }
    );
}

export async function triggerWorkflowDispatch(workflowFile, inputs = {}) {
    const { owner, repo, branch } = getGitHubSettings();
    await apiRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflowFile)}/dispatches`,
        {
            method: 'POST',
            body: JSON.stringify({
                ref: branch,
                inputs
            })
        }
    );
}

export async function getLatestWorkflowRun(workflowFile) {
    const { owner, repo } = getGitHubSettings();
    const res = await apiRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflowFile)}/runs?per_page=1`
    );
    return (res.workflow_runs && res.workflow_runs[0]) || null;
}

/**
 * Poll a workflow run until completion (up to ~3 minutes).
 */
export async function waitForWorkflowCompletion(workflowFile, startedAfterIso, onStatus) {
    const maxAttempts = 36; // 36 * 5s = 180s
    const startTs = new Date(startedAfterIso).getTime() - 10000;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        await sleep(5000);
        const run = await getLatestWorkflowRun(workflowFile);
        if (!run) continue;

        const runCreated = new Date(run.created_at).getTime();
        if (runCreated < startTs) {
            if (onStatus) onStatus('Queued on GitHub Actions...');
            continue;
        }

        if (run.status === 'completed') {
            return run;
        }

        if (onStatus) {
            const label = run.status === 'in_progress' ? 'Running headless browser scan...' : `Status: ${run.status}...`;
            onStatus(label, run.html_url);
        }
    }

    throw new Error('Timed out waiting for GitHub Actions run. Check the Actions tab and click Reload Latest Scan.');
}

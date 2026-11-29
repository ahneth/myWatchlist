import {
    clearGitHubToken,
    getGitHubSettings,
    isGitHubConfigured,
    saveGitHubSettings,
    testGitHubConnection
} from './githubApi.js';
import { showToast } from './utils.js';

export function updateSyncStatusPill() {
    const pill = document.getElementById('sync-status-pill');
    const text = document.getElementById('sync-status-text');
    if (!pill || !text) return;

    const configured = isGitHubConfigured();
    pill.classList.toggle('status-connected', configured);
    pill.classList.toggle('status-local', !configured);
    text.textContent = configured ? 'GitHub Synced' : 'Local Mode';
}

function hydrateSettingsForm() {
    const s = getGitHubSettings();
    document.getElementById('gh-owner').value = s.owner;
    document.getElementById('gh-repo').value = s.repo;
    document.getElementById('gh-branch').value = s.branch || 'main';
    document.getElementById('gh-token').value = s.token;
    updateSyncStatusPill();
}

function showTestResult(message, type) {
    const el = document.getElementById('settings-test-result');
    el.className = `alert-banner alert-${type}`;
    el.textContent = message;
    el.classList.remove('hidden');
}

export function initSettingsModule({ onSettingsUpdated }) {
    hydrateSettingsForm();

    const tokenInput = document.getElementById('gh-token');
    const toggleBtn = document.getElementById('btn-toggle-token');

    toggleBtn.addEventListener('click', () => {
        const isHidden = tokenInput.type === 'password';
        tokenInput.type = isHidden ? 'text' : 'password';
        toggleBtn.textContent = isHidden ? 'Hide' : 'Show';
    });

    document.getElementById('settings-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveGitHubSettings({
            owner: document.getElementById('gh-owner').value,
            repo: document.getElementById('gh-repo').value,
            branch: document.getElementById('gh-branch').value,
            token: document.getElementById('gh-token').value
        });
        updateSyncStatusPill();
        showTestResult('Settings saved to this browser.', 'success');
        showToast('GitHub Sync settings saved.', 'success');
        if (onSettingsUpdated) onSettingsUpdated();
    });

    document.getElementById('btn-test-github').addEventListener('click', async () => {
        saveGitHubSettings({
            owner: document.getElementById('gh-owner').value,
            repo: document.getElementById('gh-repo').value,
            branch: document.getElementById('gh-branch').value,
            token: document.getElementById('gh-token').value
        });
        updateSyncStatusPill();

        const btn = document.getElementById('btn-test-github');
        btn.disabled = true;
        btn.textContent = 'Testing...';

        try {
            const info = await testGitHubConnection();
            showTestResult(
                `Connected to ${info.fullName} (default branch: ${info.defaultBranch}). Ready to save stores.json and trigger workflows.`,
                'success'
            );
            showToast('GitHub connection verified!', 'success');
        } catch (err) {
            showTestResult(`Connection failed: ${err.message}`, 'danger');
            showToast('GitHub connection failed.', 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Test Connection';
        }
    });

    document.getElementById('btn-clear-github').addEventListener('click', () => {
        clearGitHubToken();
        hydrateSettingsForm();
        showTestResult('Saved token cleared from this browser.', 'info');
        showToast('GitHub token cleared.', 'info');
    });
}

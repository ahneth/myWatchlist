import { DATA_FILES, WORKFLOW_FILES } from './config.js';
import {
    fetchRepoJsonFile,
    isGitHubConfigured,
    triggerWorkflowDispatch,
    waitForWorkflowCompletion
} from './githubApi.js';
import { copyToClipboard, escapeHtml, formatCaptureTime, showToast } from './utils.js';

let inspectorPayload = { url: '', scannedAt: null, data: [] };
let callbacks = {
    onUseSelector: () => {},
    onOpenSettings: () => {}
};

export function populateInspectorPresets(stores) {
    const select = document.getElementById('inspector-preset-select');
    if (!select) return;
    select.innerHTML = '<option value="">Choose a store...</option>';
    stores.forEach((store) => {
        const opt = document.createElement('option');
        opt.value = store.url;
        opt.textContent = `${store.name} (${store.category})`;
        select.appendChild(opt);
    });
}

export function setInspectorUrl(url) {
    const input = document.getElementById('inspector-url-input');
    if (input && url) {
        input.value = url;
        input.focus();
    }
}

function setStatusBanner(message, type = 'info', linkUrl = '') {
    const banner = document.getElementById('inspector-status-banner');
    const textEl = document.getElementById('inspector-status-text');
    if (!banner || !textEl) return;

    banner.className = `alert-banner alert-${type}`;
    banner.classList.remove('hidden');

    if (linkUrl) {
        textEl.innerHTML = `${escapeHtml(message)} <a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">View GitHub Action &rarr;</a>`;
    } else {
        textEl.textContent = message;
    }
}

export function renderInspectorResults() {
    const metaEl = document.getElementById('inspector-meta');
    const container = document.getElementById('inspector-results');
    const query = (document.getElementById('inspector-search').value || '').toLowerCase().trim();

    const items = Array.isArray(inspectorPayload.data) ? inspectorPayload.data : [];

    if (!inspectorPayload.url && items.length === 0) {
        metaEl.textContent = 'No scan results found yet. Enter a URL above and click "Scan on GitHub".';
        container.innerHTML = '<div class="empty-state">Run a scan to inspect CSS selectors on any Gunpla store or bookstore page.</div>';
        return;
    }

    const scannedTime = inspectorPayload.scannedAt ? ` • Scanned ${formatCaptureTime(inspectorPayload.scannedAt)}` : '';
    metaEl.innerHTML = `Scanned: <code>${escapeHtml(inspectorPayload.url)}</code>${escapeHtml(scannedTime)} (${items.length} tags)`;

    const filtered = items.filter((item) => {
        if (!query) return true;
        return (item.text || '').toLowerCase().includes(query) ||
            (item.tag || '').toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
        container.innerHTML = '<div class="empty-state">No discovered selectors match your filter.</div>';
        return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'inspector-card';

        const countBadge = item.count ? `<span class="match-count">${item.count} match${item.count === 1 ? '' : 'es'}</span>` : '';

        card.innerHTML = `
            <div class="inspector-sample-text">"${escapeHtml(item.text)}"</div>
            <div class="inspector-selector-row">
                <span class="selector-pill">${escapeHtml(item.tag)}</span>
                ${countBadge}
            </div>
            <div class="inspector-card-actions">
                <button class="btn btn-secondary btn-sm" data-action="copy" data-selector="${escapeHtml(item.tag)}" type="button">Copy</button>
                <button class="btn btn-primary btn-sm" data-action="use" data-selector="${escapeHtml(item.tag)}" type="button">Use in Store Form</button>
            </div>
        `;
        fragment.appendChild(card);
    });

    container.innerHTML = '';
    container.appendChild(fragment);
}

export async function loadInspectorData(preferApi = false) {
    if (preferApi && isGitHubConfigured()) {
        try {
            const { json } = await fetchRepoJsonFile(DATA_FILES.INSPECTOR);
            inspectorPayload = json || { url: '', scannedAt: null, data: [] };
            renderInspectorResults();
            return;
        } catch {
            // Fall through to static fetch
        }
    }

    try {
        const res = await fetch(`${DATA_FILES.INSPECTOR}?t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        inspectorPayload = await res.json();
    } catch {
        inspectorPayload = { url: '', scannedAt: null, data: [] };
    }
    renderInspectorResults();
}

async function handleRunInspector(event) {
    event.preventDefault();
    const url = document.getElementById('inspector-url-input').value.trim();
    if (!url) return;

    if (!isGitHubConfigured()) {
        setStatusBanner('Please save your GitHub token in the GitHub Sync tab before triggering live scans.', 'warning');
        callbacks.onOpenSettings();
        return;
    }

    const btn = document.getElementById('btn-trigger-inspect');
    btn.disabled = true;
    btn.textContent = 'Scanning...';

    try {
        const startedAt = new Date().toISOString();
        setStatusBanner('Dispatching inspect.yml workflow on GitHub Actions...', 'info');
        await triggerWorkflowDispatch(WORKFLOW_FILES.INSPECT, { url });

        const run = await waitForWorkflowCompletion(
            WORKFLOW_FILES.INSPECT,
            startedAt,
            (msg, runUrl) => setStatusBanner(msg, 'info', runUrl)
        );

        if (run.conclusion === 'success') {
            setStatusBanner('Scan completed! Loading discovered selectors directly from GitHub...', 'success', run.html_url);
            await loadInspectorData(true);
            showToast('Tag Inspector scan finished!', 'success');
        } else {
            setStatusBanner(`Scan finished with status: ${run.conclusion}.`, 'danger', run.html_url);
        }
    } catch (err) {
        setStatusBanner(`Inspector error: ${err.message}`, 'danger');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Scan on GitHub';
    }
}

async function handleResultAction(event) {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const selector = btn.dataset.selector || '';

    if (action === 'copy') {
        try {
            await copyToClipboard(selector);
            showToast(`Copied selector: ${selector}`, 'success');
        } catch {
            showToast('Could not copy to clipboard.', 'error');
        }
        return;
    }

    if (action === 'use') {
        callbacks.onUseSelector({
            url: inspectorPayload.url || document.getElementById('inspector-url-input').value.trim(),
            selector
        });
    }
}

export function initInspectorModule(opts) {
    callbacks = { ...callbacks, ...opts };

    document.getElementById('inspector-form').addEventListener('submit', handleRunInspector);
    document.getElementById('inspector-search').addEventListener('input', renderInspectorResults);
    document.getElementById('inspector-results').addEventListener('click', handleResultAction);
    document.getElementById('btn-reload-inspector').addEventListener('click', async () => {
        await loadInspectorData(isGitHubConfigured());
        showToast('Reloaded latest inspector results.', 'success');
    });
    document.getElementById('inspector-preset-select').addEventListener('change', (e) => {
        if (e.target.value) {
            document.getElementById('inspector-url-input').value = e.target.value;
        }
    });
}

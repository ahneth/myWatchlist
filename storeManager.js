import { DATA_FILES, DEFAULT_STORES, STORAGE_KEYS } from './config.js';
import { commitRepoJsonFile, fetchRepoJsonFile, isGitHubConfigured } from './githubApi.js';
import { downloadJson, escapeHtml, showToast, slugifyId } from './utils.js';

let stores = [];
let isDirty = false;
let callbacks = {
    onStoresChanged: () => {},
    onInspectUrl: () => {},
    onOpenSettings: () => {}
};

export function getStores() {
    return stores;
}

function setDirty(dirty) {
    isDirty = dirty;
    const banner = document.getElementById('stores-dirty-banner');
    if (banner) {
        banner.classList.toggle('hidden', !dirty);
    }
    if (dirty) {
        localStorage.setItem(STORAGE_KEYS.LOCAL_STORES_DRAFT, JSON.stringify(stores));
    } else {
        localStorage.removeItem(STORAGE_KEYS.LOCAL_STORES_DRAFT);
    }
}

function resetStoreForm() {
    document.getElementById('store-form').reset();
    document.getElementById('store-edit-index').value = '-1';
    document.getElementById('store-enabled').checked = true;
    document.getElementById('store-form-title').textContent = 'Add Target Website';
    document.getElementById('btn-submit-store').textContent = 'Add Store';
    document.getElementById('btn-reset-store-form').classList.add('hidden');
}

export function prefillStoreForm({ url = '', selector = '' }) {
    if (url) document.getElementById('store-url').value = url;
    if (selector) document.getElementById('store-selector').value = selector;
    document.getElementById('store-name').focus();
}

function renderStoresList() {
    const container = document.getElementById('stores-list');
    const summaryBadge = document.getElementById('stores-summary-badge');
    const navCount = document.getElementById('nav-stores-count');

    const activeCount = stores.filter((s) => s.enabled !== false).length;
    summaryBadge.textContent = `${activeCount} active / ${stores.length} total`;
    navCount.textContent = String(stores.length);

    if (stores.length === 0) {
        container.innerHTML = '<div class="empty-state">No target websites configured yet. Add one on the left.</div>';
        return;
    }

    container.innerHTML = '';
    stores.forEach((store, index) => {
        const row = document.createElement('div');
        row.className = `store-row${store.category === 'modelkit' ? ' row-modelkit' : ''}${store.enabled === false ? ' is-paused' : ''}`;

        const badgeClass = store.category === 'modelkit' ? 'badge-modelkit' : 'badge-bookstore';
        const catLabel = store.category === 'modelkit' ? 'Model Kit' : 'Bookstore';

        row.innerHTML = `
            <div class="store-row-top">
                <div class="store-row-title">
                    <span>${escapeHtml(store.name)}</span>
                    <span class="store-badge ${badgeClass}">${catLabel}</span>
                    ${store.enabled === false ? '<span class="store-badge badge-paused">Paused</span>' : ''}
                </div>
                <div class="store-row-actions">
                    <button class="btn btn-ghost btn-sm" data-action="toggle" data-index="${index}" type="button">
                        ${store.enabled === false ? 'Enable' : 'Pause'}
                    </button>
                    <button class="btn btn-ghost btn-sm" data-action="inspect" data-index="${index}" type="button">
                        Inspect
                    </button>
                    <button class="btn btn-secondary btn-sm" data-action="edit" data-index="${index}" type="button">
                        Edit
                    </button>
                    <button class="btn btn-danger-ghost btn-sm" data-action="delete" data-index="${index}" type="button">
                        Delete
                    </button>
                </div>
            </div>
            <div class="store-row-meta">
                <div><strong>Selector:</strong> <code>${escapeHtml(store.selector)}</code></div>
                <div><strong>URL:</strong> <a href="${escapeHtml(store.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(store.url)}</a></div>
            </div>
        `;
        container.appendChild(row);
    });
}

function handleStoreListAction(event) {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const index = Number(btn.dataset.index);
    const store = stores[index];
    if (!store) return;

    if (action === 'toggle') {
        store.enabled = store.enabled === false;
        setDirty(true);
        renderStoresList();
        callbacks.onStoresChanged(stores);
        return;
    }

    if (action === 'inspect') {
        callbacks.onInspectUrl(store.url);
        return;
    }

    if (action === 'edit') {
        document.getElementById('store-edit-index').value = String(index);
        document.getElementById('store-name').value = store.name;
        document.getElementById('store-category').value = store.category || 'bookstore';
        document.getElementById('store-url').value = store.url;
        document.getElementById('store-selector').value = store.selector;
        document.getElementById('store-enabled').checked = store.enabled !== false;
        document.getElementById('store-form-title').textContent = `Edit ${store.name}`;
        document.getElementById('btn-submit-store').textContent = 'Update Store';
        document.getElementById('btn-reset-store-form').classList.remove('hidden');
        document.getElementById('store-name').focus();
        return;
    }

    if (action === 'delete') {
        if (!window.confirm(`Remove "${store.name}" from your watchlist stores?`)) return;
        stores.splice(index, 1);
        resetStoreForm();
        setDirty(true);
        renderStoresList();
        callbacks.onStoresChanged(stores);
        showToast(`Removed ${store.name}. Remember to save to GitHub.`, 'info');
    }
}

function handleFormSubmit(event) {
    event.preventDefault();
    const editIndex = Number(document.getElementById('store-edit-index').value);
    const name = document.getElementById('store-name').value.trim();
    const category = document.getElementById('store-category').value;
    const url = document.getElementById('store-url').value.trim();
    const selector = document.getElementById('store-selector').value.trim();
    const enabled = document.getElementById('store-enabled').checked;

    if (!name || !url || !selector) {
        showToast('Please fill in Store Name, URL, and CSS Selector.', 'error');
        return;
    }

    const entry = {
        id: editIndex >= 0 && stores[editIndex]?.id ? stores[editIndex].id : slugifyId(name),
        name,
        category,
        url,
        selector,
        enabled
    };

    if (editIndex >= 0) {
        stores[editIndex] = entry;
        showToast(`Updated ${name}. Click "Save to GitHub" to commit.`, 'success');
    } else {
        stores.push(entry);
        showToast(`Added ${name}. Click "Save to GitHub" to commit.`, 'success');
    }

    resetStoreForm();
    setDirty(true);
    renderStoresList();
    callbacks.onStoresChanged(stores);
}

async function handleSaveToGitHub() {
    if (!isGitHubConfigured()) {
        showToast('Configure your GitHub token first in the GitHub Sync tab.', 'error');
        callbacks.onOpenSettings();
        return;
    }

    const btn = document.getElementById('btn-save-stores-github');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
        await commitRepoJsonFile(
            DATA_FILES.STORES,
            stores,
            `Update stores.json (${stores.length} stores) via myWatchlist`
        );
        setDirty(false);
        showToast('Saved stores.json to GitHub! Next scheduled scrape will use your updates.', 'success');
    } catch (err) {
        showToast(`Failed to save to GitHub: ${err.message}`, 'error', 5000);
    } finally {
        btn.disabled = false;
        btn.textContent = 'Save to GitHub';
    }
}

function handleImportFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(String(reader.result));
            if (!Array.isArray(parsed)) throw new Error('Expected a JSON array of stores.');
            stores = parsed.map((s) => ({
                id: s.id || slugifyId(s.name),
                name: String(s.name || 'Unnamed Store').trim(),
                category: s.category === 'modelkit' ? 'modelkit' : 'bookstore',
                url: String(s.url || '').trim(),
                selector: String(s.selector || '').trim(),
                enabled: s.enabled !== false
            }));
            setDirty(true);
            renderStoresList();
            callbacks.onStoresChanged(stores);
            showToast(`Imported ${stores.length} stores. Click "Save to GitHub" to commit.`, 'success');
        } catch (err) {
            showToast(`Invalid JSON file: ${err.message}`, 'error');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

export async function loadStores() {
    // Check for unsaved local draft first
    const draftRaw = localStorage.getItem(STORAGE_KEYS.LOCAL_STORES_DRAFT);
    if (draftRaw) {
        try {
            const draft = JSON.parse(draftRaw);
            if (Array.isArray(draft) && draft.length > 0) {
                stores = draft;
                setDirty(true);
                renderStoresList();
                callbacks.onStoresChanged(stores);
                return stores;
            }
        } catch {
            localStorage.removeItem(STORAGE_KEYS.LOCAL_STORES_DRAFT);
        }
    }

    // Prefer fresh GitHub API read if token is configured (avoids GitHub Pages CDN delay)
    if (isGitHubConfigured()) {
        try {
            const { json } = await fetchRepoJsonFile(DATA_FILES.STORES);
            if (Array.isArray(json)) {
                stores = json;
                setDirty(false);
                renderStoresList();
                callbacks.onStoresChanged(stores);
                return stores;
            }
        } catch {
            // Fall back to static stores.json
        }
    }

    try {
        const res = await fetch(`${DATA_FILES.STORES}?t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        stores = Array.isArray(json) ? json : [...DEFAULT_STORES];
    } catch {
        stores = [...DEFAULT_STORES];
    }

    setDirty(false);
    renderStoresList();
    callbacks.onStoresChanged(stores);
    return stores;
}

export function initStoreManager(opts) {
    callbacks = { ...callbacks, ...opts };

    document.getElementById('store-form').addEventListener('submit', handleFormSubmit);
    document.getElementById('btn-reset-store-form').addEventListener('click', resetStoreForm);
    document.getElementById('stores-list').addEventListener('click', handleStoreListAction);
    document.getElementById('btn-save-stores-github').addEventListener('click', handleSaveToGitHub);
    document.getElementById('btn-export-stores').addEventListener('click', () => {
        downloadJson('stores.json', stores);
        showToast('Downloaded stores.json.', 'success');
    });
    document.getElementById('input-import-stores').addEventListener('change', handleImportFile);
    document.getElementById('btn-inspect-form-url').addEventListener('click', () => {
        const url = document.getElementById('store-url').value.trim();
        callbacks.onInspectUrl(url);
    });
}

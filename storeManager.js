import { DATA_FILES, DEFAULT_STORES, STORAGE_KEYS, getGitHubRepoUrls } from './config.js';
import { copyToClipboard, downloadJson, escapeHtml, showToast, slugifyId } from './utils.js';

let stores = [];
let callbacks = {
    onStoresChanged: () => {},
    onOpenInspector: () => {}
};

export function getStores() {
    return stores;
}

function setDirty(dirty) {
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

export function prefillStoreForm({ url = '', selector = '', name = '' }) {
    if (url) document.getElementById('store-url').value = url;
    if (selector) document.getElementById('store-selector').value = selector;
    if (name) {
        document.getElementById('store-name').value = name;
    } else if (url && !document.getElementById('store-name').value) {
        try {
            const host = new URL(url).hostname.replace(/^www\./, '');
            document.getElementById('store-name').value = host.split('.')[0];
        } catch {
            // Leave name blank if URL cannot be parsed
        }
    }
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
                    <button class="btn btn-ghost btn-xs" data-action="toggle" data-index="${index}" type="button">
                        ${store.enabled === false ? 'Enable' : 'Pause'}
                    </button>
                    <a class="btn btn-ghost btn-xs" href="${escapeHtml(store.url)}" target="_blank" rel="noopener noreferrer">
                        Open ↗
                    </a>
                    <button class="btn btn-secondary btn-xs" data-action="edit" data-index="${index}" type="button">
                        Edit
                    </button>
                    <button class="btn btn-danger-ghost btn-xs" data-action="delete" data-index="${index}" type="button">
                        Delete
                    </button>
                </div>
            </div>
            <div class="store-row-meta">
                <div><strong>Selector:</strong> <code>${escapeHtml(store.selector)}</code></div>
                <div><strong>URL:</strong> ${escapeHtml(store.url)}</div>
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
        showToast(`Removed ${store.name}. Tap Copy JSON to update GitHub.`, 'info');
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
        showToast(`Updated ${name}. Tap Copy JSON → Edit on GitHub.`, 'success');
    } else {
        stores.push(entry);
        showToast(`Added ${name}. Tap Copy JSON → Edit on GitHub.`, 'success');
    }

    resetStoreForm();
    setDirty(true);
    renderStoresList();
    callbacks.onStoresChanged(stores);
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
            showToast(`Imported ${stores.length} stores.`, 'success');
        } catch (err) {
            showToast(`Invalid JSON file: ${err.message}`, 'error');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

export async function loadStores(ignoreDraft = false) {
    if (!ignoreDraft) {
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

    const { editStoresUrl } = getGitHubRepoUrls();
    const ghEditLink = document.getElementById('link-edit-stores-github');
    if (ghEditLink) ghEditLink.href = editStoresUrl;

    document.getElementById('store-form').addEventListener('submit', handleFormSubmit);
    document.getElementById('btn-reset-store-form').addEventListener('click', resetStoreForm);
    document.getElementById('stores-list').addEventListener('click', handleStoreListAction);

    document.getElementById('btn-copy-stores').addEventListener('click', async () => {
        try {
            await copyToClipboard(`${JSON.stringify(stores, null, 2)}\n`);
            showToast('Copied stores.json! Paste it into GitHub and commit.', 'success', 3800);
        } catch {
            showToast('Could not copy to clipboard.', 'error');
        }
    });

    document.getElementById('btn-export-stores').addEventListener('click', () => {
        downloadJson('stores.json', stores);
        showToast('Downloaded stores.json.', 'success');
    });

    document.getElementById('btn-discard-draft').addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEYS.LOCAL_STORES_DRAFT);
        loadStores(true);
        showToast('Reverted to live stores.json.', 'info');
    });

    document.getElementById('input-import-stores').addEventListener('change', handleImportFile);
    document.getElementById('btn-open-inspector-help').addEventListener('click', () => {
        callbacks.onOpenInspector();
    });
}

export function editStoreByName(storeName) {
    const index = stores.findIndex((s) => s.name === storeName);
    if (index < 0) return false;
    const store = stores[index];
    document.getElementById('store-edit-index').value = String(index);
    document.getElementById('store-name').value = store.name;
    document.getElementById('store-category').value = store.category || 'bookstore';
    document.getElementById('store-url').value = store.url;
    document.getElementById('store-selector').value = store.selector;
    document.getElementById('store-enabled').checked = store.enabled !== false;
    document.getElementById('store-form-title').textContent = `Edit ${store.name}`;
    document.getElementById('btn-submit-store').textContent = 'Update Store';
    document.getElementById('btn-reset-store-form').classList.remove('hidden');
    const selInput = document.getElementById('store-selector');
    selInput.focus();
    selInput.select();
    return true;
}

export function deactivateStoreByName(storeName) {
    const index = stores.findIndex((s) => s.name === storeName);
    if (index < 0) return false;
    const store = stores[index];
    store.enabled = false;
    setDirty(true);
    renderStoresList();
    callbacks.onStoresChanged(stores);
    showToast(`Deactivated ${store.name}. Tap Copy JSON → Edit on GitHub in Stores to commit.`, 'info', 4200);
    return true;
}

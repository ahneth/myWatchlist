import { getGitHubRepoUrls } from './config.js';
import { initFeedModule, loadFeedData, populateStoreFilterDropdown, renderFeed } from './feedModule.js';
import { initStoreManager, getStores, loadStores, prefillStoreForm, editStoreByName, deactivateStoreByName } from './storeManager.js';
import { initInspectorModule } from './inspectorModule.js';
import { showToast } from './utils.js';

function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
}

function initTabs() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            switchTab(btn.dataset.tab);
        });
    });
}

function initHeaderControls() {
    const refreshBtn = document.getElementById('btn-header-refresh');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            loadFeedData(true);
        });
    }

    const { actionsMonitorUrl } = getGitHubRepoUrls();
    const actionsLink = document.getElementById('link-github-actions');
    if (actionsLink) {
        actionsLink.href = actionsMonitorUrl;
    }
}

/**
 * Handle return links from the Interactive Bookmarklet:
 * index.html#add?url=...&selector=...
 */
function handleBookmarkletIncomingHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#add?')) return;

    const params = new URLSearchParams(hash.slice('#add?'.length));
    const url = params.get('url') || '';
    const selector = params.get('selector') || '';
    if (!url && !selector) return;

    switchTab('stores');
    prefillStoreForm({ url, selector });
    showToast(`Loaded selector "${selector}" from Tag Inspector!`, 'success', 4200);

    // Clean hash so refreshing doesn't re-trigger
    if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname);
    }
}

async function bootstrap() {
    initTabs();
    initHeaderControls();

    initFeedModule({
        getStores,
        onUpdateStaleStore: (storeName) => {
            switchTab('stores');
            editStoreByName(storeName);
        },
        onDeactivateStaleStore: (storeName) => {
            deactivateStoreByName(storeName);
        }
    });

    initStoreManager({
        onStoresChanged: (updatedStores) => {
            populateStoreFilterDropdown(updatedStores);
            renderFeed();
        },
        onOpenInspector: () => switchTab('inspector')
    });

    initInspectorModule({
        onUseSelector: ({ url, selector }) => {
            switchTab('stores');
            prefillStoreForm({ url, selector });
            showToast(`Applied selector "${selector}" to Store Form.`, 'success');
        }
    });

    await loadStores();
    await loadFeedData(false);
    handleBookmarkletIncomingHash();
}

bootstrap();

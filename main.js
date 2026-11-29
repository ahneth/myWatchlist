import { WORKFLOW_FILES } from './config.js';
import { isGitHubConfigured, triggerWorkflowDispatch } from './githubApi.js';
import { initFeedModule, loadFeedData, populateStoreFilterDropdown, renderFeed } from './feedModule.js';
import { initStoreManager, getStores, loadStores, prefillStoreForm } from './storeManager.js';
import {
    initInspectorModule,
    loadInspectorData,
    populateInspectorPresets,
    setInspectorUrl
} from './inspectorModule.js';
import { initSettingsModule } from './settingsModule.js';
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

    const scrapeBtn = document.getElementById('btn-run-scrape');
    scrapeBtn.addEventListener('click', async () => {
        if (!isGitHubConfigured()) {
            showToast('Add your GitHub token in Sync to trigger scrapes.', 'error');
            switchTab('settings');
            return;
        }

        scrapeBtn.disabled = true;
        scrapeBtn.textContent = 'Running...';
        try {
            await triggerWorkflowDispatch(WORKFLOW_FILES.MONITOR);
            showToast('Triggered monitor.yml! New items will appear in ~1–2 min.', 'success', 4200);
        } catch (err) {
            showToast(`Could not trigger scrape: ${err.message}`, 'error', 5000);
        } finally {
            scrapeBtn.disabled = false;
            scrapeBtn.textContent = 'Scrape';
        }
    });
}

async function bootstrap() {
    initTabs();
    initHeaderControls();

    initSettingsModule({
        onSettingsUpdated: () => {
            loadStores();
        }
    });

    initFeedModule({
        getStores
    });

    initStoreManager({
        onStoresChanged: (updatedStores) => {
            populateStoreFilterDropdown(updatedStores);
            populateInspectorPresets(updatedStores);
            renderFeed();
        },
        onInspectUrl: (url) => {
            switchTab('inspector');
            setInspectorUrl(url);
        },
        onOpenSettings: () => switchTab('settings')
    });

    initInspectorModule({
        onUseSelector: ({ url, selector }) => {
            switchTab('stores');
            prefillStoreForm({ url, selector });
            showToast(`Applied selector "${selector}" to Store Form.`, 'success');
        },
        onOpenSettings: () => switchTab('settings')
    });

    await loadStores();
    await Promise.all([loadFeedData(false), loadInspectorData(false)]);
}

bootstrap();

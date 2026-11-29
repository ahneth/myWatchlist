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

function initHeaderScrapeButton() {
    const btn = document.getElementById('btn-run-scrape');
    btn.addEventListener('click', async () => {
        if (!isGitHubConfigured()) {
            showToast('Add your GitHub token in GitHub Sync to trigger scrapes from here.', 'error');
            switchTab('settings');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'Triggering...';
        try {
            await triggerWorkflowDispatch(WORKFLOW_FILES.MONITOR);
            showToast('Triggered monitor.yml on GitHub Actions! New items will appear in ~1–2 minutes.', 'success', 4500);
        } catch (err) {
            showToast(`Could not trigger scrape: ${err.message}`, 'error', 5000);
        } finally {
            btn.disabled = false;
            btn.textContent = 'Run Scrape';
        }
    });
}

async function bootstrap() {
    initTabs();
    initHeaderScrapeButton();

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

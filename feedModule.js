import { DATA_FILES } from './config.js';
import { escapeHtml, formatCaptureTime, showToast } from './utils.js';

const UI_PREFS_KEY = 'myWatchlist.feedUiPrefs.v1';

let allItems = [];
let runStatus = null;
let activeCategory = 'all';
let getStoresFn = () => [];
let uiPrefs = {
    showStats: true,
    showFilters: false
};

function loadUiPrefs() {
    try {
        const raw = localStorage.getItem(UI_PREFS_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.showStats === 'boolean') uiPrefs.showStats = parsed.showStats;
        if (typeof parsed.showFilters === 'boolean') uiPrefs.showFilters = parsed.showFilters;
    } catch {
        // Use defaults
    }
}

function saveUiPrefs() {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(uiPrefs));
}

function applyPanelVisibility() {
    const statsBar = document.getElementById('stats-bar');
    const statsBtn = document.getElementById('btn-toggle-stats');
    const filtersPanel = document.getElementById('filters-panel');
    const filtersBtn = document.getElementById('btn-toggle-filters');

    if (statsBar && statsBtn) {
        statsBar.classList.toggle('hidden', !uiPrefs.showStats);
        statsBtn.classList.toggle('is-open', uiPrefs.showStats);
        statsBtn.setAttribute('aria-expanded', String(uiPrefs.showStats));
        const chev = statsBtn.querySelector('.chevron');
        if (chev) chev.textContent = uiPrefs.showStats ? '▴' : '▾';
    }

    if (filtersPanel && filtersBtn) {
        filtersPanel.classList.toggle('hidden', !uiPrefs.showFilters);
        filtersBtn.classList.toggle('is-open', uiPrefs.showFilters);
        filtersBtn.setAttribute('aria-expanded', String(uiPrefs.showFilters));
        const chev = filtersBtn.querySelector('.chevron');
        if (chev) chev.textContent = uiPrefs.showFilters ? '▴' : '▾';
    }
}

function updateActiveFilterIndicator() {
    const storeFilter = document.getElementById('store-select').value;
    const searchQuery = document.getElementById('search-input').value.trim();
    const sortBy = document.getElementById('sort-select').value;

    let activeCount = 0;
    if (activeCategory !== 'all') activeCount++;
    if (storeFilter !== 'all') activeCount++;
    if (searchQuery.length > 0) activeCount++;
    if (sortBy !== 'newest') activeCount++;

    const filtersBtn = document.getElementById('btn-toggle-filters');
    const badge = document.getElementById('active-filter-badge');
    const resetBtn = document.getElementById('btn-clear-filters');

    if (filtersBtn) filtersBtn.classList.toggle('has-active-filter', activeCount > 0);
    if (badge) {
        badge.textContent = String(activeCount);
        badge.classList.toggle('hidden', activeCount === 0);
    }
    if (resetBtn) {
        resetBtn.classList.toggle('hidden', activeCount === 0);
    }
}

function getStoreCategoryMap() {
    const map = {};
    getStoresFn().forEach((store) => {
        map[store.name] = store.category || 'bookstore';
    });
    return map;
}

export function populateStoreFilterDropdown(stores) {
    const select = document.getElementById('store-select');
    if (!select) return;

    const currentValue = select.value || 'all';
    select.innerHTML = '<option value="all">All Stores</option>';

    stores.forEach((store) => {
        const opt = document.createElement('option');
        opt.value = store.name;
        opt.textContent = store.enabled === false ? `${store.name} (Paused)` : store.name;
        select.appendChild(opt);
    });

    if ([...select.options].some((o) => o.value === currentValue)) {
        select.value = currentValue;
    }
}

function updateStats(categoryMap) {
    let modelkitCount = 0;
    let bookstoreCount = 0;

    allItems.forEach((item) => {
        const cat = categoryMap[item.store] || 'bookstore';
        if (cat === 'modelkit') modelkitCount++;
        else bookstoreCount++;
    });

    document.getElementById('stat-total').textContent = String(allItems.length);
    document.getElementById('stat-modelkit').textContent = String(modelkitCount);
    document.getElementById('stat-bookstore').textContent = String(bookstoreCount);
    document.getElementById('nav-feed-count').textContent = String(allItems.length);

    const latestTs = allItems.length > 0 ? allItems[0].dateFound : null;
    document.getElementById('stat-latest').textContent = latestTs ? formatCaptureTime(latestTs) : '—';

    const lastRunEl = document.getElementById('stat-last-run');
    if (lastRunEl) {
        const lastRunTs = runStatus && runStatus.lastRunAt ? runStatus.lastRunAt : null;
        lastRunEl.textContent = lastRunTs ? formatCaptureTime(lastRunTs) : '—';
    }
}

export function renderFeed() {
    const storeFilter = document.getElementById('store-select').value;
    const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
    const sortBy = document.getElementById('sort-select').value;
    const container = document.getElementById('items-container');
    const showingText = document.getElementById('feed-showing-text');

    const categoryMap = getStoreCategoryMap();
    updateStats(categoryMap);
    updateActiveFilterIndicator();

    const filtered = allItems.filter((item) => {
        const itemCategory = categoryMap[item.store] || 'bookstore';
        const matchesCategory = activeCategory === 'all' || itemCategory === activeCategory;
        const matchesStore = storeFilter === 'all' || item.store === storeFilter;
        const matchesSearch = !searchQuery ||
            (item.title || '').toLowerCase().includes(searchQuery) ||
            (item.store || '').toLowerCase().includes(searchQuery);
        return matchesCategory && matchesStore && matchesSearch;
    });

    if (sortBy === 'newest') {
        filtered.sort((a, b) => new Date(b.dateFound || 0) - new Date(a.dateFound || 0));
    } else if (sortBy === 'oldest') {
        filtered.sort((a, b) => new Date(a.dateFound || 0) - new Date(b.dateFound || 0));
    } else if (sortBy === 'title-asc') {
        filtered.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }

    showingText.textContent = filtered.length === allItems.length
        ? `${allItems.length} items`
        : `${filtered.length} / ${allItems.length} items`;

    if (filtered.length === 0) {
        container.innerHTML = allItems.length === 0
            ? `<div class="empty-state">No tracked items in <code>data.json</code> yet. Run <strong>Monitor Stores</strong> on GitHub Actions to populate your feed.</div>`
            : `<div class="empty-state">No items match your current filters.</div>`;
        return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item) => {
        const category = categoryMap[item.store] || 'bookstore';
        const isKit = category === 'modelkit';
        const card = document.createElement('article');
        card.className = `item-card ${isKit ? 'card-modelkit' : 'card-bookstore'}`;

        const badgeClass = isKit ? 'badge-modelkit' : 'badge-bookstore';
        const safeTitle = escapeHtml(item.title || 'Untitled Item');
        const safeStore = escapeHtml(item.store || 'Unknown');
        const formattedTime = escapeHtml(formatCaptureTime(item.dateFound));

        const titleHtml = item.url
            ? `<a class="item-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${safeTitle}</a>`
            : safeTitle;

        card.innerHTML = `
            <h3 class="item-title">${titleHtml}</h3>
            <div class="item-footer">
                <span class="store-badge ${badgeClass}">${safeStore}</span>
                <span class="item-timestamp">${formattedTime}</span>
            </div>
        `;
        fragment.appendChild(card);
    });

    container.innerHTML = '';
    container.appendChild(fragment);
}

export async function loadFeedData(showFeedback = false) {
    const cacheBust = Date.now();
    const [itemsResult, statusResult] = await Promise.allSettled([
        fetch(`${DATA_FILES.ITEMS}?t=${cacheBust}`).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
        }),
        fetch(`${DATA_FILES.STATUS}?t=${cacheBust}`).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
        })
    ]);

    if (itemsResult.status === 'fulfilled') {
        allItems = Array.isArray(itemsResult.value) ? itemsResult.value : [];
    } else {
        console.error('Failed to load data.json:', itemsResult.reason);
        allItems = [];
    }

    if (statusResult.status === 'fulfilled' && statusResult.value && typeof statusResult.value === 'object') {
        runStatus = statusResult.value;
    } else {
        runStatus = null;
    }

    renderFeed();

    if (showFeedback) {
        if (itemsResult.status === 'fulfilled') {
            showToast(`Refreshed (${allItems.length} items).`, 'success');
        } else {
            showToast('Could not load data.json.', 'error');
        }
    }
}

export function initFeedModule({ getStores }) {
    getStoresFn = getStores;
    loadUiPrefs();
    applyPanelVisibility();

    document.getElementById('btn-toggle-stats').addEventListener('click', () => {
        uiPrefs.showStats = !uiPrefs.showStats;
        saveUiPrefs();
        applyPanelVisibility();
    });

    document.getElementById('btn-toggle-filters').addEventListener('click', () => {
        uiPrefs.showFilters = !uiPrefs.showFilters;
        saveUiPrefs();
        applyPanelVisibility();
    });

    document.getElementById('btn-clear-filters').addEventListener('click', () => {
        activeCategory = 'all';
        document.querySelectorAll('.pill-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.category === 'all');
        });
        document.getElementById('store-select').value = 'all';
        document.getElementById('search-input').value = '';
        document.getElementById('sort-select').value = 'newest';
        renderFeed();
    });

    document.querySelectorAll('.pill-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            activeCategory = btn.dataset.category || 'all';
            renderFeed();
        });
    });

    document.getElementById('store-select').addEventListener('change', renderFeed);
    document.getElementById('search-input').addEventListener('input', renderFeed);
    document.getElementById('sort-select').addEventListener('change', renderFeed);
}

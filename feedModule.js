import { DATA_FILES } from './config.js';
import { escapeHtml, formatCaptureTime, showToast } from './utils.js';

let allItems = [];
let activeCategory = 'all';
let getStoresFn = () => [];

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
}

export function renderFeed() {
    const storeFilter = document.getElementById('store-select').value;
    const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
    const sortBy = document.getElementById('sort-select').value;
    const container = document.getElementById('items-container');
    const showingText = document.getElementById('feed-showing-text');

    const categoryMap = getStoreCategoryMap();
    updateStats(categoryMap);

    let filtered = allItems.filter((item) => {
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

    showingText.textContent = `Showing ${filtered.length} of ${allItems.length} tracked items`;

    if (filtered.length === 0) {
        container.innerHTML = allItems.length === 0
            ? `<div class="empty-state">No tracked items in <code>data.json</code> yet. Run <strong>Monitor Stores</strong> on GitHub Actions (or click <strong>Run Scrape</strong> above) to populate your feed.</div>`
            : `<div class="empty-state">No tracked items match your current category, store, or search filters.</div>`;
        return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item) => {
        const card = document.createElement('article');
        card.className = 'item-card';

        const category = categoryMap[item.store] || 'bookstore';
        const badgeClass = category === 'modelkit' ? 'badge-modelkit' : 'badge-bookstore';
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
    try {
        const response = await fetch(`${DATA_FILES.ITEMS}?t=${Date.now()}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = await response.json();
        allItems = Array.isArray(json) ? json : [];
        renderFeed();
        if (showFeedback) showToast(`Feed refreshed (${allItems.length} items).`, 'success');
    } catch (err) {
        console.error('Failed to load data.json:', err);
        allItems = [];
        renderFeed();
        if (showFeedback) showToast('Could not load data.json yet.', 'error');
    }
}

export function initFeedModule({ getStores }) {
    getStoresFn = getStores;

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
    document.getElementById('btn-refresh-feed').addEventListener('click', () => loadFeedData(true));
}

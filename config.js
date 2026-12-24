export const STORAGE_KEYS = {
    LOCAL_STORES_DRAFT: 'myWatchlist.storesDraft.v2'
};

export const STALE_DAYS_THRESHOLD = 14;

export const DATA_FILES = {
    ITEMS: 'data.json',
    STORES: 'stores.json',
    STATUS: 'status.json'
};

export const DEFAULT_STORES = [
    {
        id: 'zbfghk',
        name: 'Zbfghk',
        category: 'bookstore',
        url: 'https://zbfghk.org/store/%E6%96%B0%E8%B2%A8%E3%80%82-c137759257',
        selector: '.grid-product__title',
        enabled: true
    },
    {
        id: 'mybookone',
        name: 'MyBookOne',
        category: 'bookstore',
        url: 'https://www.mybookone.com.hk/wapapp/index/index.html#/app/searchResultV2?sortField=searchDate&isSortAsc=false&keyCode=%20%E8%A7%92%E5%B7%9D%20%E6%9D%B1%E7%AB%8B%20%E5%B0%96%E7%AB%AF%20%E6%96%87%E5%8C%96%E5%82%B3%E4%BF%A1%20%E9%9D%92%E6%96%87%20%E7%9F%A5%E7%BF%8E%20%E7%8E%89%E7%9A%87%E6%9C%9D%20%E5%A4%A9%E5%85%89%20%E9%81%A0%E6%B5%81',
        selector: '.book_title_box',
        enabled: true
    },
    {
        id: 'hkroadsidestand',
        name: 'HKRoadsideStand',
        category: 'bookstore',
        url: 'https://hkroadsidestand.org/collections/%E6%BC%AB%E7%95%AB?sort_by=created-descending',
        selector: '.card__content',
        enabled: true
    },
    {
        id: 'bandai',
        name: 'Bandai',
        category: 'modelkit',
        url: 'https://p-bandai.com/hk/search?limit=20&sortType=NewArrival&offset=0&_f_productStatuses=On,Waiting&_f_categories=04-004',
        selector: '.c-product',
        enabled: true
    },
    {
        id: 'hobbyland',
        name: 'Hobbyland',
        category: 'modelkit',
        url: 'https://www.hobbylandeshop.com/product-category/model_area/gundam_zone',
        selector: '.q-px-sm.q-pb-sm',
        enabled: true
    },
    {
        id: 'up-next',
        name: 'Up-Next',
        category: 'modelkit',
        url: 'https://zh.up-next.com.hk/collections/model-kit/Bandai',
        selector: '.info',
        enabled: true
    }
];

/**
 * Auto-detect GitHub repo links when hosted on GitHub Pages
 * (e.g., https://<owner>.github.io/<repo>/).
 */
export function getGitHubRepoUrls() {
    const host = window.location.hostname || '';
    if (!host.endsWith('.github.io')) {
        return {
            repoUrl: 'https://github.com',
            editStoresUrl: 'https://github.com',
            actionsMonitorUrl: 'https://github.com'
        };
    }

    const owner = host.replace('.github.io', '');
    const pathParts = (window.location.pathname || '').split('/').filter(Boolean);
    const repo = pathParts.length > 0 ? pathParts[0] : `${owner}.github.io`;
    const repoUrl = `https://github.com/${owner}/${repo}`;

    return {
        repoUrl,
        editStoresUrl: `${repoUrl}/edit/main/stores.json`,
        actionsMonitorUrl: `${repoUrl}/actions/workflows/monitor.yml`
    };
}

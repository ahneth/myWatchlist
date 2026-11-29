const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const DB_FILE = path.join(ROOT_DIR, 'data.json');
const STORES_FILE = path.join(ROOT_DIR, 'stores.json');
const STATUS_FILE = path.join(ROOT_DIR, 'status.json');

function loadJson(filePath, fallback) {
    if (!fs.existsSync(filePath)) return fallback;
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
        console.warn(`Could not parse ${path.basename(filePath)}, using fallback:`, err.message);
        return fallback;
    }
}

async function scrape() {
    const stores = loadJson(STORES_FILE, []).filter((s) => s && s.enabled !== false && s.url && s.selector);
    const database = loadJson(DB_FILE, []);

    if (stores.length === 0) {
        console.log('No active stores found in stores.json. Writing status.json and exiting.');
        fs.writeFileSync(
            STATUS_FILE,
            `${JSON.stringify({ lastRunAt: new Date().toISOString(), newItemsAdded: 0, totalItems: database.length, storesChecked: 0 }, null, 2)}\n`
        );
        return;
    }

    const existingKeys = new Set(database.map((item) => `${item.store}::${item.title}`));
    const newItemsFound = [];

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080']
    });

    try {
        const page = await browser.newPage();
        await page.setUserAgent(
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
        );

        for (const store of stores) {
            try {
                console.log(`Visiting ${store.name} (${store.category || 'bookstore'})...`);
                await page.goto(store.url, { waitUntil: 'networkidle2', timeout: 60000 });

                await page.waitForSelector(store.selector, { timeout: 10000 }).catch(() => {});
                await new Promise((r) => setTimeout(r, 4000));

                const items = await page.evaluate((sel, fallbackUrl) => {
                    const elements = document.querySelectorAll(sel);
                    const extracted = [];
                    elements.forEach((el) => {
                        const title = (el.innerText || '').replace(/\s+/g, ' ').trim();
                        if (!title) return;

                        const anchor = el.matches('a[href]')
                            ? el
                            : el.querySelector('a[href]') || el.closest('a[href]');
                        let itemUrl = fallbackUrl;
                        if (anchor && anchor.href && anchor.href.startsWith('http')) {
                            itemUrl = anchor.href;
                        }
                        extracted.push({ title, url: itemUrl });
                    });
                    return extracted;
                }, store.selector, store.url);

                console.log(`Found ${items.length} items for ${store.name}`);

                const nowIso = new Date().toISOString();
                items.forEach(({ title, url }) => {
                    const key = `${store.name}::${title}`;
                    if (!existingKeys.has(key)) {
                        existingKeys.add(key);
                        const newItem = {
                            title,
                            store: store.name,
                            url,
                            dateFound: nowIso
                        };
                        database.push(newItem);
                        newItemsFound.push(newItem);
                    }
                });
            } catch (error) {
                console.error(`Error scraping ${store.name}:`, error.message);
            }
        }
    } finally {
        await browser.close();
    }

    database.sort((a, b) => new Date(b.dateFound) - new Date(a.dateFound));
    fs.writeFileSync(DB_FILE, `${JSON.stringify(database, null, 2)}\n`);

    const statusPayload = {
        lastRunAt: new Date().toISOString(),
        newItemsAdded: newItemsFound.length,
        totalItems: database.length,
        storesChecked: stores.length
    };
    fs.writeFileSync(STATUS_FILE, `${JSON.stringify(statusPayload, null, 2)}\n`);

    console.log(`Scrape complete. Added ${newItemsFound.length} new items (total: ${database.length}).`);
}

scrape().catch((err) => {
    console.error('Fatal scraper error:', err);
    process.exit(1);
});

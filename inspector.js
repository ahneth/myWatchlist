const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const OUTPUT_FILE = path.join(ROOT_DIR, 'inspector.json');
const targetUrl = process.env.TARGET_URL;

async function inspectPage() {
    if (!targetUrl) {
        console.error('TARGET_URL environment variable is required.');
        process.exit(1);
    }

    console.log(`Inspecting: ${targetUrl}`);
    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080']
    });

    try {
        const page = await browser.newPage();
        await page.setUserAgent(
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
        );

        await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60000 });
        await new Promise((r) => setTimeout(r, 8000));

        const extractedData = await page.evaluate(() => {
            const elements = document.querySelectorAll('div, span, p, h1, h2, h3, h4, a, li');
            const selectorMap = new Map();

            elements.forEach((el) => {
                const text = el.innerText ? el.innerText.replace(/\s+/g, ' ').trim() : '';
                if (text.length < 3 || text.length > 120) return;
                if (!el.className || typeof el.className !== 'string') return;

                const classes = el.className
                    .trim()
                    .split(/\s+/)
                    .filter((c) => /^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(c));
                if (classes.length === 0) return;

                const cleanClass = `.${classes.join('.')}`;
                const existing = selectorMap.get(cleanClass);
                if (!existing) {
                    selectorMap.set(cleanClass, { text, tag: cleanClass, count: 1 });
                } else {
                    existing.count += 1;
                }
            });

            return Array.from(selectorMap.values()).sort((a, b) => b.count - a.count);
        });

        const payload = {
            url: targetUrl,
            scannedAt: new Date().toISOString(),
            data: extractedData
        };

        fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(payload, null, 2)}\n`);
        console.log(`Saved ${extractedData.length} unique selectors to inspector.json`);
    } finally {
        await browser.close();
    }
}

inspectPage().catch((err) => {
    console.error('Fatal inspector error:', err);
    process.exit(1);
});

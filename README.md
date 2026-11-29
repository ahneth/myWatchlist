# myWatchlist (v2.2.1)

A flat, modular, zero-token GitHub Pages web app and GitHub Actions scraper that tracks new Gunpla model kits and bookstore/manga releases across your target stores.

## Files (Flat Structure — 22 Files)

- `index.html` — 3-tab NextTrain-styled app shell (`Feed`, `Stores`, `Tag Inspector`)
- `manifest.json`, `icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` — Minimalist Split-Tile icons for browser tabs, bookmarks, and phone shortcuts
- `variables.css`, `layout.css`, `components.css` — Modular NextTrain-styled stylesheets
- `config.js`, `utils.js`, `feedModule.js`, `storeManager.js`, `inspectorModule.js`, `main.js` — Function-separated ES modules (zero GitHub token required)
- `stores.json` — Single source of truth for your 6 active target stores
- `data.json` — Scraper output database
- `scraper.js`, `package.json` — Puppeteer-Extra Stealth scraper reading `stores.json`
- `monitor.yml` — Hourly GitHub Actions workflow (place inside `.github/workflows/` on GitHub)

## Quick Setup

1. **Upload / Push to GitHub**: Extract all files into your repository root (keep your existing `data.json` to preserve prior history). Place `monitor.yml` inside `.github/workflows/` so GitHub Actions runs hourly.
2. **Inspect Tags Without GitHub Actions**: Open the **Tag Inspector** tab, save the **Inspect Tag** bookmarklet, open any store page, tap the bookmark, and tap any product title to highlight all matches and send the CSS selector straight back to **myWatchlist**.
3. **Update Target Stores Without a Token**: Edit stores in the **Stores** tab, tap **Copy JSON** → **Edit on GitHub ↗**, paste into `stores.json`, and commit.

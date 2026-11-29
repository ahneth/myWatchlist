# myWatchlist (v2.0.0)

A flat, modular GitHub Pages web app and GitHub Actions scraper that tracks new Gunpla model kits and bookstore/manga releases across your target stores.

## Files (Flat Structure)

- `index.html` — Main app shell with favicon, Apple Touch Icon, and PWA manifest
- `manifest.json`, `icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` — Minimalist Split-Tile icons for browser tabs, bookmarks, and phone shortcuts
- `variables.css`, `layout.css`, `components.css` — Modular stylesheets
- `config.js`, `utils.js`, `githubApi.js`, `feedModule.js`, `storeManager.js`, `inspectorModule.js`, `settingsModule.js`, `main.js` — Function-separated ES modules
- `stores.json` — Single source of truth for your 6 active target stores
- `data.json`, `inspector.json` — Scraper and Tag Inspector outputs
- `scraper.js`, `inspector.js`, `package.json` — Puppeteer-Extra Stealth Node scripts
- `monitor.yml`, `inspect.yml` — GitHub Actions workflow files

## Quick Setup

1. **Upload / Push to GitHub**: Place all files in your repository root (keep your existing `data.json` if you want to preserve prior history). **Note:** GitHub Actions requires `monitor.yml` and `inspect.yml` to live inside `.github/workflows/` in your repo so GitHub can detect and run them.
2. **Enable GitHub Pages**: In your repo **Settings → Pages**, deploy from your default branch root (`/`).
3. **Configure GitHub Sync in the App**:
   - Create a **Fine-Grained Personal Access Token** restricted to this repository with **Contents: Read and write** and **Actions: Read and write**.
   - Open the **GitHub Sync** tab in `myWatchlist`, enter your repo details + token, and click **Save Settings** → **Test Connection**.
4. **Save as Phone Shortcut**:
   - **iOS Safari**: Tap **Share → Add to Home Screen** (`apple-touch-icon.png`).
   - **Android Chrome**: Tap **Menu (⋮) → Add to Home screen / Install app** (`manifest.json`).

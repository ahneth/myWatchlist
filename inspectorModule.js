import { copyToClipboard, escapeHtml, showToast } from './utils.js';

let extractedItems = [];
let callbacks = {
    onUseSelector: () => {}
};

/**
 * Build a self-contained Pure-JS Bookmarklet that launches a floating
 * NextTrain-styled element picker on any live store page (including SPAs)
 * and sends the chosen URL + CSS selector directly back to myWatchlist.
 *
 * The entire JS body is wrapped with encodeURIComponent() so Chrome's URL
 * parser never truncates the script at '#' characters in hex colors or hashes.
 */
function buildBookmarkletCode() {
    const appBaseUrl = `${window.location.origin}${window.location.pathname}`;

    const fn = function (APP_URL) {
        var BAR_ID = '__mw_picker_bar__';
        var STYLE_ID = '__mw_picker_style__';

        if (window.__mwPickerCleanup__) {
            window.__mwPickerCleanup__();
            return;
        }

        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = [
            '.__mw_hi__{outline:2px solid #0284c7 !important;background:rgba(2,132,199,0.12) !important;}',
            '.__mw_sel__{outline:3px solid #dc2626 !important;background:rgba(220,38,38,0.14) !important;}',
            '#' + BAR_ID + '{position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#0f172a;color:#f8fafc;font:600 13px/1.35 system-ui,-apple-system,sans-serif;padding:8px 10px;border-bottom:2px solid #0284c7;box-shadow:0 4px 16px rgba(0,0,0,0.35);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;}',
            '#' + BAR_ID + ' code{background:#1e293b;color:#38bdf8;padding:2px 6px;border-radius:4px;font:600 12px ui-monospace,monospace;}',
            '#' + BAR_ID + ' button{border:none;border-radius:6px;padding:5px 9px;font:600 12px system-ui,sans-serif;cursor:pointer;}',
            '#' + BAR_ID + ' .mw_primary{background:#0284c7;color:#fff;}',
            '#' + BAR_ID + ' .mw_sec{background:#1e293b;color:#f8fafc;border:1px solid #334155;}',
            '#' + BAR_ID + ' .mw_close{background:#dc2626;color:#fff;}'
        ].join('');
        document.head.appendChild(style);

        var bar = document.createElement('div');
        bar.id = BAR_ID;
        bar.innerHTML =
            '<div id="__mw_info__"><strong>myWatchlist Picker</strong> \u2014 Tap any product title</div>' +
            '<div style="display:flex;gap:6px;align-items:center;">' +
            '<button id="__mw_copy__" class="mw_sec" style="display:none" type="button">Copy</button>' +
            '<button id="__mw_send__" class="mw_primary" style="display:none" type="button">Send to myWatchlist</button>' +
            '<button id="__mw_close__" class="mw_close" type="button">\u2715</button>' +
            '</div>';
        document.body.appendChild(bar);

        var chosenSelector = '';

        function clearMarks() {
            document.querySelectorAll('.__mw_hi__,.__mw_sel__').forEach(function (el) {
                el.classList.remove('__mw_hi__', '__mw_sel__');
            });
        }

        function getSelector(el) {
            var cur = el;
            while (cur && cur !== document.body) {
                if (typeof cur.className === 'string' && cur.className.trim()) {
                    var cls = cur.className
                        .trim()
                        .split(/\s+/)
                        .filter(function (c) {
                            return c.indexOf('__mw_') !== 0 && /^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(c);
                        });
                    if (cls.length > 0) {
                        return '.' + cls.slice(0, 3).join('.');
                    }
                }
                cur = cur.parentElement;
            }
            return el.tagName ? el.tagName.toLowerCase() : '';
        }

        function onClick(e) {
            if (bar.contains(e.target)) return;
            e.preventDefault();
            e.stopPropagation();

            clearMarks();
            var sel = getSelector(e.target);
            if (!sel) return;
            chosenSelector = sel;

            var matches = [];
            try {
                matches = Array.prototype.slice.call(document.querySelectorAll(sel));
            } catch (err) {
                matches = [];
            }

            matches.forEach(function (m) {
                m.classList.add('__mw_hi__');
            });
            e.target.classList.add('__mw_sel__');

            var sample = (e.target.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 42);
            var info = document.getElementById('__mw_info__');
            info.innerHTML =
                '<code>' + sel.replace(/</g, '&lt;') + '</code> \u00b7 ' +
                matches.length + ' match' + (matches.length === 1 ? '' : 'es') +
                (sample ? ' \u00b7 "' + sample.replace(/</g, '&lt;') + '"' : '');

            document.getElementById('__mw_copy__').style.display = 'inline-block';
            document.getElementById('__mw_send__').style.display = 'inline-block';
        }

        function cleanup() {
            clearMarks();
            document.removeEventListener('click', onClick, true);
            bar.remove();
            style.remove();
            delete window.__mwPickerCleanup__;
        }

        window.__mwPickerCleanup__ = cleanup;
        document.addEventListener('click', onClick, true);

        document.getElementById('__mw_close__').addEventListener('click', cleanup);

        var copyBtn = document.getElementById('__mw_copy__');
        copyBtn.addEventListener('click', function () {
            if (!chosenSelector) return;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(chosenSelector).then(function () {
                    copyBtn.textContent = 'Copied!';
                    setTimeout(function () {
                        copyBtn.textContent = 'Copy';
                    }, 1200);
                });
            } else {
                window.prompt('Copy CSS selector:', chosenSelector);
            }
        });

        document.getElementById('__mw_send__').addEventListener('click', function () {
            if (!chosenSelector) return;
            var target =
                APP_URL +
                '#add?url=' +
                encodeURIComponent(window.location.href) +
                '&selector=' +
                encodeURIComponent(chosenSelector);
            cleanup();
            window.open(target, '_blank', 'noopener');
        });
    };

    const rawJs = `(${fn.toString().replace(/\n\s*/g, ' ').replace(/\s{2,}/g, ' ')})(${JSON.stringify(appBaseUrl)});void(0);`;
    return `javascript:${encodeURIComponent(rawJs)}`;
}

function parseHtmlSnippet(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const elements = doc.querySelectorAll('div, span, p, h1, h2, h3, h4, a, li');
    const selectorMap = new Map();

    elements.forEach((el) => {
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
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
}

function renderExtractedResults() {
    const panel = document.getElementById('inspector-results-panel');
    const metaEl = document.getElementById('inspector-meta');
    const container = document.getElementById('inspector-results');
    const query = (document.getElementById('inspector-search').value || '').toLowerCase().trim();

    if (extractedItems.length === 0) {
        panel.classList.add('hidden');
        return;
    }

    panel.classList.remove('hidden');
    metaEl.textContent = `Found ${extractedItems.length} unique CSS selectors in pasted HTML.`;

    const filtered = extractedItems.filter((item) => {
        if (!query) return true;
        return item.text.toLowerCase().includes(query) || item.tag.toLowerCase().includes(query);
    });

    if (filtered.length === 0) {
        container.innerHTML = '<div class="empty-state">No selectors match your filter.</div>';
        return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'inspector-card';
        card.innerHTML = `
            <div class="inspector-sample-text">"${escapeHtml(item.text)}"</div>
            <div class="inspector-selector-row">
                <span class="selector-pill">${escapeHtml(item.tag)}</span>
                <span class="match-count">${item.count} match${item.count === 1 ? '' : 'es'}</span>
            </div>
            <div class="inspector-card-actions">
                <button class="btn btn-secondary btn-xs" data-action="copy" data-selector="${escapeHtml(item.tag)}" type="button">Copy</button>
                <button class="btn btn-primary btn-xs" data-action="use" data-selector="${escapeHtml(item.tag)}" type="button">Use in Store Form</button>
            </div>
        `;
        fragment.appendChild(card);
    });

    container.innerHTML = '';
    container.appendChild(fragment);
}

export function initInspectorModule(opts) {
    callbacks = { ...callbacks, ...opts };

    const bookmarkletCode = buildBookmarkletCode();
    const linkEl = document.getElementById('bookmarklet-link');
    if (linkEl) {
        linkEl.setAttribute('href', bookmarkletCode);
        linkEl.addEventListener('click', (e) => {
            e.preventDefault();
            showToast('Drag this button to your bookmarks bar, or tap Copy Bookmarklet Code.', 'info', 4000);
        });
    }

    document.getElementById('btn-copy-bookmarklet').addEventListener('click', async () => {
        try {
            await copyToClipboard(bookmarkletCode);
            showToast('Copied bookmarklet code! Update your Inspect Tag bookmark URL.', 'success', 4200);
        } catch {
            showToast('Could not copy to clipboard.', 'error');
        }
    });

    document.getElementById('btn-parse-html').addEventListener('click', () => {
        const html = document.getElementById('inspector-html-input').value.trim();
        if (!html) {
            showToast('Paste some HTML first to extract CSS selectors.', 'error');
            return;
        }
        extractedItems = parseHtmlSnippet(html);
        if (extractedItems.length === 0) {
            showToast('No classed text elements found in the pasted HTML.', 'error');
        } else {
            showToast(`Extracted ${extractedItems.length} CSS selectors.`, 'success');
        }
        renderExtractedResults();
    });

    document.getElementById('btn-clear-html').addEventListener('click', () => {
        document.getElementById('inspector-html-input').value = '';
        document.getElementById('inspector-search').value = '';
        extractedItems = [];
        renderExtractedResults();
    });

    document.getElementById('inspector-search').addEventListener('input', renderExtractedResults);

    document.getElementById('inspector-results').addEventListener('click', async (event) => {
        const btn = event.target.closest('button[data-action]');
        if (!btn) return;
        const selector = btn.dataset.selector || '';
        if (btn.dataset.action === 'copy') {
            await copyToClipboard(selector);
            showToast(`Copied selector: ${selector}`, 'success');
        } else if (btn.dataset.action === 'use') {
            const url = document.getElementById('inspector-source-url').value.trim();
            callbacks.onUseSelector({ url, selector });
        }
    });
}

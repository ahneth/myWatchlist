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
    const rawJs = `(function(U){try{if(window.__mwC){window.__mwC();return;}var d=document,b=d.createElement('div'),i=d.createElement('span'),c=d.createElement('button'),s=d.createElement('button'),x=d.createElement('button'),sel='',hi=[];function mkBtn(t,bg){var e=d.createElement('button');e.type='button';e.textContent=t;e.style.cssText='border:0;border-radius:6px;padding:5px 9px;font:600 12px system-ui;color:#fff;cursor:pointer;background:'+bg;return e;}b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#0f172a;color:#f8fafc;font:600 13px/1.3 system-ui,sans-serif;padding:8px 10px;border-bottom:2px solid #0284c7;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px';i.textContent='myWatchlist Picker: tap any item title';c=mkBtn('Copy','#334155');s=mkBtn('Send','#0284c7');x=mkBtn('X','#dc2626');c.style.display=s.style.display='none';var g=d.createElement('div');g.style.cssText='display:flex;gap:6px';g.appendChild(c);g.appendChild(s);g.appendChild(x);b.appendChild(i);b.appendChild(g);d.body.appendChild(b);function clr(){hi.forEach(function(o){o[0].style.outline=o[1];});hi=[];}function gs(el){for(var n=el;n&&n!==d.body;n=n.parentElement){if(typeof n.className==='string'&&n.className.trim()){var k=n.className.trim().split(/\s+/).filter(function(w){return /^[a-zA-Z_-][\w-]*$/.test(w);});if(k.length)return '.'+k.slice(0,3).join('.');}}return el.tagName?el.tagName.toLowerCase():'';}function oc(e){if(b.contains(e.target))return;e.preventDefault();e.stopPropagation();clr();sel=gs(e.target);if(!sel)return;var m=[];try{m=Array.prototype.slice.call(d.querySelectorAll(sel));}catch(err){}m.forEach(function(el){hi.push([el,el.style.outline]);el.style.outline=el===e.target?'3px solid #dc2626':'2px solid #0284c7';});var t=(e.target.innerText||'').replace(/\s+/g,' ').trim().slice(0,36);i.textContent=sel+' ('+m.length+')'+(t?' '+t:'');c.style.display=s.style.display='inline-block';}function cl(){clr();d.removeEventListener('click',oc,true);b.remove();delete window.__mwC;}window.__mwC=cl;d.addEventListener('click',oc,true);x.onclick=cl;c.onclick=function(){if(!sel)return;if(navigator.clipboard)navigator.clipboard.writeText(sel).then(function(){c.textContent='Copied!';setTimeout(function(){c.textContent='Copy';},1200);});else prompt('Copy selector:',sel);};s.onclick=function(){if(!sel)return;var u=U+'#add?url='+encodeURIComponent(location.href)+'&selector='+encodeURIComponent(sel);cl();window.open(u,'_blank','noopener');};}catch(e){alert('Picker error: '+e.message);}})(${JSON.stringify(appBaseUrl)});void(0);`;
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

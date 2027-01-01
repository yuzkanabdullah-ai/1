(function (global) {
    'use strict';

    const LUGAT_RECENT_KEY = 'rn_lugat_recent_v1';
    const MAX_LUGAT_RECENT = 12;

    let ctx = null;
    let lugatSearchCancelToken = null;
    let currentSplitOsChapter = null;

    /* ==================== LÜGAT & MEAL VURGULAMA YARDIMCILARI ==================== */
    function removeSelectionHandles() {
        document.querySelectorAll('.rn-selection-handle').forEach(function (el) {
            el.remove();
        });
    }

    function clearLugatHighlight() {
        if (!ctx || !ctx.els.readerContent) return;
        removeSelectionHandles();
        ctx.els.readerContent.querySelectorAll('.rn-arabic-hl-active, .rn-arabic-tap-dotted').forEach(function (el) {
            el.classList.remove('rn-arabic-hl-active');
            el.classList.remove('rn-arabic-tap-dotted');
        });
        const spans = ctx.els.readerContent.querySelectorAll('span.rn-lugat-hl, span.rn-tap-dotted, span.rn-arabic-hl');
        const parentsToNormalize = new Set();
        spans.forEach(function (span) {
            const parent = span.parentNode;
            if (!parent) return;
            while (span.firstChild) {
                parent.insertBefore(span.firstChild, span);
            }
            parent.removeChild(span);
            parentsToNormalize.add(parent);
        });
        parentsToNormalize.forEach(function (p) {
            p.normalize();
        });
    }

    function applySpanHighlight(blockEl, startOffset, endOffset, className) {
        clearLugatHighlight();
        if (!blockEl || startOffset < 0 || endOffset <= startOffset) return [];

        const textNodes = [];
        const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode())) {
            textNodes.push(node);
        }

        const createdSpans = [];
        let cursor = 0;
        for (let i = 0; i < textNodes.length; i++) {
            const tn = textNodes[i];
            const val = tn.nodeValue || '';
            const nStart = cursor;
            const nEnd = cursor + val.length;
            cursor = nEnd;

            const ovStart = Math.max(startOffset, nStart);
            const ovEnd = Math.min(endOffset, nEnd);
            if (ovStart < ovEnd) {
                const localStart = ovStart - nStart;
                const localEnd = ovEnd - nStart;
                const before = val.slice(0, localStart);
                const middle = val.slice(localStart, localEnd);
                const after = val.slice(localEnd);

                const frag = document.createDocumentFragment();
                if (before) frag.appendChild(document.createTextNode(before));
                const hl = document.createElement('span');
                hl.className = className;
                hl.textContent = middle;
                createdSpans.push(hl);
                frag.appendChild(hl);
                if (after) frag.appendChild(document.createTextNode(after));

                if (tn.parentNode) {
                    tn.parentNode.replaceChild(frag, tn);
                }
            }
        }
        return createdSpans;
    }

    function applyLugatHighlight(blockEl, startOffset, endOffset, isLongPress) {
        return applySpanHighlight(blockEl, startOffset, endOffset, isLongPress ? 'rn-lugat-hl' : 'rn-tap-dotted');
    }

    /* ==================== YÜZER LÜGAT & MEAL POPUPLARI ==================== */
    function renderLugatPopupContent(sel) {
        const els = ctx.els;
        const entries = sel.entries || [];
        const activeIdx = Math.max(0, Math.min(sel.activeEntryIndex || 0, Math.max(0, entries.length - 1)));
        const activeEntry = entries[activeIdx] || null;

        if (activeEntry) {
            els.lugatHeadword.textContent = global.RisaleLugat.toTurkishUpper(activeEntry.headword);
            els.lugatArabic.textContent = activeEntry.arabic || '';
            els.lugatArabic.classList.toggle('hidden', !activeEntry.arabic);
            els.lugatMeaning.textContent = activeEntry.meaning || 'Anlam bilgisi bulunamadı.';
        } else {
            els.lugatHeadword.textContent = global.RisaleLugat.toTurkishUpper(sel.matchedText || sel.clickedWord);
            els.lugatArabic.textContent = '';
            els.lugatArabic.classList.add('hidden');
            els.lugatMeaning.textContent = 'Bu kelime için lügatte doğrudan kayıt bulunamadı.';
        }

        if (entries.length > 1) {
            els.lugatVariantsBar.innerHTML = entries.map(function (e, idx) {
                return '<button class="lugat-variant-pill' + (idx === activeIdx ? ' active' : '') +
                    '" type="button" data-lugat-variant="' + idx + '">' +
                    global.RisaleParser.escapeHtml(global.RisaleLugat.toTurkishUpper(e.headword)) +
                    '</button>';
            }).join('');
            els.lugatVariantsBar.classList.remove('hidden');
        } else {
            els.lugatVariantsBar.innerHTML = '';
            els.lugatVariantsBar.classList.add('hidden');
        }

        const related = sel.relatedCompounds || [];
        if (related.length > 0) {
            els.lugatRelatedList.innerHTML = related.map(function (c, idx) {
                return '<button class="lugat-related-chip" type="button" data-lugat-related="' + idx + '">' +
                    global.RisaleParser.escapeHtml(c.headword) +
                    '</button>';
            }).join('');
            els.lugatRelatedWrap.classList.remove('hidden');
        } else {
            els.lugatRelatedList.innerHTML = '';
            els.lugatRelatedWrap.classList.add('hidden');
        }

        const bmKey = sel.bookId + ':' + sel.blockId;
        els.btnSelIsaret.classList.toggle('active', !!ctx.state.persisted.bookmarks[bmKey]);
    }

    function positionLugatPopupNearWord(anchorEls, showActionBar) {
        const els = ctx.els;
        const popup = els.lugatPopup;
        if (!popup) return;

        const targets = (anchorEls && anchorEls.length > 0)
            ? anchorEls
            : Array.from(els.readerContent.querySelectorAll('span.rn-tap-dotted, span.rn-lugat-hl'));

        const rects = [];
        for (let i = 0; i < targets.length; i++) {
            const list = targets[i].getClientRects();
            for (let j = 0; j < list.length; j++) {
                if (list[j].width > 0 && list[j].height > 0) {
                    rects.push(list[j]);
                }
            }
        }

        const margin = 12;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const actionBarH = showActionBar && els.selectionActionBar ? (els.selectionActionBar.offsetHeight || 54) : 0;
        const safeBottomLimit = vh - actionBarH - 18;
        const appBarEl = document.querySelector('.app-bar');
        const safeTopLimit = (appBarEl ? Math.max(8, appBarEl.getBoundingClientRect().bottom) : 56) + 8;

        popup.style.visibility = 'hidden';
        popup.style.maxHeight = '38vh';
        popup.style.left = margin + 'px';
        popup.style.right = 'auto';
        popup.style.width = Math.min(480, vw - margin * 2) + 'px';
        popup.classList.remove('hidden');

        const popupRect = popup.getBoundingClientRect();
        const popupW = Math.min(popupRect.width || (vw - margin * 2), vw - margin * 2);
        const naturalPopupH = popupRect.height || 120;

        if (rects.length === 0) {
            popup.style.left = Math.round((vw - popupW) / 2) + 'px';
            popup.style.top = Math.round(safeTopLimit) + 'px';
            popup.style.visibility = 'visible';
            return;
        }

        let minTop = rects[0].top;
        let maxBottom = rects[0].bottom;
        let minLeft = rects[0].left;
        let maxRight = rects[0].right;
        for (let i = 1; i < rects.length; i++) {
            const r = rects[i];
            if (r.top < minTop) minTop = r.top;
            if (r.bottom > maxBottom) maxBottom = r.bottom;
            if (r.left < minLeft) minLeft = r.left;
            if (r.right > maxRight) maxRight = r.right;
        }

        const anchorCenterX = (minLeft + maxRight) / 2;
        let left = Math.round(anchorCenterX - popupW / 2);
        left = Math.max(margin, Math.min(left, vw - popupW - margin));

        const gap = 10;
        const spaceBelow = safeBottomLimit - (maxBottom + gap);
        const spaceAbove = (minTop - gap) - safeTopLimit;

        let top;
        if (spaceBelow >= naturalPopupH || (spaceBelow >= spaceAbove && spaceBelow >= 96)) {
            top = Math.round(maxBottom + gap);
            if (spaceBelow < naturalPopupH) {
                popup.style.maxHeight = Math.max(96, Math.floor(spaceBelow)) + 'px';
            }
        } else if (spaceAbove >= 96) {
            const effH = Math.min(naturalPopupH, Math.floor(spaceAbove));
            if (effH < naturalPopupH) {
                popup.style.maxHeight = effH + 'px';
            }
            top = Math.round(minTop - effH - gap);
        } else {
            top = Math.max(safeTopLimit, Math.round(safeBottomLimit - naturalPopupH));
        }

        popup.style.left = left + 'px';
        popup.style.right = 'auto';
        popup.style.width = popupW + 'px';
        popup.style.top = top + 'px';
        popup.style.visibility = 'visible';
    }

    function openLugatPopup(selectionObj, opts) {
        if (!selectionObj || !Array.isArray(selectionObj.entries) || selectionObj.entries.length === 0) {
            return;
        }
        const els = ctx.els;
        const state = ctx.state;
        const showActionBar = !!(opts && opts.showActionBar);
        const anchorEls = opts && opts.anchorEls ? opts.anchorEls : null;
        if (els.mealPopup) els.mealPopup.classList.add('hidden');
        state.mealPopupOpen = false;
        state.activeSelection = selectionObj;
        state.lugatOpen = true;
        state.actionBarOpen = showActionBar;
        renderLugatPopupContent(selectionObj);
        if (els.selectionActionBar) {
            els.selectionActionBar.classList.toggle('hidden', !showActionBar);
        }
        positionLugatPopupNearWord(anchorEls, showActionBar);

        if (state.splitViewOpen && state.splitViewMode === 'osmanlica') {
            syncSplitOsmanlicaToSelection(selectionObj);
        }
    }

    function positionArabicHandlesAndMealPopup(hlEls, opts) {
        const els = ctx.els;
        const showHandles = !!(opts && opts.showHandles);
        const showActionBar = !!(opts && opts.showActionBar);
        removeSelectionHandles();
        if (!hlEls || hlEls.length === 0) return;

        const rects = [];
        for (let i = 0; i < hlEls.length; i++) {
            const list = hlEls[i].getClientRects();
            for (let j = 0; j < list.length; j++) {
                if (list[j].width > 0 && list[j].height > 0) {
                    rects.push(list[j]);
                }
            }
        }
        if (rects.length === 0) return;

        let minTop = rects[0].top;
        let maxBottom = rects[0].bottom;
        let minLeft = rects[0].left;
        let maxRight = rects[0].right;
        let firstLineRect = rects[0];
        let lastLineRect = rects[0];

        for (let i = 1; i < rects.length; i++) {
            const r = rects[i];
            if (r.top < minTop) {
                minTop = r.top;
                firstLineRect = r;
            }
            if (r.bottom > maxBottom) {
                maxBottom = r.bottom;
                lastLineRect = r;
            }
            if (r.left < minLeft) minLeft = r.left;
            if (r.right > maxRight) maxRight = r.right;
        }

        if (showHandles) {
            const hStart = document.createElement('div');
            hStart.className = 'rn-selection-handle handle-start';
            hStart.style.left = Math.max(4, Math.round(firstLineRect.left - 8)) + 'px';
            hStart.style.top = Math.round(firstLineRect.bottom + 1) + 'px';

            const hEnd = document.createElement('div');
            hEnd.className = 'rn-selection-handle handle-end';
            hEnd.style.left = Math.min(window.innerWidth - 19, Math.round(lastLineRect.right - 7)) + 'px';
            hEnd.style.top = Math.round(lastLineRect.bottom + 1) + 'px';

            document.body.appendChild(hStart);
            document.body.appendChild(hEnd);
        }

        const popup = els.mealPopup;
        if (!popup) return;

        popup.style.visibility = 'hidden';
        popup.style.maxHeight = '36vh';
        popup.classList.remove('hidden');

        const margin = 12;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const actionBarH = showActionBar && els.selectionActionBar ? (els.selectionActionBar.offsetHeight || 54) : 0;
        const safeBottomLimit = vh - actionBarH - 20;
        const appBarEl = document.querySelector('.app-bar');
        const safeTopLimit = (appBarEl ? Math.max(8, appBarEl.getBoundingClientRect().bottom) : 56) + 8;

        const popupRect = popup.getBoundingClientRect();
        const popupW = Math.min(popupRect.width || (vw - margin * 2), vw - margin * 2);
        const naturalPopupH = popupRect.height || 100;

        const anchorCenterX = (minLeft + maxRight) / 2;
        let left = Math.round(anchorCenterX - popupW / 2);
        left = Math.max(margin, Math.min(left, vw - popupW - margin));

        const gapBelow = showHandles ? 18 : 10;
        const spaceBelow = safeBottomLimit - (maxBottom + gapBelow);
        const spaceAbove = (minTop - 12) - safeTopLimit;

        let top;
        if (spaceBelow >= naturalPopupH || (spaceBelow >= spaceAbove && spaceBelow >= 72)) {
            top = Math.round(maxBottom + gapBelow);
            if (spaceBelow < naturalPopupH) {
                popup.style.maxHeight = Math.max(72, Math.floor(spaceBelow)) + 'px';
            }
        } else if (spaceAbove >= 72) {
            const availH = Math.min(naturalPopupH, Math.floor(spaceAbove));
            if (availH < naturalPopupH) {
                popup.style.maxHeight = availH + 'px';
            }
            top = Math.round(minTop - availH - 12);
        } else {
            top = Math.max(safeTopLimit, Math.round(safeBottomLimit - naturalPopupH));
        }

        popup.style.left = left + 'px';
        popup.style.right = 'auto';
        popup.style.width = popupW + 'px';
        popup.style.top = top + 'px';
        popup.style.visibility = 'visible';
    }

    function openMealPopup(selectionObj, hlSpans, opts) {
        const els = ctx.els;
        const state = ctx.state;
        const showActionBar = !!(opts && opts.showActionBar);
        const showHandles = !!(opts && opts.showHandles);
        if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
        state.lugatOpen = false;
        state.activeSelection = selectionObj;
        state.mealPopupOpen = true;
        state.actionBarOpen = showActionBar;

        const entry = selectionObj.mealEntry;
        if (entry && entry.meaning) {
            els.mealPopupText.textContent = entry.meaning;
            els.mealPopupText.classList.remove('meal-popup-empty');
        } else {
            els.mealPopupText.textContent = 'Bu Arapça ifade için doğrudan meal kaydı bulunamadı. İfadeye uzun basıp "Geçiş > Ayet-Hadis Meali" seçeneğiyle bölümün tüm meallerini inceleyebilirsiniz.';
            els.mealPopupText.classList.add('meal-popup-empty');
        }

        const bmKey = selectionObj.bookId + ':' + selectionObj.blockId;
        els.btnSelIsaret.classList.toggle('active', !!state.persisted.bookmarks[bmKey]);

        if (els.selectionActionBar) {
            els.selectionActionBar.classList.toggle('hidden', !showActionBar);
        }
        positionArabicHandlesAndMealPopup(hlSpans, {
            showHandles: showHandles,
            showActionBar: showActionBar
        });

        if (state.splitViewOpen && state.splitViewMode === 'osmanlica') {
            syncSplitOsmanlicaToSelection(selectionObj);
        }
    }

    function closeOttomanReadingPopup() {
        if (!ctx) return;
        ctx.state.ottomanReadingOpen = false;
        if (ctx.els.ottomanReadingPopup) {
            ctx.els.ottomanReadingPopup.classList.add('hidden');
        }
    }

    function openOttomanReadingPopup(readingText, anchorEls) {
        if (!ctx || !readingText) return;
        const els = ctx.els;
        const state = ctx.state;
        const popup = els.ottomanReadingPopup;
        const textEl = els.ottomanReadingText;
        if (!popup || !textEl) return;

        if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
        if (els.mealPopup) els.mealPopup.classList.add('hidden');
        if (els.selectionActionBar) els.selectionActionBar.classList.add('hidden');
        if (global.RisaleHighlights) global.RisaleHighlights.closeHighlightColorPopover();
        state.lugatOpen = false;
        state.mealPopupOpen = false;
        state.actionBarOpen = false;
        state.ottomanReadingOpen = true;

        textEl.textContent = readingText;

        const vw = window.innerWidth || 360;
        const vh = window.innerHeight || 640;
        const margin = 12;
        const headerEl = document.querySelector('.app-bar');
        const headerRect = headerEl && !document.body.classList.contains('reader-bar-hidden')
            ? headerEl.getBoundingClientRect()
            : null;
        const safeTop = Math.max(margin, headerRect ? Math.ceil(headerRect.bottom + 6) : margin);
        const safeBottom = vh - margin;

        popup.style.visibility = 'hidden';
        popup.style.left = margin + 'px';
        popup.style.top = safeTop + 'px';
        popup.classList.remove('hidden');

        const pRect = popup.getBoundingClientRect();
        const pw = Math.min(pRect.width || 120, vw - margin * 2);
        const ph = pRect.height || 38;

        const rects = [];
        if (anchorEls && anchorEls.length > 0) {
            for (let i = 0; i < anchorEls.length; i++) {
                const list = anchorEls[i].getClientRects();
                for (let j = 0; j < list.length; j++) {
                    if (list[j].width > 0 && list[j].height > 0) rects.push(list[j]);
                }
            }
        }

        if (rects.length === 0) {
            popup.style.left = Math.round((vw - pw) / 2) + 'px';
            popup.style.top = Math.round(safeTop + 12) + 'px';
            popup.style.visibility = 'visible';
            return;
        }

        let minTop = rects[0].top;
        let maxBottom = rects[0].bottom;
        let minLeft = rects[0].left;
        let maxRight = rects[0].right;
        for (let i = 1; i < rects.length; i++) {
            const r = rects[i];
            if (r.top < minTop) minTop = r.top;
            if (r.bottom > maxBottom) maxBottom = r.bottom;
            if (r.left < minLeft) minLeft = r.left;
            if (r.right > maxRight) maxRight = r.right;
        }

        const anchorCenterX = (minLeft + maxRight) / 2;
        const left = Math.max(margin, Math.min(Math.round(anchorCenterX - pw / 2), vw - pw - margin));
        const gap = 8;

        let top;
        if (minTop - gap - ph >= safeTop) {
            top = Math.round(minTop - ph - gap);
        } else if (maxBottom + gap + ph <= safeBottom) {
            top = Math.round(maxBottom + gap);
        } else {
            top = Math.max(safeTop, Math.round(safeBottom - ph));
        }

        popup.style.left = left + 'px';
        popup.style.top = top + 'px';
        popup.style.visibility = 'visible';
    }

    function closeLugatPopup() {
        if (!ctx) return;
        const state = ctx.state;
        const els = ctx.els;
        state.lugatOpen = false;
        state.mealPopupOpen = false;
        state.ottomanReadingOpen = false;
        state.actionBarOpen = false;
        state.activeSelection = null;
        if (global.RisaleHighlights) global.RisaleHighlights.closeHighlightColorPopover();
        clearLugatHighlight();
        if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
        if (els.mealPopup) els.mealPopup.classList.add('hidden');
        if (els.ottomanReadingPopup) els.ottomanReadingPopup.classList.add('hidden');
        if (els.selectionActionBar) els.selectionActionBar.classList.add('hidden');
    }

    /* ==================== LÜGAT ARAMA MODALI (SON ARANANLAR + ANLAMDA ARA) ==================== */
    function loadLugatRecent() {
        try {
            const raw = localStorage.getItem(LUGAT_RECENT_KEY);
            if (!raw) return [];
            const arr = JSON.parse(raw);
            return Array.isArray(arr) ? arr.filter(function (s) { return typeof s === 'string' && s.trim().length > 0; }) : [];
        } catch (e) {
            return [];
        }
    }

    function saveLugatRecentWord(word) {
        const w = (word || '').trim();
        if (w.length < 2) return;
        const list = loadLugatRecent().filter(function (x) { return x.toLocaleLowerCase('tr-TR') !== w.toLocaleLowerCase('tr-TR'); });
        list.unshift(w);
        try {
            localStorage.setItem(LUGAT_RECENT_KEY, JSON.stringify(list.slice(0, MAX_LUGAT_RECENT)));
        } catch (e) {}
        renderLugatRecentChips();
    }

    function clearLugatRecent() {
        try { localStorage.removeItem(LUGAT_RECENT_KEY); } catch (e) {}
        renderLugatRecentChips();
    }

    function renderLugatRecentChips() {
        if (!ctx || !ctx.els.lugatRecentWrap || !ctx.els.lugatRecentList) return;
        const list = loadLugatRecent();
        if (list.length === 0) {
            ctx.els.lugatRecentWrap.classList.add('hidden');
            ctx.els.lugatRecentList.innerHTML = '';
            return;
        }
        const esc = global.RisaleParser.escapeHtml;
        ctx.els.lugatRecentWrap.classList.remove('hidden');
        ctx.els.lugatRecentList.innerHTML = list.map(function (w) {
            return '<button class="lugat-recent-chip" type="button" data-lugat-recent="' + esc(w) + '">' + esc(w) + '</button>';
        }).join('');
    }

    function renderLugatSearchResults(res) {
        const els = ctx.els;
        if (!els.lugatSearchResults || !els.lugatSearchStatus) return;

        if (!res || !res.query) {
            els.lugatSearchStatus.textContent = 'Lügat içinde aramak için bir kelime veya tamlama yazın.';
            els.lugatSearchResults.innerHTML = '<div class="lugat-search-empty">Aramak istediğiniz kelimeyi yazın veya son arananlardan seçin.</div>';
            return;
        }

        if (!res.entries || res.entries.length === 0) {
            els.lugatSearchStatus.textContent = '"' + res.query + '" için 0 sonuç';
            els.lugatSearchResults.innerHTML = '<div class="lugat-search-empty">Lügatta bulunamadı</div>';
            return;
        }

        const countText = res.totalMatches > res.entries.length
            ? res.totalMatches + ' sonuç bulundu (ilk ' + res.entries.length + ' gösteriliyor)'
            : res.totalMatches + ' sonuç bulundu';
        els.lugatSearchStatus.textContent = countText;

        const esc = global.RisaleParser.escapeHtml;
        const toUpper = global.RisaleLugat.toTurkishUpper;
        let html = '';
        for (let i = 0; i < res.entries.length; i++) {
            const e = res.entries[i];
            html += '<article class="lugat-search-card">' +
                '<div class="lugat-search-card-head">' +
                '<span class="lugat-search-card-word">' + esc(toUpper(e.headword)) + '</span>' +
                (e.matchedInMeaning ? '<span class="lugat-meaning-badge">Anlamda</span>' : '') +
                (e.arabic ? '<span class="lugat-search-card-arabic" dir="rtl">' + esc(e.arabic) + '</span>' : '') +
                '</div>' +
                '<div class="lugat-search-card-meaning">' + esc(e.meaning || 'Anlam bilgisi bulunamadı.') + '</div>' +
                '</article>';
        }
        els.lugatSearchResults.innerHTML = html;
        els.lugatSearchResults.scrollTop = 0;
    }

    async function runLugatModalSearch(query, recordHistory) {
        if (!global.RisaleLugat || typeof global.RisaleLugat.searchEntries !== 'function') return;
        const els = ctx.els;
        const state = ctx.state;
        const trimmed = (query || '').trim();
        if (els.btnClearLugatSearch) {
            els.btnClearLugatSearch.classList.toggle('hidden', trimmed.length === 0);
        }

        if (lugatSearchCancelToken) {
            lugatSearchCancelToken.canceled = true;
            lugatSearchCancelToken = null;
        }

        const seq = ++state.lugatSearchSeq;
        if (!trimmed) {
            renderLugatSearchResults({ query: '', totalMatches: 0, entries: [] });
            return;
        }

        const searchInMeaning = !!(els.chkLugatSearchMeaning && els.chkLugatSearchMeaning.checked);
        const token = { canceled: false };
        lugatSearchCancelToken = token;

        if (els.lugatSearchStatus) {
            els.lugatSearchStatus.textContent = searchInMeaning ? 'Anlamlar taranıyor...' : 'Aranıyor...';
        }

        try {
            const res = await global.RisaleLugat.searchEntries(trimmed, {
                limit: 80,
                searchInMeaning: searchInMeaning,
                cancelToken: token,
                onProgress: function (p) {
                    if (token.canceled || seq !== state.lugatSearchSeq) return;
                    if (els.lugatSearchStatus) {
                        els.lugatSearchStatus.textContent = 'Anlamlarda taranıyor: ' + p.current + '/' + p.total + '...';
                    }
                }
            });
            if (token.canceled || res.canceled || seq !== state.lugatSearchSeq) return;
            renderLugatSearchResults(res);
            if (recordHistory !== false && res.entries && res.entries.length > 0 && trimmed.length >= 2) {
                saveLugatRecentWord(trimmed);
            }
        } catch (err) {
            if (token.canceled || seq !== state.lugatSearchSeq) return;
            if (els.lugatSearchStatus) els.lugatSearchStatus.textContent = 'Arama sırasında hata oluştu.';
            if (els.lugatSearchResults) {
                els.lugatSearchResults.innerHTML = '<div class="lugat-search-empty">Sonuç bulunamadı</div>';
            }
        }
    }

    function openLugatSearchModal(initialQuery) {
        const els = ctx.els;
        const state = ctx.state;
        if (!els.lugatSearchModal || !els.lugatSearchBackdrop || !els.lugatSearchInput) return;

        if (global.RisaleHighlights) {
            global.RisaleHighlights.closeHighlightColorPopover();
        }
        const word = (initialQuery || '').trim();
        state.lugatSearchOpen = true;
        els.lugatSearchBackdrop.classList.remove('hidden');
        els.lugatSearchModal.classList.remove('hidden');
        els.lugatSearchInput.value = word;
        renderLugatRecentChips();
        runLugatModalSearch(word, true);
    }

    function closeLugatSearchModal() {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.lugatSearchOpen) return;
        state.lugatSearchOpen = false;
        if (lugatSearchCancelToken) {
            lugatSearchCancelToken.canceled = true;
            lugatSearchCancelToken = null;
        }
        if (state.lugatSearchTimer) {
            clearTimeout(state.lugatSearchTimer);
            state.lugatSearchTimer = null;
        }
        if (els.lugatSearchInput) els.lugatSearchInput.blur();
        if (els.lugatSearchBackdrop) els.lugatSearchBackdrop.classList.add('hidden');
        if (els.lugatSearchModal) els.lugatSearchModal.classList.add('hidden');
    }

    /* ==================== NOT MODALI ==================== */
    function resolveNoteSelectionSnapshot(explicitSel) {
        const state = ctx.state;
        const base = explicitSel || state.activeSelection;
        if (!base) return null;

        const bookId = base.bookId || (state.activeBook && state.activeBook.meta ? state.activeBook.meta.id : '');
        if (!bookId) return null;

        let blockId = base.blockId || '';
        let blockEl = base.blockEl && base.blockEl.nodeType === Node.ELEMENT_NODE
            ? (base.blockEl.matches('[data-block-id]') ? base.blockEl : base.blockEl.closest('[data-block-id]'))
            : null;
        if (!blockId && blockEl) {
            blockId = blockEl.dataset.blockId || '';
        }
        if (!blockId && typeof ctx.detectVisibleAnchorBlock === 'function') {
            const visibleAnchor = ctx.detectVisibleAnchorBlock();
            if (visibleAnchor && visibleAnchor.blockId) {
                blockId = visibleAnchor.blockId;
            }
        }
        if (!blockId) return null;

        if (!blockEl && ctx.els.readerContent) {
            blockEl = ctx.els.readerContent.querySelector('[data-block-id="' + blockId + '"]');
        }

        const blockMeta = typeof ctx.findBlockMetaById === 'function' ? ctx.findBlockMetaById(blockId) : null;
        let chapterIndex = typeof base.chapterIndex === 'number' ? base.chapterIndex : NaN;
        if (isNaN(chapterIndex) && blockEl) {
            const sec = blockEl.closest('[data-chapter-index]');
            if (sec) chapterIndex = parseInt(sec.dataset.chapterIndex, 10);
        }
        if (isNaN(chapterIndex)) {
            chapterIndex = state.activeChapterIndex || 0;
        }

        const chapterObj = state.activeBook && state.activeBook.chapters
            ? state.activeBook.chapters[chapterIndex]
            : null;
        const sectionTitle = (chapterObj && chapterObj.title)
            || base.sectionTitle
            || (blockMeta && blockMeta.sectionTitle)
            || '';
        const page = base.page
            || (blockMeta && blockMeta.page)
            || (typeof ctx.detectCurrentVisiblePage === 'function' ? ctx.detectCurrentVisiblePage() : '')
            || '';
        const matchedText = String(base.matchedText || base.clickedWord || '').trim();

        return {
            bookId: bookId,
            blockId: blockId,
            chapterIndex: chapterIndex,
            sectionTitle: sectionTitle,
            page: page,
            matchedText: matchedText
        };
    }

    function generateUniqueNoteId() {
        return 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    }

    function openNoteModalForSelection(explicitSel) {
        const snapshot = resolveNoteSelectionSnapshot(explicitSel);
        if (!snapshot) {
            ctx.showToast('Not eklemek için önce bir metin seçin');
            return;
        }
        const els = ctx.els;
        // Yeni not eklerken aktif düzenleme ID'sini kesin olarak sıfırla (eski notun üzerine yazma!)
        ctx.state.editingNoteId = null;
        ctx.state.noteSelectionSnapshot = snapshot;

        els.noteModalTitle.textContent = 'Not Ekle';
        els.noteModalQuote.textContent = snapshot.matchedText + (snapshot.page ? ' (Sayfa ' + snapshot.page + ')' : '');
        els.noteModalInput.value = '';
        els.btnDeleteNote.classList.add('hidden');

        ctx.state.noteModalOpen = true;
        els.noteModalBackdrop.classList.remove('hidden');
        els.noteModal.classList.remove('hidden');
        setTimeout(function () {
            if (ctx.state.noteModalOpen && els.noteModalInput) {
                els.noteModalInput.focus();
            }
        }, 40);
    }

    function openNoteModalForEdit(noteId) {
        if (!noteId || !ctx || !ctx.state.persisted.notes) return;
        const existing = ctx.state.persisted.notes[noteId];
        if (!existing) return;

        const els = ctx.els;
        ctx.state.editingNoteId = noteId;
        ctx.state.noteSelectionSnapshot = {
            bookId: existing.bookId,
            blockId: existing.blockId,
            chapterIndex: typeof existing.chapterIndex === 'number' ? existing.chapterIndex : 0,
            sectionTitle: existing.sectionTitle || '',
            page: existing.page || '',
            matchedText: existing.quote || ''
        };

        els.noteModalTitle.textContent = 'Notu Düzenle';
        els.noteModalQuote.textContent = (existing.quote || '') + (existing.page ? ' (Sayfa ' + existing.page + ')' : '');
        els.noteModalInput.value = existing.text || '';
        els.btnDeleteNote.classList.remove('hidden');

        ctx.state.noteModalOpen = true;
        els.noteModalBackdrop.classList.remove('hidden');
        els.noteModal.classList.remove('hidden');
        setTimeout(function () {
            if (ctx.state.noteModalOpen && els.noteModalInput) {
                els.noteModalInput.focus();
            }
        }, 40);
    }

    function closeNoteModal() {
        ctx.state.noteModalOpen = false;
        ctx.state.editingNoteId = null;
        ctx.state.noteSelectionSnapshot = null;
        ctx.els.noteModalBackdrop.classList.add('hidden');
        ctx.els.noteModal.classList.add('hidden');
    }

    /* ==================== PAYLAŞ & GÖRSEL ALINTI KARTI (PNG) ==================== */
    const QUOTE_CARD_THEMES = {
        cream: {
            bgTop: '#f9f3e3',
            bgBottom: '#efe1c1',
            border: '#c99a45',
            emblem: '#8b2635',
            text: '#231914',
            subText: '#5e4637',
            citation: '#7c2d23',
            footer: 'rgba(124, 45, 35, 0.72)'
        },
        night: {
            bgTop: '#1c1816',
            bgBottom: '#110e0d',
            border: '#c99a45',
            emblem: '#f5c542',
            text: '#f5ede0',
            subText: '#cbbca4',
            citation: '#f5c542',
            footer: 'rgba(245, 197, 66, 0.72)'
        },
        burgundy: {
            bgTop: '#4c161c',
            bgBottom: '#2a0d11',
            border: '#e5bc69',
            emblem: '#f5c542',
            text: '#fdf6e7',
            subText: '#e6d3b3',
            citation: '#f5c542',
            footer: 'rgba(245, 224, 178, 0.78)'
        }
    };

    function wrapCanvasLines(c2d, text, maxWidth) {
        const paragraphs = String(text || '').replace(/\r/g, '').split('\n');
        const lines = [];
        for (let p = 0; p < paragraphs.length; p++) {
            const para = paragraphs[p].trim();
            if (!para) {
                lines.push('');
                continue;
            }
            const words = para.split(/\s+/);
            let cur = '';
            for (let w = 0; w < words.length; w++) {
                const candidate = cur ? (cur + ' ' + words[w]) : words[w];
                if (c2d.measureText(candidate).width <= maxWidth) {
                    cur = candidate;
                } else {
                    if (cur) lines.push(cur);
                    cur = words[w];
                }
            }
            if (cur) lines.push(cur);
        }
        return lines;
    }

    function renderQuoteCardCanvas(canvas, payload, themeKey) {
        if (!canvas || !payload) return;
        const theme = QUOTE_CARD_THEMES[themeKey] || QUOTE_CARD_THEMES.cream;
        const W = 1080;
        const H = 1350;
        canvas.width = W;
        canvas.height = H;
        const c2d = canvas.getContext('2d');
        if (!c2d) return;

        // Arka plan gradyanı
        const grad = c2d.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, theme.bgTop);
        grad.addColorStop(1, theme.bgBottom);
        c2d.fillStyle = grad;
        c2d.fillRect(0, 0, W, H);

        // Çift dekoratif çerçeve
        c2d.strokeStyle = theme.border;
        c2d.lineWidth = 4;
        c2d.strokeRect(48, 48, W - 96, H - 96);
        c2d.lineWidth = 1.5;
        c2d.globalAlpha = 0.55;
        c2d.strokeRect(64, 64, W - 128, H - 128);
        c2d.globalAlpha = 1;

        // Üst amblem
        c2d.fillStyle = theme.emblem;
        c2d.font = '56px Georgia, serif';
        c2d.textAlign = 'center';
        c2d.textBaseline = 'middle';
        c2d.fillText('✽', W / 2, 148);

        // Üst çizgi
        c2d.strokeStyle = theme.border;
        c2d.globalAlpha = 0.45;
        c2d.lineWidth = 2;
        c2d.beginPath();
        c2d.moveTo(W / 2 - 140, 198);
        c2d.lineTo(W / 2 + 140, 198);
        c2d.stroke();
        c2d.globalAlpha = 1;

        // Ana alıntı metni (metin uzunluğuna göre otomatik punto uyarlama)
        const quoteText = (payload.quote || '').trim().slice(0, 620);
        const maxTextW = W - 200;
        let fontSize = 46;
        if (quoteText.length > 360) fontSize = 34;
        else if (quoteText.length > 220) fontSize = 38;
        else if (quoteText.length > 120) fontSize = 42;

        const isArabic = /[\u0600-\u06FF]/.test(quoteText) && !/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(quoteText);
        c2d.direction = isArabic ? 'rtl' : 'ltr';
        c2d.fillStyle = theme.text;
        c2d.font = (isArabic ? '' : 'italic ') + fontSize + 'px Georgia, "Times New Roman", serif';
        const quoteLines = wrapCanvasLines(c2d, '“' + quoteText + '”', maxTextW).slice(0, 14);
        const lineH = Math.round(fontSize * 1.52);

        // Varsa kısa anlam/meal
        let extraLines = [];
        const extraFontSize = 30;
        const extraLineH = 44;
        if (payload.extraText) {
            c2d.direction = 'ltr';
            c2d.font = extraFontSize + 'px Georgia, serif';
            extraLines = wrapCanvasLines(c2d, payload.extraText.trim().slice(0, 260), maxTextW).slice(0, 5);
        }

        const totalBlockH = (quoteLines.length * lineH) + (extraLines.length > 0 ? (34 + extraLines.length * extraLineH) : 0);
        const availTop = 240;
        const availBottom = 1090;
        let y = Math.max(availTop, Math.round((availTop + availBottom - totalBlockH) / 2));

        // Alıntı satırlarını çiz
        c2d.direction = isArabic ? 'rtl' : 'ltr';
        c2d.fillStyle = theme.text;
        c2d.font = (isArabic ? '' : 'italic ') + fontSize + 'px Georgia, "Times New Roman", serif';
        for (let i = 0; i < quoteLines.length; i++) {
            c2d.fillText(quoteLines[i], W / 2, y + i * lineH);
        }
        y += quoteLines.length * lineH;

        // Ek meal/anlam satırları
        if (extraLines.length > 0) {
            y += 30;
            c2d.direction = 'ltr';
            c2d.fillStyle = theme.subText;
            c2d.font = extraFontSize + 'px Georgia, serif';
            for (let i = 0; i < extraLines.length; i++) {
                c2d.fillText(extraLines[i], W / 2, y + i * extraLineH);
            }
        }

        // Alt kaynakça çizgisi & kaynakça metni
        c2d.direction = 'ltr';
        c2d.strokeStyle = theme.border;
        c2d.globalAlpha = 0.45;
        c2d.lineWidth = 2;
        c2d.beginPath();
        c2d.moveTo(W / 2 - 170, 1132);
        c2d.lineTo(W / 2 + 170, 1132);
        c2d.stroke();
        c2d.globalAlpha = 1;

        c2d.fillStyle = theme.citation;
        c2d.font = '700 32px Georgia, serif';
        c2d.fillText(payload.citation || payload.bookTitle || 'Risale-i Nur Külliyatı', W / 2, 1188);

        c2d.fillStyle = theme.footer;
        c2d.font = '600 22px sans-serif';
        c2d.fillText("Kur'an-ı Kerim ve Sünnet'e Göre Risale-i Nur", W / 2, 1244);
    }

    function openShareModal(selectionObj) {
        if (!ctx || !selectionObj) return;
        const els = ctx.els;
        const state = ctx.state;

        const lines = [];
        lines.push(selectionObj.matchedText);
        let extraText = '';
        if (selectionObj.isArabic && selectionObj.mealEntry && selectionObj.mealEntry.meaning) {
            extraText = selectionObj.mealEntry.meaning;
            lines.push('');
            lines.push(extraText);
        } else {
            const activeEntry = selectionObj.entries && selectionObj.entries[selectionObj.activeEntryIndex || 0];
            if (activeEntry) {
                extraText = global.RisaleLugat.toTurkishUpper(activeEntry.headword) + ': ' + activeEntry.meaning;
                lines.push('');
                lines.push(global.RisaleLugat.toTurkishUpper(activeEntry.headword) +
                    (activeEntry.arabic ? ' (' + activeEntry.arabic + ')' : ''));
                lines.push(activeEntry.meaning);
            }
        }
        const citation = ctx.buildCopyCitation(selectionObj.page) || ('(' + selectionObj.bookTitle + (selectionObj.page ? ', ' + selectionObj.page : '') + ')');
        lines.push('');
        lines.push(citation);

        state.sharePayload = {
            bookTitle: selectionObj.bookTitle || 'Risale-i Nur',
            quote: selectionObj.matchedText || selectionObj.clickedWord || '',
            extraText: extraText,
            citation: citation,
            plainText: lines.join('\n')
        };
        state.shareCardTheme = state.shareCardTheme || 'cream';
        state.shareModalOpen = true;

        if (els.shareModalBackdrop) els.shareModalBackdrop.classList.remove('hidden');
        if (els.shareQuoteModal) {
            els.shareQuoteModal.classList.remove('hidden');
            els.shareQuoteModal.querySelectorAll('[data-card-theme]').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.cardTheme === state.shareCardTheme);
            });
        }
        if (els.quoteCardCanvas) {
            renderQuoteCardCanvas(els.quoteCardCanvas, state.sharePayload, state.shareCardTheme);
        }
    }

    function closeShareModal() {
        if (!ctx) return;
        ctx.state.shareModalOpen = false;
        ctx.state.sharePayload = null;
        if (ctx.els.shareModalBackdrop) ctx.els.shareModalBackdrop.classList.add('hidden');
        if (ctx.els.shareQuoteModal) ctx.els.shareQuoteModal.classList.add('hidden');
    }

    function sharePlainTextFromModal() {
        const p = ctx.state.sharePayload;
        if (!p) return;
        closeShareModal();
        if (global.AndroidBridge && typeof global.AndroidBridge.shareText === 'function') {
            global.AndroidBridge.shareText(p.bookTitle, p.plainText);
        } else {
            ctx.copyTextToClipboard(p.plainText);
            ctx.showToast('Paylaşım metni panoya kopyalandı');
        }
    }

    function shareQuoteCardPngFromModal() {
        const p = ctx.state.sharePayload;
        const canvas = ctx.els.quoteCardCanvas;
        if (!p || !canvas) return;
        renderQuoteCardCanvas(canvas, p, ctx.state.shareCardTheme || 'cream');
        const dataUrl = canvas.toDataURL('image/png');
        const caption = p.citation;
        closeShareModal();

        if (global.AndroidBridge && typeof global.AndroidBridge.shareImageBase64 === 'function') {
            try {
                global.AndroidBridge.shareImageBase64(dataUrl, p.bookTitle, caption);
                return;
            } catch (e) {
                ctx.showToast('Görsel kart paylaşılamadı');
                return;
            }
        }

        try {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = 'risale-alinti-karti.png';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            ctx.showToast('Alıntı kartı PNG olarak indirildi');
        } catch (e) {
            ctx.showToast('Alıntı kartı oluşturulamadı');
        }
    }

    /* ==================== GEÇİŞ İNDEKSİ & PARALEL DİL MOTORU (TR ↔ OSM ↔ AR) ==================== */
    const gecisIndexCache = new Map();
    let activeGecisOpenFullPayload = null;
    let parallelTransitionBusy = false;

    async function loadGecisIndex(bookMeta) {
        if (!bookMeta || !bookMeta.gecisIndexPath) return null;
        if (gecisIndexCache.has(bookMeta.id)) {
            return gecisIndexCache.get(bookMeta.id);
        }
        const promise = (async function () {
            try {
                const res = await fetch(bookMeta.gecisIndexPath);
                if (!res.ok) return null;
                const buf = await res.arrayBuffer();
                const u8 = new Uint8Array(buf);
                const count = Math.floor(u8.length / 5);
                if (count <= 0) return null;
                const records = new Array(count);
                for (let i = 0; i < count; i++) {
                    const p = i * 5;
                    const off = (u8[p]) | (u8[p + 1] << 8) | (u8[p + 2] << 16);
                    const key = (u8[p + 3]) | (u8[p + 4] << 8);
                    records[i] = { off: off, key: key };
                }
                return {
                    records: records,
                    maxOff: records[count - 1].off
                };
            } catch (e) {
                return null;
            }
        })();
        gecisIndexCache.set(bookMeta.id, promise);
        const parsed = await promise;
        gecisIndexCache.set(bookMeta.id, parsed);
        return parsed;
    }

    function findRecordAtOrBeforeOffset(records, targetOff) {
        let lo = 0;
        let hi = records.length - 1;
        let ans = 0;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (records[mid].off <= targetOff) {
                ans = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        return ans;
    }

    function findRecordBySyncKey(records, syncKey) {
        let lo = 0;
        let hi = records.length - 1;
        let best = 0;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const k = records[mid].key;
            if (k === syncKey) return mid;
            if (k < syncKey) {
                best = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        if (best + 1 < records.length) {
            const d0 = Math.abs(records[best].key - syncKey);
            const d1 = Math.abs(records[best + 1].key - syncKey);
            if (d1 < d0) return best + 1;
        }
        return best;
    }

    function findBlockNearestRawOffset(book, targetRawOffset) {
        const blocks = book && Array.isArray(book.blocks) ? book.blocks : [];
        if (blocks.length === 0) return null;
        let lo = 0;
        let hi = blocks.length - 1;
        let best = 0;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const off = typeof blocks[mid].rawOffset === 'number' ? blocks[mid].rawOffset : 0;
            if (off <= targetRawOffset) {
                best = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        // gecisIndx ofsetleri genellikle ilgili başlık/paragrafın hemen öncesindeki satır sonunu işaret eder;
        // hedef ofset mevcut bloğun sonuna yakınsa veya hemen ardından bir başlık/yeni bölüm geliyorsa sonraki bloğu seç.
        const cur = blocks[best];
        if (cur && best + 1 < blocks.length) {
            const curOff = cur.rawOffset || 0;
            const curLen = Math.max(1, cur.rawLength || 0);
            const curEnd = curOff + curLen;
            const posRatio = (targetRawOffset - curOff) / curLen;

            let nextIdx = best + 1;
            while (nextIdx < blocks.length && (blocks[nextIdx].type === 'divider' || blocks[nextIdx].type === 'page')) {
                nextIdx++;
            }
            if (nextIdx < blocks.length) {
                const nxt = blocks[nextIdx];
                const distToNext = (nxt.rawOffset || 0) - targetRawOffset;
                const nextIsHeading = nxt.type === 'h1' || nxt.type === 'h2' || nxt.type === 'h3' || nxt.anchorIndex >= 0;
                if (targetRawOffset >= curEnd - 6 || (nextIsHeading && distToNext <= 220) || (posRatio >= 0.55 && distToNext <= 140)) {
                    best = nextIdx;
                }
            }
        }
        return blocks[best] || null;
    }

    function getSourceRawOffsetAndChapter(srcBook, srcInfo) {
        const info = srcInfo || {};
        let chapterIndex = typeof info.chapterIndex === 'number' ? info.chapterIndex : ctx.state.activeChapterIndex;
        let rawOffset = typeof info.rawOffset === 'number' && isFinite(info.rawOffset) ? info.rawOffset : -1;
        let blockObj = null;

        if (info.blockId && srcBook && Array.isArray(srcBook.blocks)) {
            blockObj = srcBook.blocks.find(function (b) { return b && b.id === info.blockId; }) || null;
            if (blockObj) {
                if (typeof blockObj.rawOffset === 'number') rawOffset = blockObj.rawOffset;
                if (typeof blockObj.chapterIndex === 'number') chapterIndex = blockObj.chapterIndex;
            }
        }

        if (rawOffset < 0 && srcBook && srcBook.chapters && srcBook.chapters[chapterIndex]) {
            const chBlocks = srcBook.chapters[chapterIndex].blocks || [];
            const firstContent = chBlocks.find(function (b) { return b && b.type !== 'page' && typeof b.rawOffset === 'number'; });
            if (firstContent) {
                rawOffset = firstContent.rawOffset;
                blockObj = firstContent;
            }
        }

        return {
            chapterIndex: Math.max(0, chapterIndex || 0),
            rawOffset: Math.max(0, rawOffset || 0),
            blockObj: blockObj
        };
    }

    async function resolveParallelLocation(srcBook, srcInfo, dstBook) {
        if (!srcBook || !dstBook) return { chapterIndex: 0, blockId: '', page: '', syncMethod: 'fallback' };
        const resolvedSrc = getSourceRawOffsetAndChapter(srcBook, srcInfo);

        // 1. Öncelik: Resmî gecisIndx (*.ind) ikili senkronizasyonu (paragrafa kadar birebir eşleştirme)
        if (srcBook.meta && srcBook.meta.gecisIndexPath && dstBook.meta && dstBook.meta.gecisIndexPath) {
            const pair = await Promise.all([
                loadGecisIndex(srcBook.meta),
                loadGecisIndex(dstBook.meta)
            ]);
            const srcIdx = pair[0];
            const dstIdx = pair[1];
            if (srcIdx && dstIdx && srcIdx.records.length > 0 && dstIdx.records.length > 0) {
                const srcScale = (srcIdx.maxOff > 0 && srcBook.rawLength > 0 && srcIdx.maxOff > srcBook.rawLength)
                    ? (srcIdx.maxOff / srcBook.rawLength)
                    : 1;
                const dstScale = (dstIdx.maxOff > 0 && dstBook.rawLength > 0 && dstIdx.maxOff > dstBook.rawLength)
                    ? (dstBook.rawLength / dstIdx.maxOff)
                    : 1;

                const effSrcOff = Math.round(resolvedSrc.rawOffset * srcScale);
                const sIdx = findRecordAtOrBeforeOffset(srcIdx.records, effSrcOff);
                const sRec = srcIdx.records[sIdx];
                let frac = 0;
                if (sIdx + 1 < srcIdx.records.length) {
                    const span = srcIdx.records[sIdx + 1].off - sRec.off;
                    if (span > 0) {
                        frac = Math.max(0, Math.min(1, (effSrcOff - sRec.off) / span));
                    }
                }

                const dIdx = findRecordBySyncKey(dstIdx.records, sRec.key);
                const dRec = dstIdx.records[dIdx];
                let rawDstOff = dRec.off;
                if (dRec.key === sRec.key && dIdx + 1 < dstIdx.records.length) {
                    const dSpan = dstIdx.records[dIdx + 1].off - dRec.off;
                    if (dSpan > 0 && dSpan < 25000) {
                        rawDstOff = Math.round(dRec.off + frac * dSpan);
                    }
                }
                const effDstOff = Math.round(rawDstOff * dstScale);
                const targetBlock = findBlockNearestRawOffset(dstBook, effDstOff);
                if (targetBlock) {
                    return {
                        chapterIndex: typeof targetBlock.chapterIndex === 'number' ? targetBlock.chapterIndex : 0,
                        blockId: targetBlock.id || '',
                        page: targetBlock.page || '',
                        syncMethod: 'gecisIndx',
                        syncId: sRec.key
                    };
                }
            }
        }

        // 2. Yedek: Bölüm sayısı birebir veya oransal eşleştirme (Kur'an ↔ Meal, indeks bulunmayan eserler)
        const srcTotalCh = Math.max(1, (srcBook.chapters || []).length);
        const dstTotalCh = Math.max(1, (dstBook.chapters || []).length);
        let dstChIdx;
        if (srcTotalCh === dstTotalCh) {
            dstChIdx = Math.max(0, Math.min(resolvedSrc.chapterIndex, dstTotalCh - 1));
        } else {
            const chRatio = srcTotalCh > 1 ? (resolvedSrc.chapterIndex / (srcTotalCh - 1)) : 0;
            dstChIdx = Math.max(0, Math.min(Math.round(chRatio * (dstTotalCh - 1)), dstTotalCh - 1));
        }

        const srcChapter = srcBook.chapters[resolvedSrc.chapterIndex];
        const dstChapter = dstBook.chapters[dstChIdx];
        let blockRatio = 0;
        if (srcChapter && resolvedSrc.blockObj) {
            const srcContent = (srcChapter.blocks || []).filter(function (b) { return b && b.type !== 'page' && b.type !== 'divider'; });
            const bi = srcContent.findIndex(function (b) { return b.id === resolvedSrc.blockObj.id; });
            if (bi >= 0 && srcContent.length > 1) {
                blockRatio = bi / (srcContent.length - 1);
            }
        }

        let targetBlock = null;
        if (dstChapter) {
            const dstContent = (dstChapter.blocks || []).filter(function (b) { return b && b.type !== 'page' && b.type !== 'divider'; });
            if (dstContent.length > 0) {
                const targetIdx = Math.max(0, Math.min(Math.round(blockRatio * (dstContent.length - 1)), dstContent.length - 1));
                targetBlock = dstContent[targetIdx];
            }
        }

        return {
            chapterIndex: dstChIdx,
            blockId: targetBlock ? (targetBlock.id || '') : '',
            page: targetBlock ? (targetBlock.page || '') : '',
            syncMethod: 'ratio'
        };
    }

    function getLangShortBadge(langKey) {
        if (langKey === 'os') return 'Osmanlıca';
        if (langKey === 'ar') return 'Arapça';
        return 'Türkçe';
    }

    function getParallelButtonPairForLang(curLang) {
        if (curLang === 'os') {
            return [
                { lang: 'tr', shortLabel: 'Tr', fullLabel: 'Türkçe' },
                { lang: 'ar', shortLabel: 'Ar', fullLabel: 'Arapça' }
            ];
        }
        if (curLang === 'ar') {
            return [
                { lang: 'os', shortLabel: 'Osm', fullLabel: 'Osmanlıca' },
                { lang: 'tr', shortLabel: 'Tr', fullLabel: 'Türkçe' }
            ];
        }
        return [
            { lang: 'os', shortLabel: 'Osm', fullLabel: 'Osmanlıca' },
            { lang: 'ar', shortLabel: 'Ar', fullLabel: 'Arapça' }
        ];
    }

    const PARALLEL_ALLOWED_SHELVES = new Set(['kulliyat', 'diger', 'osmanlica', 'arapca']);

    function isParallelAllowedForBook(bookMeta) {
        if (!bookMeta || !bookMeta.id) return false;
        return PARALLEL_ALLOWED_SHELVES.has(bookMeta.category || '');
    }

    function getAvailableParallelTargets(bookMeta) {
        if (!isParallelAllowedForBook(bookMeta)) return [];
        const curLang = typeof global.getBookLangKey === 'function' ? global.getBookLangKey(bookMeta) : 'tr';
        const pair = getParallelButtonPairForLang(curLang);
        const out = [];
        for (let i = 0; i < pair.length; i++) {
            const slot = pair[i];
            const targetId = typeof global.getParallelBookId === 'function'
                ? global.getParallelBookId(bookMeta.id, slot.lang)
                : null;
            if (!targetId || targetId === bookMeta.id) continue;
            const targetMeta = ctx && typeof ctx.getBookById === 'function' ? ctx.getBookById(targetId) : null;
            if (!targetMeta) continue;
            out.push({
                lang: slot.lang,
                shortLabel: slot.shortLabel,
                fullLabel: slot.fullLabel,
                targetBookId: targetId
            });
        }
        return out;
    }

    function applyDynamicLangButton(btnEl, slot) {
        if (!btnEl) return;
        if (!slot) {
            btnEl.classList.add('hidden');
            btnEl.classList.remove('active', 'unavailable');
            delete btnEl.dataset.targetLang;
            return;
        }
        btnEl.classList.remove('hidden', 'active', 'unavailable');
        btnEl.textContent = slot.shortLabel;
        btnEl.dataset.targetLang = slot.lang;
        btnEl.setAttribute('aria-label', slot.fullLabel + ' Metne Geç');
        btnEl.setAttribute('title', slot.fullLabel + ' Paralel Geçiş');
        btnEl.setAttribute('aria-disabled', 'false');
    }

    function updateParallelNavUi(bookMetaOverride) {
        if (!ctx) return;
        const state = ctx.state;
        const els = ctx.els;
        const inReader = state.view === 'reader';
        const meta = bookMetaOverride || (state.activeBook ? state.activeBook.meta : (state.activeBookId ? ctx.getBookById(state.activeBookId) : null));

        const available = (inReader && meta) ? getAvailableParallelTargets(meta) : [];
        const hasAnyParallel = available.length > 0;

        if (els.readerLangButtons) {
            els.readerLangButtons.classList.toggle('hidden', !hasAnyParallel);
        }
        applyDynamicLangButton(els.btnReaderOsm, available[0] || null);
        applyDynamicLangButton(els.btnReaderAr, available[1] || null);

        // Uzun basma alt seçim çubuğundaki "Geçiş" butonunu da aynı kurala bağla
        if (els.selectionActionBar) {
            const gecisBarBtn = els.selectionActionBar.querySelector('[data-sel-action="gecis"]');
            if (gecisBarBtn) {
                gecisBarBtn.classList.toggle('hidden', !hasAnyParallel);
            }
        }

        const stack = state.parallelReturnStack || [];
        if (els.btnParallelBack) {
            const showBack = inReader && stack.length > 0;
            els.btnParallelBack.classList.toggle('hidden', !showBack);
            if (showBack && els.parallelBackLabel) {
                const prev = stack[stack.length - 1];
                const langTxt = getLangShortBadge(prev.langKey);
                els.parallelBackLabel.textContent = prev.page ? (langTxt + ' • s.' + prev.page) : langTxt;
            }
        }
    }

    /* ==================== DİL GEÇİŞİ SONRASI İLK GÖRÜNÜR KELİME 3 SN VURGUSU ==================== */
    const LANG_SWITCH_WORD_REGEX = /[A-Za-zÀ-ÖØ-öø-ÿĀ-ž\u0130\u0131\u015E\u015F\u011E\u011F\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9]+(?:['’\-][A-Za-zÀ-ÖØ-öø-ÿĀ-ž\u0130\u0131\u015E\u015F\u011E\u011F\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9]+)*/g;
    const LANG_SWITCH_PURE_MARKS_REGEX = /^[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s]+$/;
    const LANG_SWITCH_HIGHLIGHT_MS = 3000;

    let langSwitchHighlightTimer = null;
    let langSwitchHighlightRaf1 = null;
    let langSwitchHighlightRaf2 = null;
    let langSwitchHighlightSeq = 0;
    let langSwitchHighlightRef = null; // { el: HTMLElement, wrapped: boolean }
    let langSwitchScrollCleanup = null;

    function normalizeLangSwitchWord(str) {
        return String(str || '')
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/[ىی]/g, 'ي')
            .replace(/ک/g, 'ك')
            .replace(/['’\-.,;:!?()«»"“”﴿﴾✽۞]/g, '')
            .trim()
            .toLocaleLowerCase('tr-TR');
    }

    function clearLangSwitchWordHighlight() {
        langSwitchHighlightSeq++;
        if (langSwitchHighlightTimer) {
            clearTimeout(langSwitchHighlightTimer);
            langSwitchHighlightTimer = null;
        }
        if (langSwitchHighlightRaf1) {
            cancelAnimationFrame(langSwitchHighlightRaf1);
            langSwitchHighlightRaf1 = null;
        }
        if (langSwitchHighlightRaf2) {
            cancelAnimationFrame(langSwitchHighlightRaf2);
            langSwitchHighlightRaf2 = null;
        }
        if (typeof langSwitchScrollCleanup === 'function') {
            try { langSwitchScrollCleanup(); } catch (e) {}
            langSwitchScrollCleanup = null;
        }
        if (langSwitchHighlightRef && langSwitchHighlightRef.el) {
            const el = langSwitchHighlightRef.el;
            const wrapped = !!langSwitchHighlightRef.wrapped;
            langSwitchHighlightRef = null;
            if (el.isConnected) {
                if (wrapped && el.parentNode) {
                    const parent = el.parentNode;
                    while (el.firstChild) {
                        parent.insertBefore(el.firstChild, el);
                    }
                    parent.removeChild(el);
                    try { parent.normalize(); } catch (e) {}
                } else {
                    el.classList.remove('lang-switch-word-highlight');
                }
            }
        }
    }

    function collectWordTokensInBlock(blockEl) {
        const tokens = [];
        if (!blockEl) return tokens;
        const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                if (!node || !node.nodeValue || !node.nodeValue.trim()) {
                    return NodeFilter.FILTER_REJECT;
                }
                const parent = node.parentElement;
                if (parent && parent.closest('.rn-ar-sep, .rn-ar-sep-inline, .rn-hadis-sep, .rn-page-marker')) {
                    return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        let textNode = walker.nextNode();
        while (textNode) {
            const text = textNode.nodeValue || '';
            LANG_SWITCH_WORD_REGEX.lastIndex = 0;
            let m;
            while ((m = LANG_SWITCH_WORD_REGEX.exec(text)) !== null) {
                const raw = m[0];
                if (!raw || LANG_SWITCH_PURE_MARKS_REGEX.test(raw)) continue;
                tokens.push({
                    node: textNode,
                    start: m.index,
                    end: m.index + raw.length,
                    text: raw,
                    norm: normalizeLangSwitchWord(raw),
                    index: tokens.length
                });
            }
            textNode = walker.nextNode();
        }
        return tokens;
    }

    function isElementRtl(el) {
        if (!el) return false;
        const dirEl = el.closest('[dir]');
        if (dirEl) {
            const d = (dirEl.getAttribute('dir') || '').toLowerCase();
            if (d === 'rtl') return true;
            if (d === 'ltr') return false;
        }
        try {
            return global.getComputedStyle(el).direction === 'rtl';
        } catch (e) {
            return false;
        }
    }

    function captureFirstVisibleWordSnapshot(sourceLang) {
        if (!ctx || !ctx.els || !ctx.els.readerScrollContainer || !ctx.els.readerContent) return null;
        const sc = ctx.els.readerScrollContainer;
        const scRect = sc.getBoundingClientRect();
        const visTop = scRect.top + 4;
        const visBottom = scRect.bottom - 4;
        const visLeft = scRect.left;
        const visRight = scRect.right;

        const blocks = ctx.els.readerContent.querySelectorAll('[data-block-id]');
        const range = document.createRange();

        for (let b = 0; b < blocks.length; b++) {
            const blockEl = blocks[b];
            const bRect = blockEl.getBoundingClientRect();
            if (bRect.height <= 0 || bRect.bottom <= visTop || bRect.top >= visBottom) continue;

            const tokens = collectWordTokensInBlock(blockEl);
            if (tokens.length === 0) continue;

            const visibleTokens = [];
            for (let t = 0; t < tokens.length; t++) {
                const tok = tokens[t];
                try {
                    range.setStart(tok.node, tok.start);
                    range.setEnd(tok.node, tok.end);
                    const r = range.getBoundingClientRect();
                    if (r.width <= 0 || r.height <= 0) continue;
                    if (r.top < visTop - 2 || r.bottom > visBottom + 2) continue;
                    if (r.right <= visLeft || r.left >= visRight) continue;
                    visibleTokens.push({ tok: tok, rect: r });
                } catch (e) {}
            }
            if (visibleTokens.length === 0) continue;

            // İlk görünür satırı (en üstteki kırpılmamış satır) bul
            let minTop = visibleTokens[0].rect.top;
            let refHeight = visibleTokens[0].rect.height;
            for (let i = 1; i < visibleTokens.length; i++) {
                if (visibleTokens[i].rect.top < minTop) {
                    minTop = visibleTokens[i].rect.top;
                    refHeight = visibleTokens[i].rect.height;
                }
            }
            const lineTol = Math.max(8, refHeight * 0.55);
            const firstLine = visibleTokens.filter(function (v) {
                return v.rect.top <= minTop + lineTol;
            });
            const rtl = isElementRtl(blockEl);
            firstLine.sort(function (a, b) {
                return rtl ? (b.rect.right - a.rect.right) : (a.rect.left - b.rect.left);
            });
            const chosen = firstLine[0].tok;
            return {
                blockId: blockEl.dataset.blockId || '',
                wordIndex: chosen.index,
                wordCount: tokens.length,
                wordRatio: tokens.length > 1 ? (chosen.index / (tokens.length - 1)) : 0,
                rawWord: chosen.text,
                normWord: chosen.norm,
                sourceLang: sourceLang || 'tr'
            };
        }
        return null;
    }

    function pickMatchingTokenInBlock(blockEl, sourceWordInfo, isReturn) {
        const tokens = collectWordTokensInBlock(blockEl);
        if (tokens.length === 0) return null;
        if (!sourceWordInfo) return tokens[0];

        const approxIdx = isReturn
            ? Math.max(0, Math.min(sourceWordInfo.wordIndex || 0, tokens.length - 1))
            : Math.max(0, Math.min(Math.round((sourceWordInfo.wordRatio || 0) * (tokens.length - 1)), tokens.length - 1));

        // Normalize edilmiş kelime eşleşmesi varsa konumca en yakın eşleşmeyi seç
        const targetNorm = sourceWordInfo.normWord || '';
        if (targetNorm && targetNorm.length >= 2) {
            let bestTok = null;
            let bestDist = Infinity;
            const maxWindow = isReturn ? tokens.length : Math.max(6, Math.ceil(tokens.length * 0.35));
            for (let i = 0; i < tokens.length; i++) {
                if (tokens[i].norm === targetNorm) {
                    const dist = Math.abs(i - approxIdx);
                    if (dist <= maxWindow && dist < bestDist) {
                        bestDist = dist;
                        bestTok = tokens[i];
                    }
                }
            }
            if (bestTok) return bestTok;
        }
        return tokens[approxIdx] || tokens[0];
    }

    function applyLangSwitchHighlightToToken(token) {
        if (!token || !token.node || !token.node.isConnected) return null;
        const textNode = token.node;
        const parentEl = textNode.parentElement;
        if (!parentEl) return null;

        // Çift katmanlı Arapça/Osmanlıca tek-kelime span'larında (hareke ::after katmanını korumak için) DOM bölmeden doğrudan sınıf ekle
        const isExistingWordSpan = parentEl.matches &&
            parentEl.matches('.rn-ar-body-w, .rn-osm-w, .rn-ar-w, .rn-word') &&
            parentEl.childNodes.length === 1 &&
            (textNode.nodeValue || '').trim() === token.text.trim();

        if (isExistingWordSpan) {
            parentEl.classList.add('lang-switch-word-highlight');
            langSwitchHighlightRef = { el: parentEl, wrapped: false };
            return parentEl;
        }

        const fullVal = textNode.nodeValue || '';
        if (token.start < 0 || token.end > fullVal.length || token.start >= token.end) return null;

        const targetTextNode = token.start > 0 ? textNode.splitText(token.start) : textNode;
        const len = token.end - token.start;
        if (len < (targetTextNode.nodeValue || '').length) {
            targetTextNode.splitText(len);
        }
        const span = document.createElement('span');
        span.className = 'lang-switch-word-highlight';
        span.setAttribute('data-lang-switch-hl', '1');
        parentEl.insertBefore(span, targetTextNode);
        span.appendChild(targetTextNode);
        langSwitchHighlightRef = { el: span, wrapped: true };
        return span;
    }

    function scheduleLangSwitchWordHighlight(expectedBookId, targetBlockId, sourceWordInfo, isReturn) {
        clearLangSwitchWordHighlight();
        if (!ctx || !ctx.els || !ctx.els.readerScrollContainer || !ctx.els.readerContent) return;
        const sc = ctx.els.readerScrollContainer;
        const seq = langSwitchHighlightSeq;
        let userInteracted = false;

        function onUserInteract() {
            userInteracted = true;
        }
        sc.addEventListener('touchstart', onUserInteract, { passive: true, once: true });
        sc.addEventListener('wheel', onUserInteract, { passive: true, once: true });
        sc.addEventListener('pointerdown', onUserInteract, { passive: true, once: true });
        langSwitchScrollCleanup = function () {
            sc.removeEventListener('touchstart', onUserInteract);
            sc.removeEventListener('wheel', onUserInteract);
            sc.removeEventListener('pointerdown', onUserInteract);
        };

        langSwitchHighlightRaf1 = requestAnimationFrame(function () {
            langSwitchHighlightRaf1 = null;
            langSwitchHighlightRaf2 = requestAnimationFrame(function () {
                langSwitchHighlightRaf2 = null;
                if (typeof langSwitchScrollCleanup === 'function') {
                    langSwitchScrollCleanup();
                    langSwitchScrollCleanup = null;
                }
                if (seq !== langSwitchHighlightSeq) return;
                if (!ctx || ctx.state.view !== 'reader' || ctx.state.activeBookId !== expectedBookId) return;

                let chosenToken = null;
                if (targetBlockId) {
                    const targetBlockEl = ctx.els.readerContent.querySelector('[data-block-id="' + targetBlockId + '"]');
                    if (targetBlockEl) {
                        chosenToken = pickMatchingTokenInBlock(targetBlockEl, sourceWordInfo, isReturn);
                    }
                }

                // Hedef blokta kelime bulunamadıysa hedef ekrandaki ilk görünür kelimeyi seç
                if (!chosenToken) {
                    const visibleSnap = captureFirstVisibleWordSnapshot('');
                    if (visibleSnap && visibleSnap.blockId) {
                        const visBlockEl = ctx.els.readerContent.querySelector('[data-block-id="' + visibleSnap.blockId + '"]');
                        if (visBlockEl) {
                            const visTokens = collectWordTokensInBlock(visBlockEl);
                            chosenToken = visTokens[visibleSnap.wordIndex] || visTokens[0] || null;
                        }
                    }
                }

                const hlEl = applyLangSwitchHighlightToToken(chosenToken);
                if (!hlEl) return;

                // Kullanıcı manuel kaydırma başlatmadıysa ve kelime görünüm dışında kaldıysa yumuşakça hizala
                if (!userInteracted) {
                    const scRect = sc.getBoundingClientRect();
                    const hlRect = hlEl.getBoundingClientRect();
                    if (hlRect.top < scRect.top + 8 || hlRect.bottom > scRect.bottom - 8) {
                        try {
                            hlEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        } catch (e) {}
                    }
                }

                langSwitchHighlightTimer = setTimeout(function () {
                    if (seq === langSwitchHighlightSeq) {
                        clearLangSwitchWordHighlight();
                    }
                }, LANG_SWITCH_HIGHLIGHT_MS);
            });
        });
    }

    async function transitionToParallelLanguage(targetLang, selectionSnapshot) {
        if (!ctx || parallelTransitionBusy) return;
        const state = ctx.state;
        const srcBook = state.activeBook;
        if (state.view !== 'reader' || !srcBook || !srcBook.meta) return;

        if (!isParallelAllowedForBook(srcBook.meta)) {
            return;
        }

        const curLang = typeof global.getBookLangKey === 'function' ? global.getBookLangKey(srcBook.meta) : 'tr';
        if (curLang === targetLang) {
            ctx.showToast('Zaten ' + getLangShortBadge(targetLang) + ' metindesiniz');
            return;
        }

        const targetBookId = typeof global.getParallelBookId === 'function'
            ? global.getParallelBookId(srcBook.meta.id, targetLang)
            : null;
        if (!targetBookId || targetBookId === srcBook.meta.id) {
            return;
        }

        clearLangSwitchWordHighlight();
        parallelTransitionBusy = true;
        try {
            closeGecisModal();
            closeGecisViewerModal();
            closeLugatPopup();

            const firstWordSnap = captureFirstVisibleWordSnapshot(curLang);
            const anchor = (selectionSnapshot && selectionSnapshot.blockId)
                ? { anchorBlockId: selectionSnapshot.blockId, anchorRatio: 0 }
                : (firstWordSnap && firstWordSnap.blockId
                    ? { anchorBlockId: firstWordSnap.blockId, anchorRatio: 0 }
                    : (typeof ctx.detectVisibleAnchorBlock === 'function' ? ctx.detectVisibleAnchorBlock() : null));
            const currentPage = (selectionSnapshot && selectionSnapshot.page)
                || (typeof ctx.detectCurrentVisiblePage === 'function' ? ctx.detectCurrentVisiblePage() : '')
                || '';
            const currentScrollTop = Math.max(0, Math.round((ctx.els.readerScrollContainer && ctx.els.readerScrollContainer.scrollTop) || 0));

            let srcBlock = null;
            if (anchor && anchor.anchorBlockId && Array.isArray(srcBook.blocks)) {
                srcBlock = srcBook.blocks.find(function (b) { return b && b.id === anchor.anchorBlockId; }) || null;
            }
            const srcChapterIdx = (srcBlock && typeof srcBlock.chapterIndex === 'number')
                ? srcBlock.chapterIndex
                : state.activeChapterIndex;

            const originSnapshot = {
                bookId: srcBook.meta.id,
                bookTitle: srcBook.meta.title,
                langKey: curLang,
                chapterIndex: srcChapterIdx,
                anchorBlockId: (anchor && anchor.anchorBlockId) || '',
                anchorRatio: (anchor && typeof anchor.anchorRatio === 'number' && isFinite(anchor.anchorRatio)) ? anchor.anchorRatio : 0,
                scrollTop: currentScrollTop,
                page: currentPage,
                firstVisibleWord: firstWordSnap
            };

            const dstBook = await global.RisaleParser.loadBook(targetBookId);
            const targetLoc = await resolveParallelLocation(srcBook, {
                chapterIndex: srcChapterIdx,
                blockId: originSnapshot.anchorBlockId,
                rawOffset: srcBlock ? srcBlock.rawOffset : undefined,
                page: currentPage
            }, dstBook);

            if (!Array.isArray(state.parallelReturnStack)) {
                state.parallelReturnStack = [];
            }
            state.parallelReturnStack.push(originSnapshot);
            if (state.parallelReturnStack.length > 15) {
                state.parallelReturnStack.shift();
            }

            await ctx.openBook(targetBookId, {
                chapterIndex: targetLoc.chapterIndex,
                blockId: targetLoc.blockId || undefined,
                openFihrist: false,
                isParallelTransition: true,
                skipBlockFlash: true
            });
            updateParallelNavUi();
            scheduleLangSwitchWordHighlight(targetBookId, targetLoc.blockId || '', firstWordSnap, false);
        } catch (err) {
            ctx.showToast('Paralel metin açılamadı: ' + (err && err.message ? err.message : 'Hata'));
        } finally {
            parallelTransitionBusy = false;
        }
    }

    async function returnFromParallelTransition() {
        if (!ctx || parallelTransitionBusy) return false;
        const state = ctx.state;
        if (!Array.isArray(state.parallelReturnStack) || state.parallelReturnStack.length === 0) {
            return false;
        }
        const prev = state.parallelReturnStack.pop();
        if (!prev || !prev.bookId) {
            updateParallelNavUi();
            return false;
        }

        clearLangSwitchWordHighlight();
        parallelTransitionBusy = true;
        try {
            closeGecisModal();
            closeGecisViewerModal();
            closeLugatPopup();
            await ctx.openBook(prev.bookId, {
                chapterIndex: prev.chapterIndex,
                anchorBlockId: prev.anchorBlockId || undefined,
                anchorRatio: prev.anchorRatio || 0,
                scrollTop: prev.scrollTop,
                openFihrist: false,
                isParallelReturn: true,
                skipBlockFlash: true
            });
            updateParallelNavUi();
            scheduleLangSwitchWordHighlight(prev.bookId, prev.anchorBlockId || '', prev.firstVisibleWord || null, true);
            return true;
        } catch (err) {
            updateParallelNavUi();
            return false;
        } finally {
            parallelTransitionBusy = false;
        }
    }

    /* ==================== GEÇİŞ YAP MODALI & AÇILIR PENCERE (TR / OSM / AR) ==================== */
    function openGecisModal(selectionSnapshot) {
        const state = ctx.state;
        const els = ctx.els;
        const meta = state.activeBook && state.activeBook.meta ? state.activeBook.meta : null;
        const available = getAvailableParallelTargets(meta);
        if (available.length === 0) {
            closeGecisModal();
            return;
        }

        state.gecisSelectionSnapshot = selectionSnapshot || state.activeSelection;
        state.gecisModalOpen = true;

        if (els.gecisModalList) {
            els.gecisModalList.innerHTML = available.map(function (slot) {
                return '<button class="gecis-option-btn gecis-option-active" type="button" data-gecis-target="' + slot.lang + '">' +
                    '<span>' + slot.fullLabel + '</span>' +
                    '<span class="gecis-option-arrow">›</span>' +
                    '</button>';
            }).join('');
        }

        if (els.gecisModalBackdrop) els.gecisModalBackdrop.classList.remove('hidden');
        if (els.gecisModal) els.gecisModal.classList.remove('hidden');
    }

    function closeGecisModal() {
        ctx.state.gecisModalOpen = false;
        if (ctx.els.gecisModalBackdrop) ctx.els.gecisModalBackdrop.classList.add('hidden');
        if (ctx.els.gecisModal) ctx.els.gecisModal.classList.add('hidden');
    }

    function closeGecisViewerModal() {
        const state = ctx.state;
        const els = ctx.els;
        state.gecisViewerOpen = false;
        state.gecisViewerMode = null;
        activeGecisOpenFullPayload = null;
        if (els.btnGecisOpenFull) els.btnGecisOpenFull.classList.add('hidden');
        if (els.gecisViewerBackdrop) els.gecisViewerBackdrop.classList.add('hidden');
        if (els.gecisViewerModal) els.gecisViewerModal.classList.add('hidden');
        if (els.gecisViewerContent) els.gecisViewerContent.innerHTML = '';
    }

    function setGecisOpenFullPayload(langKey, selectionSnapshot) {
        activeGecisOpenFullPayload = langKey ? { langKey: langKey, selectionSnapshot: selectionSnapshot || null } : null;
        if (ctx && ctx.els && ctx.els.btnGecisOpenFull) {
            ctx.els.btnGecisOpenFull.classList.toggle('hidden', !activeGecisOpenFullPayload);
        }
    }

    function showGecisViewerShell(mode, title, subtitle) {
        const state = ctx.state;
        const els = ctx.els;
        closeGecisModal();
        closeLugatPopup();
        ctx.closeSettingsSheet();
        if (window.innerWidth < 820) ctx.closeFihristPanel();

        activeGecisOpenFullPayload = null;
        if (els.btnGecisOpenFull) els.btnGecisOpenFull.classList.add('hidden');

        state.gecisViewerOpen = true;
        state.gecisViewerMode = mode;
        if (els.gecisViewerTitle) els.gecisViewerTitle.textContent = title || '';
        if (els.gecisViewerSubtitle) els.gecisViewerSubtitle.textContent = subtitle || '';
        if (els.gecisViewerContent) {
            els.gecisViewerContent.innerHTML = '<div class="reader-loading"><div class="spinner"></div><span>Yükleniyor...</span></div>';
        }
        if (els.gecisViewerBackdrop) els.gecisViewerBackdrop.classList.remove('hidden');
        if (els.gecisViewerModal) els.gecisViewerModal.classList.remove('hidden');
        if (els.gecisViewerScroll) els.gecisViewerScroll.scrollTop = 0;
    }

    async function openGecisTurkceModal(selectionSnapshot) {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.activeBook) return;

        const bookMeta = state.activeBook.meta;
        const activeChapter = state.activeBook.chapters[state.activeChapterIndex];
        const chTitle = activeChapter ? activeChapter.title : bookMeta.title;
        const targetTrBookId = typeof global.getParallelBookId === 'function'
            ? global.getParallelBookId(bookMeta.id, 'tr')
            : null;

        if (!targetTrBookId || targetTrBookId === bookMeta.id) {
            closeGecisModal();
            ctx.showToast('Bu eserin Türkçe karşılığı henüz eklenmedi.');
            return;
        }

        showGecisViewerShell('turkce', 'Türkçe — ' + bookMeta.title, chTitle);

        try {
            const trBook = await global.RisaleParser.loadBook(targetTrBookId);
            if (!state.gecisViewerOpen || state.gecisViewerMode !== 'turkce') return;

            const visibleAnchor = (selectionSnapshot && selectionSnapshot.blockId)
                ? { anchorBlockId: selectionSnapshot.blockId }
                : (typeof ctx.detectVisibleAnchorBlock === 'function' ? ctx.detectVisibleAnchorBlock() : null);

            const loc = await resolveParallelLocation(state.activeBook, {
                chapterIndex: state.activeChapterIndex,
                blockId: visibleAnchor ? visibleAnchor.anchorBlockId : ''
            }, trBook);

            if (!state.gecisViewerOpen || state.gecisViewerMode !== 'turkce') return;

            const trCh = trBook.chapters[loc.chapterIndex] || trBook.chapters[0];
            const displayPage = loc.page || '';
            if (els.gecisViewerTitle) {
                els.gecisViewerTitle.textContent = trBook.meta.title + (displayPage ? ' - ' + displayPage : '');
            }
            if (els.gecisViewerSubtitle) {
                els.gecisViewerSubtitle.textContent = trCh ? trCh.title : chTitle;
            }

            let html = '';
            if (trCh) {
                for (let i = 0; i < trCh.blocks.length; i++) {
                    html += global.RisaleParser.renderBlockHtml(trCh.blocks[i], null);
                }
            }
            if (els.gecisViewerContent) {
                els.gecisViewerContent.innerHTML = '<div class="reader-content" dir="ltr" lang="tr">' + html + '</div>';
                if (loc.blockId) {
                    const targetEl = els.gecisViewerContent.querySelector('[data-block-id="' + loc.blockId + '"]');
                    if (targetEl) {
                        targetEl.classList.add('rn-highlight-flash');
                        targetEl.scrollIntoView({ behavior: 'auto', block: 'center' });
                        setTimeout(function () { targetEl.classList.remove('rn-highlight-flash'); }, 2200);
                    }
                }
            }
            setGecisOpenFullPayload('tr', selectionSnapshot);
        } catch (err) {
            if (els.gecisViewerContent) {
                els.gecisViewerContent.innerHTML = '<p class="split-note-text">Türkçe metin yüklenemedi: ' +
                    global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
            }
        }
    }

    async function openGecisOsmanlicaModal(selectionSnapshot) {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.activeBook) return;

        const bookMeta = state.activeBook.meta;
        const bookId = bookMeta.id;
        const osParallelId = typeof global.getParallelBookId === 'function' ? global.getParallelBookId(bookId, 'os') : null;

        // Arapça kitaptan veya doğrudan osmanlica alt nesnesi olmayan kitaptan Osmanlıca paralel açma
        if (!bookMeta.osmanlica && osParallelId && osParallelId !== bookId) {
            const activeCh = state.activeBook.chapters[state.activeChapterIndex];
            showGecisViewerShell('osmanlica', 'Osmanlıca — ' + bookMeta.title, activeCh ? activeCh.title : bookMeta.title);
            try {
                const osBook = await global.RisaleParser.loadBook(osParallelId);
                if (!state.gecisViewerOpen || state.gecisViewerMode !== 'osmanlica') return;

                const visibleAnchor = (selectionSnapshot && selectionSnapshot.blockId)
                    ? { anchorBlockId: selectionSnapshot.blockId }
                    : (typeof ctx.detectVisibleAnchorBlock === 'function' ? ctx.detectVisibleAnchorBlock() : null);

                const loc = await resolveParallelLocation(state.activeBook, {
                    chapterIndex: state.activeChapterIndex,
                    blockId: visibleAnchor ? visibleAnchor.anchorBlockId : ''
                }, osBook);

                if (!state.gecisViewerOpen || state.gecisViewerMode !== 'osmanlica') return;

                const osCh = osBook.chapters[loc.chapterIndex] || osBook.chapters[0];
                if (els.gecisViewerTitle) {
                    els.gecisViewerTitle.textContent = osBook.meta.title + (loc.page ? ' - ' + loc.page : '');
                }
                if (els.gecisViewerSubtitle) {
                    els.gecisViewerSubtitle.textContent = osCh ? osCh.title : bookMeta.title;
                }
                let html = '';
                if (osCh) {
                    for (let i = 0; i < osCh.blocks.length; i++) {
                        html += global.RisaleParser.renderBlockHtml(osCh.blocks[i], null);
                    }
                }
                if (els.gecisViewerContent) {
                    els.gecisViewerContent.innerHTML = '<div class="reader-content rn-ottoman-mode" dir="rtl" lang="ota">' + html + '</div>';
                    if (loc.blockId) {
                        const targetEl = els.gecisViewerContent.querySelector('[data-block-id="' + loc.blockId + '"]');
                        if (targetEl) {
                            targetEl.classList.add('rn-highlight-flash');
                            targetEl.scrollIntoView({ behavior: 'auto', block: 'center' });
                            setTimeout(function () { targetEl.classList.remove('rn-highlight-flash'); }, 2200);
                        }
                    }
                }
                setGecisOpenFullPayload('os', selectionSnapshot);
            } catch (err) {
                if (els.gecisViewerContent) {
                    els.gecisViewerContent.innerHTML = '<p class="split-note-text">Osmanlıca metin yüklenemedi: ' +
                        global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
                }
            }
            return;
        }

        if (!global.RisaleOsmanlica) return;
        showGecisViewerShell('osmanlica', 'Osmanlıca', 'Yükleniyor...');

        const queryWord = selectionSnapshot
            ? (selectionSnapshot.clickedWord || selectionSnapshot.matchedText || '')
            : '';
        const isArabic = !!(selectionSnapshot && selectionSnapshot.isArabic);
        const ratio = selectionSnapshot && selectionSnapshot.blockId
            ? getBlockRelativeRatioInChapter(selectionSnapshot.blockId)
            : 0;
        const activeChapter = state.activeBook.chapters[state.activeChapterIndex];

        try {
            const syncRes = await global.RisaleOsmanlica.findSyncMatch(
                bookId,
                state.activeChapterIndex,
                queryWord,
                ratio,
                isArabic,
                {
                    latinChapterTitle: activeChapter ? activeChapter.title : '',
                    latinTotalChapters: state.activeBook.chapters.length
                }
            );

            if (!state.gecisViewerOpen || state.gecisViewerMode !== 'osmanlica') return;

            if (!syncRes || !syncRes.osChapter) {
                if (els.gecisViewerTitle) els.gecisViewerTitle.textContent = 'Osmanlıca';
                if (els.gecisViewerSubtitle) els.gecisViewerSubtitle.textContent = state.activeBook.meta.title;
                if (els.gecisViewerContent) {
                    els.gecisViewerContent.innerHTML = '<p class="split-note-text">Bu eser için Osmanlıca metin dosyası henüz bağlı değil.</p>';
                }
                return;
            }

            const osBook = syncRes.osBook;
            const osChapter = syncRes.osChapter;
            const match = syncRes.match;

            let displayPage = match && match.page ? match.page : '';
            if (!displayPage) {
                for (let i = 0; i < osChapter.blocks.length; i++) {
                    if (osChapter.blocks[i].page) {
                        displayPage = osChapter.blocks[i].page;
                        break;
                    }
                }
            }

            if (els.gecisViewerTitle) {
                els.gecisViewerTitle.textContent = osBook.meta.title + (displayPage ? ' - ' + displayPage : '');
            }
            if (els.gecisViewerSubtitle) {
                els.gecisViewerSubtitle.textContent = osChapter.title || state.activeBook.meta.title;
            }

            const osHtml = global.RisaleOsmanlica.renderOttomanChapterHtml(osChapter, match);
            if (els.gecisViewerContent) {
                els.gecisViewerContent.innerHTML = '<div class="split-os-content" dir="rtl" lang="ota">' + osHtml + '</div>';
                const hlEl = els.gecisViewerContent.querySelector('.rn-os-sync-hl');
                if (hlEl) {
                    hlEl.scrollIntoView({ behavior: 'auto', block: 'center' });
                } else if (match && match.blockId) {
                    const targetBlock = els.gecisViewerContent.querySelector('[data-os-block-id="' + match.blockId + '"]');
                    if (targetBlock) targetBlock.scrollIntoView({ behavior: 'auto', block: 'center' });
                }
            }
            const osParallelId = typeof global.getParallelBookId === 'function' ? global.getParallelBookId(bookId, 'os') : null;
            if (osParallelId && osParallelId !== bookId) {
                setGecisOpenFullPayload('os', selectionSnapshot);
            }
        } catch (err) {
            if (els.gecisViewerContent) {
                els.gecisViewerContent.innerHTML = '<p class="split-note-text">Osmanlıca metin yüklenemedi: ' +
                    global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
            }
        }
    }

    async function openGecisArapcaModal(selectionSnapshot) {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.activeBook) return;

        const bookMeta = state.activeBook.meta;
        const activeChapter = state.activeBook.chapters[state.activeChapterIndex];
        const chTitle = activeChapter ? activeChapter.title : bookMeta.title;

        showGecisViewerShell('arapca', 'Arapça — ' + bookMeta.title, chTitle);

        try {
            // 1. Paralel Arapça kitap eşleşmesi (Kur'an-ı Kerim veya Arapça Risale-i Nur Külliyatı)
            const targetArBookId = (typeof global.getParallelBookId === 'function'
                ? global.getParallelBookId(bookMeta.id, 'ar')
                : null) || (bookMeta.arapca && bookMeta.arapca.bookId) || (bookMeta.id === 'kuranmeal' ? 'kuran' : null);

            if (targetArBookId && targetArBookId !== bookMeta.id) {
                const arBook = await global.RisaleParser.loadBook(targetArBookId);
                if (!state.gecisViewerOpen || state.gecisViewerMode !== 'arapca') return;

                const visibleAnchor = (selectionSnapshot && selectionSnapshot.blockId)
                    ? { anchorBlockId: selectionSnapshot.blockId }
                    : (typeof ctx.detectVisibleAnchorBlock === 'function' ? ctx.detectVisibleAnchorBlock() : null);

                const loc = await resolveParallelLocation(state.activeBook, {
                    chapterIndex: state.activeChapterIndex,
                    blockId: visibleAnchor ? visibleAnchor.anchorBlockId : ''
                }, arBook);

                if (!state.gecisViewerOpen || state.gecisViewerMode !== 'arapca') return;

                const arCh = arBook.chapters[loc.chapterIndex] || arBook.chapters[0];
                const displayPage = loc.page || '';
                if (els.gecisViewerTitle) {
                    els.gecisViewerTitle.textContent = arBook.meta.title + (displayPage ? ' - ' + displayPage : '');
                }
                if (els.gecisViewerSubtitle) {
                    els.gecisViewerSubtitle.textContent = arCh ? arCh.title : chTitle;
                }

                let html = '';
                if (arCh) {
                    for (let i = 0; i < arCh.blocks.length; i++) {
                        html += global.RisaleParser.renderBlockHtml(arCh.blocks[i], null);
                    }
                }
                const modeClass = arBook.meta.arabicBook
                    ? 'reader-content rn-arabic-book-mode'
                    : (arBook.meta.uniformArabic ? 'reader-content rn-tefsir-mode' : 'reader-content');
                if (els.gecisViewerContent) {
                    els.gecisViewerContent.innerHTML = '<div class="' + modeClass + '" dir="rtl" lang="ar">' + html + '</div>';
                    if (loc.blockId) {
                        const targetEl = els.gecisViewerContent.querySelector('[data-block-id="' + loc.blockId + '"]');
                        if (targetEl) {
                            targetEl.classList.add('rn-highlight-flash');
                            targetEl.scrollIntoView({ behavior: 'auto', block: 'center' });
                            setTimeout(function () { targetEl.classList.remove('rn-highlight-flash'); }, 2200);
                        }
                    }
                }
                setGecisOpenFullPayload('ar', selectionSnapshot);
                return;
            }

            // 3. Külliyat / diğer eserlerde mevcut bölümdeki Arapça ibareler ve ayet/hadis karşılıkları
            const esc = global.RisaleParser.escapeHtml;
            const arabicItems = [];
            if (global.RisaleAyetHadis && typeof global.RisaleAyetHadis.getSectionForBookChapter === 'function') {
                const sectionData = await global.RisaleAyetHadis.getSectionForBookChapter(
                    bookMeta.id,
                    chTitle,
                    selectionSnapshot && selectionSnapshot.page ? selectionSnapshot.page : ''
                );
                if (!state.gecisViewerOpen || state.gecisViewerMode !== 'arapca') return;
                if (sectionData && Array.isArray(sectionData.items)) {
                    for (let i = 0; i < sectionData.items.length; i++) {
                        const it = sectionData.items[i];
                        if (it.type === 'entry' && it.entry && it.entry.arabic) {
                            arabicItems.push(it.entry);
                        }
                    }
                }
            }

            if (arabicItems.length > 0) {
                let html = '';
                for (let i = 0; i < arabicItems.length; i++) {
                    const entry = arabicItems[i];
                    html += '<div class="gecis-ar-card">' +
                        '<div class="gecis-ar-phrase" dir="rtl" lang="ar">' + global.RisaleParser.wrapDualLayerArabicHtml(esc(entry.arabic)) + '</div>' +
                        (entry.meaning ? '<div class="gecis-ar-meaning">' + esc(entry.meaning) + '</div>' : '') +
                        (entry.source ? '<div class="gecis-ar-source">' + esc(entry.source) + '</div>' : '') +
                        '</div>';
                }
                if (els.gecisViewerContent) els.gecisViewerContent.innerHTML = html;
                return;
            }

            // Bölüm içindeki doğrudan Arapça blokları topla
            const rawArBlocks = [];
            if (activeChapter && Array.isArray(activeChapter.blocks)) {
                for (let i = 0; i < activeChapter.blocks.length; i++) {
                    const b = activeChapter.blocks[i];
                    if (b.type === 'arabic' || b.type === 'tefsir-p') {
                        rawArBlocks.push(b);
                    }
                }
            }

            if (rawArBlocks.length > 0) {
                let html = '';
                for (let i = 0; i < rawArBlocks.length; i++) {
                    html += global.RisaleParser.renderBlockHtml(rawArBlocks[i], null);
                }
                if (els.gecisViewerContent) {
                    els.gecisViewerContent.innerHTML = '<div dir="rtl" lang="ar">' + html + '</div>';
                }
            } else if (els.gecisViewerContent) {
                els.gecisViewerContent.innerHTML = '<div class="gecis-ar-banner">Bu eser için tam Arapça metin dosyası henüz eklenmemiştir.</div>';
            }
        } catch (err) {
            if (els.gecisViewerContent) {
                els.gecisViewerContent.innerHTML = '<p class="split-note-text">Arapça içerik yüklenemedi: ' +
                    global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
            }
        }
    }

    function activateSplitLayout(mode) {
        const state = ctx.state;
        const els = ctx.els;
        closeGecisModal();
        closeLugatPopup();
        ctx.closeSettingsSheet();
        if (window.innerWidth < 820) ctx.closeFihristPanel();
        if (global.RisaleGestures) global.RisaleGestures.setAppBarHidden(false);

        state.splitViewOpen = true;
        state.splitViewMode = mode;
        els.readerMainColumn.classList.add('split-active');
        if (els.splitResizeHandle) els.splitResizeHandle.classList.remove('hidden');
        els.splitAyetPane.classList.remove('hidden');
        if (global.RisaleGestures) global.RisaleGestures.applySavedSplitRatio();
    }

    async function openSplitAyetView(selectionSnapshot) {
        if (!ctx.state.activeBook || !global.RisaleAyetHadis) return;
        currentSplitOsChapter = null;
        activateSplitLayout('ayet-hadis');
        ctx.els.splitAyetTitle.textContent = 'Ayet-Hadis';
        ctx.els.splitAyetSubtitle.textContent = 'Yükleniyor...';
        ctx.els.splitAyetContent.innerHTML = '<div class="reader-loading"><div class="spinner"></div><span>Ayet-Hadis mealleri yükleniyor...</span></div>';

        const preferredEntry = selectionSnapshot && selectionSnapshot.mealEntry ? selectionSnapshot.mealEntry : null;
        await renderSplitAyetSection(preferredEntry);
    }

    function getBlockRelativeRatioInChapter(blockId) {
        const state = ctx.state;
        if (!state.activeBook || !blockId) return 0;
        const chapter = state.activeBook.chapters[state.activeChapterIndex];
        if (!chapter) return 0;
        const contentBlocks = chapter.blocks.filter(function (b) {
            return b.type !== 'page' && b.type !== 'divider';
        });
        if (contentBlocks.length <= 1) return 0;
        const idx = contentBlocks.findIndex(function (b) { return b.id === blockId; });
        return idx >= 0 ? (idx / (contentBlocks.length - 1)) : 0;
    }

    async function openSplitOsmanlicaView(selectionSnapshot) {
        if (!ctx.state.activeBook || !global.RisaleOsmanlica) return;
        activateSplitLayout('osmanlica');
        ctx.els.splitAyetTitle.textContent = 'Osmanlıca';
        ctx.els.splitAyetSubtitle.textContent = 'Yükleniyor...';
        ctx.els.splitAyetContent.innerHTML = '<div class="reader-loading"><div class="spinner"></div><span>Osmanlıca metin yükleniyor...</span></div>';
        await syncSplitOsmanlicaToSelection(selectionSnapshot);
    }

    async function openSplitOsmanlicaAtSearchMatch(bookId, match) {
        if (!global.RisaleOsmanlica || !match) return;

        let approxLatinCh = 0;
        try {
            const latinBook = await global.RisaleParser.loadBook(bookId);
            const totalLatin = latinBook && latinBook.chapters ? latinBook.chapters.length : 1;
            const totalOs = Math.max(1, match.osTotalChapters || 1);
            if (totalLatin > 1 && totalOs > 1) {
                approxLatinCh = Math.max(0, Math.min(totalLatin - 1, Math.round((match.osChapterIndex / (totalOs - 1)) * (totalLatin - 1))));
            }
        } catch (e) {
            approxLatinCh = 0;
        }

        await ctx.openBook(bookId, {
            chapterIndex: approxLatinCh,
            openFihrist: false
        });

        activateSplitLayout('osmanlica');
        ctx.els.splitAyetTitle.textContent = 'Osmanlıca';
        ctx.els.splitAyetSubtitle.textContent = 'Yükleniyor...';
        ctx.els.splitAyetContent.innerHTML = '<div class="reader-loading"><div class="spinner"></div><span>Osmanlıca metin yükleniyor...</span></div>';

        try {
            const osBook = await global.RisaleOsmanlica.loadOttomanBook(bookId);
            if (!osBook || !osBook.chapters || !osBook.chapters[match.osChapterIndex]) {
                ctx.els.splitAyetSubtitle.textContent = '(Bölüm bulunamadı)';
                ctx.els.splitAyetContent.innerHTML = '<p class="split-note-text">Osmanlıca bölüm yüklenemedi.</p>';
                return;
            }
            const osChapter = osBook.chapters[match.osChapterIndex];
            currentSplitOsChapter = osChapter;
            const firstRange = (match.ranges && match.ranges.length > 0) ? match.ranges[0] : null;
            const hlInfo = {
                blockId: match.osBlockId,
                start: firstRange ? firstRange.start : -1,
                end: firstRange ? firstRange.end : -1
            };

            const displayPage = match.page || '';
            ctx.els.splitAyetTitle.textContent = osBook.meta.title + (displayPage ? ' - ' + displayPage : '');
            ctx.els.splitAyetSubtitle.textContent = '(' + (osChapter.title || osBook.meta.title) + ')';
            const osHtml = global.RisaleOsmanlica.renderOttomanChapterHtml(osChapter, hlInfo);
            ctx.els.splitAyetContent.innerHTML = '<div class="split-os-content" dir="rtl">' + osHtml + '</div>';

            const hlEl = ctx.els.splitAyetContent.querySelector('.rn-os-sync-hl');
            if (hlEl) {
                hlEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            const targetBlock = ctx.els.splitAyetContent.querySelector('[data-os-block-id="' + match.osBlockId + '"]');
            if (targetBlock) {
                targetBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } catch (err) {
            ctx.els.splitAyetContent.innerHTML = '<p class="split-note-text">Osmanlıca metin yüklenemedi: ' +
                global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
        }
    }

    async function syncSplitOsmanlicaToSelection(selectionObj) {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.splitViewOpen || state.splitViewMode !== 'osmanlica' || !state.activeBook || !global.RisaleOsmanlica) {
            return;
        }

        const bookId = state.activeBook.meta.id;
        const queryWord = selectionObj
            ? (selectionObj.clickedWord || selectionObj.matchedText || '')
            : '';
        const isArabic = !!(selectionObj && selectionObj.isArabic);
        const ratio = selectionObj && selectionObj.blockId
            ? getBlockRelativeRatioInChapter(selectionObj.blockId)
            : 0;

        const activeChapter = state.activeBook.chapters[state.activeChapterIndex];
        try {
            const syncRes = await global.RisaleOsmanlica.findSyncMatch(
                bookId,
                state.activeChapterIndex,
                queryWord,
                ratio,
                isArabic,
                {
                    latinChapterTitle: activeChapter ? activeChapter.title : '',
                    latinTotalChapters: state.activeBook.chapters.length
                }
            );

            if (!syncRes || !syncRes.osChapter) {
                currentSplitOsChapter = null;
                els.splitAyetTitle.textContent = 'Osmanlıca';
                els.splitAyetSubtitle.textContent = '(Bu eser için Osmanlıca metin bulunamadı)';
                els.splitAyetContent.innerHTML = '<p class="split-note-text">Bu kitap için Osmanlıca metin dosyası henüz bağlı değil.</p>';
                return;
            }

            const osBook = syncRes.osBook;
            const osChapter = syncRes.osChapter;
            currentSplitOsChapter = osChapter;
            const match = syncRes.match;

            let displayPage = match && match.page ? match.page : '';
            if (!displayPage) {
                for (let i = 0; i < osChapter.blocks.length; i++) {
                    if (osChapter.blocks[i].page) {
                        displayPage = osChapter.blocks[i].page;
                        break;
                    }
                }
            }

            els.splitAyetTitle.textContent = osBook.meta.title + (displayPage ? ' - ' + displayPage : '');
            els.splitAyetSubtitle.textContent = '(' + osChapter.title + ')';

            const osHtml = global.RisaleOsmanlica.renderOttomanChapterHtml(osChapter, match);
            els.splitAyetContent.innerHTML = '<div class="split-os-content" dir="rtl">' + osHtml + '</div>';

            const hlEl = els.splitAyetContent.querySelector('.rn-os-sync-hl');
            if (hlEl) {
                hlEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            if (match && match.blockId) {
                const targetBlock = els.splitAyetContent.querySelector('[data-os-block-id="' + match.blockId + '"]');
                if (targetBlock) {
                    targetBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    return;
                }
            }
            els.splitScrollContainer.scrollTop = 0;
        } catch (err) {
            els.splitAyetContent.innerHTML = '<p class="split-note-text">Osmanlıca metin yüklenemedi: ' +
                global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
        }
    }

    /**
     * Çift yönlü senkron: Alt Osmanlıca panelde bir kelimeye dokunulduğunda
     * kelimeyi alt panelde vurgular ve üst Türkçe panelde karşılığını bulup kaydırır.
     */
    async function handleOttomanSplitWordTap(ev) {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.splitViewOpen || state.splitViewMode !== 'osmanlica' || !state.activeBook || !global.RisaleOsmanlica) {
            return;
        }
        const osBlockEl = ev.target && ev.target.closest ? ev.target.closest('[data-os-block-id]') : null;
        if (!osBlockEl || !currentSplitOsChapter) return;

        const charOffset = ctx.getDirectTextOffsetInBlock(osBlockEl, ev.clientX, ev.clientY);
        if (charOffset < 0) return;

        const blockText = osBlockEl.textContent || '';
        const tokens = global.RisaleOsmanlica.tokenizeOttomanWords(blockText);
        if (!tokens || tokens.length === 0) return;

        let tappedToken = null;
        for (let i = 0; i < tokens.length; i++) {
            if (charOffset >= tokens[i].start && charOffset <= tokens[i].end) {
                tappedToken = tokens[i];
                break;
            }
        }
        if (!tappedToken || !tappedToken.raw) return;

        // Alt panelde dokunulan Osmanlıca kelimeyi vurgula
        const prevMarks = els.splitAyetContent.querySelectorAll('mark.rn-os-sync-hl');
        prevMarks.forEach(function (mk) {
            const parent = mk.parentNode;
            if (!parent) return;
            while (mk.firstChild) parent.insertBefore(mk.firstChild, mk);
            parent.removeChild(mk);
            parent.normalize();
        });
        const osBlockId = osBlockEl.dataset.osBlockId;
        const contentBlocks = (currentSplitOsChapter.blocks || []).filter(function (b) {
            return b.type !== 'page' && b.type !== 'divider';
        });
        const bIdx = contentBlocks.findIndex(function (b) { return b.id === osBlockId; });
        const osRatio = (bIdx >= 0 && contentBlocks.length > 1) ? (bIdx / (contentBlocks.length - 1)) : 0;

        // Alt panelde vurguyu uygula (mevcut scroll pozisyonunu koruyarak)
        const savedScrollTop = els.splitScrollContainer.scrollTop;
        const osBlockObj = contentBlocks[bIdx];
        if (osBlockObj) {
            const osHtml = global.RisaleOsmanlica.renderOttomanChapterHtml(currentSplitOsChapter, {
                blockId: osBlockId,
                start: tappedToken.start,
                end: tappedToken.end
            });
            els.splitAyetContent.innerHTML = '<div class="split-os-content" dir="rtl">' + osHtml + '</div>';
            els.splitScrollContainer.scrollTop = savedScrollTop;
        }

        // Üst Türkçe panelde karşılığını bul, kaydır ve vurgula
        try {
            const rev = await global.RisaleOsmanlica.findReverseSyncMatch(
                state.activeBook,
                state.activeChapterIndex,
                tappedToken.raw,
                osRatio
            );
            if (!rev || !rev.blockId) return;

            const latinBlockEl = els.readerContent.querySelector('[data-block-id="' + rev.blockId + '"]');
            if (!latinBlockEl) return;

            if (rev.start >= 0 && rev.end > rev.start && !rev.isArabic) {
                const hlSpans = applySpanHighlight(latinBlockEl, rev.start, rev.end, 'rn-lugat-hl');
                if (hlSpans && hlSpans.length > 0) {
                    hlSpans[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
                    return;
                }
            }
            latinBlockEl.classList.add('rn-highlight-flash');
            latinBlockEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(function () { latinBlockEl.classList.remove('rn-highlight-flash'); }, 1800);
        } catch (e) {
            // Sessizce yoksay
        }
    }

    async function refreshSplitAyetForCurrentChapter() {
        if (!ctx.state.splitViewOpen || !ctx.state.activeBook) return;
        if (ctx.state.splitViewMode === 'osmanlica') {
            await syncSplitOsmanlicaToSelection(null);
            return;
        }
        if (global.RisaleAyetHadis) {
            await renderSplitAyetSection(null);
        }
    }

    async function renderSplitAyetSection(preferredEntry) {
        const state = ctx.state;
        const els = ctx.els;
        if (!state.activeBook || !global.RisaleAyetHadis) return;

        const bookMeta = state.activeBook.meta;
        const chapter = state.activeBook.chapters[state.activeChapterIndex];
        const chapterTitle = chapter ? chapter.title : bookMeta.title;

        try {
            const section = await global.RisaleAyetHadis.findSectionForBookChapter(
                bookMeta.id,
                chapterTitle,
                preferredEntry
            );

            if (!section) {
                els.splitAyetTitle.textContent = 'Ayet-Hadis';
                els.splitAyetSubtitle.textContent = '(' + bookMeta.title + '/' + chapterTitle + ')';
                els.splitAyetContent.innerHTML = '<p class="split-note-text">Bu bölüm için Ayet-Hadis meali bulunamadı.</p>';
                return;
            }

            const ahPage = (preferredEntry && preferredEntry.ahPage) || section.startAhPage || '';
            els.splitAyetTitle.textContent = 'Ayet-Hadis' + (ahPage ? ' - ' + ahPage : '');
            els.splitAyetSubtitle.textContent = '(' + bookMeta.title + '/' + section.title + ')';

            let html = '';
            for (let i = 0; i < section.items.length; i++) {
                const item = section.items[i];
                if (item.type === 'sourceRef') {
                    html += '<div class="split-source-ref">' + global.RisaleParser.escapeHtml(item.text) + '</div>';
                } else if (item.type === 'entry') {
                    const e = item.entry;
                    const isTarget = preferredEntry && e.id === preferredEntry.id;
                    html += '<div class="split-ayet-entry' + (isTarget ? ' split-entry-highlight' : '') + '" data-ah-entry="' + e.id + '">' +
                        '<div class="split-ayet-arabic" dir="rtl">' +
                        global.RisaleParser.wrapDualLayerArabicHtml(global.RisaleParser.escapeHtml(e.arabic)) +
                        '</div>' +
                        '<div class="split-ayet-meaning">' + global.RisaleParser.escapeHtml(e.meaning) + '</div>' +
                        '</div>';
                } else if (item.type === 'note') {
                    html += '<div class="split-note-text">' + global.RisaleParser.escapeHtml(item.text) + '</div>';
                }
            }

            els.splitAyetContent.innerHTML = html || '<p class="split-note-text">Bu bölümde kayıt bulunamadı.</p>';

            if (preferredEntry) {
                const targetEl = els.splitAyetContent.querySelector('[data-ah-entry="' + preferredEntry.id + '"]');
                if (targetEl) {
                    targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
                    return;
                }
            }
            els.splitScrollContainer.scrollTop = 0;
        } catch (err) {
            els.splitAyetContent.innerHTML = '<p class="split-note-text">Ayet-Hadis mealleri yüklenemedi: ' +
                global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
        }
    }

    function closeSplitAyetView() {
        if (!ctx) return;
        currentSplitOsChapter = null;
        ctx.state.splitViewOpen = false;
        ctx.state.splitViewMode = null;
        if (ctx.els.readerMainColumn) ctx.els.readerMainColumn.classList.remove('split-active');
        if (ctx.els.splitResizeHandle) ctx.els.splitResizeHandle.classList.add('hidden');
        if (ctx.els.splitAyetPane) ctx.els.splitAyetPane.classList.add('hidden');
        if (global.RisaleGestures) global.RisaleGestures.clearSplitPaneSizing();
    }

    function bindEvents() {
        if (!ctx) return;
        const els = ctx.els;
        const state = ctx.state;

        els.btnCloseLugat.addEventListener('click', function (ev) {
            ev.stopPropagation();
            closeLugatPopup();
        });

        els.lugatPopup.addEventListener('click', function (ev) {
            if (ev.target.closest('#btnCloseLugat, [data-lugat-variant], [data-lugat-related]')) {
                return;
            }
            const sel = state.activeSelection;
            let initialWord = '';
            if (sel) {
                const entries = sel.entries || [];
                const activeIdx = Math.max(0, Math.min(sel.activeEntryIndex || 0, Math.max(0, entries.length - 1)));
                const activeEntry = entries[activeIdx] || null;
                initialWord = (activeEntry && activeEntry.headword) || sel.matchedText || sel.clickedWord || '';
            }
            openLugatSearchModal(initialWord);
        });

        // Lügat Arama modalı olayları (Son Arananlar + Anlamda Ara)
        els.lugatSearchBackdrop.addEventListener('click', closeLugatSearchModal);
        els.btnCloseLugatSearch.addEventListener('click', closeLugatSearchModal);
        els.btnClearLugatSearch.addEventListener('click', function () {
            els.lugatSearchInput.value = '';
            els.lugatSearchInput.focus();
            runLugatModalSearch('', false);
        });
        els.lugatSearchInput.addEventListener('input', function () {
            const val = els.lugatSearchInput.value;
            els.btnClearLugatSearch.classList.toggle('hidden', val.trim().length === 0);
            if (state.lugatSearchTimer) clearTimeout(state.lugatSearchTimer);
            state.lugatSearchTimer = setTimeout(function () {
                state.lugatSearchTimer = null;
                runLugatModalSearch(val, true);
            }, 180);
        });
        if (els.chkLugatSearchMeaning) {
            els.chkLugatSearchMeaning.addEventListener('change', function () {
                if (els.lugatSearchInput && els.lugatSearchInput.value.trim().length > 0) {
                    runLugatModalSearch(els.lugatSearchInput.value, false);
                }
            });
        }
        if (els.lugatRecentList) {
            els.lugatRecentList.addEventListener('click', function (ev) {
                const chip = ev.target.closest('[data-lugat-recent]');
                if (!chip) return;
                const w = chip.dataset.lugatRecent;
                els.lugatSearchInput.value = w;
                runLugatModalSearch(w, true);
            });
        }
        if (els.btnClearLugatRecent) {
            els.btnClearLugatRecent.addEventListener('click', clearLugatRecent);
        }
        document.addEventListener('keydown', function (ev) {
            if (ev.key === 'Escape' && state.lugatSearchOpen) {
                closeLugatSearchModal();
            }
        });

        // Geçiş Yap modalı & Geçiş Görünümü Açılır Penceresi (Osmanlıca / Arapça)
        els.gecisModalBackdrop.addEventListener('click', closeGecisModal);
        els.btnCloseGecisModal.addEventListener('click', closeGecisModal);
        if (els.gecisViewerBackdrop) els.gecisViewerBackdrop.addEventListener('click', closeGecisViewerModal);
        if (els.btnCloseGecisViewer) els.btnCloseGecisViewer.addEventListener('click', closeGecisViewerModal);
        if (els.btnGecisOpenFull) {
            els.btnGecisOpenFull.addEventListener('click', function () {
                if (!activeGecisOpenFullPayload) return;
                const payload = activeGecisOpenFullPayload;
                closeGecisViewerModal();
                transitionToParallelLanguage(payload.langKey, payload.selectionSnapshot);
            });
        }
        els.btnCloseSplitAyet.addEventListener('click', closeSplitAyetView);
        els.gecisModal.addEventListener('click', function (ev) {
            const btn = ev.target.closest('[data-gecis-target]');
            if (!btn) return;
            const target = btn.dataset.gecisTarget;
            if (target === 'tr' || target === 'turkce') {
                openGecisTurkceModal(state.gecisSelectionSnapshot);
            } else if (target === 'os' || target === 'osmanlica') {
                openGecisOsmanlicaModal(state.gecisSelectionSnapshot);
            } else if (target === 'ar' || target === 'arapca') {
                openGecisArapcaModal(state.gecisSelectionSnapshot);
            }
        });

        // Alt Osmanlıca panelde kelimeye dokununca üst Türkçe panelle çift yönlü senkron
        if (els.splitAyetContent) {
            els.splitAyetContent.addEventListener('click', handleOttomanSplitWordTap);
        }

        els.lugatVariantsBar.addEventListener('click', function (ev) {
            const btn = ev.target.closest('[data-lugat-variant]');
            if (btn && state.activeSelection) {
                state.activeSelection.activeEntryIndex = Number(btn.dataset.lugatVariant);
                renderLugatPopupContent(state.activeSelection);
                positionLugatPopupNearWord(null, state.actionBarOpen);
            }
        });

        els.lugatRelatedList.addEventListener('click', function (ev) {
            const btn = ev.target.closest('[data-lugat-related]');
            if (btn && state.activeSelection) {
                const idx = Number(btn.dataset.lugatRelated);
                const rel = state.activeSelection.relatedCompounds[idx];
                if (rel) {
                    state.activeSelection.entries.push({
                        headword: rel.headword,
                        arabic: rel.arabic,
                        meaning: rel.meaning,
                        isPhrase: true
                    });
                    state.activeSelection.activeEntryIndex = state.activeSelection.entries.length - 1;
                    renderLugatPopupContent(state.activeSelection);
                    positionLugatPopupNearWord(null, state.actionBarOpen);
                }
            }
        });

        // Not modalı
        els.noteModalBackdrop.addEventListener('click', closeNoteModal);
        els.btnCloseNoteModal.addEventListener('click', closeNoteModal);
        els.btnCancelNote.addEventListener('click', closeNoteModal);

        els.btnSaveNote.addEventListener('click', function () {
            if (!state.persisted.notes) state.persisted.notes = {};
            const txt = els.noteModalInput.value.trim();
            const editId = state.editingNoteId;

            if (editId && state.persisted.notes[editId]) {
                const existing = state.persisted.notes[editId];
                const bookId = existing.bookId;
                if (!txt) {
                    delete state.persisted.notes[editId];
                    if (global.AndroidBridge && typeof global.AndroidBridge.deleteNoteAudio === 'function') {
                        try { global.AndroidBridge.deleteNoteAudio(editId); } catch (e) {}
                    }
                    ctx.showToast('Not silindi');
                } else {
                    const updatedNote = {
                        bookId: existing.bookId,
                        blockId: existing.blockId,
                        chapterIndex: typeof existing.chapterIndex === 'number' ? existing.chapterIndex : state.activeChapterIndex,
                        sectionTitle: existing.sectionTitle || '',
                        quote: existing.quote || '',
                        page: existing.page || '',
                        text: txt,
                        hasAudio: !!existing.hasAudio,
                        updatedAt: Date.now()
                    };
                    if (existing.hasAudio && typeof existing.audioDurationSec === 'number') {
                        updatedNote.audioDurationSec = existing.audioDurationSec;
                    }
                    state.persisted.notes[editId] = updatedNote;
                    ctx.showToast('Not güncellendi');
                }
                ctx.savePersistedState();
                if (bookId && state.view === 'reader' && state.activeBookId === bookId) {
                    ctx.applyBookmarkIndicators(bookId);
                }
                if (global.RisaleHighlights) {
                    global.RisaleHighlights.updateNavNotesHlBadge();
                    if (state.notesHlOpen) global.RisaleHighlights.renderNotesHighlightsList();
                }
                closeNoteModal();
                return;
            }

            // Yeni not oluşturma: her zaman yeni ve benzersiz ID ile bağımsız kayıt ekle
            const sel = state.noteSelectionSnapshot || resolveNoteSelectionSnapshot(state.activeSelection);
            if (!sel) return;
            if (!txt) {
                ctx.showToast('Lütfen not metni girin');
                return;
            }
            const newNoteId = generateUniqueNoteId();
            state.persisted.notes[newNoteId] = {
                id: newNoteId,
                bookId: sel.bookId,
                blockId: sel.blockId,
                chapterIndex: typeof sel.chapterIndex === 'number' ? sel.chapterIndex : state.activeChapterIndex,
                sectionTitle: sel.sectionTitle || '',
                quote: sel.matchedText,
                page: sel.page,
                text: txt,
                hasAudio: false,
                audioPath: null,
                updatedAt: Date.now()
            };
            ctx.showToast('Not kaydedildi');
            ctx.savePersistedState();
            ctx.applyBookmarkIndicators(sel.bookId);
            if (global.RisaleHighlights) {
                global.RisaleHighlights.updateNavNotesHlBadge();
                if (state.notesHlOpen) global.RisaleHighlights.renderNotesHighlightsList();
            }
            closeNoteModal();
        });

        els.btnDeleteNote.addEventListener('click', function () {
            const editId = state.editingNoteId;
            if (!editId || !state.persisted.notes || !state.persisted.notes[editId]) {
                closeNoteModal();
                return;
            }
            const bookId = state.persisted.notes[editId].bookId;
            delete state.persisted.notes[editId];
            if (global.AndroidBridge && typeof global.AndroidBridge.deleteNoteAudio === 'function') {
                try { global.AndroidBridge.deleteNoteAudio(editId); } catch (e) {}
            }
            ctx.savePersistedState();
            if (bookId && state.view === 'reader' && state.activeBookId === bookId) {
                ctx.applyBookmarkIndicators(bookId);
            }
            if (global.RisaleHighlights) {
                global.RisaleHighlights.updateNavNotesHlBadge();
                if (state.notesHlOpen) global.RisaleHighlights.renderNotesHighlightsList();
            }
            closeNoteModal();
            ctx.showToast('Not silindi');
        });

        // Paylaş & Görsel Alıntı Kartı modalı
        if (els.shareModalBackdrop) els.shareModalBackdrop.addEventListener('click', closeShareModal);
        if (els.btnCloseShareModal) els.btnCloseShareModal.addEventListener('click', closeShareModal);
        if (els.btnSharePlainText) els.btnSharePlainText.addEventListener('click', sharePlainTextFromModal);
        if (els.btnShareQuotePng) els.btnShareQuotePng.addEventListener('click', shareQuoteCardPngFromModal);
        if (els.shareQuoteModal) {
            els.shareQuoteModal.addEventListener('click', function (ev) {
                const themeBtn = ev.target.closest('[data-card-theme]');
                if (!themeBtn || !state.sharePayload) return;
                state.shareCardTheme = themeBtn.dataset.cardTheme;
                els.shareQuoteModal.querySelectorAll('[data-card-theme]').forEach(function (b) {
                    b.classList.toggle('active', b.dataset.cardTheme === state.shareCardTheme);
                });
                if (els.quoteCardCanvas) {
                    renderQuoteCardCanvas(els.quoteCardCanvas, state.sharePayload, state.shareCardTheme);
                }
            });
        }
    }

    function init(context) {
        ctx = context;
    }

    global.RisaleReaderUi = {
        init: init,
        bindEvents: bindEvents,
        clearLugatHighlight: clearLugatHighlight,
        applySpanHighlight: applySpanHighlight,
        applyLugatHighlight: applyLugatHighlight,
        openLugatPopup: openLugatPopup,
        openMealPopup: openMealPopup,
        openOttomanReadingPopup: openOttomanReadingPopup,
        closeOttomanReadingPopup: closeOttomanReadingPopup,
        closeLugatPopup: closeLugatPopup,
        openLugatSearchModal: openLugatSearchModal,
        closeLugatSearchModal: closeLugatSearchModal,
        openNoteModalForSelection: openNoteModalForSelection,
        openNoteModalForEdit: openNoteModalForEdit,
        closeNoteModal: closeNoteModal,
        openShareModal: openShareModal,
        closeShareModal: closeShareModal,
        openGecisModal: openGecisModal,
        closeGecisModal: closeGecisModal,
        closeGecisViewerModal: closeGecisViewerModal,
        transitionToParallelLanguage: transitionToParallelLanguage,
        returnFromParallelTransition: returnFromParallelTransition,
        clearLangSwitchWordHighlight: clearLangSwitchWordHighlight,
        updateParallelNavUi: updateParallelNavUi,
        resolveParallelLocation: resolveParallelLocation,
        openSplitAyetView: openSplitAyetView,
        openSplitOsmanlicaView: openSplitOsmanlicaView,
        openSplitOsmanlicaAtSearchMatch: openSplitOsmanlicaAtSearchMatch,
        syncSplitOsmanlicaToSelection: syncSplitOsmanlicaToSelection,
        refreshSplitAyetForCurrentChapter: refreshSplitAyetForCurrentChapter,
        closeSplitAyetView: closeSplitAyetView
    };
})(window);

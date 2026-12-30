(function (global) {
    'use strict';

    const SPLIT_RATIO_KEY = 'rn_split_pane_ratio_v1';
    const DEFAULT_TOP_RATIO = 0.48;
    const MIN_TOP_RATIO = 0.24;
    const MAX_TOP_RATIO = 0.74;

    let ctx = null;

    function loadSavedSplitRatio() {
        try {
            const raw = parseFloat(localStorage.getItem(SPLIT_RATIO_KEY));
            if (!isNaN(raw) && raw >= MIN_TOP_RATIO && raw <= MAX_TOP_RATIO) {
                return raw;
            }
        } catch (e) {}
        return DEFAULT_TOP_RATIO;
    }

    function saveSplitRatio(ratio) {
        try {
            localStorage.setItem(SPLIT_RATIO_KEY, Number(ratio).toFixed(3));
        } catch (e) {}
    }

    function applySavedSplitRatio(explicitRatio) {
        if (!ctx || !ctx.els.readerScrollContainer || !ctx.els.splitAyetPane) return;
        const topRatio = typeof explicitRatio === 'number'
            ? Math.max(MIN_TOP_RATIO, Math.min(MAX_TOP_RATIO, explicitRatio))
            : loadSavedSplitRatio();
        const topPct = (topRatio * 100).toFixed(2) + '%';
        const bottomPct = ((1 - topRatio) * 100).toFixed(2) + '%';
        ctx.els.readerScrollContainer.style.flex = '0 0 ' + topPct;
        ctx.els.splitAyetPane.style.flex = '1 1 ' + bottomPct;
    }

    function clearSplitPaneSizing() {
        if (!ctx) return;
        if (ctx.els.readerScrollContainer) ctx.els.readerScrollContainer.style.flex = '';
        if (ctx.els.splitAyetPane) ctx.els.splitAyetPane.style.flex = '';
    }

    /**
     * Üst/alt bölünmüş ekran arasındaki sürüklenebilir yükseklik tutamacını (splitter) bağlar.
     */
    function bindSplitPaneResizer() {
        if (!ctx || !ctx.els.splitResizeHandle || !ctx.els.readerMainColumn) return;
        const handle = ctx.els.splitResizeHandle;
        const mainCol = ctx.els.readerMainColumn;

        let dragging = false;
        let currentRatio = DEFAULT_TOP_RATIO;

        function updateFromClientY(clientY) {
            const rect = mainCol.getBoundingClientRect();
            if (rect.height < 160) return;
            const handleH = handle.offsetHeight || 18;
            const usableH = Math.max(120, rect.height - handleH);
            const relY = clientY - rect.top - (handleH / 2);
            const ratio = Math.max(MIN_TOP_RATIO, Math.min(MAX_TOP_RATIO, relY / usableH));
            currentRatio = ratio;
            applySavedSplitRatio(ratio);
        }

        function startDrag(clientY) {
            dragging = true;
            currentRatio = loadSavedSplitRatio();
            handle.classList.add('dragging');
            document.body.classList.add('split-resizing');
            updateFromClientY(clientY);
        }

        function endDrag() {
            if (!dragging) return;
            dragging = false;
            handle.classList.remove('dragging');
            document.body.classList.remove('split-resizing');
            saveSplitRatio(currentRatio);
        }

        handle.addEventListener('touchstart', function (ev) {
            if (!ctx.state.splitViewOpen || !ev.touches || ev.touches.length !== 1) return;
            ev.preventDefault();
            ev.stopPropagation();
            startDrag(ev.touches[0].clientY);
        }, { passive: false });

        window.addEventListener('touchmove', function (ev) {
            if (!dragging || !ev.touches || ev.touches.length !== 1) return;
            ev.preventDefault();
            updateFromClientY(ev.touches[0].clientY);
        }, { passive: false });

        window.addEventListener('touchend', endDrag, { passive: true });
        window.addEventListener('touchcancel', endDrag, { passive: true });

        handle.addEventListener('mousedown', function (ev) {
            if (!ctx.state.splitViewOpen) return;
            ev.preventDefault();
            startDrag(ev.clientY);
        });
        window.addEventListener('mousemove', function (ev) {
            if (!dragging) return;
            updateFromClientY(ev.clientY);
        });
        window.addEventListener('mouseup', endDrag);
    }

    /**
     * Üst Çubuk Gizleme / Gösterme (Odak Modu):
     * - Okuma ekranında sayfa aşağı veya yukarı kaydırıldığında .app-bar gizlenir
     *   ve kaydırma devam ettiği sürece kendi kendine geri gelmez.
     * - Yazı/kelime haricindeki boş alana tek dokunuşta geri açılır;
     *   tekrar kaydırıldığında yeniden gizlenir.
     */
    let focusBarLastY = 0;
    let focusBarAccMove = 0;
    let focusBarSuppressUntil = 0;

    function setAppBarHidden(hidden) {
        if (!ctx) return;
        const shouldHide = !!hidden && ctx.state.view === 'reader' && !ctx.state.splitViewOpen;
        if (!shouldHide && ctx.els.readerScrollContainer) {
            focusBarLastY = ctx.els.readerScrollContainer.scrollTop || 0;
            focusBarAccMove = 0;
            focusBarSuppressUntil = Date.now() + 260;
        }
        if (ctx.state.appBarHidden === shouldHide) return;
        ctx.state.appBarHidden = shouldHide;
        const appEl = document.getElementById('app');
        if (appEl) {
            appEl.classList.toggle('focus-bar-hidden', shouldHide);
        }
    }

    function bindFocusModeAppBar() {
        if (!ctx || !ctx.els.readerScrollContainer) return;
        const sc = ctx.els.readerScrollContainer;
        focusBarLastY = sc.scrollTop || 0;
        focusBarAccMove = 0;

        sc.addEventListener('touchstart', function () {
            focusBarSuppressUntil = 0;
            focusBarLastY = sc.scrollTop || 0;
            focusBarAccMove = 0;
        }, { passive: true });

        sc.addEventListener('wheel', function () {
            focusBarSuppressUntil = 0;
        }, { passive: true });

        sc.addEventListener('scroll', function () {
            const state = ctx.state;
            if (state.view !== 'reader' || state.splitViewOpen || state.fihristOpen || state.settingsOpen || state.quickSheetOpen) {
                if (!state.fullscreenActive) setAppBarHidden(false);
                return;
            }
            const curY = sc.scrollTop || 0;
            if (state.pinchActive || state.chapterAutoLoading || Date.now() < focusBarSuppressUntil) {
                focusBarLastY = curY;
                focusBarAccMove = 0;
                return;
            }

            const delta = Math.abs(curY - focusBarLastY);
            focusBarLastY = curY;
            if (delta === 0) return;

            if (!state.appBarHidden) {
                focusBarAccMove += delta;
                if (focusBarAccMove >= 14) {
                    setAppBarHidden(true);
                    focusBarAccMove = 0;
                }
            }
        }, { passive: true });
    }

    /**
     * Verilen (x, y) ekran koordinatının gerçek bir metin karakterinin
     * sınır kutusu (±tolerance px) üzerinde olup olmadığını kesin olarak test eder.
     * - Sayfa ayracı (.rn-page-marker) ve boşluk/kenar alanları metin sayılmaz.
     * - Gerçek bir karakter üzerindeyse true döner (normal metin seçimi çalışır).
     */
    function isPointOnTextCharacter(x, y, tolerance) {
        const tol = typeof tolerance === 'number' ? tolerance : 6;
        let textNode = null;
        let offset = 0;

        if (typeof document.caretRangeFromPoint === 'function') {
            const range = document.caretRangeFromPoint(x, y);
            if (range && range.startContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
                textNode = range.startContainer;
                offset = range.startOffset;
            }
        } else if (typeof document.caretPositionFromPoint === 'function') {
            const pos = document.caretPositionFromPoint(x, y);
            if (pos && pos.offsetNode && pos.offsetNode.nodeType === Node.TEXT_NODE) {
                textNode = pos.offsetNode;
                offset = pos.offset;
            }
        }

        if (!textNode || !textNode.nodeValue) return false;

        const parentEl = textNode.parentElement;
        if (!parentEl) return false;
        if (ctx && ctx.els.readerContent && !ctx.els.readerContent.contains(parentEl)) return false;
        if (parentEl.closest('.rn-page-marker, .rn-chapter-divider, .rn-page-sentinel')) return false;

        const text = textNode.nodeValue;
        const len = text.length;
        if (len === 0) return false;

        const candidates = [];
        if (offset < len) candidates.push(offset);
        if (offset > 0) candidates.push(offset - 1);

        const isCombiningMark = function (ch) {
            return /[\u0300-\u036F\u064B-\u065F\u0670\u06D6-\u06ED]/.test(ch);
        };

        for (let i = 0; i < candidates.length; i++) {
            const idx = candidates[i];
            const ch = text.charAt(idx);
            if (!ch || /^\s$/.test(ch)) continue;

            let start = idx;
            let end = idx + 1;
            while (start > 0 && isCombiningMark(text.charAt(start))) {
                start--;
            }
            while (end < len && isCombiningMark(text.charAt(end))) {
                end++;
            }

            try {
                const charRange = document.createRange();
                charRange.setStart(textNode, start);
                charRange.setEnd(textNode, end);
                const rects = charRange.getClientRects();
                for (let rIdx = 0; rIdx < rects.length; rIdx++) {
                    const rect = rects[rIdx];
                    if (rect.width <= 0 || rect.height <= 0) continue;
                    if (
                        x >= rect.left - tol &&
                        x <= rect.right + tol &&
                        y >= rect.top - tol &&
                        y <= rect.bottom + tol
                    ) {
                        return true;
                    }
                }
            } catch (e) {}
        }

        return false;
    }

    /* ==================== UZUN BASMA (LONG PRESS) & YEREL METİN SEÇİMİ ==================== */
    function bindReaderLongPressAndSelection() {
        if (!ctx || !ctx.els.readerScrollContainer) return;
        const els = ctx.els;
        const state = ctx.state;

        let lpTimer = null;
        let lpStartX = 0;
        let lpStartY = 0;
        let lpTarget = null;
        let selChangeTimer = null;

        function cancelLongPress() {
            if (lpTimer) {
                clearTimeout(lpTimer);
                lpTimer = null;
            }
            lpTarget = null;
        }

        els.readerScrollContainer.addEventListener('touchstart', function (ev) {
            cancelLongPress();
            if (
                state.view !== 'reader' ||
                state.navOpen ||
                state.searchOpen ||
                state.notesHlOpen ||
                state.noteModalOpen ||
                state.shareModalOpen ||
                state.gecisModalOpen ||
                state.gecisViewerOpen ||
                state.settingsOpen ||
                state.quickSheetOpen ||
                state.lugatSearchOpen ||
                state.folderViewOpen ||
                state.bookmarkSaveOpen ||
                state.folderFormOpen ||
                state.pinchActive
            ) {
                return;
            }
            if (!ev.touches || ev.touches.length !== 1) return;
            const target = ev.target;
            if (!target) return;

            const t = ev.touches[0];
            // Boş alana basılı tutulduğunda kelime seçimi değil, Alt Hızlı Menü tetiklenecektir
            if (!isPointOnTextCharacter(t.clientX, t.clientY, 6)) return;

            lpStartX = t.clientX;
            lpStartY = t.clientY;
            lpTarget = target;

            lpTimer = setTimeout(function () {
                lpTimer = null;
                if (state.pinchActive || state.view !== 'reader' || state.quickSheetOpen) return;
                state.lastLongPressAt = Date.now();
                ctx.processReaderWordInteraction(lpTarget, lpStartX, lpStartY, true);
            }, 460);
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchmove', function (ev) {
            if (!lpTimer) return;
            if (!ev.touches || ev.touches.length !== 1 || state.pinchActive) {
                cancelLongPress();
                return;
            }
            const t = ev.touches[0];
            if (Math.hypot(t.clientX - lpStartX, t.clientY - lpStartY) > 10) {
                cancelLongPress();
            }
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchend', cancelLongPress, { passive: true });
        els.readerScrollContainer.addEventListener('touchcancel', cancelLongPress, { passive: true });

        document.addEventListener('selectionchange', function () {
            if (selChangeTimer) clearTimeout(selChangeTimer);
            selChangeTimer = setTimeout(function () {
                selChangeTimer = null;
                if (
                    state.view !== 'reader' ||
                    !state.activeBook ||
                    state.searchOpen ||
                    state.lugatSearchOpen ||
                    state.notesHlOpen ||
                    state.shareModalOpen ||
                    state.noteModalOpen ||
                    state.bookmarkSaveOpen ||
                    state.gecisModalOpen ||
                    state.gecisViewerOpen ||
                    state.folderFormOpen
                ) return;

                const sel = window.getSelection();
                const selectedText = (sel && typeof ctx.extractCleanSelectionText === 'function')
                    ? ctx.extractCleanSelectionText(sel)
                    : (sel ? sel.toString().trim() : '');
                if (!selectedText) {
                    if (state.actionBarOpen && !state.lugatOpen && !state.mealPopupOpen) {
                        state.actionBarOpen = false;
                        state.activeSelection = null;
                        if (global.RisaleHighlights) global.RisaleHighlights.closeHighlightColorPopover();
                        if (els.selectionActionBar) els.selectionActionBar.classList.add('hidden');
                    }
                    return;
                }

                const rangeNode = sel.rangeCount > 0 ? sel.getRangeAt(0).startContainer : null;
                const anchorNode = rangeNode || sel.anchorNode || sel.focusNode;
                const anchorEl = anchorNode && (anchorNode.nodeType === Node.ELEMENT_NODE ? anchorNode : anchorNode.parentElement);
                if (!anchorEl || !els.readerContent.contains(anchorEl)) return;

                const focusNode = sel.focusNode;
                const focusEl = focusNode && (focusNode.nodeType === Node.ELEMENT_NODE ? focusNode : focusNode.parentElement);
                const blockEl = anchorEl.closest('[data-block-id]')
                    || (focusEl ? focusEl.closest('[data-block-id]') : null);
                const blockId = blockEl ? blockEl.dataset.blockId : '';
                const blockMeta = blockId ? ctx.findBlockMetaById(blockId) : null;
                const chapterSection = blockEl ? blockEl.closest('[data-chapter-index]') : null;
                const parsedChIdx = chapterSection ? parseInt(chapterSection.dataset.chapterIndex, 10) : NaN;
                const chapterIdx = !isNaN(parsedChIdx) ? parsedChIdx : state.activeChapterIndex;
                const chapter = state.activeBook.chapters[chapterIdx] || state.activeBook.chapters[state.activeChapterIndex];
                const isArabicSel = /[\u0600-\u06FF]/.test(selectedText);

                state.activeSelection = {
                    isArabic: isArabicSel,
                    bookId: state.activeBook.meta.id,
                    bookTitle: state.activeBook.meta.title,
                    blockId: blockId,
                    blockEl: blockEl || anchorEl,
                    chapterIndex: chapterIdx,
                    page: blockMeta ? blockMeta.page : ctx.detectCurrentVisiblePage(),
                    sectionTitle: chapter ? chapter.title : (blockMeta ? blockMeta.sectionTitle : ''),
                    clickedWord: selectedText,
                    matchedText: selectedText,
                    highlightStart: 0,
                    highlightEnd: selectedText.length,
                    entries: [],
                    relatedCompounds: [],
                    activeEntryIndex: 0
                };
                if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
                if (els.mealPopup) els.mealPopup.classList.add('hidden');
                if (global.RisaleHighlights) global.RisaleHighlights.closeHighlightColorPopover();
                state.lugatOpen = false;
                state.mealPopupOpen = false;
                state.actionBarOpen = true;
                if (els.btnSelIsaret && blockId) {
                    const bmKey = state.activeBook.meta.id + ':' + blockId;
                    els.btnSelIsaret.classList.toggle('active', !!state.persisted.bookmarks[bmKey]);
                }
                if (els.selectionActionBar) {
                    els.selectionActionBar.classList.remove('hidden');
                }

                if (global.RisaleHighlights) {
                    const targetSpec = global.RisaleHighlights.buildHighlightTargetFromNativeSelection(sel);
                    if (targetSpec && sel.rangeCount > 0) {
                        state.pendingHighlightSpec = targetSpec;
                        state.pendingHighlightRects = Array.from(sel.getRangeAt(0).getClientRects()).filter(function (r) {
                            return r.width > 0 && r.height > 0;
                        });
                        const existingColorEl = anchorEl.closest('[data-user-hl-color]');
                        state.pendingHighlightColor = existingColorEl ? existingColorEl.dataset.userHlColor : '';
                    }
                }
            }, 140);
        });
    }

    /* ==================== YATAY KAYDIRMA (SWIPE) İLE FİHRİST & AYARLAR ==================== */
    function bindReaderSwipeGestures() {
        if (!ctx || !ctx.els.readerView) return;
        const els = ctx.els;
        const state = ctx.state;

        const swipe = {
            active: false,
            canceled: false,
            selectionChanged: false,
            startX: 0,
            startY: 0,
            startTime: 0,
            maxAbsY: 0
        };

        document.addEventListener('selectionchange', function () {
            if (swipe.active) {
                swipe.selectionChanged = true;
            }
        });

        function hasActiveTextSelection() {
            const sel = window.getSelection();
            return !!(sel && !sel.isCollapsed && sel.toString().trim().length > 0);
        }

        els.readerView.addEventListener('touchstart', function (ev) {
            swipe.active = false;
            swipe.canceled = false;
            swipe.selectionChanged = false;
            swipe.maxAbsY = 0;

            if (state.view !== 'reader' || state.quickSheetOpen || state.searchOpen || state.notesHlOpen || state.shareModalOpen || state.navOpen || state.noteModalOpen || state.gecisModalOpen || state.gecisViewerOpen || state.lugatSearchOpen || state.folderViewOpen || state.bookmarkSaveOpen || state.folderFormOpen) {
                return;
            }
            if (state.pinchActive || (state.lastPinchAt && Date.now() - state.lastPinchAt < 450)) {
                return;
            }
            if (!ev.touches || ev.touches.length !== 1) {
                return;
            }
            if (
                hasActiveTextSelection() ||
                ev.target.closest('input, textarea, .lugat-variants-bar, .lugat-related-list, .selection-action-bar, #splitAyetPane, #splitResizeHandle, #mealPopup')
            ) {
                return;
            }

            const t = ev.touches[0];
            swipe.active = true;
            swipe.startX = t.clientX;
            swipe.startY = t.clientY;
            swipe.startTime = Date.now();
        }, { passive: true });

        els.readerView.addEventListener('touchmove', function (ev) {
            if (!swipe.active || swipe.canceled) return;
            if (state.pinchActive || !ev.touches || ev.touches.length !== 1 || hasActiveTextSelection()) {
                swipe.canceled = true;
                return;
            }
            const t = ev.touches[0];
            const dx = t.clientX - swipe.startX;
            const dy = t.clientY - swipe.startY;
            const absX = Math.abs(dx);
            const absY = Math.abs(dy);
            if (absY > swipe.maxAbsY) swipe.maxAbsY = absY;

            if (absY > 26 && absY > absX * 0.75) {
                swipe.canceled = true;
            }
        }, { passive: true });

        els.readerView.addEventListener('touchcancel', function () {
            swipe.active = false;
            swipe.canceled = true;
        }, { passive: true });

        els.readerView.addEventListener('touchend', function (ev) {
            if (!swipe.active) return;
            swipe.active = false;

            if (
                swipe.canceled ||
                swipe.selectionChanged ||
                state.pinchActive ||
                (state.lastPinchAt && Date.now() - state.lastPinchAt < 450) ||
                hasActiveTextSelection()
            ) {
                return;
            }
            const t = ev.changedTouches && ev.changedTouches[0];
            if (!t) return;

            const dx = t.clientX - swipe.startX;
            const dy = t.clientY - swipe.startY;
            const absX = Math.abs(dx);
            const absY = Math.abs(dy);
            const elapsed = Date.now() - swipe.startTime;

            const MIN_SWIPE_X = 72;
            const MAX_SWIPE_Y = 64;
            const MAX_SWIPE_MS = 650;

            if (
                absX < MIN_SWIPE_X ||
                swipe.maxAbsY > MAX_SWIPE_Y ||
                absX < absY * 1.8 ||
                elapsed > MAX_SWIPE_MS
            ) {
                return;
            }

            state.lastSwipeAt = Date.now();

            if (dx > 0) {
                if (state.settingsOpen) {
                    ctx.closeSettingsSheet();
                } else if (!state.fihristOpen) {
                    ctx.openFihristPanel();
                }
            } else {
                if (state.fihristOpen && window.innerWidth < 820) {
                    ctx.closeFihristPanel();
                } else if (!state.settingsOpen) {
                    ctx.openSettingsSheet();
                }
            }
        }, { passive: true });
    }

    /* ==================== İKİ PARMAKLA PUNTO AYARI (PINCH-TO-ZOOM) ==================== */
    function showPinchZoomHud(primarySize, arabicSize, autoHide, isOttoman) {
        if (!ctx || !ctx.els.pinchZoomHud) return;
        const state = ctx.state;
        ctx.els.pinchZoomHud.textContent = (isOttoman ? 'Osmanlıca ' : 'Latin ') + primarySize + '  •  Arabi ' + arabicSize;
        ctx.els.pinchZoomHud.classList.remove('hidden');
        if (state.pinchHudTimer) {
            clearTimeout(state.pinchHudTimer);
            state.pinchHudTimer = null;
        }
        if (autoHide) {
            state.pinchHudTimer = setTimeout(function () {
                if (ctx.els.pinchZoomHud) ctx.els.pinchZoomHud.classList.add('hidden');
                state.pinchHudTimer = null;
            }, 850);
        }
    }

    function findPinchAnchor(scrollContainer, midX, midY) {
        if (!scrollContainer) return null;
        const selector = '[data-block-id], [data-os-block-id], .split-ayet-card';
        let anchorEl = null;

        if (document.elementFromPoint) {
            const hit = document.elementFromPoint(midX, midY);
            if (hit && scrollContainer.contains(hit)) {
                anchorEl = hit.closest(selector);
            }
        }

        if (!anchorEl) {
            const candidates = scrollContainer.querySelectorAll(selector);
            let bestDist = Infinity;
            for (let i = 0; i < candidates.length; i++) {
                const r = candidates[i].getBoundingClientRect();
                if (r.height === 0) continue;
                if (r.top <= midY && r.bottom >= midY) {
                    anchorEl = candidates[i];
                    break;
                }
                const dist = Math.min(Math.abs(r.top - midY), Math.abs(r.bottom - midY));
                if (dist < bestDist) {
                    bestDist = dist;
                    anchorEl = candidates[i];
                }
            }
        }

        if (!anchorEl) return null;
        const rect = anchorEl.getBoundingClientRect();
        const innerRatio = rect.height > 0
            ? Math.max(0, Math.min(1, (midY - rect.top) / rect.height))
            : 0;

        return {
            el: anchorEl,
            midY: midY,
            innerRatio: innerRatio
        };
    }

    function computeProportionalSizes(startPrimary, startArabic, rawScale, isOttoman) {
        const bounds = (global.RisaleSettings && global.RisaleSettings.FONT_SIZE_BOUNDS) || {
            latinMin: 14,
            latinMax: 48,
            ottomanMin: 22,
            ottomanMax: 76,
            arabicMin: 22,
            arabicMax: 76
        };
        const pMin = isOttoman ? (bounds.ottomanMin || 22) : bounds.latinMin;
        const pMax = isOttoman ? (bounds.ottomanMax || 76) : bounds.latinMax;
        const minScale = Math.max(pMin / startPrimary, bounds.arabicMin / startArabic);
        const maxScale = Math.min(pMax / startPrimary, bounds.arabicMax / startArabic);

        let nextPrimary;
        let nextArabic;
        if (minScale <= maxScale) {
            const clampedScale = Math.max(minScale, Math.min(maxScale, rawScale));
            nextPrimary = Math.round(startPrimary * clampedScale);
            nextArabic = Math.round(startArabic * clampedScale);
        } else {
            nextPrimary = Math.max(pMin, Math.min(pMax, Math.round(startPrimary * rawScale)));
            nextArabic = Math.max(bounds.arabicMin, Math.min(bounds.arabicMax, Math.round(startArabic * rawScale)));
        }

        return { primarySize: nextPrimary, arabicSize: nextArabic };
    }

    function bindReaderPinchZoom() {
        if (!ctx || !ctx.els.readerView) return;
        const els = ctx.els;
        const state = ctx.state;

        const pinch = {
            isOttoman: false,
            startDist: 0,
            startPrimary: 27,
            startArabic: 49,
            lastPrimary: 27,
            lastArabic: 49,
            scrollContainer: null,
            anchor: null,
            rafId: 0,
            pendingPrimary: 27,
            pendingArabic: 49
        };

        function touchDistance(t0, t1) {
            return Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        }

        function applyPendingPinchFrame() {
            pinch.rafId = 0;
            if (!state.pinchActive || !global.RisaleSettings) return;

            const nextPrimary = pinch.pendingPrimary;
            const nextArabic = pinch.pendingArabic;
            if (nextPrimary === pinch.lastPrimary && nextArabic === pinch.lastArabic) return;

            let resPrimary = nextPrimary;
            let resArabic = nextArabic;
            if (pinch.isOttoman && typeof global.RisaleSettings.setOttomanAndArabicSizesLive === 'function') {
                const res = global.RisaleSettings.setOttomanAndArabicSizesLive(nextPrimary, nextArabic, false);
                resPrimary = res.ottomanSize;
                resArabic = res.arabicSize;
            } else {
                const res = global.RisaleSettings.setFontSizesLive(nextPrimary, nextArabic, false);
                resPrimary = res.latinSize;
                resArabic = res.arabicSize;
            }
            pinch.lastPrimary = resPrimary;
            pinch.lastArabic = resArabic;

            if (pinch.scrollContainer && pinch.anchor && pinch.anchor.el && pinch.scrollContainer.contains(pinch.anchor.el)) {
                const newRect = pinch.anchor.el.getBoundingClientRect();
                const newTargetY = newRect.top + pinch.anchor.innerRatio * newRect.height;
                const deltaY = newTargetY - pinch.anchor.midY;
                if (Math.abs(deltaY) > 0.5) {
                    pinch.scrollContainer.scrollTop += deltaY;
                }
            }

            showPinchZoomHud(resPrimary, resArabic, false, pinch.isOttoman);
        }

        function finishPinch() {
            if (!state.pinchActive) return;
            if (pinch.rafId) {
                cancelAnimationFrame(pinch.rafId);
                pinch.rafId = 0;
            }

            state.pinchActive = false;
            state.lastPinchAt = Date.now();

            if (global.RisaleSettings && typeof global.RisaleSettings.setFontSizesLive === 'function') {
                let resPrimary = pinch.pendingPrimary;
                let resArabic = pinch.pendingArabic;
                if (pinch.isOttoman && typeof global.RisaleSettings.setOttomanAndArabicSizesLive === 'function') {
                    const res = global.RisaleSettings.setOttomanAndArabicSizesLive(pinch.pendingPrimary, pinch.pendingArabic, true);
                    resPrimary = res.ottomanSize;
                    resArabic = res.arabicSize;
                } else {
                    const res = global.RisaleSettings.setFontSizesLive(pinch.pendingPrimary, pinch.pendingArabic, true);
                    resPrimary = res.latinSize;
                    resArabic = res.arabicSize;
                }
                if (pinch.scrollContainer && pinch.anchor && pinch.anchor.el && pinch.scrollContainer.contains(pinch.anchor.el)) {
                    const newRect = pinch.anchor.el.getBoundingClientRect();
                    const newTargetY = newRect.top + pinch.anchor.innerRatio * newRect.height;
                    const deltaY = newTargetY - pinch.anchor.midY;
                    if (Math.abs(deltaY) > 0.5) {
                        pinch.scrollContainer.scrollTop += deltaY;
                    }
                }
                showPinchZoomHud(resPrimary, resArabic, true, pinch.isOttoman);
                ctx.saveCurrentBookPosition();
            }
            pinch.anchor = null;
            pinch.scrollContainer = null;
        }

        els.readerView.addEventListener('touchstart', function (ev) {
            if (
                state.view !== 'reader' ||
                state.navOpen ||
                state.searchOpen ||
                state.notesHlOpen ||
                state.shareModalOpen ||
                state.noteModalOpen ||
                state.gecisModalOpen ||
                state.gecisViewerOpen ||
                state.settingsOpen ||
                state.quickSheetOpen ||
                state.lugatSearchOpen ||
                state.folderViewOpen ||
                state.bookmarkSaveOpen ||
                state.folderFormOpen
            ) {
                return;
            }
            if (!ev.touches || ev.touches.length !== 2) return;
            if (ev.target && ev.target.closest('#fihristPanel, #settingsSheet, #lugatPopup, #mealPopup, #selectionActionBar')) {
                return;
            }

            const t0 = ev.touches[0];
            const t1 = ev.touches[1];
            const dist = touchDistance(t0, t1);
            const curPrefs = global.RisaleSettings ? global.RisaleSettings.getPrefs() : { latinSize: 27, ottomanSize: 49, arabicSize: 49 };

            state.pinchActive = true;
            ctx.closeLugatPopup();

            const midX = (t0.clientX + t1.clientX) / 2;
            const midY = (t0.clientY + t1.clientY) / 2;
            const inSplit = !!(state.splitViewOpen && ev.target && ev.target.closest('#splitAyetPane'));
            const sc = inSplit ? els.splitScrollContainer : els.readerScrollContainer;
            const isOttoman = !!(state.activeBook && state.activeBook.meta && state.activeBook.meta.ottomanBook && !inSplit);
            const initPrimary = isOttoman ? (curPrefs.ottomanSize || 49) : curPrefs.latinSize;

            pinch.isOttoman = isOttoman;
            pinch.startDist = Math.max(dist, 24);
            pinch.startPrimary = initPrimary;
            pinch.startArabic = curPrefs.arabicSize;
            pinch.lastPrimary = initPrimary;
            pinch.lastArabic = curPrefs.arabicSize;
            pinch.pendingPrimary = initPrimary;
            pinch.pendingArabic = curPrefs.arabicSize;
            pinch.scrollContainer = sc;
            pinch.anchor = findPinchAnchor(sc, midX, midY);

            showPinchZoomHud(pinch.startPrimary, pinch.startArabic, false, isOttoman);
            ev.preventDefault();
        }, { passive: false });

        els.readerView.addEventListener('touchmove', function (ev) {
            if (!state.pinchActive) return;
            if (!ev.touches || ev.touches.length < 2) {
                finishPinch();
                return;
            }

            ev.preventDefault();

            const t0 = ev.touches[0];
            const t1 = ev.touches[1];
            const curDist = touchDistance(t0, t1);
            const rawScale = curDist / pinch.startDist;
            const sizes = computeProportionalSizes(pinch.startPrimary, pinch.startArabic, rawScale, pinch.isOttoman);

            pinch.pendingPrimary = sizes.primarySize;
            pinch.pendingArabic = sizes.arabicSize;

            if (!pinch.rafId && (sizes.primarySize !== pinch.lastPrimary || sizes.arabicSize !== pinch.lastArabic)) {
                pinch.rafId = requestAnimationFrame(applyPendingPinchFrame);
            }
        }, { passive: false });

        els.readerView.addEventListener('touchend', function (ev) {
            if (!state.pinchActive) return;
            if (!ev.touches || ev.touches.length < 2) {
                finishPinch();
            }
        }, { passive: true });

        els.readerView.addEventListener('touchcancel', function () {
            if (state.pinchActive) {
                finishPinch();
            }
        }, { passive: true });
    }

    /* ==================== ALT HIZLI MENÜ: BOŞ ALANA BASILI TUTMA (LONG PRESS) ==================== */
    function bindReaderQuickSheetGestures() {
        if (!ctx || !ctx.els.readerView || !ctx.els.readerScrollContainer) return;
        const els = ctx.els;
        const state = ctx.state;

        const LONG_PRESS_MS = 450;
        const MOVE_CANCEL_PX = 12;
        const EXCLUDED_EMPTY_LP_SELECTOR = 'a, button, input, textarea, select, label, h1, h2, h3, h4, h5, h6, .rn-h1, .rn-h2, .rn-h3, .rn-h4, .rn-os-h1, .rn-os-h2, .rn-lugat-hl, .rn-arabic-hl, .word, .icon-btn, #fihristPanel, #settingsSheet, #readerQuickSheet, #lugatPopup, #mealPopup, #selectionActionBar, #highlightColorPopover, #splitAyetPane, #splitResizeHandle, #autoScrollPill';

        function isBlockedByModalOrSelection() {
            if (
                state.view !== 'reader' ||
                state.quickSheetOpen ||
                state.navOpen ||
                state.searchOpen ||
                state.notesHlOpen ||
                state.shareModalOpen ||
                state.noteModalOpen ||
                state.gecisModalOpen ||
                state.gecisViewerOpen ||
                state.settingsOpen ||
                (state.fihristOpen && window.innerWidth < 820) ||
                state.lugatSearchOpen ||
                state.folderViewOpen ||
                state.bookmarkSaveOpen ||
                state.folderFormOpen ||
                state.pinchActive
            ) {
                return true;
            }
            const sel = window.getSelection();
            return !!(sel && !sel.isCollapsed && sel.toString().trim().length > 0);
        }

        // 1. Boş alana 450ms basılı tutma (touchstart + dokunmatik dışı pointerdown)
        let emptyLpTimer = null;
        let emptyLpStartX = 0;
        let emptyLpStartY = 0;
        let emptyLpPointerId = null;
        let lastEmptyLongPressAt = 0;

        function cancelEmptyLongPress() {
            if (emptyLpTimer) {
                clearTimeout(emptyLpTimer);
                emptyLpTimer = null;
            }
            emptyLpPointerId = null;
        }

        function startEmptyLongPress(target, clientX, clientY, pointerId) {
            cancelEmptyLongPress();
            if (isBlockedByModalOrSelection()) return;
            if (!target || target.closest(EXCLUDED_EMPTY_LP_SELECTOR)) return;

            // Dokunulan nokta gerçek bir metin karakterinin (±6px) üzerindeyse başlatma;
            // sistemin normal metin seçimi (Kopyala, Paylaş, Geçiş) çalışmaya devam etsin.
            if (isPointOnTextCharacter(clientX, clientY, 6)) return;

            emptyLpStartX = clientX;
            emptyLpStartY = clientY;
            emptyLpPointerId = pointerId;

            emptyLpTimer = setTimeout(function () {
                emptyLpTimer = null;
                emptyLpPointerId = null;
                if (isBlockedByModalOrSelection()) return;
                if (isPointOnTextCharacter(emptyLpStartX, emptyLpStartY, 6)) return;

                const now = Date.now();
                state.lastLongPressAt = now;
                lastEmptyLongPressAt = now;
                ctx.closeLugatPopup();
                if (typeof ctx.openQuickSheet === 'function') {
                    ctx.openQuickSheet();
                }
            }, LONG_PRESS_MS);
        }

        // Mobil / Android WebView dokunmatik dinleyicileri
        els.readerScrollContainer.addEventListener('touchstart', function (ev) {
            if (!ev.touches || ev.touches.length !== 1) {
                cancelEmptyLongPress();
                return;
            }
            const t = ev.touches[0];
            startEmptyLongPress(ev.target, t.clientX, t.clientY, 'touch');
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchmove', function (ev) {
            if (!emptyLpTimer) return;
            if (!ev.touches || ev.touches.length !== 1 || state.pinchActive) {
                cancelEmptyLongPress();
                return;
            }
            const t = ev.touches[0];
            if (Math.hypot(t.clientX - emptyLpStartX, t.clientY - emptyLpStartY) > MOVE_CANCEL_PX) {
                cancelEmptyLongPress();
            }
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchend', cancelEmptyLongPress, { passive: true });
        els.readerScrollContainer.addEventListener('touchcancel', cancelEmptyLongPress, { passive: true });

        // Masaüstü / emülatör fare testi için pointerdown (touch çift tetiklemesini önlemek adına pointerType !== 'touch')
        els.readerScrollContainer.addEventListener('pointerdown', function (ev) {
            if (ev.pointerType === 'touch') return;
            if (ev.button !== 0) return;
            startEmptyLongPress(ev.target, ev.clientX, ev.clientY, ev.pointerId);
        }, { passive: true });

        els.readerScrollContainer.addEventListener('pointermove', function (ev) {
            if (!emptyLpTimer || ev.pointerType === 'touch') return;
            if (emptyLpPointerId !== null && ev.pointerId !== emptyLpPointerId) return;
            if (Math.hypot(ev.clientX - emptyLpStartX, ev.clientY - emptyLpStartY) > MOVE_CANCEL_PX) {
                cancelEmptyLongPress();
            }
        }, { passive: true });

        els.readerScrollContainer.addEventListener('pointerup', function (ev) {
            if (ev.pointerType === 'touch') return;
            cancelEmptyLongPress();
        }, { passive: true });

        els.readerScrollContainer.addEventListener('pointercancel', function (ev) {
            if (ev.pointerType === 'touch') return;
            cancelEmptyLongPress();
        }, { passive: true });

        // Kaydırma veya metin seçimi başladığında zamanlayıcıyı anında iptal et
        els.readerScrollContainer.addEventListener('scroll', cancelEmptyLongPress, { passive: true });

        document.addEventListener('selectionchange', function () {
            if (!emptyLpTimer) return;
            const sel = window.getSelection();
            if (sel && sel.toString().trim().length > 0) {
                cancelEmptyLongPress();
            }
        });

        // Boş alanda WebView varsayılan contextmenu menüsünü engelle
        els.readerScrollContainer.addEventListener('contextmenu', function (ev) {
            if (state.view !== 'reader') return;
            const recentlyTriggered = lastEmptyLongPressAt && (Date.now() - lastEmptyLongPressAt < 800);
            if (emptyLpTimer || recentlyTriggered || !isPointOnTextCharacter(ev.clientX, ev.clientY, 6)) {
                ev.preventDefault();
            }
        });

        // 2. Alt Hızlı Menü üzerinde aşağı kaydırarak kapatma
        if (els.readerQuickSheet) {
            let sheetDownY = 0;
            let sheetDownX = 0;
            let sheetDownActive = false;

            els.readerQuickSheet.addEventListener('touchstart', function (ev) {
                sheetDownActive = false;
                if (!state.quickSheetOpen || !ev.touches || ev.touches.length !== 1) return;
                sheetDownActive = true;
                sheetDownX = ev.touches[0].clientX;
                sheetDownY = ev.touches[0].clientY;
            }, { passive: true });

            els.readerQuickSheet.addEventListener('touchend', function (ev) {
                if (!sheetDownActive) return;
                sheetDownActive = false;
                const t = ev.changedTouches && ev.changedTouches[0];
                if (!t) return;
                const dy = t.clientY - sheetDownY;
                const dx = t.clientX - sheetDownX;
                if (dy >= 42 && dy > Math.abs(dx) * 1.2) {
                    if (typeof ctx.closeQuickSheet === 'function') {
                        ctx.closeQuickSheet();
                    }
                }
            }, { passive: true });
        }
    }

    /* ==================== TAM EKRAN KISAYOLU: ÇİFT DOKUNMA (DOUBLE TAP) ==================== */
    function bindReaderDoubleTapFullscreen() {
        if (!ctx || !ctx.els.readerScrollContainer) return;
        const els = ctx.els;
        const state = ctx.state;

        const DOUBLE_TAP_MAX_DELAY_MS = 300;
        const DOUBLE_TAP_MAX_MOVE_PX = 20;
        const EXCLUDED_DT_SELECTOR = 'a, button, input, textarea, select, label, .icon-btn, #fihristPanel, #settingsSheet, #readerQuickSheet, #lugatPopup, #mealPopup, #selectionActionBar, #highlightColorPopover, #splitAyetPane, #splitResizeHandle, #autoScrollPill';

        function isBlockedForDoubleTap() {
            if (
                state.view !== 'reader' ||
                state.quickSheetOpen ||
                state.navOpen ||
                state.searchOpen ||
                state.notesHlOpen ||
                state.shareModalOpen ||
                state.noteModalOpen ||
                state.gecisModalOpen ||
                state.gecisViewerOpen ||
                state.settingsOpen ||
                (state.fihristOpen && window.innerWidth < 820) ||
                state.lugatSearchOpen ||
                state.folderViewOpen ||
                state.bookmarkSaveOpen ||
                state.folderFormOpen ||
                state.pinchActive
            ) {
                return true;
            }
            const sel = window.getSelection();
            return !!(sel && !sel.isCollapsed && sel.toString().trim().length > 0);
        }

        let dtStartX = 0;
        let dtStartY = 0;
        let dtStartTime = 0;
        let dtValid = false;
        let dtMoved = false;
        let lastTap = null;

        els.readerScrollContainer.addEventListener('touchstart', function (ev) {
            dtValid = false;
            dtMoved = false;
            if (!ev.touches || ev.touches.length !== 1) {
                lastTap = null;
                return;
            }
            if (isBlockedForDoubleTap()) return;
            const target = ev.target;
            if (!target || target.closest(EXCLUDED_DT_SELECTOR)) return;

            const t = ev.touches[0];
            dtStartX = t.clientX;
            dtStartY = t.clientY;
            dtStartTime = Date.now();
            dtValid = true;
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchmove', function (ev) {
            if (!dtValid || dtMoved) return;
            if (!ev.touches || ev.touches.length !== 1 || state.pinchActive) {
                dtMoved = true;
                return;
            }
            const t = ev.touches[0];
            if (Math.hypot(t.clientX - dtStartX, t.clientY - dtStartY) >= DOUBLE_TAP_MAX_MOVE_PX) {
                dtMoved = true;
            }
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchcancel', function () {
            dtValid = false;
            dtMoved = true;
            lastTap = null;
        }, { passive: true });

        els.readerScrollContainer.addEventListener('touchend', function (ev) {
            if (!dtValid || dtMoved) {
                dtValid = false;
                return;
            }
            dtValid = false;
            if (isBlockedForDoubleTap()) {
                lastTap = null;
                return;
            }
            const now = Date.now();
            // Uzun basma, pinch veya yatay kaydırma sonrası çift dokunma sayma
            if (
                (now - dtStartTime) > 280 ||
                (state.lastPinchAt && now - state.lastPinchAt < 450) ||
                (state.lastSwipeAt && now - state.lastSwipeAt < 320) ||
                (state.lastLongPressAt && now - state.lastLongPressAt < 450)
            ) {
                lastTap = null;
                return;
            }

            const t = ev.changedTouches && ev.changedTouches[0];
            if (!t) return;
            const x = t.clientX;
            const y = t.clientY;

            if (
                lastTap &&
                (now - lastTap.time) < DOUBLE_TAP_MAX_DELAY_MS &&
                Math.hypot(x - lastTap.x, y - lastTap.y) < DOUBLE_TAP_MAX_MOVE_PX
            ) {
                lastTap = null;
                state.lastDoubleTapAt = now;
                ctx.closeLugatPopup();
                if (typeof ctx.toggleFullscreenMode === 'function') {
                    ctx.toggleFullscreenMode(true);
                }
                return;
            }

            lastTap = { time: now, x: x, y: y };
        }, { passive: true });

        // Masaüstü / emülatör fare çift tıklama desteği
        els.readerScrollContainer.addEventListener('dblclick', function (ev) {
            const now = Date.now();
            if (state.lastDoubleTapAt && now - state.lastDoubleTapAt < 500) return;
            if (isBlockedForDoubleTap()) return;
            if (!ev.target || ev.target.closest(EXCLUDED_DT_SELECTOR)) return;
            state.lastDoubleTapAt = now;
            ctx.closeLugatPopup();
            if (typeof ctx.toggleFullscreenMode === 'function') {
                ctx.toggleFullscreenMode(true);
            }
        });
    }

    function bindAll() {
        bindReaderPinchZoom();
        bindReaderLongPressAndSelection();
        bindReaderSwipeGestures();
        bindReaderQuickSheetGestures();
        bindReaderDoubleTapFullscreen();
        bindSplitPaneResizer();
        bindFocusModeAppBar();
    }

    function init(context) {
        ctx = context;
    }

    global.RisaleGestures = {
        init: init,
        bindAll: bindAll,
        applySavedSplitRatio: applySavedSplitRatio,
        clearSplitPaneSizing: clearSplitPaneSizing,
        setAppBarHidden: setAppBarHidden
    };
})(window);

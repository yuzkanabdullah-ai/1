(function (global) {
    'use strict';

    const USER_HL_STORAGE_KEY = 'rn_user_highlights_v1';
    const VALID_HL_COLORS = ['purple', 'orange', 'green', 'teal', 'rose', 'blue'];
    const HL_COLOR_LABELS = {
        purple: 'Mor',
        orange: 'Turuncu',
        green: 'Yeşil',
        teal: 'Turkuaz',
        rose: 'Gül',
        blue: 'Mavi'
    };

    let ctx = null;

    function loadAllUserHighlights() {
        try {
            const raw = localStorage.getItem(USER_HL_STORAGE_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function saveAllUserHighlights(store) {
        try {
            localStorage.setItem(USER_HL_STORAGE_KEY, JSON.stringify(store));
        } catch (e) {
            // Storage doluysa sessizce yoksay
        }
    }

    function getBookUserHighlights(bookId) {
        const all = loadAllUserHighlights();
        return Array.isArray(all[bookId]) ? all[bookId] : [];
    }

    function setBookUserHighlights(bookId, list) {
        const all = loadAllUserHighlights();
        all[bookId] = list;
        saveAllUserHighlights(all);
    }

    function getArabicAtomIndexInBlock(blockEl, atomEl) {
        if (!blockEl || !atomEl || blockEl === atomEl) return -1;
        const atoms = blockEl.querySelectorAll('.rn-arabic-inline, .rn-arabic-seg');
        for (let i = 0; i < atoms.length; i++) {
            if (atoms[i] === atomEl) return i;
        }
        return -1;
    }

    function getBlockOffsetForDomPoint(blockEl, targetNode, targetOffset) {
        if (!blockEl || !targetNode || !blockEl.contains(targetNode)) return -1;
        let total = 0;
        const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
        let n;
        while ((n = walker.nextNode())) {
            if (n === targetNode) {
                return total + Math.max(0, Math.min(targetOffset, (n.nodeValue || '').length));
            }
            total += (n.nodeValue || '').length;
        }
        try {
            const r = document.createRange();
            r.setStart(blockEl, 0);
            r.setEnd(targetNode, targetOffset);
            return r.toString().length;
        } catch (e) {
            return -1;
        }
    }

    /**
     * Bir bloğa ait kalıcı vurguları (Latin aralığı veya atomik Arapça kapsayıcı) DOM'a uygular.
     * Arapça/Osmanlıca metinlerde harf/hareke düğümlerini BÖLMEDEN yalnızca ana kapsayıcıya sınıf uygular.
     */
    function applyUserHighlightsToBlockEl(blockEl, blockHighlights) {
        if (!blockEl || !blockHighlights || blockHighlights.length === 0) return;

        // 1. Arapça kapsayıcı vurguları
        const atoms = blockEl.querySelectorAll('.rn-arabic-inline, .rn-arabic-seg');
        for (let i = 0; i < blockHighlights.length; i++) {
            const hl = blockHighlights[i];
            if (!hl.isArabic) continue;
            if (VALID_HL_COLORS.indexOf(hl.color) === -1) continue;

            let targetEl = null;
            if (typeof hl.arabicSegIndex === 'number' && hl.arabicSegIndex >= 0 && atoms[hl.arabicSegIndex]) {
                targetEl = atoms[hl.arabicSegIndex];
            } else if (blockEl.classList.contains('rn-arabic')) {
                targetEl = blockEl;
            }
            if (targetEl) {
                targetEl.classList.add('rn-user-hl-arabic', 'rn-uhl-' + hl.color);
                targetEl.dataset.userHlId = hl.id;
                targetEl.dataset.userHlColor = hl.color;
            }
        }

        // 2. Latin metin aralığı vurguları (artan ofset sırasıyla, Arapça kapsayıcıların içine dokunmadan)
        const latinHls = blockHighlights
            .filter(function (h) { return !h.isArabic && h.end > h.start && VALID_HL_COLORS.indexOf(h.color) !== -1; })
            .sort(function (a, b) { return a.start - b.start; });

        if (latinHls.length === 0) return;

        const textNodes = [];
        const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
        let tn;
        let cursor = 0;
        while ((tn = walker.nextNode())) {
            const len = (tn.nodeValue || '').length;
            const inArabic = !!(tn.parentElement && tn.parentElement.closest('.rn-arabic-inline, .rn-arabic-seg, .rn-arabic'));
            textNodes.push({ node: tn, start: cursor, end: cursor + len, inArabic: inArabic });
            cursor += len;
        }

        for (let ni = 0; ni < textNodes.length; ni++) {
            const info = textNodes[ni];
            if (info.inArabic || info.end <= info.start) continue;

            const overlaps = [];
            for (let hi = 0; hi < latinHls.length; hi++) {
                const h = latinHls[hi];
                const s = Math.max(info.start, h.start);
                const e = Math.min(info.end, h.end);
                if (s < e) {
                    overlaps.push({ localStart: s - info.start, localEnd: e - info.start, hl: h });
                }
            }
            if (overlaps.length === 0) continue;

            const val = info.node.nodeValue || '';
            const frag = document.createDocumentFragment();
            let pos = 0;
            for (let oi = 0; oi < overlaps.length; oi++) {
                const ov = overlaps[oi];
                if (ov.localStart < pos) continue;
                if (ov.localStart > pos) {
                    frag.appendChild(document.createTextNode(val.slice(pos, ov.localStart)));
                }
                const span = document.createElement('span');
                span.className = 'rn-user-hl rn-uhl-' + ov.hl.color;
                span.dataset.userHlId = ov.hl.id;
                span.dataset.userHlColor = ov.hl.color;
                span.textContent = val.slice(ov.localStart, ov.localEnd);
                frag.appendChild(span);
                pos = ov.localEnd;
            }
            if (pos < val.length) {
                frag.appendChild(document.createTextNode(val.slice(pos)));
            }
            if (info.node.parentNode) {
                info.node.parentNode.replaceChild(frag, info.node);
            }
        }
    }

    function getBlockChapterIndex(blockId) {
        if (ctx && ctx.els.readerContent && blockId) {
            const blockEl = ctx.els.readerContent.querySelector('[data-block-id="' + blockId + '"]');
            const sec = blockEl ? blockEl.closest('.rn-chapter-section[data-chapter-index]') : null;
            if (sec) {
                const idx = parseInt(sec.dataset.chapterIndex, 10);
                if (!isNaN(idx)) return idx;
            }
        }
        return ctx ? ctx.state.activeChapterIndex : 0;
    }

    function applyUserHighlightsForCurrentChapter(targetChapterIndex, explicitScopeEl) {
        if (!ctx || !ctx.state.activeBook || !ctx.els.readerContent) return;
        const bookId = ctx.state.activeBook.meta.id;
        const chIdx = typeof targetChapterIndex === 'number'
            ? targetChapterIndex
            : ctx.state.activeChapterIndex;
        const list = getBookUserHighlights(bookId).filter(function (h) {
            return h.chapterIndex === chIdx;
        });
        if (list.length === 0) return;

        const byBlock = new Map();
        for (let i = 0; i < list.length; i++) {
            const h = list[i];
            if (!byBlock.has(h.blockId)) byBlock.set(h.blockId, []);
            byBlock.get(h.blockId).push(h);
        }

        const scopeEl = explicitScopeEl || ctx.els.readerContent;
        byBlock.forEach(function (hls, blockId) {
            const blockEl = scopeEl.querySelector('[data-block-id="' + blockId + '"]');
            if (blockEl && blockEl.dataset.hlApplied !== '1') {
                applyUserHighlightsToBlockEl(blockEl, hls);
                blockEl.dataset.hlApplied = '1';
            }
        });
    }

    function rerenderBlockWithUserHighlights(blockId) {
        if (!ctx || !ctx.state.activeBook || !ctx.els.readerContent || !blockId) return;
        const blockEl = ctx.els.readerContent.querySelector('[data-block-id="' + blockId + '"]');
        const blockMeta = ctx.findBlockMetaById(blockId);
        if (!blockEl || !blockMeta) return;
        const chIdx = getBlockChapterIndex(blockId);

        const tmp = document.createElement('div');
        tmp.innerHTML = global.RisaleParser.renderBlockHtml(blockMeta, null);
        const freshEl = tmp.firstElementChild;
        if (!freshEl) return;

        blockEl.replaceWith(freshEl);

        const bookId = ctx.state.activeBook.meta.id;
        const key = bookId + ':' + blockId;
        const notesObj = ctx.state.persisted.notes || {};
        const hasBlockNote = !!notesObj[key] || Object.keys(notesObj).some(function (nk) {
            const n = notesObj[nk];
            return n && n.bookId === bookId && n.blockId === blockId;
        });
        if ((ctx.state.persisted.bookmarks && ctx.state.persisted.bookmarks[key]) || hasBlockNote) {
            freshEl.classList.add('rn-bookmarked-block');
        }

        const blockHls = getBookUserHighlights(bookId).filter(function (h) {
            return h.chapterIndex === chIdx && h.blockId === blockId;
        });
        applyUserHighlightsToBlockEl(freshEl, blockHls);
    }

    function saveAndApplyHighlightColor(targetSpec, colorKey) {
        if (!ctx || !ctx.state.activeBook || !targetSpec || !targetSpec.segments || targetSpec.segments.length === 0) {
            closeHighlightColorPopover();
            return;
        }
        const state = ctx.state;
        const els = ctx.els;
        const bookId = state.activeBook.meta.id;
        const isClear = colorKey === 'clear';
        if (!isClear && VALID_HL_COLORS.indexOf(colorKey) === -1) return;

        let list = getBookUserHighlights(bookId);
        const affectedBlocks = new Set();

        for (let si = 0; si < targetSpec.segments.length; si++) {
            const seg = targetSpec.segments[si];
            if (!seg.blockId) continue;
            const chIdx = getBlockChapterIndex(seg.blockId);
            const chapterObj = state.activeBook.chapters[chIdx];
            const chTitle = chapterObj ? chapterObj.title : '';
            affectedBlocks.add(seg.blockId);

            if (seg.isArabic) {
                list = list.filter(function (h) {
                    return !(h.chapterIndex === chIdx && h.blockId === seg.blockId && h.isArabic && h.arabicSegIndex === seg.arabicSegIndex);
                });
                if (!isClear) {
                    let arSnippet = '';
                    const blkEl = els.readerContent.querySelector('[data-block-id="' + seg.blockId + '"]');
                    if (blkEl) {
                        const atoms = blkEl.querySelectorAll('.rn-arabic-inline, .rn-arabic-seg');
                        const targetAtom = (typeof seg.arabicSegIndex === 'number' && seg.arabicSegIndex >= 0 && atoms[seg.arabicSegIndex])
                            ? atoms[seg.arabicSegIndex]
                            : blkEl;
                        arSnippet = (targetAtom.textContent || '').trim().slice(0, 180);
                    }
                    list.push({
                        id: 'hl_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
                        bookId: bookId,
                        chapterIndex: chIdx,
                        sectionTitle: chTitle,
                        page: seg.page || '',
                        blockId: seg.blockId,
                        start: 0,
                        end: 0,
                        isArabic: true,
                        arabicSegIndex: seg.arabicSegIndex,
                        snippet: arSnippet,
                        color: colorKey,
                        updatedAt: Date.now()
                    });
                }
            } else {
                const segStart = seg.start;
                const segEnd = seg.end;
                if (segEnd <= segStart) continue;

                let latinSnippet = '';
                const blkEl = els.readerContent.querySelector('[data-block-id="' + seg.blockId + '"]');
                if (blkEl) {
                    latinSnippet = (blkEl.textContent || '').slice(segStart, segEnd).trim().slice(0, 180);
                }

                const nextList = [];
                for (let i = 0; i < list.length; i++) {
                    const h = list[i];
                    if (h.chapterIndex !== chIdx || h.blockId !== seg.blockId || h.isArabic) {
                        nextList.push(h);
                        continue;
                    }
                    if (h.end <= segStart || h.start >= segEnd) {
                        nextList.push(h);
                        continue;
                    }
                    if (h.start < segStart) {
                        nextList.push(Object.assign({}, h, {
                            id: 'hl_' + Date.now() + '_l' + i,
                            end: segStart
                        }));
                    }
                    if (h.end > segEnd) {
                        nextList.push(Object.assign({}, h, {
                            id: 'hl_' + Date.now() + '_r' + i,
                            start: segEnd
                        }));
                    }
                }
                list = nextList;

                if (!isClear) {
                    list.push({
                        id: 'hl_' + Date.now() + '_' + si + '_' + Math.floor(Math.random() * 10000),
                        bookId: bookId,
                        chapterIndex: chIdx,
                        sectionTitle: chTitle,
                        page: seg.page || '',
                        blockId: seg.blockId,
                        start: segStart,
                        end: segEnd,
                        isArabic: false,
                        arabicSegIndex: -1,
                        snippet: latinSnippet,
                        color: colorKey,
                        updatedAt: Date.now()
                    });
                }
            }
        }

        setBookUserHighlights(bookId, list);
        ctx.clearLugatHighlight();

        affectedBlocks.forEach(function (bid) {
            rerenderBlockWithUserHighlights(bid);
        });

        const nativeSel = window.getSelection();
        if (nativeSel && nativeSel.rangeCount > 0) {
            try { nativeSel.removeAllRanges(); } catch (e) {}
        }
        ctx.closeLugatPopup();
        ctx.showToast(isClear ? 'Vurgu kaldırıldı' : 'Metin vurgulandı');
    }

    function openHighlightColorPopover(targetSpec, rectList, currentColor) {
        if (!ctx) return;
        const pop = ctx.els.highlightColorPopover;
        if (!pop || !targetSpec) return;

        ctx.state.hlPopoverTarget = targetSpec;
        ctx.state.hlPopoverOpen = true;

        pop.querySelectorAll('.hl-color-dot').forEach(function (btn) {
            btn.classList.toggle('active', !!currentColor && btn.dataset.hlColor === currentColor);
        });

        pop.style.visibility = 'hidden';
        pop.classList.remove('hidden');

        const margin = 10;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const popRect = pop.getBoundingClientRect();
        const popW = popRect.width || 276;
        const popH = popRect.height || 44;

        const appBarEl = document.querySelector('.app-bar');
        const safeTopLimit = (appBarEl ? Math.max(8, appBarEl.getBoundingClientRect().bottom) : 56) + 8;
        const actionBarH = ctx.state.actionBarOpen && ctx.els.selectionActionBar ? (ctx.els.selectionActionBar.offsetHeight || 54) : 0;
        const safeBottomLimit = vh - actionBarH - 14;

        let minTop = safeTopLimit + 20;
        let maxBottom = minTop + 28;
        let minLeft = vw / 2 - 40;
        let maxRight = vw / 2 + 40;

        if (rectList && rectList.length > 0) {
            minTop = rectList[0].top;
            maxBottom = rectList[0].bottom;
            minLeft = rectList[0].left;
            maxRight = rectList[0].right;
            for (let i = 1; i < rectList.length; i++) {
                const r = rectList[i];
                if (r.top < minTop) minTop = r.top;
                if (r.bottom > maxBottom) maxBottom = r.bottom;
                if (r.left < minLeft) minLeft = r.left;
                if (r.right > maxRight) maxRight = r.right;
            }
        }

        const centerX = (minLeft + maxRight) / 2;
        let left = Math.round(centerX - popW / 2);
        left = Math.max(margin, Math.min(left, vw - popW - margin));

        const gap = 12;
        let top = Math.round(minTop - popH - gap);
        if (top < safeTopLimit) {
            top = Math.round(maxBottom + gap);
            if (top + popH > safeBottomLimit) {
                top = Math.max(safeTopLimit, safeBottomLimit - popH);
            }
        }

        pop.style.left = left + 'px';
        pop.style.top = top + 'px';
        pop.style.visibility = 'visible';
    }

    function closeHighlightColorPopover() {
        if (!ctx) return;
        ctx.state.hlPopoverOpen = false;
        ctx.state.hlPopoverTarget = null;
        if (ctx.els.highlightColorPopover) {
            ctx.els.highlightColorPopover.classList.add('hidden');
        }
    }

    function collectRectsFromElements(elements) {
        const rects = [];
        if (!elements) return rects;
        for (let i = 0; i < elements.length; i++) {
            const list = elements[i].getClientRects();
            for (let j = 0; j < list.length; j++) {
                if (list[j].width > 0 && list[j].height > 0) rects.push(list[j]);
            }
        }
        return rects;
    }

    function buildHighlightTargetFromNativeSelection(sel) {
        if (!ctx || !sel || sel.rangeCount === 0 || !ctx.els.readerContent) return null;
        const range = sel.getRangeAt(0);
        if (range.collapsed) return null;

        const segments = [];
        const blocks = ctx.els.readerContent.querySelectorAll('[data-block-id]');
        for (let i = 0; i < blocks.length; i++) {
            const bEl = blocks[i];
            if (!range.intersectsNode(bEl)) continue;

            const blockId = bEl.dataset.blockId;
            const blockMeta = ctx.findBlockMetaById(blockId);
            const page = blockMeta ? blockMeta.page : ctx.detectCurrentVisiblePage();

            if (bEl.classList.contains('rn-arabic')) {
                const segs = bEl.querySelectorAll('.rn-arabic-seg');
                let matchedAnySeg = false;
                for (let si = 0; si < segs.length; si++) {
                    if (range.intersectsNode(segs[si])) {
                        segments.push({ blockId: blockId, page: page, isArabic: true, arabicSegIndex: si });
                        matchedAnySeg = true;
                    }
                }
                if (!matchedAnySeg) {
                    segments.push({ blockId: blockId, page: page, isArabic: true, arabicSegIndex: -1 });
                }
                continue;
            }

            const commonEl = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
                ? range.commonAncestorContainer
                : range.commonAncestorContainer.parentElement;
            const inlineAr = commonEl ? commonEl.closest('.rn-arabic-inline') : null;
            if (inlineAr && bEl.contains(inlineAr)) {
                const arIdx = getArabicAtomIndexInBlock(bEl, inlineAr);
                segments.push({ blockId: blockId, page: page, isArabic: true, arabicSegIndex: arIdx });
                continue;
            }

            const blockLen = (bEl.textContent || '').length;
            let startOff = 0;
            let endOff = blockLen;

            if (bEl.contains(range.startContainer)) {
                const s = getBlockOffsetForDomPoint(bEl, range.startContainer, range.startOffset);
                if (s >= 0) startOff = s;
            }
            if (bEl.contains(range.endContainer)) {
                const e = getBlockOffsetForDomPoint(bEl, range.endContainer, range.endOffset);
                if (e >= 0) endOff = e;
            }
            if (endOff > startOff) {
                segments.push({ blockId: blockId, page: page, isArabic: false, start: startOff, end: endOff });
            }

            const inlineArNodes = bEl.querySelectorAll('.rn-arabic-inline, .rn-arabic-seg');
            for (let ai = 0; ai < inlineArNodes.length; ai++) {
                if (range.intersectsNode(inlineArNodes[ai])) {
                    segments.push({
                        blockId: blockId,
                        page: page,
                        isArabic: true,
                        arabicSegIndex: ai
                    });
                }
            }
        }

        if (segments.length === 0) return null;
        return { segments: segments };
    }

    /* ==================== NOTLARIM YEREL SES KAYDI YÖNETİMİ ==================== */
    const noteAudioState = {
        recordingNoteId: null,
        recordingStartedAt: 0,
        recordingTimerId: null,
        playingNoteId: null,
        confirmDeleteNoteId: null,
        confirmDeleteTimerId: null
    };

    function formatAudioSeconds(sec) {
        const s = Math.max(0, Math.floor(Number(sec) || 0));
        const m = Math.floor(s / 60);
        const r = s % 60;
        return m + ':' + (r < 10 ? '0' + r : String(r));
    }

    function clearRecordingTimer() {
        if (noteAudioState.recordingTimerId) {
            clearInterval(noteAudioState.recordingTimerId);
            noteAudioState.recordingTimerId = null;
        }
    }

    function clearConfirmDeleteAudio() {
        noteAudioState.confirmDeleteNoteId = null;
        if (noteAudioState.confirmDeleteTimerId) {
            clearTimeout(noteAudioState.confirmDeleteTimerId);
            noteAudioState.confirmDeleteTimerId = null;
        }
    }

    function hasLocalNoteAudio(noteId, noteObj) {
        if (!noteId) return false;
        if (global.AndroidBridge && typeof global.AndroidBridge.hasNoteAudio === 'function') {
            try {
                return !!global.AndroidBridge.hasNoteAudio(noteId);
            } catch (e) {}
        }
        return !!(noteObj && noteObj.hasAudio);
    }

    function startRecordingUiTimer() {
        clearRecordingTimer();
        if (!noteAudioState.recordingNoteId) return;
        noteAudioState.recordingTimerId = setInterval(function () {
            if (!noteAudioState.recordingNoteId) {
                clearRecordingTimer();
                return;
            }
            const elapsed = Math.max(0, Math.floor((Date.now() - noteAudioState.recordingStartedAt) / 1000));
            const elTimer = ctx && ctx.els.nhItemsList
                ? ctx.els.nhItemsList.querySelector('[data-audio-timer="' + noteAudioState.recordingNoteId + '"]')
                : null;
            if (elTimer) elTimer.textContent = formatAudioSeconds(elapsed);
        }, 500);
    }

    function syncAudioStateFromNative() {
        if (global.AndroidBridge && typeof global.AndroidBridge.getPlayingNoteAudioId === 'function') {
            try {
                const activePlayId = String(global.AndroidBridge.getPlayingNoteAudioId() || '').trim();
                noteAudioState.playingNoteId = activePlayId || null;
            } catch (e) {}
        }
        if (global.AndroidBridge && typeof global.AndroidBridge.getRecordingNoteAudioId === 'function') {
            try {
                const activeRecId = String(global.AndroidBridge.getRecordingNoteAudioId() || '').trim();
                if (activeRecId) {
                    noteAudioState.recordingNoteId = activeRecId;
                    let elapsedSec = 0;
                    if (typeof global.AndroidBridge.getRecordingNoteElapsedSec === 'function') {
                        elapsedSec = Math.max(0, Number(global.AndroidBridge.getRecordingNoteElapsedSec()) || 0);
                    }
                    noteAudioState.recordingStartedAt = Date.now() - (elapsedSec * 1000);
                } else {
                    noteAudioState.recordingNoteId = null;
                    clearRecordingTimer();
                }
            } catch (e) {}
        }
    }

    function handleNoteAudioRecordToggle(noteId) {
        if (!ctx || !noteId) return;
        clearConfirmDeleteAudio();
        if (!global.AndroidBridge || typeof global.AndroidBridge.startNoteAudioRecord !== 'function') {
            ctx.showToast('Ses kaydı yalnızca Android cihazda desteklenir');
            return;
        }

        if (noteAudioState.recordingNoteId === noteId) {
            try {
                global.AndroidBridge.stopNoteAudioRecord();
            } catch (e) {
                ctx.showToast('Kayıt durdurulamadı');
            }
            return;
        }

        try {
            global.AndroidBridge.startNoteAudioRecord(noteId);
        } catch (e) {
            ctx.showToast('Ses kaydı başlatılamadı');
        }
    }

    function handleNoteAudioPlayToggle(noteId) {
        if (!ctx || !noteId) return;
        clearConfirmDeleteAudio();
        if (!global.AndroidBridge || typeof global.AndroidBridge.togglePlayNoteAudio !== 'function') {
            ctx.showToast('Ses oynatma yalnızca Android cihazda desteklenir');
            return;
        }
        try {
            global.AndroidBridge.togglePlayNoteAudio(noteId);
        } catch (e) {
            ctx.showToast('Ses oynatılamadı');
        }
    }

    function handleNoteAudioDeleteTap(noteId) {
        if (!ctx || !noteId) return;
        if (noteAudioState.confirmDeleteNoteId !== noteId) {
            clearConfirmDeleteAudio();
            noteAudioState.confirmDeleteNoteId = noteId;
            renderNotesHighlightsList();
            noteAudioState.confirmDeleteTimerId = setTimeout(function () {
                if (noteAudioState.confirmDeleteNoteId === noteId) {
                    clearConfirmDeleteAudio();
                    if (ctx && ctx.state.notesHlOpen) renderNotesHighlightsList();
                }
            }, 3500);
            return;
        }

        clearConfirmDeleteAudio();
        if (global.AndroidBridge && typeof global.AndroidBridge.deleteNoteAudio === 'function') {
            try {
                global.AndroidBridge.deleteNoteAudio(noteId);
            } catch (e) {}
        }
        if (noteAudioState.playingNoteId === noteId) {
            noteAudioState.playingNoteId = null;
        }
        if (ctx.state.persisted.notes && ctx.state.persisted.notes[noteId]) {
            delete ctx.state.persisted.notes[noteId].hasAudio;
            delete ctx.state.persisted.notes[noteId].audioDurationSec;
            ctx.savePersistedState();
        }
        ctx.showToast('Ses kaydı silindi');
        renderNotesHighlightsList();
    }

    global.onNoteAudioEvent = function (eventType, noteId, payload) {
        if (!ctx) return;
        if (eventType === 'record_started') {
            clearRecordingTimer();
            noteAudioState.playingNoteId = null;
            noteAudioState.recordingNoteId = noteId;
            noteAudioState.recordingStartedAt = Date.now();
            if (ctx.state.notesHlOpen) {
                renderNotesHighlightsList();
                startRecordingUiTimer();
            }
            return;
        }

        if (eventType === 'record_saved') {
            clearRecordingTimer();
            noteAudioState.recordingNoteId = null;
            const durSec = Math.max(1, parseInt(payload, 10) || 1);
            if (ctx.state.persisted.notes && ctx.state.persisted.notes[noteId]) {
                ctx.state.persisted.notes[noteId].hasAudio = true;
                ctx.state.persisted.notes[noteId].audioDurationSec = durSec;
                ctx.savePersistedState();
            }
            ctx.showToast('Ses kaydı kaydedildi (' + formatAudioSeconds(durSec) + ')');
            if (ctx.state.notesHlOpen) renderNotesHighlightsList();
            return;
        }

        if (eventType === 'permission_denied') {
            clearRecordingTimer();
            noteAudioState.recordingNoteId = null;
            ctx.showToast('Ses kaydı için mikrofon izni verilmedi');
            if (ctx.state.notesHlOpen) renderNotesHighlightsList();
            return;
        }

        if (eventType === 'record_error') {
            clearRecordingTimer();
            noteAudioState.recordingNoteId = null;
            ctx.showToast(payload || 'Ses kaydı tamamlanamadı');
            if (ctx.state.notesHlOpen) renderNotesHighlightsList();
            return;
        }

        if (eventType === 'play_started') {
            noteAudioState.playingNoteId = noteId;
            if (ctx.state.notesHlOpen) renderNotesHighlightsList();
            return;
        }

        if (eventType === 'play_stopped' || eventType === 'play_ended') {
            if (!noteId || noteAudioState.playingNoteId === noteId) {
                noteAudioState.playingNoteId = null;
            }
            if (ctx.state.notesHlOpen) renderNotesHighlightsList();
            return;
        }

        if (eventType === 'missing') {
            if (noteAudioState.playingNoteId === noteId) {
                noteAudioState.playingNoteId = null;
            }
            if (ctx.state.persisted.notes && ctx.state.persisted.notes[noteId]) {
                delete ctx.state.persisted.notes[noteId].hasAudio;
                delete ctx.state.persisted.notes[noteId].audioDurationSec;
                ctx.savePersistedState();
            }
            ctx.showToast('Ses dosyası bulunamadı');
            if (ctx.state.notesHlOpen) renderNotesHighlightsList();
        }
    };

    /* ==================== NOTLARIM MERKEZİ EKRANI ==================== */
    function updateNavNotesHlBadge() {
        if (!ctx || !ctx.els.navNotesHlCount) return;
        const notesCount = Object.keys(ctx.state.persisted.notes || {}).length;
        ctx.els.navNotesHlCount.textContent = String(notesCount);
    }

    function openNotesHighlightsOverlay() {
        if (!ctx) return;
        ctx.closeNavDrawer();
        ctx.closeSettingsSheet();
        ctx.closeLugatPopup();
        syncAudioStateFromNative();

        if (ctx.els.nhBookFilter) {
            const esc = global.RisaleParser.escapeHtml;
            let optsHtml = '<option value="all">Tüm Kitaplar</option>';
            (global.BOOKS_CATALOG || []).forEach(function (b) {
                optsHtml += '<option value="' + esc(b.id) + '">' + esc(b.title) + '</option>';
            });
            ctx.els.nhBookFilter.innerHTML = optsHtml;
            ctx.els.nhBookFilter.value = ctx.state.nhBookFilter || 'all';
        }

        ctx.state.notesHlOpen = true;
        if (ctx.els.notesHighlightsOverlay) {
            ctx.els.notesHighlightsOverlay.classList.remove('hidden');
        }
        renderNotesHighlightsList();
        if (noteAudioState.recordingNoteId) {
            startRecordingUiTimer();
        }
    }

    function closeNotesHighlightsOverlay() {
        if (!ctx) return;
        // Çalan veya kaydedilen ses kaydını KESİNLİKLE durdurma; yalnızca gizli DOM sayacını duraklat
        clearRecordingTimer();
        clearConfirmDeleteAudio();
        ctx.state.notesHlOpen = false;
        if (ctx.els.notesHighlightsOverlay) {
            ctx.els.notesHighlightsOverlay.classList.add('hidden');
        }
    }

    function collectNoteItems() {
        const items = [];
        const notes = ctx.state.persisted.notes || {};
        Object.keys(notes).forEach(function (key) {
            const n = notes[key];
            if (!n || !n.bookId) return;
            const meta = ctx.getBookById(n.bookId);
            const hasAudio = hasLocalNoteAudio(key, n);
            items.push({
                id: key,
                bookId: n.bookId,
                bookTitle: meta ? meta.title : n.bookId,
                chapterIndex: typeof n.chapterIndex === 'number' ? n.chapterIndex : null,
                sectionTitle: n.sectionTitle || '',
                blockId: n.blockId || '',
                page: n.page ? String(n.page) : '',
                quote: n.quote || '',
                text: n.text || '',
                hasAudio: hasAudio,
                audioDurationSec: Number(n.audioDurationSec) || 0,
                isArabic: /[\u0600-\u06FF]/.test(n.quote || '') && !/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(n.quote || ''),
                updatedAt: Number(n.updatedAt) || 0
            });
        });

        items.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
        return items;
    }

    function buildNoteAudioControlsHtml(it, esc) {
        const isRec = noteAudioState.recordingNoteId === it.id;
        const isPlaying = noteAudioState.playingNoteId === it.id;
        const isConfirmDel = noteAudioState.confirmDeleteNoteId === it.id;

        if (isRec) {
            const elapsed = Math.max(0, Math.floor((Date.now() - noteAudioState.recordingStartedAt) / 1000));
            return '<div class="nh-audio-group">' +
                '<button class="nh-audio-btn recording" type="button" data-audio-rec="' + esc(it.id) + '" aria-label="Kaydı Durdur" title="Kaydı Durdur">' +
                '<span class="nh-rec-dot" aria-hidden="true"></span>' +
                '<span class="nh-audio-timer" data-audio-timer="' + esc(it.id) + '">' + formatAudioSeconds(elapsed) + '</span>' +
                '</button>' +
                '</div>';
        }

        if (it.hasAudio) {
            const playIcon = isPlaying
                ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>'
                : '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5" /></svg>';
            const durHtml = it.audioDurationSec > 0
                ? '<span class="nh-audio-dur">' + formatAudioSeconds(it.audioDurationSec) + '</span>'
                : '';
            const delAudioBtn = isConfirmDel
                ? '<button class="nh-audio-del-btn confirm" type="button" data-audio-del="' + esc(it.id) + '" aria-label="Ses kaydını silmeyi onayla">Sil?</button>'
                : '<button class="nh-audio-del-btn" type="button" data-audio-del="' + esc(it.id) + '" aria-label="Ses kaydını sil" title="Ses kaydını sil">' +
                  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>' +
                  '</button>';
            return '<div class="nh-audio-group">' +
                '<button class="nh-audio-btn has-audio' + (isPlaying ? ' playing' : '') + '" type="button" data-audio-play="' + esc(it.id) + '" aria-label="' + (isPlaying ? 'Sesi Duraklat' : 'Ses Kaydını Oynat') + '" title="' + (isPlaying ? 'Duraklat' : 'Oynat') + '">' +
                playIcon +
                durHtml +
                '</button>' +
                delAudioBtn +
                '</div>';
        }

        return '<div class="nh-audio-group">' +
            '<button class="nh-audio-btn" type="button" data-audio-rec="' + esc(it.id) + '" aria-label="Ses Kaydet" title="Ses Kaydet">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />' +
            '<path d="M19 10v2a7 7 0 0 1-14 0v-2" />' +
            '<line x1="12" y1="19" x2="12" y2="23" />' +
            '<line x1="8" y1="23" x2="16" y2="23" />' +
            '</svg>' +
            '</button>' +
            '</div>';
    }

    function renderNotesHighlightsList() {
        if (!ctx || !ctx.els.nhItemsList) return;
        const state = ctx.state;
        const els = ctx.els;
        const allNotes = collectNoteItems();
        const filtered = allNotes.filter(function (it) {
            if (state.nhBookFilter !== 'all' && it.bookId !== state.nhBookFilter) return false;
            return true;
        });

        if (els.nhTotalBadge) els.nhTotalBadge.textContent = String(filtered.length);
        updateNavNotesHlBadge();

        if (filtered.length === 0) {
            els.nhItemsList.innerHTML =
                '<div class="search-empty-state">' +
                '<div class="search-empty-icon">📝</div>' +
                '<div class="search-empty-title">Henüz Not Bulunamadı</div>' +
                '<div class="search-empty-desc">Okuma ekranında bir kelimeye veya paragrafa uzun basıp "Not" eklediğinizde tüm notlarınız burada listelenir.</div>' +
                '</div>';
            return;
        }

        const esc = global.RisaleParser.escapeHtml;
        let html = '';
        for (let i = 0; i < filtered.length; i++) {
            const it = filtered[i];
            const quoteCls = 'nh-card-quote nh-q-note' + (it.isArabic ? ' rtl-quote' : '');
            const locText = it.bookTitle + (it.sectionTitle ? ' • ' + it.sectionTitle : '') + (it.page ? ' • s.' + it.page : '');
            const chAttr = typeof it.chapterIndex === 'number' ? String(it.chapterIndex) : '';

            html += '<div class="nh-card">' +
                '<div class="nh-card-accent"></div>' +
                '<button class="nh-card-main" type="button" data-jump-nh-book="' + esc(it.bookId) + '" data-jump-nh-block="' + esc(it.blockId) + '" data-jump-nh-chapter="' + chAttr + '">' +
                '<div class="nh-card-top">' +
                '<span class="nh-card-book">' + esc(locText) + '</span>' +
                '<span class="nh-card-type-pill">Not</span>' +
                '</div>' +
                (it.quote ? '<div class="' + quoteCls + '"' + (it.isArabic ? ' dir="rtl"' : '') + '>' + esc(it.quote) + '</div>' : '') +
                (it.text ? '<div class="nh-card-note-body">' + esc(it.text) + '</div>' : '') +
                '</button>' +
                '<div class="nh-card-end-actions">' +
                buildNoteAudioControlsHtml(it, esc) +
                '<div class="nh-card-meta-actions">' +
                '<button class="nh-card-edit" type="button" title="Notu Düzenle" aria-label="Notu Düzenle" data-edit-nh-id="' + esc(it.id) + '">' +
                '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                '<path d="M12 20h9" />' +
                '<path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />' +
                '</svg>' +
                '</button>' +
                '<button class="nh-card-del" type="button" title="Notu Sil" aria-label="Notu Sil" data-del-nh-book="' + esc(it.bookId) + '" data-del-nh-id="' + esc(it.id) + '">🗑</button>' +
                '</div>' +
                '</div>' +
                '</div>';
        }
        els.nhItemsList.innerHTML = html;
    }

    async function jumpToNoteItem(target) {
        if (!ctx || !target || !target.bookId) return;
        let chapterIdx = target.chapterIndex;
        if (chapterIdx === null || isNaN(chapterIdx)) {
            try {
                const book = await global.RisaleParser.loadBook(target.bookId);
                const blk = (book.blocks || []).find(function (b) { return b.id === target.blockId; });
                chapterIdx = blk ? blk.chapterIndex : 0;
            } catch (e) {
                chapterIdx = 0;
            }
        }
        closeNotesHighlightsOverlay();
        ctx.openBook(target.bookId, {
            chapterIndex: chapterIdx,
            blockId: target.blockId,
            anchorBlockId: target.blockId,
            anchorRatio: 0,
            openFihrist: false
        });
    }

    function deleteNoteItem(bookId, itemId) {
        if (!ctx) return;
        const state = ctx.state;
        if (global.AndroidBridge && typeof global.AndroidBridge.deleteNoteAudio === 'function') {
            try { global.AndroidBridge.deleteNoteAudio(itemId); } catch (e) {}
        }
        if (noteAudioState.playingNoteId === itemId) noteAudioState.playingNoteId = null;
        if (noteAudioState.recordingNoteId === itemId) {
            clearRecordingTimer();
            noteAudioState.recordingNoteId = null;
        }
        if (state.persisted.notes && state.persisted.notes[itemId]) {
            delete state.persisted.notes[itemId];
            ctx.savePersistedState();
            if (state.view === 'reader' && state.activeBookId === bookId) {
                ctx.applyBookmarkIndicators(bookId);
            }
            ctx.showToast('Not silindi');
        }
        renderNotesHighlightsList();
    }

    function bindEvents() {
        if (!ctx) return;
        const els = ctx.els;
        const state = ctx.state;

        if (els.highlightColorPopover) {
            els.highlightColorPopover.addEventListener('mousedown', function (ev) {
                ev.preventDefault();
            });
            els.highlightColorPopover.addEventListener('click', function (ev) {
                const btn = ev.target.closest('[data-hl-color]');
                if (!btn || !state.hlPopoverTarget) return;
                saveAndApplyHighlightColor(state.hlPopoverTarget, btn.dataset.hlColor);
            });
        }

        if (els.btnCloseNotesHl) {
            els.btnCloseNotesHl.addEventListener('click', closeNotesHighlightsOverlay);
        }
        if (els.nhBookFilter) {
            els.nhBookFilter.addEventListener('change', function () {
                state.nhBookFilter = els.nhBookFilter.value || 'all';
                renderNotesHighlightsList();
            });
        }
        if (els.nhItemsList) {
            els.nhItemsList.addEventListener('click', function (ev) {
                const recBtn = ev.target.closest('[data-audio-rec]');
                if (recBtn) {
                    handleNoteAudioRecordToggle(recBtn.dataset.audioRec);
                    return;
                }
                const playBtn = ev.target.closest('[data-audio-play]');
                if (playBtn) {
                    handleNoteAudioPlayToggle(playBtn.dataset.audioPlay);
                    return;
                }
                const delAudioBtn = ev.target.closest('[data-audio-del]');
                if (delAudioBtn) {
                    handleNoteAudioDeleteTap(delAudioBtn.dataset.audioDel);
                    return;
                }
                const editBtn = ev.target.closest('[data-edit-nh-id]');
                if (editBtn) {
                    if (global.RisaleReaderUi && typeof global.RisaleReaderUi.openNoteModalForEdit === 'function') {
                        global.RisaleReaderUi.openNoteModalForEdit(editBtn.dataset.editNhId);
                    }
                    return;
                }
                const delBtn = ev.target.closest('[data-del-nh-id]');
                if (delBtn) {
                    deleteNoteItem(delBtn.dataset.delNhBook, delBtn.dataset.delNhId);
                    return;
                }
                const jumpBtn = ev.target.closest('[data-jump-nh-book]');
                if (jumpBtn) {
                    jumpToNoteItem({
                        bookId: jumpBtn.dataset.jumpNhBook,
                        blockId: jumpBtn.dataset.jumpNhBlock,
                        chapterIndex: jumpBtn.dataset.jumpNhChapter !== '' ? Number(jumpBtn.dataset.jumpNhChapter) : null
                    });
                }
            });
        }
    }

    function init(context) {
        ctx = context;
    }

    global.RisaleHighlights = {
        init: init,
        bindEvents: bindEvents,
        loadAllUserHighlights: loadAllUserHighlights,
        saveAllUserHighlights: saveAllUserHighlights,
        getBookUserHighlights: getBookUserHighlights,
        setBookUserHighlights: setBookUserHighlights,
        getArabicAtomIndexInBlock: getArabicAtomIndexInBlock,
        getBlockOffsetForDomPoint: getBlockOffsetForDomPoint,
        applyUserHighlightsToBlockEl: applyUserHighlightsToBlockEl,
        applyUserHighlightsForCurrentChapter: applyUserHighlightsForCurrentChapter,
        rerenderBlockWithUserHighlights: rerenderBlockWithUserHighlights,
        saveAndApplyHighlightColor: saveAndApplyHighlightColor,
        openHighlightColorPopover: openHighlightColorPopover,
        closeHighlightColorPopover: closeHighlightColorPopover,
        collectRectsFromElements: collectRectsFromElements,
        buildHighlightTargetFromNativeSelection: buildHighlightTargetFromNativeSelection,
        updateNavNotesHlBadge: updateNavNotesHlBadge,
        openNotesHighlightsOverlay: openNotesHighlightsOverlay,
        closeNotesHighlightsOverlay: closeNotesHighlightsOverlay,
        renderNotesHighlightsList: renderNotesHighlightsList
    };
})(window);

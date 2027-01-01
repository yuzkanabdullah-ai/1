(function (global) {
    'use strict';

    const STORAGE_KEY = 'rn_library_state_v1';
    const LIBRARY_SCROLL_SESSION_KEY = 'rn_library_scroll_state_v1';
    const LAST_POS_PREFIX = 'lastPos_';
    const SWIPE_HINT_SEEN_KEY = 'rn_reader_swipe_hint_seen_v1';
    const SEARCH_COUNT_SPACES_KEY = 'rn_search_count_spaces_v1';
    const UI_FONT_SCALE_KEY = 'rn_ui_font_scale_v2';
    const UI_FONT_DEFAULT_KEY = 's3';
    const UI_FONT_SCALE_MAP = { s1: 1, s2: 1.12, s3: 1.24, s4: 1.36, s5: 1.48 };
    const UI_FONT_LABELS = {
        s1: '1. Kademe (Küçük)',
        s2: '2. Kademe (Orta)',
        s3: '3. Kademe (Varsayılan)',
        s4: '4. Kademe (+1 Büyük)',
        s5: '5. Kademe (+2 Çok Büyük)'
    };
    const PAGE_CHUNK_SIZE = 10;
    const SMART_SHELF_RECENT_LIMIT = 5;
    const SMART_SHELF_FREQUENT_LIMIT = 5;
    const SMART_SHELF_CUSTOM_LIMIT = 10;
    const BOOK_LONG_PRESS_MS = 480;
    // Canlı Ders & Yayın kayıt formu bağlantısı (doldurulduğunda harici tarayıcıda açılır)
    const LIVE_STREAM_FORM_URL = "";
    // Soru Sor & Cevaplar form bağlantısı (doldurulduğunda harici tarayıcıda açılır)
    const ASK_QUESTION_FORM_URL = "";
    // Masaüstü uygulaması indirme bağlantısı
    const DESKTOP_APP_DOWNLOAD_URL = "https://drive.google.com/drive/folders/149tFrj7nYhtgd6r23EI5QXKLBHGYC8GY?usp=sharing";

    const state = {
        view: 'library', // 'library' | 'reader'
        activeSmartTab: null, // 'recent' | 'frequent' | 'custom' | null (başlangıçta kapalı)
        customShelfModalOpen: false,
        customShelfTargetBookId: null,
        lastBookLongPressAt: 0,
        collapsedShelves: {}, // Tüm raflar varsayılan olarak açık (genişletilmiş); kullanıcı kapatırsa burada tutulur
        libraryScrollState: { scrollTop: 0, tracks: {} },
        libraryScrollSaveTimer: null,
        activeBookId: null,
        activeBook: null,
        activeChapterIndex: 0,
        loadedChapterStart: 0,
        loadedChapterEnd: 0,
        loadedPageStart: 0,
        loadedPageEnd: 0,
        pageObserver: null,
        chapterAutoLoadReady: false,
        chapterAutoLoading: false,
        activeFihristIndex: 0,
        activeFihristTabId: 'order',
        fihristOpen: false,
        navOpen: false,
        settingsOpen: false,
        searchOpen: false,
        searchTab: 'turkish',
        searchVkOpen: false,
        searchVkLayout: null, // 'arabic' | 'ottoman' | null
        searchVkCaret: { arabic: null, ottoman: null },
        lastSearchResults: null,
        lastSearchResultsByTab: { turkish: null, arabic: null, ottoman: null },
        activeSearchTokens: { turkish: null, arabic: null, ottoman: null },
        lugatOpen: false,
        lugatSearchOpen: false,
        lugatSearchTimer: null,
        lugatSearchSeq: 0,
        mealPopupOpen: false,
        ottomanReadingOpen: false,
        actionBarOpen: false,
        hlPopoverOpen: false,
        hlPopoverTarget: null,
        pendingHighlightSpec: null,
        pendingHighlightRects: null,
        pendingHighlightColor: '',
        notesHlOpen: false,
        performanceOpen: false,
        perfResetConfirmTimer: null,
        readingTimerBookId: null,
        readingTimerStartedAt: 0,
        readingTimerHeartbeatId: null,
        nhBookFilter: 'all',
        swipeHintTimer: null,
        shareModalOpen: false,
        sharePayload: null,
        shareCardTheme: 'cream',
        appBarHidden: false,
        folderViewOpen: false,
        activeFolderId: null,
        bookmarkSaveOpen: false,
        bmSelectedFolderId: null,
        bmSaveMode: 'update', // 'update' | 'new'
        bmPendingSnapshot: null,
        folderFormOpen: false,
        folderFormMode: 'create', // 'create' | 'rename'
        folderFormEditId: null,
        folderFormReturnToBm: false,
        askQuestionOpen: false,
        liveStreamOpen: false,
        forumOpen: false,
        searchShelfModalOpen: false,
        searchShelfPendingMode: null,
        lastConfirmedSearchShelves: {
            turkish: null,
            arabic: null,
            ottoman: null
        },
        quickSheetOpen: false,
        quickSheetOpenedAt: 0,
        fullscreenActive: false,
        autoScrollActive: false,
        autoScrollLevel: 3, // 1..8
        autoScrollRafId: null,
        autoScrollLastTs: 0,
        lastLongPressAt: 0,
        lastSwipeAt: 0,
        lastDoubleTapAt: 0,
        gecisModalOpen: false,
        gecisViewerOpen: false,
        gecisViewerMode: null,
        parallelReturnStack: [],
        splitViewOpen: false,
        splitViewMode: null, // 'ayet-hadis' | 'osmanlica' | null
        noteModalOpen: false,
        editingNoteId: null,
        noteSelectionSnapshot: null,
        activeSelection: null,
        gecisSelectionSnapshot: null,
        toastTimer: null,
        pinchActive: false,
        fastScrollDragging: false,
        lastPinchAt: 0,
        lastLibraryPinchAt: 0,
        pinchHudTimer: null,
        scrollSaveTimer: null,
        lastVisibleAnchor: null,
        persisted: loadPersistedState()
    };

    /* ==================== KONUM & KALICI DURUM ==================== */
    function getBookLastPosition(bookId) {
        if (!bookId) return null;
        try {
            const raw = localStorage.getItem(LAST_POS_PREFIX + bookId);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return null;
            const chIdx = typeof parsed.chapterIndex === 'number' && isFinite(parsed.chapterIndex) && parsed.chapterIndex >= 0
                ? Math.floor(parsed.chapterIndex)
                : 0;
            const scTop = typeof parsed.scrollTop === 'number' && isFinite(parsed.scrollTop) && parsed.scrollTop >= 0
                ? parsed.scrollTop
                : 0;
            return {
                opened: !!parsed.opened,
                chapterIndex: chIdx,
                page: parsed.page ? String(parsed.page) : '',
                scrollTop: scTop,
                anchorBlockId: parsed.anchorBlockId ? String(parsed.anchorBlockId) : '',
                anchorRatio: typeof parsed.anchorRatio === 'number' && isFinite(parsed.anchorRatio)
                    ? Math.max(0, Math.min(1, parsed.anchorRatio))
                    : 0,
                updatedAt: Number(parsed.updatedAt) || 0
            };
        } catch (e) {
            return null;
        }
    }

    function writeBookLastPosition(bookId, pos) {
        if (!bookId || !pos) return;
        try {
            localStorage.setItem(LAST_POS_PREFIX + bookId, JSON.stringify({
                opened: true,
                chapterIndex: typeof pos.chapterIndex === 'number' ? pos.chapterIndex : 0,
                page: pos.page ? String(pos.page) : '',
                scrollTop: Math.max(0, Math.round(Number(pos.scrollTop) || 0)),
                anchorBlockId: pos.anchorBlockId ? String(pos.anchorBlockId) : '',
                anchorRatio: typeof pos.anchorRatio === 'number' && !isNaN(pos.anchorRatio)
                    ? Number(Math.max(0, Math.min(1, pos.anchorRatio)).toFixed(4))
                    : 0,
                updatedAt: Date.now()
            }));
        } catch (e) {}
    }

    function detectCurrentVisiblePage() {
        if (!els.readerContent || !els.readerScrollContainer) return '';
        const markers = els.readerContent.querySelectorAll('.rn-page-marker[data-page]');
        if (!markers || markers.length === 0) return '';

        const containerTop = els.readerScrollContainer.getBoundingClientRect().top + 40;
        let visiblePage = markers[0].dataset.page || '';
        for (let i = 0; i < markers.length; i++) {
            const rect = markers[i].getBoundingClientRect();
            if (rect.top <= containerTop) {
                visiblePage = markers[i].dataset.page || visiblePage;
            } else {
                break;
            }
        }
        return visiblePage;
    }

    function detectVisibleAnchorBlock() {
        if (!els.readerContent || !els.readerScrollContainer) {
            return { anchorBlockId: '', anchorRatio: 0 };
        }
        const blocks = els.readerContent.querySelectorAll('[data-block-id]');
        if (!blocks || blocks.length === 0) {
            return { anchorBlockId: '', anchorRatio: 0 };
        }

        const refY = els.readerScrollContainer.getBoundingClientRect().top + 24;
        let chosen = blocks[0];
        for (let i = 0; i < blocks.length; i++) {
            const r = blocks[i].getBoundingClientRect();
            if (r.height <= 0) continue;
            if (r.top <= refY && r.bottom >= refY) {
                chosen = blocks[i];
                break;
            }
            if (r.top > refY) {
                chosen = blocks[i];
                break;
            }
            chosen = blocks[i];
        }

        const rect = chosen.getBoundingClientRect();
        const ratio = rect.height > 0
            ? Math.max(0, Math.min(1, (refY - rect.top) / rect.height))
            : 0;
        return {
            anchorBlockId: chosen.dataset.blockId || '',
            anchorRatio: Number(ratio.toFixed(4))
        };
    }

    function scrollToBlockAnchor(anchorBlockId, anchorRatio, fallbackScrollTop) {
        if (!els.readerScrollContainer) return;
        if (anchorBlockId && els.readerContent) {
            const targetEl = els.readerContent.querySelector('[data-block-id="' + anchorBlockId + '"]');
            if (targetEl) {
                const sc = els.readerScrollContainer;
                const scRect = sc.getBoundingClientRect();
                const elRect = targetEl.getBoundingClientRect();
                const clampedRatio = typeof anchorRatio === 'number' && !isNaN(anchorRatio)
                    ? Math.max(0, Math.min(1, anchorRatio))
                    : 0;
                const desiredTop = sc.scrollTop + (elRect.top - scRect.top) + (elRect.height * clampedRatio) - 24;
                sc.scrollTop = Math.max(0, Math.round(desiredTop));
                return;
            }
        }
        if (typeof fallbackScrollTop === 'number' && fallbackScrollTop >= 0) {
            els.readerScrollContainer.scrollTop = fallbackScrollTop;
        }
    }

    function saveCurrentBookPosition() {
        if (state.view !== 'reader' || !state.activeBook || !els.readerScrollContainer) return;
        const bookId = state.activeBook.meta.id;
        const chapter = state.activeBook.chapters[state.activeChapterIndex];
        let page = detectCurrentVisiblePage();
        if (!page && chapter) {
            for (let i = 0; i < chapter.blocks.length; i++) {
                if (chapter.blocks[i].page) {
                    page = chapter.blocks[i].page;
                    break;
                }
            }
        }
        const scrollTop = Math.max(0, Math.round(els.readerScrollContainer.scrollTop || 0));
        const anchor = detectVisibleAnchorBlock();
        state.lastVisibleAnchor = anchor;

        writeBookLastPosition(bookId, {
            opened: true,
            chapterIndex: state.activeChapterIndex,
            page: page,
            scrollTop: scrollTop,
            anchorBlockId: anchor.anchorBlockId,
            anchorRatio: anchor.anchorRatio
        });

        if (chapter) {
            state.persisted.progress[bookId] = {
                chapterIndex: state.activeChapterIndex,
                totalChapters: state.activeBook.chapters.length,
                title: chapter.title,
                page: page
            };
            savePersistedState();
        }
    }

    function scheduleSaveBookPosition() {
        if (state.view !== 'reader' || !state.activeBook) return;
        if (state.scrollSaveTimer) clearTimeout(state.scrollSaveTimer);
        state.scrollSaveTimer = setTimeout(function () {
            state.scrollSaveTimer = null;
            saveCurrentBookPosition();
        }, 280);
    }

    function flushBookPositionNow() {
        if (state.scrollSaveTimer) {
            clearTimeout(state.scrollSaveTimer);
            state.scrollSaveTimer = null;
        }
        saveCurrentBookPosition();
    }

    function getDefaultSmartShelfState() {
        return {
            recent: [],
            openCounts: {},
            lastOpenedAt: {},
            custom: []
        };
    }

    function sanitizeSmartShelfState(raw) {
        const def = getDefaultSmartShelfState();
        if (!raw || typeof raw !== 'object') return def;
        const recent = [];
        if (Array.isArray(raw.recent)) {
            for (let i = 0; i < raw.recent.length && recent.length < SMART_SHELF_RECENT_LIMIT; i++) {
                const id = String(raw.recent[i] || '').trim();
                if (id && recent.indexOf(id) === -1) recent.push(id);
            }
        }
        const openCounts = {};
        if (raw.openCounts && typeof raw.openCounts === 'object') {
            Object.keys(raw.openCounts).forEach(function (id) {
                const cnt = Math.floor(Number(raw.openCounts[id]) || 0);
                if (id && cnt > 0) openCounts[id] = cnt;
            });
        }
        const lastOpenedAt = {};
        if (raw.lastOpenedAt && typeof raw.lastOpenedAt === 'object') {
            Object.keys(raw.lastOpenedAt).forEach(function (id) {
                const ts = Number(raw.lastOpenedAt[id]) || 0;
                if (id && ts > 0) lastOpenedAt[id] = ts;
            });
        }
        const custom = [];
        if (Array.isArray(raw.custom)) {
            for (let i = 0; i < raw.custom.length && custom.length < SMART_SHELF_CUSTOM_LIMIT; i++) {
                const id = String(raw.custom[i] || '').trim();
                if (id && custom.indexOf(id) === -1) custom.push(id);
            }
        }
        return {
            recent: recent,
            openCounts: openCounts,
            lastOpenedAt: lastOpenedAt,
            custom: custom
        };
    }

    function sanitizeReadingDurations(raw) {
        const out = {};
        if (!raw || typeof raw !== 'object') return out;
        Object.keys(raw).forEach(function (id) {
            const ms = Math.floor(Number(raw[id]) || 0);
            if (id && isFinite(ms) && ms > 0) {
                out[id] = ms;
            }
        });
        return out;
    }

    function getDefaultPersistedState() {
        return {
            theme: 'light',
            uiFontScale: UI_FONT_DEFAULT_KEY,
            fontSize: 18,
            expandedSections: { frequent: true, recent: true },
            readCounts: { sozler: 12, mektubat: 10, lemalar: 9, sualar: 8, isarat: 7, mesnevi: 6, ayet_hadis: 5 },
            recentOrder: ['sozler', 'mektubat', 'lemalar', 'sualar', 'isarat', 'mesnevi', 'ayet_hadis'],
            smartShelf: getDefaultSmartShelfState(),
            readingDurations: {},
            progress: {},
            bookmarks: {},
            notes: {}
        };
    }

    function loadPersistedState() {
        const def = getDefaultPersistedState();
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            const savedUiScale = normalizeUiFontScaleKey(parsed.uiFontScale);
            return {
                theme: parsed.theme || def.theme,
                uiFontScale: savedUiScale,
                fontSize: Number(parsed.fontSize) || def.fontSize,
                expandedSections: Object.assign({}, def.expandedSections, parsed.expandedSections || {}),
                readCounts: Object.assign({}, def.readCounts, parsed.readCounts || {}),
                recentOrder: Array.isArray(parsed.recentOrder) && parsed.recentOrder.length > 0
                    ? parsed.recentOrder
                    : def.recentOrder,
                smartShelf: sanitizeSmartShelfState(parsed.smartShelf),
                readingDurations: sanitizeReadingDurations(parsed.readingDurations),
                progress: parsed.progress || {},
                bookmarks: parsed.bookmarks || {},
                notes: parsed.notes || {}
            };
        } catch (e) {
            return def;
        }
    }

    function normalizeUiFontScaleKey(key) {
        if (key && Object.prototype.hasOwnProperty.call(UI_FONT_SCALE_MAP, key)) {
            return key;
        }
        return UI_FONT_DEFAULT_KEY;
    }

    function loadUiFontScalePref() {
        try {
            const stored = localStorage.getItem(UI_FONT_SCALE_KEY);
            if (stored && Object.prototype.hasOwnProperty.call(UI_FONT_SCALE_MAP, stored)) {
                return stored;
            }
        } catch (e) {}
        // İlk güncelleme geçişinde mevcut kullanıcılar dahil yeni varsayılan 3. kademe (s3) uygulanır
        return UI_FONT_DEFAULT_KEY;
    }

    function applyUiFontScale(scaleKey, persist) {
        const key = normalizeUiFontScaleKey(scaleKey);
        const factor = UI_FONT_SCALE_MAP[key] || UI_FONT_SCALE_MAP[UI_FONT_DEFAULT_KEY];
        document.documentElement.style.setProperty('--ui-font-scale', String(factor));
        if (document.body) {
            document.body.setAttribute('data-ui-font-scale', key);
        }
        const pills = document.querySelectorAll('[data-ui-font-scale]');
        for (let i = 0; i < pills.length; i++) {
            const active = pills[i].dataset.uiFontScale === key;
            pills[i].classList.toggle('active', active);
            pills[i].setAttribute('aria-pressed', active ? 'true' : 'false');
        }
        const capEl = document.getElementById('uiFontScaleCaption');
        if (capEl) {
            capEl.textContent = UI_FONT_LABELS[key] || UI_FONT_LABELS[UI_FONT_DEFAULT_KEY];
        }
        if (persist !== false) {
            if (state && state.persisted) {
                state.persisted.uiFontScale = key;
                savePersistedState();
            }
            try {
                localStorage.setItem(UI_FONT_SCALE_KEY, key);
            } catch (e) {}
        }
    }

    function savePersistedState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.persisted));
        } catch (e) {}
    }

    /* ==================== DOM REFERANSLARI ==================== */
    const els = {};
    function cacheDom() {
        const ids = [
            'btnMenu', 'btnBackLibrary', 'appBarTitle', 'appBarSubtitle',
            'btnAskQuestion', 'btnLiveStream', 'readerLangButtons', 'btnReaderOsm', 'btnReaderAr',
            'btnParallelBack', 'parallelBackLabel',
            'libraryView', 'readerView',
            'smartShelfContainer',
            'kuranSunnetShelves', 'kulliyatShelves', 'tefsirlerShelves', 'hadisSerhlerShelves', 'islamFikhiShelves', 'digerShelves', 'osmanlicaShelves', 'arapcaShelves', 'ezkarShelves',
            'customShelfBackdrop', 'customShelfModal', 'customShelfModalTitle', 'btnCloseCustomShelf',
            'customShelfBookName', 'customShelfMeta', 'btnCancelCustomShelf', 'btnToggleCustomShelf',
            'fihristPanel', 'fihristBackdrop', 'fihristBookTitle', 'fihristStats', 'fihristTabsBar',
            'btnCloseFihrist', 'fihristFilterInput', 'fihristPageForm', 'fihristPageInput', 'btnFihristGoPage', 'fihristTree',
            'readerMainColumn', 'readerSwipeHint', 'readerScrollContainer', 'readerLoading', 'readerContent',
            'readerFastScroll', 'fastScrollBubble', 'fastScrollTitle', 'fastScrollPage', 'fastScrollThumb',
            'splitResizeHandle', 'splitAyetPane', 'splitAyetTitle', 'splitAyetSubtitle', 'btnCloseSplitAyet',
            'splitScrollContainer', 'splitAyetContent',
            'navDrawer', 'navDrawerBackdrop', 'navFolderList', 'btnAddFolder', 'btnNavBookmarkCurrent', 'btnNavSettings',
            'btnNavNotesHighlights', 'navNotesHlCount', 'btnNavPerformance', 'btnExportBackup', 'btnImportBackup', 'backupFileInput',
            'notesHighlightsOverlay', 'btnCloseNotesHl', 'nhTotalBadge', 'nhBookFilter', 'nhItemsList',
            'performanceOverlay', 'btnClosePerformance', 'perfTotalBadge', 'perfSummaryText', 'btnResetReadingDurations', 'perfItemsList',
            'settingsSheet', 'settingsSheetBackdrop',
            'folderViewBackdrop', 'folderViewModal', 'folderViewTitle', 'btnRenameFolder', 'btnDeleteFolder', 'btnCloseFolderView', 'folderBookmarksList',
            'bookmarkSaveBackdrop', 'bookmarkSaveModal', 'btnCloseBookmarkSave', 'bmLocationSummary', 'btnBmNewFolderInline',
            'bmFolderPickerList', 'bmDuplicateModeRow', 'bmNoteInput', 'btnCancelBookmarkSave', 'btnConfirmBookmarkSave',
            'folderFormBackdrop', 'folderFormModal', 'folderFormTitle', 'btnCloseFolderForm', 'folderNameInput', 'btnCancelFolderForm', 'btnSaveFolderForm',
            'askQuestionBackdrop', 'askQuestionModal', 'btnCloseAskQuestion', 'btnAskQuestionForm',
            'liveStreamBackdrop', 'liveStreamModal', 'btnCloseLiveStream', 'btnLiveStreamRegister',
            'searchOverlay', 'btnCloseSearch', 'searchForm', 'searchQueryInput', 'btnRunSearch',
            'scopeActiveLabel', 'scopeActiveRadio', 'scopeActiveText', 'scopeAllRadio',
            'chkIgnoreCircumflex', 'chkIgnoreApostrophe', 'chkWholeWord', 'chkCountSpaces',
            'searchStatus', 'searchResultsContainer',
            'arabicSearchForm', 'arabicSearchInput', 'btnToggleArabicKb', 'btnRunArabicSearch',
            'arabicScopeActiveLabel', 'arabicScopeActiveRadio', 'arabicScopeActiveText', 'arabicScopeAllRadio',
            'chkArabicIgnoreHarakat', 'chkArabicWholeWord', 'chkArabicCountSpaces',
            'arabicSearchStatus', 'arabicSearchResults',
            'ottomanSearchForm', 'ottomanSearchInput', 'btnToggleOttomanKb', 'btnRunOttomanSearch',
            'ottomanScopeActiveLabel', 'ottomanScopeActiveRadio', 'ottomanScopeActiveText', 'ottomanScopeAllRadio',
            'chkOttomanExactLetters', 'chkOttomanWholeWord', 'chkOttomanCountSpaces',
            'ottomanSearchStatus', 'ottomanSearchResults',
            'searchTabTurkish', 'searchTabArabic', 'searchTabOttoman',
            'searchVirtualKeyboard', 'searchVkTitle', 'btnCloseSearchVk', 'searchVkRows',
            'searchShelfBackdrop', 'searchShelfModal', 'searchShelfModalTitle', 'searchShelfModeBadge',
            'btnCloseSearchShelfModal', 'searchShelfSummary', 'btnSearchShelfSelectAll',
            'btnSearchShelfClearAll', 'searchShelfList', 'searchShelfWarning',
            'btnCancelSearchShelf', 'btnStartShelfSearch',
            'lugatPopup', 'lugatHeadword', 'lugatArabic', 'btnCloseLugat',
            'lugatVariantsBar', 'lugatMeaning', 'lugatRelatedWrap', 'lugatRelatedList',
            'lugatSearchBackdrop', 'lugatSearchModal', 'btnCloseLugatSearch',
            'lugatSearchInput', 'btnClearLugatSearch', 'chkLugatSearchMeaning',
            'lugatRecentWrap', 'lugatRecentList', 'btnClearLugatRecent',
            'lugatSearchStatus', 'lugatSearchResults',
            'shareModalBackdrop', 'shareQuoteModal', 'btnCloseShareModal',
            'quoteCardCanvas', 'btnSharePlainText', 'btnShareQuotePng',
            'mealPopup', 'mealPopupText',
            'ottomanReadingPopup', 'ottomanReadingText',
            'gecisModalBackdrop', 'gecisModal', 'gecisModalList', 'btnCloseGecisModal',
            'gecisViewerBackdrop', 'gecisViewerModal', 'gecisViewerTitle', 'gecisViewerSubtitle',
            'btnGecisOpenFull', 'btnCloseGecisViewer', 'gecisViewerScroll', 'gecisViewerContent',
            'selectionActionBar', 'btnSelIsaret',
            'noteModalBackdrop', 'noteModal', 'noteModalTitle', 'noteModalQuote',
            'noteModalInput', 'btnCloseNoteModal', 'btnDeleteNote', 'btnCancelNote', 'btnSaveNote',
            'quickSheetBackdrop', 'readerQuickSheet', 'quickAutoScrollBar', 'btnQuickScrollSlower',
            'quickScrollSpeedVal', 'btnQuickScrollFaster', 'btnQuickScrollToggle',
            'quickGoPageBar', 'quickGoPageInput', 'btnQuickGoPageSubmit',
            'btnQuickAutoScroll', 'btnQuickGoPage', 'btnQuickFullscreen', 'btnQuickSettings',
            'autoScrollPill', 'btnPillSlower', 'pillSpeedVal', 'btnPillFaster', 'btnPillStop',
            'highlightColorPopover', 'pinchZoomHud', 'appToast'
        ];
        ids.forEach(function (id) {
            els[id] = document.getElementById(id);
        });
    }

    function showToast(msg) {
        if (!els.appToast) return;
        els.appToast.textContent = msg;
        els.appToast.classList.remove('hidden');
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function () {
            els.appToast.classList.add('hidden');
        }, 2100);
    }

    function hasActiveTextSelection() {
        const sel = window.getSelection();
        return !!(sel && !sel.isCollapsed && sel.toString().trim().length > 0);
    }

    /* ==================== TEMA & OKUMA AYARLARI KÖPRÜSÜ ==================== */
    function applyTheme(theme) {
        if (global.RisaleSettings && typeof global.RisaleSettings.setQuickTheme === 'function') {
            global.RisaleSettings.setQuickTheme(theme);
            return;
        }
        state.persisted.theme = theme;
        document.body.classList.remove('theme-light', 'theme-sepia', 'theme-dark');
        document.body.classList.add('theme-' + theme);
        savePersistedState();
    }

    /* ==================== KÜTÜPHANE RAFLARI & DEVAM ET KARTI ==================== */
    function getBookById(id) {
        return (global.BOOKS_CATALOG || []).find(function (b) { return b.id === id; });
    }

    function ensureSmartShelfData() {
        if (!state.persisted.smartShelf || typeof state.persisted.smartShelf !== 'object') {
            state.persisted.smartShelf = getDefaultSmartShelfState();
        }
        const ss = state.persisted.smartShelf;
        if (!Array.isArray(ss.recent)) ss.recent = [];
        if (!ss.openCounts || typeof ss.openCounts !== 'object') ss.openCounts = {};
        if (!ss.lastOpenedAt || typeof ss.lastOpenedAt !== 'object') ss.lastOpenedAt = {};
        if (!Array.isArray(ss.custom)) ss.custom = [];
        return ss;
    }

    function recordSmartShelfBookOpen(bookId, wasBookClosed) {
        if (!bookId || !getBookById(bookId)) return;
        const ss = ensureSmartShelfData();
        ss.recent = [bookId].concat(
            ss.recent.filter(function (id) { return id !== bookId; })
        ).slice(0, SMART_SHELF_RECENT_LIMIT);
        if (wasBookClosed) {
            ss.openCounts[bookId] = (Math.floor(Number(ss.openCounts[bookId]) || 0)) + 1;
            ss.lastOpenedAt[bookId] = Date.now();
        }
        savePersistedState();
    }

    function getSmartShelfBooks(tabId) {
        const ss = ensureSmartShelfData();
        if (tabId === 'recent') {
            return ss.recent.map(getBookById).filter(Boolean).slice(0, SMART_SHELF_RECENT_LIMIT);
        }
        if (tabId === 'frequent') {
            return Object.keys(ss.openCounts)
                .filter(function (id) {
                    return (Number(ss.openCounts[id]) || 0) > 0 && !!getBookById(id);
                })
                .sort(function (a, b) {
                    const diff = (Number(ss.openCounts[b]) || 0) - (Number(ss.openCounts[a]) || 0);
                    if (diff !== 0) return diff;
                    return (Number(ss.lastOpenedAt[b]) || 0) - (Number(ss.lastOpenedAt[a]) || 0);
                })
                .slice(0, SMART_SHELF_FREQUENT_LIMIT)
                .map(getBookById)
                .filter(Boolean);
        }
        if (tabId === 'custom') {
            return ss.custom.map(getBookById).filter(Boolean).slice(0, SMART_SHELF_CUSTOM_LIMIT);
        }
        return [];
    }

    function buildBookCardHtml(book, mode) {
        const esc = global.RisaleParser.escapeHtml;
        const prog = state.persisted.progress[book.id];
        let badge = '';
        if (mode === 'recent' && prog && prog.page) {
            badge = '<span class="book-meta-pill">s.' + prog.page + '</span>';
        }
        const coverTheme = book.coverTheme || 'burgundy';
        const coverTitle = book.shortTitle || book.spineText || book.title || '';
        const coverAuthor = book.author || '';
        const sizeCls = mode === 'diger'
            ? (book.bookSize === 'large' ? ' book-size-large' : ' book-size-small')
            : (book.bookSize === 'small' ? ' book-size-small' : '');
        if (book.coverImage) {
            return '<button class="book-card' + sizeCls + '" type="button" data-open-book="' + book.id + '" aria-label="' + esc(book.title) + '">' +
                '<div class="book-cover has-cover-image theme-' + coverTheme + '">' +
                badge +
                '<img class="book-cover-img" src="' + esc(book.coverImage) + '" alt="' + esc(book.title) + '" loading="lazy" draggable="false" />' +
                '</div>' +
                '</button>';
        }
        const ottomanCoverCls = book.ottomanBook ? ' is-ottoman-cover' : '';
        const titleDirAttr = book.ottomanBook ? ' dir="rtl" lang="ota"' : '';
        return '<button class="book-card' + sizeCls + '" type="button" data-open-book="' + book.id + '" aria-label="' + esc(book.title) + '">' +
            '<div class="book-cover' + ottomanCoverCls + ' theme-' + coverTheme + '">' +
            badge +
            '<div class="book-cover-emblem">✽</div>' +
            '<div class="book-cover-title"' + titleDirAttr + '>' + esc(coverTitle) + '</div>' +
            '<div class="book-cover-author">' + esc(coverAuthor) + '</div>' +
            '</div>' +
            '</button>';
    }

    function buildSmartShelfPanelInnerHtml(activeTab) {
        if (!activeTab) return '';
        const books = getSmartShelfBooks(activeTab);
        if (books.length > 0) {
            let cardsHtml = '';
            for (let i = 0; i < books.length; i++) {
                cardsHtml += buildBookCardHtml(books[i], 'smart-' + activeTab);
            }
            return '<div class="shelf-carousel-track" data-shelf-track="smart-' + activeTab + '">' + cardsHtml + '</div>';
        }
        let emptyText = 'Henüz kitap eklenmedi';
        let emptyHint = '';
        if (activeTab === 'recent') {
            emptyText = 'Henüz okunan kitap yok';
            emptyHint = 'Açtığınız son 5 kitap en son okunan en solda olacak şekilde burada listelenir.';
        } else if (activeTab === 'frequent') {
            emptyText = 'Henüz okuma kaydı yok';
            emptyHint = 'En sık açtığınız 5 kitap açılma sayısına göre burada listelenir.';
        } else if (activeTab === 'custom') {
            emptyText = 'Özel Raf henüz boş';
            emptyHint = 'Herhangi bir raftaki kitap kapağına basılı tutarak açılan menüden "Özel Rafa Ekle" seçeneğiyle en fazla 10 kitap ekleyebilirsiniz.';
        }
        return '<div class="smart-shelf-empty">' +
            '<span class="smart-shelf-empty-text">' + emptyText + '</span>' +
            (emptyHint ? '<span class="smart-shelf-empty-hint">' + emptyHint + '</span>' : '') +
            '</div>';
    }

    function buildSmartShelfHtml() {
        const tabs = [
            { id: 'recent', label: 'Son Okunanlar' },
            { id: 'frequent', label: 'Çok Okunanlar' },
            { id: 'custom', label: 'Özel Raf' }
        ];
        const activeTab = state.activeSmartTab;
        const isOpen = !!activeTab;
        const stateCls = isOpen ? 'is-expanded' : 'is-collapsed';
        let closedTabsHtml = '';
        let openTabsHtml = '';
        const downChevronSvg = '<svg class="shelf-accordion-chevron smart-shelf-down-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
        const upChevronSpan = '<span class="smart-shelf-up-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg></span>';
        for (let i = 0; i < tabs.length; i++) {
            const t = tabs[i];
            const activeCls = activeTab === t.id ? ' is-active' : '';
            const firstChevron = i === 0 ? downChevronSvg : '';
            closedTabsHtml += '<button class="smart-shelf-htab" type="button" data-smart-tab="' + t.id + '" role="tab" aria-selected="false" aria-label="' + t.label + '">' +
                '<span class="smart-shelf-htab-content">' +
                '<span class="smart-shelf-htab-label">' + t.label + '</span>' +
                firstChevron +
                '</span>' +
                '</button>';
            openTabsHtml += '<button class="smart-shelf-vtab' + activeCls + '" type="button" data-smart-tab="' + t.id + '" role="tab" aria-selected="' + (activeTab === t.id ? 'true' : 'false') + '" aria-label="' + t.label + '">' +
                upChevronSpan +
                '<span class="shelf-vertical-label">' + t.label + '</span>' +
                '</button>';
        }
        const panelInnerHtml = buildSmartShelfPanelInnerHtml(activeTab);
        return '<div class="shelf-carousel-unit smart-shelf-unit ' + stateCls + '" role="region" aria-label="Son Okunanlar, Çok Okunanlar ve Özel Raf" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
            '<div class="smart-shelf-closed-bar" role="tablist" aria-label="Hızlı Erişim Sekmeleri" aria-hidden="' + (isOpen ? 'true' : 'false') + '">' + closedTabsHtml + '</div>' +
            '<div class="smart-shelf-open-body" aria-hidden="' + (isOpen ? 'false' : 'true') + '">' +
            '<div class="smart-shelf-open-inner">' +
            '<div class="smart-shelf-row" role="tablist" aria-label="Hızlı Erişim Sekmeleri">' +
            openTabsHtml +
            '<div class="smart-shelf-panel">' + panelInnerHtml + '</div>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '<div class="shelf-plank"></div>' +
            '</div>';
    }

    function renderSmartShelf() {
        if (!els.smartShelfContainer) return;
        const unit = els.smartShelfContainer.querySelector('.smart-shelf-unit');
        if (!unit) {
            els.smartShelfContainer.innerHTML = buildSmartShelfHtml();
            return;
        }
        const activeTab = state.activeSmartTab;
        const isOpen = !!activeTab;
        const wasOpen = unit.classList.contains('is-expanded');
        const closedBar = unit.querySelector('.smart-shelf-closed-bar');
        const openBody = unit.querySelector('.smart-shelf-open-body');
        const vtabBtns = unit.querySelectorAll('.smart-shelf-vtab[data-smart-tab]');
        const panel = unit.querySelector('.smart-shelf-panel');
        if (!closedBar || !openBody || !panel || vtabBtns.length === 0) {
            els.smartShelfContainer.innerHTML = buildSmartShelfHtml();
            return;
        }

        // Açık raf içi sekme değişiminde sürgülü FLIP kayma için önceki konumları ölç
        const prevLefts = {};
        if (wasOpen && isOpen) {
            for (let i = 0; i < vtabBtns.length; i++) {
                const btn = vtabBtns[i];
                btn.style.transition = '';
                btn.style.transform = '';
                prevLefts[btn.dataset.smartTab] = btn.getBoundingClientRect().left;
            }
        }

        for (let i = 0; i < vtabBtns.length; i++) {
            const btn = vtabBtns[i];
            const active = btn.dataset.smartTab === activeTab;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        }

        unit.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        closedBar.setAttribute('aria-hidden', isOpen ? 'true' : 'false');
        openBody.setAttribute('aria-hidden', isOpen ? 'false' : 'true');

        if (isOpen) {
            panel.innerHTML = buildSmartShelfPanelInnerHtml(activeTab);
            if (!wasOpen) {
                void unit.offsetWidth;
                unit.classList.remove('is-collapsed');
                unit.classList.add('is-expanded');
            }
        } else {
            unit.classList.remove('is-expanded');
            unit.classList.add('is-collapsed');
            setTimeout(function () {
                if (!state.activeSmartTab && panel) {
                    panel.innerHTML = '';
                }
            }, 280);
        }

        if (wasOpen && isOpen) {
            const movedBtns = [];
            for (let i = 0; i < vtabBtns.length; i++) {
                const btn = vtabBtns[i];
                const id = btn.dataset.smartTab;
                const dx = (prevLefts[id] || 0) - btn.getBoundingClientRect().left;
                if (Math.abs(dx) > 1) {
                    btn.style.transition = 'none';
                    btn.style.transform = 'translateX(' + dx.toFixed(1) + 'px)';
                    movedBtns.push(btn);
                }
            }
            if (movedBtns.length > 0) {
                void unit.offsetWidth;
                requestAnimationFrame(function () {
                    for (let i = 0; i < movedBtns.length; i++) {
                        movedBtns[i].style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)';
                        movedBtns[i].style.transform = '';
                    }
                });
                setTimeout(function () {
                    for (let i = 0; i < movedBtns.length; i++) {
                        movedBtns[i].style.transition = '';
                    }
                }, 280);
            }
        }
    }

    function closeSmartShelf() {
        if (!state.activeSmartTab) return;
        state.activeSmartTab = null;
        renderSmartShelf();
    }

    function toggleSmartShelfTab(tabId) {
        if (tabId !== 'recent' && tabId !== 'frequent' && tabId !== 'custom') return;
        if (state.activeSmartTab === tabId) {
            state.activeSmartTab = null;
        } else {
            state.activeSmartTab = tabId;
        }
        renderSmartShelf();
    }

    function buildCarouselShelfHtml(books, mode, verticalTitle, options) {
        const list = Array.isArray(books) ? books : [];
        const esc = global.RisaleParser.escapeHtml;
        const collapsible = !!(options && options.collapsible);
        let cardsHtml = '';
        for (let i = 0; i < list.length; i++) {
            cardsHtml += buildBookCardHtml(list[i], mode);
        }
        const safeTitle = esc(verticalTitle || '');
        const safeMode = esc(mode || '');
        if (!collapsible) {
            return '<div class="shelf-carousel-unit">' +
                '<div class="shelf-row-layout">' +
                '<div class="shelf-vertical-title" aria-hidden="true">' +
                '<span class="shelf-vertical-label">' + safeTitle + '</span>' +
                '</div>' +
                '<div class="shelf-carousel-track" data-shelf-track="' + safeMode + '">' + cardsHtml + '</div>' +
                '</div>' +
                '<div class="shelf-plank"></div>' +
                '</div>';
        }

        const isExpanded = !state.collapsedShelves[mode];
        const stateClass = isExpanded ? 'is-expanded' : 'is-collapsed';
        return '<div class="shelf-carousel-unit is-collapsible ' + stateClass + '" data-shelf-accordion="' + safeMode + '" role="region" aria-label="' + safeTitle + '" aria-expanded="' + (isExpanded ? 'true' : 'false') + '">' +
            '<div class="shelf-accordion-bar" role="button" tabindex="0" aria-label="' + safeTitle + ' rafını aç veya kapat">' +
            '<span class="shelf-accordion-bar-title">' + safeTitle + '</span>' +
            '<svg class="shelf-accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>' +
            '</div>' +
            '<div class="shelf-accordion-body">' +
            '<div class="shelf-accordion-body-inner">' +
            '<div class="shelf-row-layout">' +
            '<div class="shelf-vertical-title is-collapsible-title">' +
            '<button class="shelf-collapse-indicator" type="button" aria-label="' + safeTitle + ' rafını kapat">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>' +
            '</button>' +
            '<span class="shelf-vertical-label">' + safeTitle + '</span>' +
            '</div>' +
            '<div class="shelf-carousel-track" data-shelf-track="' + safeMode + '">' + cardsHtml + '</div>' +
            '</div>' +
            '</div>' +
            '</div>' +
            '<div class="shelf-plank"></div>' +
            '</div>';
    }

    const FIXED_OPEN_SHELVES = {
        'kuran-sunnet': true,
        'kulliyat': true,
        'tefsirler': true,
        'hadis-serhler': true
    };

    function loadLibraryScrollState() {
        try {
            const raw = sessionStorage.getItem(LIBRARY_SCROLL_SESSION_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                state.libraryScrollState = {
                    scrollTop: Math.max(0, Number(parsed.scrollTop) || 0),
                    tracks: (parsed.tracks && typeof parsed.tracks === 'object') ? Object.assign({}, parsed.tracks) : {}
                };
                if (parsed.collapsedShelves && typeof parsed.collapsedShelves === 'object') {
                    const cleaned = Object.assign({}, parsed.collapsedShelves);
                    Object.keys(FIXED_OPEN_SHELVES).forEach(function (k) { delete cleaned[k]; });
                    state.collapsedShelves = cleaned;
                }
            }
        } catch (e) {
            // sessionStorage erişimi engelliyse bellek içi durum kullanılır
        }
    }

    function persistLibraryScrollState() {
        try {
            sessionStorage.setItem(LIBRARY_SCROLL_SESSION_KEY, JSON.stringify({
                scrollTop: state.libraryScrollState.scrollTop,
                tracks: state.libraryScrollState.tracks,
                collapsedShelves: state.collapsedShelves
            }));
        } catch (e) {
            // yoksay
        }
    }

    function saveLibraryScrollPosition() {
        if (!els.libraryView || els.libraryView.classList.contains('hidden')) return;
        const tracksMap = Object.assign({}, state.libraryScrollState.tracks);
        const trackNodes = els.libraryView.querySelectorAll('.shelf-carousel-track[data-shelf-track]');
        for (let i = 0; i < trackNodes.length; i++) {
            const track = trackNodes[i];
            const id = track.dataset.shelfTrack;
            if (!id) continue;
            const unit = track.closest('.shelf-carousel-unit.is-collapsible');
            if (unit && unit.classList.contains('is-collapsed')) {
                continue;
            }
            if (track.clientWidth > 0) {
                tracksMap[id] = track.scrollLeft;
            }
        }
        state.libraryScrollState = {
            scrollTop: els.libraryView.scrollTop,
            tracks: tracksMap
        };
        persistLibraryScrollState();
    }

    function applyTrackScrollLeft(track, targetLeft) {
        if (!track || !(targetLeft > 0)) return;
        const prevSnap = track.style.scrollSnapType;
        track.style.scrollSnapType = 'none';
        track.scrollLeft = targetLeft;
        requestAnimationFrame(function () {
            track.scrollLeft = targetLeft;
            track.style.scrollSnapType = prevSnap;
        });
    }

    function restoreLibraryScrollPosition() {
        if (!els.libraryView || els.libraryView.classList.contains('hidden')) return;
        const saved = state.libraryScrollState || { scrollTop: 0, tracks: {} };
        const tracks = saved.tracks || {};
        const targetTop = Math.max(0, Number(saved.scrollTop) || 0);

        function applyNow() {
            if (!els.libraryView || els.libraryView.classList.contains('hidden')) return;
            const trackNodes = els.libraryView.querySelectorAll('.shelf-carousel-track[data-shelf-track]');
            for (let i = 0; i < trackNodes.length; i++) {
                const track = trackNodes[i];
                const id = track.dataset.shelfTrack;
                if (!id) continue;
                const savedLeft = Number(tracks[id]) || 0;
                if (savedLeft > 0) {
                    applyTrackScrollLeft(track, savedLeft);
                }
            }
            els.libraryView.scrollTop = targetTop;
        }

        applyNow();
        requestAnimationFrame(function () {
            applyNow();
            requestAnimationFrame(applyNow);
        });
    }

    function toggleAccordionShelf(sectionId) {
        if (!sectionId || FIXED_OPEN_SHELVES[sectionId]) return;
        saveLibraryScrollPosition();
        if (state.collapsedShelves[sectionId]) {
            delete state.collapsedShelves[sectionId];
        } else {
            state.collapsedShelves[sectionId] = true;
        }

        const unit = document.querySelector('.shelf-carousel-unit[data-shelf-accordion="' + sectionId + '"]');
        if (unit) {
            const expanded = !state.collapsedShelves[sectionId];
            unit.classList.toggle('is-expanded', expanded);
            unit.classList.toggle('is-collapsed', !expanded);
            unit.setAttribute('aria-expanded', expanded ? 'true' : 'false');
            if (expanded) {
                const track = unit.querySelector('.shelf-carousel-track[data-shelf-track]');
                const savedLeft = track ? (Number(state.libraryScrollState.tracks[sectionId]) || 0) : 0;
                if (track && savedLeft > 0) {
                    requestAnimationFrame(function () {
                        applyTrackScrollLeft(track, savedLeft);
                    });
                }
            }
        }
        persistLibraryScrollState();
    }

    function renderLibraryShelves() {
        const catalog = global.BOOKS_CATALOG || [];
        const kuranSunnetBooks = catalog.filter(function (b) {
            return b.category === 'kuran' || b.category === 'sunnet';
        });
        const kulliyatBooks = catalog.filter(function (b) {
            return !b.category || b.category === 'kulliyat';
        });
        const tefsirBooks = catalog.filter(function (b) {
            return b.category === 'tefsir';
        });
        const hadisSerhBooks = catalog.filter(function (b) {
            return b.category === 'hadis_serh';
        });
        const trTitleCmp = function (a, b) {
            return (a.shelfSortTitle || a.title || '').localeCompare(b.shelfSortTitle || b.title || '', 'tr', {
                sensitivity: 'base',
                ignorePunctuation: true
            });
        };
        const islamFikhiBooks = catalog.filter(function (b) {
            return b.category === 'fikih' || b.category === 'islam_fikhi';
        }).sort(trTitleCmp);
        const digerBooks = catalog.filter(function (b) {
            return b.category === 'diger';
        }).sort(function (a, b) {
            const aLarge = a.bookSize === 'large' ? 0 : 1;
            const bLarge = b.bookSize === 'large' ? 0 : 1;
            if (aLarge !== bLarge) return aLarge - bLarge;
            return trTitleCmp(a, b);
        });
        const osmanlicaBooks = catalog.filter(function (b) {
            return b.category === 'osmanlica';
        });
        const arapcaBooks = catalog.filter(function (b) {
            return b.category === 'arapca';
        });
        const ezkarBooks = catalog.filter(function (b) {
            return b.category === 'ezkar';
        }).sort(function (a, b) {
            const aFirst = a.id === 'ayet_hadis' ? 0 : 1;
            const bFirst = b.id === 'ayet_hadis' ? 0 : 1;
            if (aFirst !== bFirst) return aFirst - bFirst;
            return trTitleCmp(a, b);
        });

        renderSmartShelf();
        if (els.kuranSunnetShelves) els.kuranSunnetShelves.innerHTML = buildCarouselShelfHtml(kuranSunnetBooks, 'kuran-sunnet', "Kur'an ve Sünnet");
        if (els.kulliyatShelves) els.kulliyatShelves.innerHTML = buildCarouselShelfHtml(kulliyatBooks, 'kulliyat', 'Külliyat');
        if (els.tefsirlerShelves) els.tefsirlerShelves.innerHTML = buildCarouselShelfHtml(tefsirBooks, 'tefsirler', 'Tefsirler');
        if (els.hadisSerhlerShelves) els.hadisSerhlerShelves.innerHTML = buildCarouselShelfHtml(hadisSerhBooks, 'hadis-serhler', 'Hadis Şerhleri');
        if (els.islamFikhiShelves) els.islamFikhiShelves.innerHTML = buildCarouselShelfHtml(islamFikhiBooks, 'islam-fikhi', 'İslam Fıkhı', { collapsible: true });
        if (els.digerShelves) els.digerShelves.innerHTML = buildCarouselShelfHtml(digerBooks, 'diger', 'Diğer', { collapsible: true });
        if (els.osmanlicaShelves) els.osmanlicaShelves.innerHTML = buildCarouselShelfHtml(osmanlicaBooks, 'osmanlica', 'Osmanlıca', { collapsible: true });
        if (els.arapcaShelves) els.arapcaShelves.innerHTML = buildCarouselShelfHtml(arapcaBooks, 'arapca', 'Arapça Risale-i Nur', { collapsible: true });
        if (els.ezkarShelves) els.ezkarShelves.innerHTML = buildCarouselShelfHtml(ezkarBooks, 'ezkar', 'Ezkar', { collapsible: true });

        renderNavFoldersList();
        updateNavNotesHlBadge();
    }

    /* ==================== MODÜL DELEGELERİ (folders.js, highlights.js, reader-ui.js) ==================== */
    function renderNavFoldersList() {
        if (global.RisaleFolders) global.RisaleFolders.renderNavFoldersList();
    }
    function openBookmarkSaveModal(sel) {
        if (global.RisaleFolders) global.RisaleFolders.openBookmarkSaveModal(sel);
    }
    function closeFolderViewModal() {
        if (global.RisaleFolders) global.RisaleFolders.closeFolderViewModal();
    }
    function closeBookmarkSaveModal() {
        if (global.RisaleFolders) global.RisaleFolders.closeBookmarkSaveModal();
    }
    function closeFolderFormModal() {
        if (global.RisaleFolders) global.RisaleFolders.closeFolderFormModal();
    }
    function updateNavNotesHlBadge() {
        if (global.RisaleHighlights) global.RisaleHighlights.updateNavNotesHlBadge();
    }
    function openNotesHighlightsOverlay() {
        if (global.RisaleHighlights) global.RisaleHighlights.openNotesHighlightsOverlay();
    }
    function closeNotesHighlightsOverlay() {
        if (global.RisaleHighlights) global.RisaleHighlights.closeNotesHighlightsOverlay();
    }
    function applyUserHighlightsForCurrentChapter(targetChapterIndex) {
        if (global.RisaleHighlights) global.RisaleHighlights.applyUserHighlightsForCurrentChapter(targetChapterIndex);
    }
    function openHighlightColorPopover(spec, rects, color) {
        if (global.RisaleHighlights) global.RisaleHighlights.openHighlightColorPopover(spec, rects, color);
    }
    function closeHighlightColorPopover() {
        if (global.RisaleHighlights) global.RisaleHighlights.closeHighlightColorPopover();
    }
    function collectRectsFromElements(elements) {
        return global.RisaleHighlights ? global.RisaleHighlights.collectRectsFromElements(elements) : [];
    }
    function getArabicAtomIndexInBlock(blockEl, atomEl) {
        return global.RisaleHighlights ? global.RisaleHighlights.getArabicAtomIndexInBlock(blockEl, atomEl) : -1;
    }
    function getBookUserHighlights(bookId) {
        return global.RisaleHighlights ? global.RisaleHighlights.getBookUserHighlights(bookId) : [];
    }
    function buildHighlightTargetFromNativeSelection(sel) {
        return global.RisaleHighlights ? global.RisaleHighlights.buildHighlightTargetFromNativeSelection(sel) : null;
    }
    function clearLugatHighlight() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.clearLugatHighlight();
    }
    function applyLugatHighlight(blockEl, s, e, isLp) {
        return global.RisaleReaderUi ? global.RisaleReaderUi.applyLugatHighlight(blockEl, s, e, isLp) : [];
    }
    function openLugatPopup(sel, opts) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.openLugatPopup(sel, opts);
    }
    function openMealPopup(sel, spans, opts) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.openMealPopup(sel, spans, opts);
    }
    function closeLugatPopup() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeLugatPopup();
    }
    function closeLugatSearchModal() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeLugatSearchModal();
    }
    function openNoteModalForSelection(sel) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.openNoteModalForSelection(sel);
    }
    function closeNoteModal() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeNoteModal();
    }
    function openShareModal(sel) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.openShareModal(sel);
    }
    function closeShareModal() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeShareModal();
    }
    function openGecisModal(sel) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.openGecisModal(sel);
    }
    function closeGecisModal() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeGecisModal();
    }
    function closeGecisViewerModal() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeGecisViewerModal();
    }
    function openSplitOsmanlicaAtSearchMatch(bookId, m) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.openSplitOsmanlicaAtSearchMatch(bookId, m);
    }
    function syncSplitOsmanlicaToSelection(sel) {
        if (global.RisaleReaderUi) global.RisaleReaderUi.syncSplitOsmanlicaToSelection(sel);
    }
    function refreshSplitAyetForCurrentChapter() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.refreshSplitAyetForCurrentChapter();
    }
    function closeSplitAyetView() {
        if (global.RisaleReaderUi) global.RisaleReaderUi.closeSplitAyetView();
    }

    /* ==================== OKUMA EKRANI & FİHRİST ==================== */
    async function openBook(bookId, opts) {
        const options = opts || {};
        if (state.view === 'reader' && state.activeBook && state.activeBook.meta.id !== bookId) {
            flushBookPositionNow();
        }

        closeNavDrawer();
        closeSettingsSheet();
        closeQuickSheet();
        stopAutoScroll();
        if (global.RisaleGestures && typeof global.RisaleGestures.hideFastScroll === 'function') {
            global.RisaleGestures.hideFastScroll(true);
        }
        closeAskQuestionModal();
        closeLiveStreamModal();
        closeCustomShelfModal();
        closePerformanceOverlay();
        closeLugatPopup();
        if (global.RisaleReaderUi && typeof global.RisaleReaderUi.clearLangSwitchWordHighlight === 'function') {
            global.RisaleReaderUi.clearLangSwitchWordHighlight();
        }
        if (global.RisaleGestures) global.RisaleGestures.setAppBarHidden(false);

        const savedPos = getBookLastPosition(bookId);
        const isFirstOpen = !(savedPos && savedPos.opened);
        const wasBookClosed = (state.view !== 'reader' || state.activeBookId !== bookId);

        if (state.readingTimerBookId && state.readingTimerBookId !== bookId) {
            stopReadingTimer();
        }

        state.view = 'reader';
        state.activeBookId = bookId;
        syncHomeZoomAvailability();
        updateNativeSelectionSuppression();

        state.persisted.readCounts[bookId] = (state.persisted.readCounts[bookId] || 0) + 1;
        state.persisted.recentOrder = [bookId].concat(
            state.persisted.recentOrder.filter(function (id) { return id !== bookId; })
        );
        recordSmartShelfBookOpen(bookId, wasBookClosed);
        startReadingTimer(bookId);

        // Kütüphane görünümünden çıkmadan hemen önce dikey ve tüm yatay raf konumlarını kaydet
        saveLibraryScrollPosition();

        if (!options.isParallelTransition && !options.isParallelReturn) {
            state.parallelReturnStack = [];
        }

        const meta = getBookById(bookId);
        els.libraryView.classList.add('hidden');
        els.readerView.classList.remove('hidden');
        els.btnMenu.classList.add('hidden');
        els.btnBackLibrary.classList.remove('hidden');
        if (els.btnAskQuestion) els.btnAskQuestion.classList.add('hidden');
        if (els.btnLiveStream) els.btnLiveStream.classList.add('hidden');
        if (global.RisaleReaderUi && typeof global.RisaleReaderUi.updateParallelNavUi === 'function') {
            global.RisaleReaderUi.updateParallelNavUi(meta);
        }

        els.appBarTitle.classList.remove('app-bar-title-home');
        els.appBarTitle.textContent = meta ? meta.title : 'Okuma';
        els.appBarSubtitle.textContent = 'Yükleniyor...';
        els.appBarSubtitle.classList.remove('hidden');

        const isRtlBook = !!(meta && meta.rtlBook);
        const isOttomanBook = !!(meta && meta.ottomanBook);
        const isArabicBook = !!(meta && meta.arabicBook);
        const isHadisArabicStyle = !!(meta && meta.hadisArabicStyle);
        if (els.readerContent) {
            els.readerContent.classList.toggle('rn-tefsir-mode', isRtlBook && !isOttomanBook && !isArabicBook);
            els.readerContent.classList.toggle('rn-ottoman-mode', isOttomanBook);
            els.readerContent.classList.toggle('rn-arabic-book-mode', isArabicBook);
            els.readerContent.classList.toggle('rn-hadis-arabic-style', isHadisArabicStyle);
            if (isRtlBook) {
                els.readerContent.setAttribute('dir', 'rtl');
                els.readerContent.setAttribute('lang', isOttomanBook ? 'ota' : 'ar');
            } else {
                els.readerContent.setAttribute('dir', 'ltr');
                els.readerContent.setAttribute('lang', 'tr');
            }
        }
        if (els.fihristTree) {
            els.fihristTree.classList.toggle('fihrist-rtl', isRtlBook);
            if (isRtlBook) {
                els.fihristTree.setAttribute('dir', 'rtl');
            } else {
                els.fihristTree.removeAttribute('dir');
            }
        }

        els.readerContent.innerHTML = '';
        els.readerLoading.classList.remove('hidden');

        try {
            const book = await global.RisaleParser.loadBook(bookId);
            state.activeBook = book;
            state.activeFihristTabId = (book.fihristTabs && book.fihristTabs.length > 0)
                ? book.fihristTabs[0].id
                : 'order';

            els.fihristBookTitle.textContent = book.meta.title + ' Fihristi';
            els.fihristStats.textContent = book.fihrist.flat.length + ' başlık • ' + book.chapters.length + ' bölüm';
            els.fihristFilterInput.value = '';
            renderFihristTabs(book);
            renderFihristTree(getActiveFihristData().roots, '');

            const savedProg = state.persisted.progress[bookId];
            const hasExplicitChapter = typeof options.chapterIndex === 'number' && isFinite(options.chapterIndex);
            let targetChapter = hasExplicitChapter
                ? Math.floor(options.chapterIndex)
                : (savedPos && typeof savedPos.chapterIndex === 'number' && isFinite(savedPos.chapterIndex)
                    ? Math.floor(savedPos.chapterIndex)
                    : (savedProg && typeof savedProg.chapterIndex === 'number' && isFinite(savedProg.chapterIndex) ? Math.floor(savedProg.chapterIndex) : 0));

            let savedPosCorrupted = false;
            if (!isFinite(targetChapter) || targetChapter < 0 || targetChapter >= book.chapters.length) {
                targetChapter = 0;
                savedPosCorrupted = true;
            }

            const hasExplicitScrollTop = typeof options.scrollTop === 'number' && isFinite(options.scrollTop) && options.scrollTop >= 0;
            const hasExplicitAnchor = !!(options.anchorBlockId);
            const canUseSavedPos = !savedPosCorrupted &&
                !hasExplicitChapter &&
                !options.blockId &&
                typeof options.anchorIndex !== 'number' &&
                savedPos;

            const restoreTop = hasExplicitScrollTop
                ? options.scrollTop
                : (canUseSavedPos && typeof savedPos.scrollTop === 'number' && isFinite(savedPos.scrollTop) && savedPos.scrollTop > 0 ? savedPos.scrollTop : null);
            let restoreAnchorBlockId = hasExplicitAnchor
                ? options.anchorBlockId
                : (canUseSavedPos && savedPos.anchorBlockId ? savedPos.anchorBlockId : '');
            if (restoreAnchorBlockId && book.chapters[targetChapter]) {
                const existsInChapter = (book.chapters[targetChapter].blocks || []).some(function (b) {
                    return b && b.id === restoreAnchorBlockId;
                });
                if (!existsInChapter) {
                    restoreAnchorBlockId = '';
                }
            }
            const restoreAnchorRatio = hasExplicitAnchor
                ? (typeof options.anchorRatio === 'number' && isFinite(options.anchorRatio) ? options.anchorRatio : 0)
                : (canUseSavedPos && restoreAnchorBlockId && typeof savedPos.anchorRatio === 'number' && isFinite(savedPos.anchorRatio) ? savedPos.anchorRatio : 0);

            renderChapter(targetChapter, {
                targetAnchorIndex: options.anchorIndex,
                targetBlockId: options.blockId,
                highlightRanges: options.highlightRanges,
                restoreScrollTop: restoreTop,
                restoreAnchorBlockId: restoreAnchorBlockId,
                restoreAnchorRatio: restoreAnchorRatio,
                skipBlockFlash: !!options.skipBlockFlash,
                isParallelTransition: !!options.isParallelTransition
            });

            const shouldOpenFihrist = typeof options.openFihrist === 'boolean'
                ? options.openFihrist
                : isFirstOpen;

            if (shouldOpenFihrist) {
                openFihristPanel();
            } else {
                closeFihristPanel();
                maybeShowReaderSwipeHint();
            }
        } catch (err) {
            els.readerLoading.classList.add('hidden');
            els.readerContent.innerHTML = '<p style="color:var(--accent-crimson);text-align:center;padding:32px 12px;">Kitap yüklenirken hata oluştu: ' +
                global.RisaleParser.escapeHtml(err.message || String(err)) + '</p>';
        }
    }

    function applyBookmarkIndicators(bookId, scopeEl) {
        const bm = state.persisted.bookmarks || {};
        const notes = state.persisted.notes || {};
        const root = scopeEl || els.readerContent;
        if (!root) return;
        const notedBlockIds = new Set();
        Object.keys(notes).forEach(function (nk) {
            const n = notes[nk];
            if (n && n.bookId === bookId && n.blockId) {
                notedBlockIds.add(n.blockId);
            }
        });
        root.querySelectorAll('[data-block-id]').forEach(function (el) {
            const bid = el.dataset.blockId;
            const key = bookId + ':' + bid;
            if (bm[key] || notes[key] || notedBlockIds.has(bid)) {
                el.classList.add('rn-bookmarked-block');
            } else {
                el.classList.remove('rn-bookmarked-block');
            }
        });
    }

    /* ==================== AŞAMALI (10'ARLI) SAYFA PAKETİ MOTORU ==================== */
    function ensureBookPageIndex(book) {
        if (!book) return { pages: [], byChapterStart: [], byBlockId: new Map(), byAnchorIndex: new Map(), byPageLabel: new Map(), blockById: new Map() };
        if (book._pages && book._pageIndex) {
            return book._pageIndex;
        }

        const pages = [];
        const byChapterStart = [];
        const byBlockId = new Map();
        const byAnchorIndex = new Map();
        const byPageLabel = new Map();
        const blockById = new Map();
        const MAX_UNPAGED_BLOCKS = 28;
        const fihristFlat = (book.fihrist && Array.isArray(book.fihrist.flat)) ? book.fihrist.flat : [];
        const hasFihrist = fihristFlat.length > 0;

        // Sadece ANA fihrist başlıklarını belirle (alt başlık / ara madde / bâb detayları hariç):
        // - Külliyat/Risaleler (level 0 tek kitap adı, level 1 ana risaleler: Yirmi Üçüncü Söz vb.) -> level 1
        // - Ciltli Hadis Şerhleri (level 0 "الجزء ..." ciltleri, level 1 ana Kitâb/Ebvâb başlıkları) -> level 1 (girişte level 0 fallback)
        // - Düz fihristler (Tefsirler/Sûreler, Muhtârü'l-Ehâdîs harfleri) -> level 0
        let level0Count = 0;
        let level1Count = 0;
        let volRootCount = 0;
        for (let fi = 0; fi < fihristFlat.length; fi++) {
            const fn = fihristFlat[fi];
            if (!fn) continue;
            if (fn.level === 0) {
                level0Count++;
                if (/^(?:الجزء|المجلد|المقدمة)/.test(String(fn.title || '').trim())) {
                    volRootCount++;
                }
            } else if (fn.level === 1) {
                level1Count++;
            }
        }
        const useLevel1AsMain = level1Count > 0 && (level0Count <= 1 || volRootCount >= Math.max(2, Math.floor(level0Count * 0.6)));
        const mainFihristLevel = useLevel1AsMain ? 1 : 0;

        function isMainFihristNode(node) {
            if (!node || !node.title) return false;
            return node.level === mainFihristLevel;
        }

        let activeMainTitle = '';

        const chapters = book.chapters || [];
        for (let ci = 0; ci < chapters.length; ci++) {
            const ch = chapters[ci];
            const blocks = (ch && ch.blocks) ? ch.blocks : [];
            byChapterStart[ci] = pages.length;

            if (hasFihrist && typeof ch.startFihristIndex === 'number' && ch.startFihristIndex >= 0) {
                const startNode = fihristFlat[ch.startFihristIndex];
                if (isMainFihristNode(startNode)) {
                    activeMainTitle = String(startNode.title).trim();
                } else if (!activeMainTitle && startNode && startNode.level === 0 && volRootCount >= 2 && startNode.title) {
                    // Ciltli eserlerde ilk Kitâb'tan önceki Mukaddime sayfaları için
                    activeMainTitle = String(startNode.title).trim();
                }
            }

            let curUnit = null;
            let contentCount = 0;

            function startUnit(pageLabel, isChapterStart) {
                curUnit = {
                    index: pages.length,
                    chapterIndex: ci,
                    isChapterStart: !!isChapterStart,
                    pageLabel: pageLabel || '',
                    fihristTitle: hasFihrist ? activeMainTitle : '',
                    blocks: []
                };
                pages.push(curUnit);
                contentCount = 0;
                if (pageLabel && !byPageLabel.has(String(pageLabel))) {
                    byPageLabel.set(String(pageLabel), curUnit.index);
                }
            }

            for (let bi = 0; bi < blocks.length; bi++) {
                const b = blocks[bi];
                if (!b) continue;
                if (b.id) blockById.set(b.id, b);

                let blockMainHit = false;
                if (hasFihrist && typeof b.anchorIndex === 'number' && b.anchorIndex >= 0) {
                    const node = fihristFlat[b.anchorIndex];
                    if (isMainFihristNode(node)) {
                        activeMainTitle = String(node.title).trim();
                        blockMainHit = true;
                    } else if (!activeMainTitle && node && node.level === 0 && volRootCount >= 2 && node.title) {
                        activeMainTitle = String(node.title).trim();
                        blockMainHit = true;
                    }
                }

                if (b.type === 'page') {
                    if (!curUnit || contentCount > 0) {
                        startUnit(b.page || '', !curUnit && bi === 0);
                    } else if (!curUnit.pageLabel && b.page) {
                        curUnit.pageLabel = b.page;
                        if (!byPageLabel.has(String(b.page))) {
                            byPageLabel.set(String(b.page), curUnit.index);
                        }
                    }
                    curUnit.blocks.push(b);
                    if (b.id) byBlockId.set(b.id, curUnit.index);
                    continue;
                }

                if (!curUnit) {
                    startUnit(b.page || '', bi === 0);
                } else if (contentCount >= MAX_UNPAGED_BLOCKS) {
                    startUnit(b.page || curUnit.pageLabel || '', false);
                }

                if (blockMainHit && activeMainTitle && (!curUnit.fihristTitle || contentCount === 0)) {
                    curUnit.fihristTitle = activeMainTitle;
                }

                curUnit.blocks.push(b);
                contentCount++;

                if (!curUnit.pageLabel && b.page) {
                    curUnit.pageLabel = b.page;
                    if (!byPageLabel.has(String(b.page))) {
                        byPageLabel.set(String(b.page), curUnit.index);
                    }
                }
                if (b.id) byBlockId.set(b.id, curUnit.index);
                if (typeof b.anchorIndex === 'number' && b.anchorIndex >= 0 && !byAnchorIndex.has(b.anchorIndex)) {
                    byAnchorIndex.set(b.anchorIndex, curUnit.index);
                }
            }

            if (!curUnit) {
                startUnit('', true);
            }
        }

        const idxObj = {
            pages: pages,
            byChapterStart: byChapterStart,
            byBlockId: byBlockId,
            byAnchorIndex: byAnchorIndex,
            byPageLabel: byPageLabel,
            blockById: blockById
        };
        book._pages = pages;
        book._pageIndex = idxObj;
        return idxObj;
    }

    function buildPageUnitHtml(book, pageIdx, opts) {
        const options = opts || {};
        const unit = book._pages && book._pages[pageIdx];
        if (!unit) return { html: '', firstPage: '' };

        let innerHtml = '';
        let firstPage = unit.pageLabel || '';
        for (let i = 0; i < unit.blocks.length; i++) {
            const block = unit.blocks[i];
            if (!firstPage && block.page) firstPage = block.page;
            const hl = (options.targetBlockId && block.id === options.targetBlockId)
                ? options.highlightRanges
                : null;
            innerHtml += global.RisaleParser.renderBlockHtml(block, hl);
        }
        const chStartCls = unit.isChapterStart ? ' rn-chapter-start' : '';
        return {
            html: '<section class="rn-page-chunk rn-chapter-section' + chStartCls + '" data-page-idx="' + pageIdx + '" data-chapter-index="' + unit.chapterIndex + '">' + innerHtml + '</section>',
            firstPage: firstPage
        };
    }

    function applyEnhancementsToPageRange(bookId, startPageIdx, endPageIdx) {
        if (!els.readerContent) return;
        for (let pi = startPageIdx; pi <= endPageIdx; pi++) {
            const sec = els.readerContent.querySelector('.rn-page-chunk[data-page-idx="' + pi + '"]');
            if (!sec) continue;
            applyBookmarkIndicators(bookId, sec);
            const chIdx = parseInt(sec.dataset.chapterIndex, 10);
            if (!isNaN(chIdx) && global.RisaleHighlights) {
                global.RisaleHighlights.applyUserHighlightsForCurrentChapter(chIdx, sec);
            }
        }
    }

    function disconnectPageChunkObserver() {
        if (state.pageObserver) {
            try { state.pageObserver.disconnect(); } catch (e) {}
            state.pageObserver = null;
        }
    }

    function setupPageChunkObserver() {
        disconnectPageChunkObserver();
        if (typeof IntersectionObserver !== 'function' || !els.readerScrollContainer || !els.readerContent) return;

        const topSentinel = document.getElementById('readerTopSentinel');
        const bottomSentinel = document.getElementById('readerBottomSentinel');
        if (!topSentinel && !bottomSentinel) return;

        state.pageObserver = new IntersectionObserver(function (entries) {
            if (!state.chapterAutoLoadReady || state.chapterAutoLoading || state.view !== 'reader' || !state.activeBook) return;
            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                if (!entry.isIntersecting) continue;
                if (entry.target.id === 'readerBottomSentinel') {
                    appendNextPageChunk(PAGE_CHUNK_SIZE);
                } else if (entry.target.id === 'readerTopSentinel') {
                    prependPrevPageChunk(PAGE_CHUNK_SIZE);
                }
            }
        }, {
            root: els.readerScrollContainer,
            rootMargin: '420px 0px 420px 0px',
            threshold: 0
        });

        if (topSentinel) state.pageObserver.observe(topSentinel);
        if (bottomSentinel) state.pageObserver.observe(bottomSentinel);
    }

    function syncLoadedChapterBoundsFromPages(book) {
        if (!book || !book._pages || book._pages.length === 0) return;
        const startUnit = book._pages[state.loadedPageStart];
        const endUnit = book._pages[state.loadedPageEnd];
        if (startUnit) state.loadedChapterStart = startUnit.chapterIndex;
        if (endUnit) state.loadedChapterEnd = endUnit.chapterIndex;
    }

    function appendNextPageChunk(count) {
        const book = state.activeBook;
        if (!book || !book._pages || !els.readerContent || state.chapterAutoLoading) return false;
        const totalPages = book._pages.length;
        const nextStart = state.loadedPageEnd + 1;
        if (nextStart >= totalPages) return false;

        const batchSize = Math.max(1, Number(count) || PAGE_CHUNK_SIZE);
        const nextEnd = Math.min(totalPages - 1, nextStart + batchSize - 1);

        state.chapterAutoLoading = true;
        try {
            let chunkHtml = '';
            for (let pi = nextStart; pi <= nextEnd; pi++) {
                chunkHtml += buildPageUnitHtml(book, pi, null).html;
            }
            const bottomSentinel = document.getElementById('readerBottomSentinel');
            if (bottomSentinel) {
                bottomSentinel.insertAdjacentHTML('beforebegin', chunkHtml);
            } else {
                els.readerContent.insertAdjacentHTML('beforeend', chunkHtml);
            }
            state.loadedPageEnd = nextEnd;
            syncLoadedChapterBoundsFromPages(book);
            applyEnhancementsToPageRange(book.meta.id, nextStart, nextEnd);
            return true;
        } finally {
            state.chapterAutoLoading = false;
        }
    }

    function prependPrevPageChunk(count) {
        const book = state.activeBook;
        const sc = els.readerScrollContainer;
        if (!book || !book._pages || !els.readerContent || !sc || state.chapterAutoLoading) return false;
        const prevEnd = state.loadedPageStart - 1;
        if (prevEnd < 0) return false;

        const batchSize = Math.max(1, Number(count) || PAGE_CHUNK_SIZE);
        const prevStart = Math.max(0, prevEnd - batchSize + 1);

        state.chapterAutoLoading = true;
        try {
            const beforeHeight = sc.scrollHeight;
            const beforeTop = sc.scrollTop;
            let chunkHtml = '';
            for (let pi = prevStart; pi <= prevEnd; pi++) {
                chunkHtml += buildPageUnitHtml(book, pi, null).html;
            }
            const topSentinel = document.getElementById('readerTopSentinel');
            if (topSentinel) {
                topSentinel.insertAdjacentHTML('afterend', chunkHtml);
            } else {
                els.readerContent.insertAdjacentHTML('afterbegin', chunkHtml);
            }
            state.loadedPageStart = prevStart;
            syncLoadedChapterBoundsFromPages(book);
            applyEnhancementsToPageRange(book.meta.id, prevStart, prevEnd);
            const delta = sc.scrollHeight - beforeHeight;
            if (delta > 0) {
                sc.scrollTop = beforeTop + delta;
            }
            return true;
        } finally {
            state.chapterAutoLoading = false;
        }
    }

    function fillPagesIfShortViewport() {
        const book = state.activeBook;
        const sc = els.readerScrollContainer;
        if (!book || !book._pages || !sc) return;
        let guard = 0;
        while (
            guard < 3 &&
            state.loadedPageEnd < book._pages.length - 1 &&
            (sc.scrollHeight - (sc.scrollTop + sc.clientHeight)) < 450
        ) {
            if (!appendNextPageChunk(PAGE_CHUNK_SIZE)) break;
            guard++;
        }
    }

    function syncActiveChapterFromViewport() {
        const book = state.activeBook;
        const sc = els.readerScrollContainer;
        if (!book || !els.readerContent || !sc) return;
        const sections = els.readerContent.querySelectorAll('.rn-page-chunk[data-chapter-index]');
        if (!sections || sections.length === 0) return;

        const refY = sc.getBoundingClientRect().top + 48;
        let visibleIdx = state.activeChapterIndex;
        for (let i = 0; i < sections.length; i++) {
            const rect = sections[i].getBoundingClientRect();
            const idx = parseInt(sections[i].dataset.chapterIndex, 10);
            if (isNaN(idx)) continue;
            if (rect.top <= refY) {
                visibleIdx = idx;
            } else {
                if (i === 0) visibleIdx = idx;
                break;
            }
        }

        const visiblePage = detectCurrentVisiblePage();
        const ch = book.chapters[visibleIdx];
        if (!ch) return;

        if (visibleIdx !== state.activeChapterIndex) {
            state.activeChapterIndex = visibleIdx;
            highlightFihristNode(ch.startFihristIndex);
            if (state.splitViewOpen) {
                refreshSplitAyetForCurrentChapter();
            }
        }

        let pageStr = visiblePage;
        if (!pageStr) {
            for (let j = 0; j < ch.blocks.length; j++) {
                if (ch.blocks[j].page) {
                    pageStr = ch.blocks[j].page;
                    break;
                }
            }
        }
        const nextSub = ch.title + (pageStr ? ' • Sayfa ' + pageStr : '');
        if (els.appBarSubtitle && els.appBarSubtitle.textContent !== nextSub) {
            els.appBarSubtitle.textContent = nextSub;
        }
    }

    function handleContinuousChapterScroll() {
        if (state.view !== 'reader' || !state.activeBook || !els.readerScrollContainer) return;
        const sc = els.readerScrollContainer;
        const totalPages = state.activeBook._pages ? state.activeBook._pages.length : 0;

        if (state.chapterAutoLoadReady && totalPages > 0) {
            const distBottom = sc.scrollHeight - (sc.scrollTop + sc.clientHeight);
            if (distBottom < 520 && state.loadedPageEnd < totalPages - 1) {
                appendNextPageChunk(PAGE_CHUNK_SIZE);
            } else if (sc.scrollTop < 120 && state.loadedPageStart > 0) {
                prependPrevPageChunk(PAGE_CHUNK_SIZE);
            }
        }
        syncActiveChapterFromViewport();
    }

    function resolveTargetPageIndex(book, chapterIndex, options) {
        const idx = ensureBookPageIndex(book);
        const pages = idx.pages;
        if (pages.length === 0) return 0;

        if (typeof options.targetPageIdx === 'number' && options.targetPageIdx >= 0 && options.targetPageIdx < pages.length) {
            return options.targetPageIdx;
        }
        if (options.targetBlockId && idx.byBlockId.has(options.targetBlockId)) {
            return idx.byBlockId.get(options.targetBlockId);
        }
        if (options.restoreAnchorBlockId && idx.byBlockId.has(options.restoreAnchorBlockId)) {
            return idx.byBlockId.get(options.restoreAnchorBlockId);
        }
        if (options.targetPage) {
            const targetP = String(options.targetPage).trim();
            // Önce hedeflenen bölüm içinde eşleşen sayfayı ara
            for (let pi = 0; pi < pages.length; pi++) {
                if (pages[pi].chapterIndex === chapterIndex && String(pages[pi].pageLabel) === targetP) {
                    return pi;
                }
            }
            if (idx.byPageLabel.has(targetP)) {
                return idx.byPageLabel.get(targetP);
            }
        }
        if (typeof options.targetAnchorIndex === 'number' && idx.byAnchorIndex.has(options.targetAnchorIndex)) {
            return idx.byAnchorIndex.get(options.targetAnchorIndex);
        }
        const chStart = idx.byChapterStart[chapterIndex];
        return (typeof chStart === 'number' && chStart >= 0 && chStart < pages.length) ? chStart : 0;
    }

    function renderChapter(chapterIndex, opts) {
        const options = opts || {};
        if (global.RisaleReaderUi && typeof global.RisaleReaderUi.clearLangSwitchWordHighlight === 'function') {
            global.RisaleReaderUi.clearLangSwitchWordHighlight();
        }
        const book = state.activeBook;
        if (!book) return;

        closeLugatPopup();
        disconnectPageChunkObserver();
        if (global.RisaleGestures && !options.skipAppBarReveal) {
            global.RisaleGestures.setAppBarHidden(false);
        }

        const idx = ensureBookPageIndex(book);
        const pages = idx.pages;
        const chapter = book.chapters[chapterIndex];
        if (!chapter || pages.length === 0) return;

        const targetPageIdx = resolveTargetPageIndex(book, chapterIndex, options);
        const startPageIdx = targetPageIdx;
        // İlk açılışta yalnızca açılan sayfa + sonraki 10 sayfa (toplam en fazla 11 sayfa) DOM'a yüklenir
        const endPageIdx = Math.min(pages.length - 1, startPageIdx + PAGE_CHUNK_SIZE);

        state.activeChapterIndex = pages[startPageIdx] ? pages[startPageIdx].chapterIndex : chapterIndex;
        state.loadedPageStart = startPageIdx;
        state.loadedPageEnd = endPageIdx;
        syncLoadedChapterBoundsFromPages(book);
        state.chapterAutoLoadReady = false;

        els.readerLoading.classList.add('hidden');

        let pagesHtml = '<div id="readerTopSentinel" class="rn-page-sentinel" aria-hidden="true"></div>';
        let firstPage = '';
        for (let pi = startPageIdx; pi <= endPageIdx; pi++) {
            const builtUnit = buildPageUnitHtml(book, pi, options);
            if (!firstPage && builtUnit.firstPage) firstPage = builtUnit.firstPage;
            pagesHtml += builtUnit.html;
        }
        pagesHtml += '<div id="readerBottomSentinel" class="rn-page-sentinel" aria-hidden="true"></div>';

        els.readerContent.innerHTML = pagesHtml;
        applyEnhancementsToPageRange(book.meta.id, startPageIdx, endPageIdx);

        const activeCh = book.chapters[state.activeChapterIndex] || chapter;
        els.appBarSubtitle.textContent = activeCh.title + (firstPage ? ' • Sayfa ' + firstPage : '');

        state.persisted.progress[book.meta.id] = {
            chapterIndex: state.activeChapterIndex,
            totalChapters: book.chapters.length,
            title: activeCh.title,
            page: firstPage
        };
        savePersistedState();

        highlightFihristNode(typeof options.targetAnchorIndex === 'number'
            ? options.targetAnchorIndex
            : activeCh.startFihristIndex);

        if (state.splitViewOpen) {
            refreshSplitAyetForCurrentChapter();
        }

        function finishAutoScrollSetup() {
            fillPagesIfShortViewport();
            state.chapterAutoLoadReady = true;
            setupPageChunkObserver();
            saveCurrentBookPosition();
        }

        if (options.targetPage) {
            const pageMarker = els.readerContent.querySelector('.rn-page-marker[data-page="' + options.targetPage + '"]');
            if (pageMarker) {
                pageMarker.scrollIntoView({ behavior: 'auto', block: 'start' });
                requestAnimationFrame(finishAutoScrollSetup);
                return;
            }
            const firstBlockOnPage = (pages[startPageIdx].blocks || []).find(function (b) {
                return b.type !== 'page' && String(b.page || '') === String(options.targetPage);
            });
            if (firstBlockOnPage) {
                const pageBlockEl = els.readerContent.querySelector('[data-block-id="' + firstBlockOnPage.id + '"]');
                if (pageBlockEl) {
                    pageBlockEl.classList.add('rn-highlight-flash');
                    pageBlockEl.scrollIntoView({ behavior: 'auto', block: 'start' });
                    setTimeout(function () { pageBlockEl.classList.remove('rn-highlight-flash'); }, 1800);
                    requestAnimationFrame(finishAutoScrollSetup);
                    return;
                }
            }
        }

        if (options.targetBlockId) {
            const blockEl = els.readerContent.querySelector('[data-block-id="' + options.targetBlockId + '"]');
            if (blockEl) {
                if (!options.skipBlockFlash) {
                    blockEl.classList.add('rn-highlight-flash');
                    setTimeout(function () {
                        blockEl.classList.remove('rn-highlight-flash');
                    }, 2200);
                }
                blockEl.scrollIntoView({ behavior: 'auto', block: options.isParallelTransition ? 'start' : 'center' });
                requestAnimationFrame(finishAutoScrollSetup);
                return;
            }
        }

        if (typeof options.targetAnchorIndex === 'number') {
            const anchorEl = document.getElementById('f-' + options.targetAnchorIndex);
            if (anchorEl) {
                anchorEl.scrollIntoView({ behavior: 'auto', block: 'start' });
                requestAnimationFrame(finishAutoScrollSetup);
                return;
            }
        }

        if (options.restoreAnchorBlockId || (typeof options.restoreScrollTop === 'number' && options.restoreScrollTop > 0)) {
            const targetBlockAnchor = options.restoreAnchorBlockId || '';
            const targetAnchorRatio = typeof options.restoreAnchorRatio === 'number' ? options.restoreAnchorRatio : 0;
            const targetTop = typeof options.restoreScrollTop === 'number' ? options.restoreScrollTop : 0;

            scrollToBlockAnchor(targetBlockAnchor, targetAnchorRatio, targetTop);
            requestAnimationFrame(function () {
                scrollToBlockAnchor(targetBlockAnchor, targetAnchorRatio, targetTop);
                requestAnimationFrame(function () {
                    scrollToBlockAnchor(targetBlockAnchor, targetAnchorRatio, targetTop);
                    finishAutoScrollSetup();
                });
            });
            return;
        }

        els.readerScrollContainer.scrollTop = 0;
        const firstUnitBlocks = pages[startPageIdx].blocks || [];
        const firstContentBlock = firstUnitBlocks.find(function (b) { return b && b.type !== 'page'; }) || firstUnitBlocks[0];
        const firstBlockId = firstContentBlock ? (firstContentBlock.id || '') : '';
        state.lastVisibleAnchor = { anchorBlockId: firstBlockId, anchorRatio: 0 };
        requestAnimationFrame(finishAutoScrollSetup);
        writeBookLastPosition(book.meta.id, {
            opened: true,
            chapterIndex: state.activeChapterIndex,
            page: firstPage || '',
            scrollTop: 0,
            anchorBlockId: firstBlockId,
            anchorRatio: 0
        });
    }

    function getActiveFihristData() {
        const book = state.activeBook;
        if (!book) return { flat: [], roots: [] };
        if (Array.isArray(book.fihristTabs) && book.fihristTabs.length > 0) {
            const tab = book.fihristTabs.find(function (t) { return t.id === state.activeFihristTabId; }) || book.fihristTabs[0];
            if (tab && tab.fihrist) return tab.fihrist;
        }
        return book.fihrist || { flat: [], roots: [] };
    }

    function renderFihristTabs(book) {
        if (!els.fihristTabsBar) return;
        const tabs = book && Array.isArray(book.fihristTabs) ? book.fihristTabs : [];
        if (tabs.length <= 1) {
            els.fihristTabsBar.classList.add('hidden');
            els.fihristTabsBar.innerHTML = '';
            return;
        }
        const esc = global.RisaleParser.escapeHtml;
        els.fihristTabsBar.classList.remove('hidden');
        els.fihristTabsBar.innerHTML = tabs.map(function (t) {
            const active = t.id === state.activeFihristTabId;
            return '<button class="fihrist-tab-btn' + (active ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" data-fihrist-tab="' + esc(t.id) + '">' +
                esc(t.label) +
                '</button>';
        }).join('');
    }

    function switchFihristTab(tabId) {
        if (!state.activeBook || !Array.isArray(state.activeBook.fihristTabs)) return;
        state.activeFihristTabId = tabId;
        renderFihristTabs(state.activeBook);
        const activeFihrist = getActiveFihristData();
        renderFihristTree(activeFihrist.roots, els.fihristFilterInput ? els.fihristFilterInput.value : '');
    }

    function normalizeFihristFilterText(str) {
        return String(str || '')
            .trim()
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .toLocaleLowerCase('tr-TR');
    }

    function renderFihristTree(nodes, filterText) {
        const q = normalizeFihristFilterText(filterText);

        function matchesSubtree(node) {
            if (!q) return true;
            if (normalizeFihristFilterText(node.title).indexOf(q) !== -1) return true;
            return node.children.some(matchesSubtree);
        }

        function buildNodesHtml(list) {
            let out = '';
            for (let i = 0; i < list.length; i++) {
                const node = list[i];
                if (!matchesSubtree(node)) continue;

                const hasChildren = node.children.length > 0;
                const expanded = node.level === 0 || !!q;

                out += '<div class="fihrist-branch">' +
                    '<div class="fihrist-node-row fihrist-level-' + Math.min(node.level, 3) + '" data-fihrist-row="' + node.index + '">';

                if (hasChildren) {
                    out += '<button class="fihrist-toggle-btn' + (expanded ? ' expanded' : '') + '" type="button" data-fihrist-toggle="' + node.index + '" aria-label="Alt başlıkları aç/kapat" aria-expanded="' + (expanded ? 'true' : 'false') + '">' +
                        '<svg class="fihrist-chevron-svg" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                        '<polyline points="9 6 15 12 9 18" />' +
                        '</svg>' +
                        '</button>';
                } else {
                    out += '<span class="fihrist-toggle-spacer"></span>';
                }

                out += '<button class="fihrist-item-btn" type="button" data-fihrist-jump="' + node.index + '">' +
                    global.RisaleParser.escapeHtml(node.title) +
                    '</button></div>';

                if (hasChildren) {
                    out += '<div class="fihrist-children' + (expanded ? '' : ' collapsed') + '" data-fihrist-children="' + node.index + '">' +
                        buildNodesHtml(node.children) +
                        '</div>';
                }

                out += '</div>';
            }
            return out;
        }

        els.fihristTree.innerHTML = buildNodesHtml(nodes) ||
            '<div style="padding:18px;text-align:center;color:var(--text-secondary);font-size:13px;">Eşleşen başlık bulunamadı.</div>';
        highlightFihristNode(state.activeFihristIndex);
    }

    function highlightFihristNode(fihristIndex) {
        state.activeFihristIndex = fihristIndex;
        els.fihristTree.querySelectorAll('.fihrist-node-row.active').forEach(function (el) {
            el.classList.remove('active');
        });
        const row = els.fihristTree.querySelector('[data-fihrist-row="' + fihristIndex + '"]');
        if (row) row.classList.add('active');
    }

    function openFihristPanel() {
        closeLugatPopup();
        hideReaderSwipeHint();
        if (global.RisaleGestures) global.RisaleGestures.setAppBarHidden(false);
        state.fihristOpen = true;
        els.fihristPanel.classList.remove('hidden');
        if (window.innerWidth < 820) {
            els.fihristBackdrop.classList.remove('hidden');
        }
    }

    function hideReaderSwipeHint() {
        if (state.swipeHintTimer) {
            clearTimeout(state.swipeHintTimer);
            state.swipeHintTimer = null;
        }
        if (els.readerSwipeHint) {
            els.readerSwipeHint.classList.add('hidden');
        }
    }

    function maybeShowReaderSwipeHint() {
        if (!els.readerSwipeHint || state.view !== 'reader') return;
        try {
            if (localStorage.getItem(SWIPE_HINT_SEEN_KEY) === '1') return;
            localStorage.setItem(SWIPE_HINT_SEEN_KEY, '1');
        } catch (e) {
            return;
        }
        els.readerSwipeHint.classList.remove('hidden');
        if (state.swipeHintTimer) clearTimeout(state.swipeHintTimer);
        state.swipeHintTimer = setTimeout(hideReaderSwipeHint, 4500);
    }

    function jumpToFihristPage(rawPageStr) {
        if (!state.activeBook) return;
        const rawTrim = String(rawPageStr || '').trim();
        const pageNum = parseInt(rawTrim, 10);
        if (!rawTrim || (rawTrim.indexOf('/') === -1 && (isNaN(pageNum) || pageNum < 1))) {
            showToast('Geçerli bir sayfa numarası girin');
            return;
        }
        const targetStr = rawTrim.indexOf('/') !== -1 ? rawTrim.replace(/\s+/g, '') : String(pageNum);
        const chapters = state.activeBook.chapters || [];
        let exactChapter = -1;
        let exactPageStr = targetStr;
        let nearestChapter = -1;
        let nearestPage = '';
        let nearestDiff = Infinity;

        for (let ci = 0; ci < chapters.length; ci++) {
            const blocks = chapters[ci].blocks || [];
            for (let bi = 0; bi < blocks.length; bi++) {
                const pStr = blocks[bi].page ? String(blocks[bi].page).trim() : '';
                if (!pStr) continue;
                if (pStr === targetStr || (targetStr.indexOf('/') === -1 && pStr.endsWith('/' + targetStr))) {
                    exactChapter = ci;
                    exactPageStr = pStr;
                    break;
                }
                const slashIdx = pStr.lastIndexOf('/');
                const pVal = parseInt(slashIdx !== -1 ? pStr.slice(slashIdx + 1) : pStr, 10);
                if (!isNaN(pVal) && !isNaN(pageNum)) {
                    const diff = Math.abs(pVal - pageNum);
                    if (diff < nearestDiff) {
                        nearestDiff = diff;
                        nearestChapter = ci;
                        nearestPage = pStr;
                    }
                }
            }
            if (exactChapter !== -1) break;
        }

        if (exactChapter !== -1) {
            renderChapter(exactChapter, { targetPage: exactPageStr });
            if (window.innerWidth < 820) closeFihristPanel();
            if (els.fihristPageInput) els.fihristPageInput.value = '';
            showToast('Sayfa ' + exactPageStr + ' açıldı');
        } else if (nearestChapter !== -1) {
            renderChapter(nearestChapter, { targetPage: nearestPage });
            if (window.innerWidth < 820) closeFihristPanel();
            if (els.fihristPageInput) els.fihristPageInput.value = '';
            showToast('Sayfa ' + targetStr + ' yok, en yakın Sayfa ' + nearestPage + ' açıldı');
        } else {
            showToast('Bu eserde sayfa numarası bulunamadı');
        }
    }

    function closeFihristPanel() {
        const wasOpen = state.fihristOpen;
        state.fihristOpen = false;
        els.fihristPanel.classList.add('hidden');
        els.fihristBackdrop.classList.add('hidden');
        if (wasOpen && state.view === 'reader') {
            maybeShowReaderSwipeHint();
        }
    }

    function getFastScrollSnapshot() {
        const book = state.activeBook;
        const sc = els.readerScrollContainer;
        if (!book || !els.readerContent || !sc) return null;
        const idx = ensureBookPageIndex(book);
        const pages = idx.pages;
        if (!pages || pages.length === 0) return null;

        const chunks = els.readerContent.querySelectorAll('.rn-page-chunk[data-page-idx]');
        let curPageIdx = Math.max(0, Math.min(pages.length - 1, state.loadedPageStart || 0));
        let withinRatio = 0;

        if (chunks && chunks.length > 0) {
            const scRect = sc.getBoundingClientRect();
            const refY = scRect.top + Math.min(64, sc.clientHeight * 0.18);
            let chosen = chunks[0];
            for (let i = 0; i < chunks.length; i++) {
                const r = chunks[i].getBoundingClientRect();
                if (r.top <= refY) {
                    chosen = chunks[i];
                } else {
                    if (i === 0) chosen = chunks[0];
                    break;
                }
            }
            const pi = parseInt(chosen.dataset.pageIdx, 10);
            if (!isNaN(pi) && pi >= 0 && pi < pages.length) {
                curPageIdx = pi;
                const cr = chosen.getBoundingClientRect();
                if (cr.height > 1) {
                    withinRatio = Math.max(0, Math.min(0.99, (refY - cr.top) / cr.height));
                }
            }
        }

        const unit = pages[curPageIdx];
        return {
            pageIdx: curPageIdx,
            withinRatio: withinRatio,
            totalPages: pages.length,
            fihristTitle: unit ? (unit.fihristTitle || '') : ''
        };
    }

    function jumpToFastScrollPage(targetPageIdx, withinRatio, isFinal) {
        const book = state.activeBook;
        const sc = els.readerScrollContainer;
        if (!book || !els.readerContent || !sc) return;
        const idx = ensureBookPageIndex(book);
        const pages = idx.pages;
        if (!pages || pages.length === 0) return;

        const safeIdx = Math.max(0, Math.min(pages.length - 1, Math.round(targetPageIdx)));
        const clampedWithin = Math.max(0, Math.min(0.95, Number(withinRatio) || 0));

        // Hedef sayfa halihazırda yüklü 10'luk DOM penceresi içindeyse yeniden çizmeden anında kaydır
        if (safeIdx >= state.loadedPageStart && safeIdx <= state.loadedPageEnd) {
            const chunk = els.readerContent.querySelector('.rn-page-chunk[data-page-idx="' + safeIdx + '"]');
            if (chunk) {
                const scRect = sc.getBoundingClientRect();
                const cRect = chunk.getBoundingClientRect();
                const targetTop = sc.scrollTop + (cRect.top - scRect.top) + (cRect.height * clampedWithin);
                sc.scrollTop = Math.max(0, Math.round(targetTop));
                syncActiveChapterFromViewport();
                if (isFinal) {
                    fillPagesIfShortViewport();
                    saveCurrentBookPosition();
                }
                return;
            }
        }

        const unit = pages[safeIdx];
        if (!unit) return;
        renderChapter(unit.chapterIndex, {
            targetPageIdx: safeIdx,
            skipAppBarReveal: !isFinal
        });
        if (clampedWithin > 0.02) {
            const chunk = els.readerContent.querySelector('.rn-page-chunk[data-page-idx="' + safeIdx + '"]');
            if (chunk) {
                const scRect = sc.getBoundingClientRect();
                const cRect = chunk.getBoundingClientRect();
                sc.scrollTop = Math.max(0, Math.round(sc.scrollTop + (cRect.top - scRect.top) + (cRect.height * clampedWithin)));
            }
        }
        syncActiveChapterFromViewport();
        if (isFinal) {
            saveCurrentBookPosition();
        }
    }

    function backToLibrary() {
        stopReadingTimer();
        flushBookPositionNow();
        if (global.RisaleReaderUi && typeof global.RisaleReaderUi.clearLangSwitchWordHighlight === 'function') {
            global.RisaleReaderUi.clearLangSwitchWordHighlight();
        }
        disconnectPageChunkObserver();
        state.view = 'library';
        if (global.RisaleGestures) {
            global.RisaleGestures.setAppBarHidden(false);
            if (typeof global.RisaleGestures.hideFastScroll === 'function') {
                global.RisaleGestures.hideFastScroll(true);
            }
        }
        hideReaderSwipeHint();
        closeFihristPanel();
        closeSettingsSheet();
        closeQuickSheet();
        stopAutoScroll();
        if (state.fullscreenActive) setFullscreenMode(false);
        closeGecisModal();
        closeGecisViewerModal();
        closeLugatSearchModal();
        closeShareModal();
        closeLugatPopup();
        closeSplitAyetView();
        updateNativeSelectionSuppression();
        els.readerView.classList.add('hidden');
        els.libraryView.classList.remove('hidden');
        if (els.readerContent) {
            els.readerContent.classList.remove('rn-tefsir-mode', 'rn-ottoman-mode', 'rn-arabic-book-mode', 'rn-hadis-arabic-style');
            els.readerContent.removeAttribute('dir');
            els.readerContent.removeAttribute('lang');
        }
        if (els.fihristTree) {
            els.fihristTree.classList.remove('fihrist-rtl');
            els.fihristTree.removeAttribute('dir');
        }
        state.parallelReturnStack = [];
        els.btnBackLibrary.classList.add('hidden');
        els.btnMenu.classList.remove('hidden');
        if (els.readerLangButtons) els.readerLangButtons.classList.add('hidden');
        if (els.btnParallelBack) els.btnParallelBack.classList.add('hidden');
        if (els.btnAskQuestion) els.btnAskQuestion.classList.remove('hidden');
        if (els.btnLiveStream) els.btnLiveStream.classList.remove('hidden');
        els.appBarTitle.classList.add('app-bar-title-home');
        els.appBarTitle.innerHTML = '<span class="app-bar-title-line-1">Risale-i Nur; Ayet-Hadis</span><span class="app-bar-title-line-2">kütübhanesidir.</span>';
        els.appBarSubtitle.classList.add('hidden');
        renderLibraryShelves();
        restoreLibraryScrollPosition();
        syncHomeZoomAvailability();
    }

    function syncHomeZoomAvailability() {
        const allowHomeZoom = (
            state.view === 'library' &&
            !state.navOpen &&
            !state.settingsOpen &&
            !state.searchOpen &&
            !state.notesHlOpen &&
            !state.performanceOpen &&
            !state.askQuestionOpen &&
            !state.liveStreamOpen &&
            !state.forumOpen &&
            !state.customShelfModalOpen &&
            !state.searchShelfModalOpen &&
            !state.folderViewOpen &&
            !state.folderFormOpen
        );
        const vpMeta = document.getElementById('appViewportMeta') || document.querySelector('meta[name="viewport"]');
        if (vpMeta) {
            const nextContent = allowHomeZoom
                ? 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=4.0, user-scalable=yes, viewport-fit=cover'
                : 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
            if (vpMeta.getAttribute('content') !== nextContent) {
                vpMeta.setAttribute('content', nextContent);
            }
        }
        if (global.AndroidBridge && typeof global.AndroidBridge.setHomeZoomEnabled === 'function') {
            try {
                global.AndroidBridge.setHomeZoomEnabled(allowHomeZoom);
            } catch (e) {}
        }
    }

    function openAskQuestionModal() {
        closeNavDrawer();
        closeLiveStreamModal();
        state.askQuestionOpen = true;
        syncHomeZoomAvailability();
        if (els.askQuestionBackdrop) els.askQuestionBackdrop.classList.remove('hidden');
        if (els.askQuestionModal) els.askQuestionModal.classList.remove('hidden');
    }

    function closeAskQuestionModal() {
        if (!state.askQuestionOpen) return;
        state.askQuestionOpen = false;
        if (els.askQuestionBackdrop) els.askQuestionBackdrop.classList.add('hidden');
        if (els.askQuestionModal) els.askQuestionModal.classList.add('hidden');
        syncHomeZoomAvailability();
    }

    function openLiveStreamModal() {
        closeNavDrawer();
        closeAskQuestionModal();
        state.liveStreamOpen = true;
        syncHomeZoomAvailability();
        if (els.liveStreamBackdrop) els.liveStreamBackdrop.classList.remove('hidden');
        if (els.liveStreamModal) els.liveStreamModal.classList.remove('hidden');
    }

    function closeLiveStreamModal() {
        if (!state.liveStreamOpen) return;
        state.liveStreamOpen = false;
        if (els.liveStreamBackdrop) els.liveStreamBackdrop.classList.add('hidden');
        if (els.liveStreamModal) els.liveStreamModal.classList.add('hidden');
        syncHomeZoomAvailability();
    }

    function openCustomShelfModal(bookId) {
        const meta = getBookById(bookId);
        if (!meta) return;
        closeNavDrawer();
        closeAskQuestionModal();
        closeLiveStreamModal();
        const ss = ensureSmartShelfData();
        const inCustom = ss.custom.indexOf(bookId) !== -1;
        state.customShelfTargetBookId = bookId;
        state.customShelfModalOpen = true;
        syncHomeZoomAvailability();
        if (els.customShelfBookName) els.customShelfBookName.textContent = meta.title || '';
        if (els.customShelfMeta) {
            if (inCustom) {
                els.customShelfMeta.textContent = 'Bu kitap Özel Rafta kayıtlı (' + ss.custom.length + '/' + SMART_SHELF_CUSTOM_LIMIT + ').';
            } else if (ss.custom.length >= SMART_SHELF_CUSTOM_LIMIT) {
                els.customShelfMeta.textContent = 'Özel Raf dolu (' + ss.custom.length + '/' + SMART_SHELF_CUSTOM_LIMIT + '). Yeni kitap eklemek için önce bir kitap çıkarın.';
            } else {
                els.customShelfMeta.textContent = 'Özel Raf kapasitesi: ' + ss.custom.length + '/' + SMART_SHELF_CUSTOM_LIMIT;
            }
        }
        if (els.btnToggleCustomShelf) {
            els.btnToggleCustomShelf.textContent = inCustom ? 'Özel Raftan Çıkar' : 'Özel Rafa Ekle';
            els.btnToggleCustomShelf.classList.toggle('note-btn-danger', inCustom);
            els.btnToggleCustomShelf.classList.toggle('note-btn-primary', !inCustom);
        }
        if (els.customShelfBackdrop) els.customShelfBackdrop.classList.remove('hidden');
        if (els.customShelfModal) els.customShelfModal.classList.remove('hidden');
    }

    function closeCustomShelfModal() {
        if (!state.customShelfModalOpen) return;
        state.customShelfModalOpen = false;
        state.customShelfTargetBookId = null;
        if (els.customShelfBackdrop) els.customShelfBackdrop.classList.add('hidden');
        if (els.customShelfModal) els.customShelfModal.classList.add('hidden');
        syncHomeZoomAvailability();
    }

    function handleToggleCustomShelfAction() {
        const bookId = state.customShelfTargetBookId;
        const meta = getBookById(bookId);
        if (!bookId || !meta) {
            closeCustomShelfModal();
            return;
        }
        const ss = ensureSmartShelfData();
        const idx = ss.custom.indexOf(bookId);
        if (idx !== -1) {
            ss.custom.splice(idx, 1);
            savePersistedState();
            renderSmartShelf();
            closeCustomShelfModal();
            showToast('"' + meta.title + '" Özel Raftan çıkarıldı.');
            return;
        }
        if (ss.custom.length >= SMART_SHELF_CUSTOM_LIMIT) {
            closeCustomShelfModal();
            showToast('Özel Raf en fazla ' + SMART_SHELF_CUSTOM_LIMIT + ' kitap alabilir.');
            return;
        }
        ss.custom.push(bookId);
        savePersistedState();
        renderSmartShelf();
        closeCustomShelfModal();
        showToast('"' + meta.title + '" Özel Rafa eklendi.');
    }

    /* ==================== PERFORMANSIM (AÇIK KALMA SÜRESİ TAKİBİ) ==================== */
    function ensureReadingDurations() {
        if (!state.persisted.readingDurations || typeof state.persisted.readingDurations !== 'object') {
            state.persisted.readingDurations = {};
        }
        return state.persisted.readingDurations;
    }

    function startReadingTimer(bookId) {
        if (!bookId || state.view !== 'reader') return;
        if (state.readingTimerBookId && state.readingTimerBookId !== bookId) {
            flushReadingTimer({ keepRunning: false });
        }
        state.readingTimerBookId = bookId;
        if (document.visibilityState === 'hidden') {
            state.readingTimerStartedAt = 0;
            return;
        }
        if (!state.readingTimerStartedAt) {
            state.readingTimerStartedAt = Date.now();
        }
        if (!state.readingTimerHeartbeatId) {
            state.readingTimerHeartbeatId = setInterval(function () {
                if (state.view === 'reader' && state.readingTimerBookId && state.readingTimerStartedAt > 0 && document.visibilityState !== 'hidden') {
                    flushReadingTimer({ keepRunning: true });
                }
            }, 30000);
        }
    }

    function flushReadingTimer(options) {
        const keepRunning = !!(options && options.keepRunning);
        if (state.readingTimerBookId && state.readingTimerStartedAt > 0) {
            const now = Date.now();
            const delta = now - state.readingTimerStartedAt;
            if (delta > 0 && isFinite(delta)) {
                const map = ensureReadingDurations();
                const prev = Math.max(0, Math.floor(Number(map[state.readingTimerBookId]) || 0));
                map[state.readingTimerBookId] = prev + delta;
                savePersistedState();
            }
            if (keepRunning && state.view === 'reader' && document.visibilityState !== 'hidden') {
                state.readingTimerStartedAt = now;
            } else {
                state.readingTimerStartedAt = 0;
            }
        }
        if (!keepRunning && state.readingTimerHeartbeatId) {
            clearInterval(state.readingTimerHeartbeatId);
            state.readingTimerHeartbeatId = null;
        }
    }

    function stopReadingTimer() {
        flushReadingTimer({ keepRunning: false });
        state.readingTimerBookId = null;
        state.readingTimerStartedAt = 0;
    }

    function formatReadingDuration(totalMs) {
        const safeMs = Math.max(0, Math.floor(Number(totalMs) || 0));
        const totalMinutes = Math.floor(safeMs / 60000);
        const days = Math.floor(totalMinutes / 1440);
        const hours = Math.floor((totalMinutes % 1440) / 60);
        const minutes = totalMinutes % 60;
        return days + ' gün ' + hours + ' saat ' + minutes + ' dakika';
    }

    function clearPerfResetConfirm() {
        if (state.perfResetConfirmTimer) {
            clearTimeout(state.perfResetConfirmTimer);
            state.perfResetConfirmTimer = null;
        }
        if (els.btnResetReadingDurations) {
            els.btnResetReadingDurations.classList.remove('is-confirming');
            els.btnResetReadingDurations.textContent = 'Listeyi sıfırla';
        }
    }

    function handleResetReadingDurationsClick() {
        if (!els.btnResetReadingDurations) return;
        const durations = ensureReadingDurations();
        const hasAnyQualifying = Object.keys(durations).some(function (id) {
            return (Math.floor(Number(durations[id]) || 0)) >= 60000;
        });
        if (!hasAnyQualifying) {
            state.persisted.readingDurations = {};
            if (state.view === 'reader' && state.readingTimerBookId && document.visibilityState !== 'hidden') {
                state.readingTimerStartedAt = Date.now();
            } else {
                state.readingTimerStartedAt = 0;
            }
            savePersistedState();
            clearPerfResetConfirm();
            renderPerformanceList();
            showToast('Sıfırlanacak okuma süresi kaydı bulunmuyor.');
            return;
        }
        if (!els.btnResetReadingDurations.classList.contains('is-confirming')) {
            els.btnResetReadingDurations.classList.add('is-confirming');
            els.btnResetReadingDurations.textContent = 'Sıfırlamak için tekrar dokunun';
            if (state.perfResetConfirmTimer) clearTimeout(state.perfResetConfirmTimer);
            state.perfResetConfirmTimer = setTimeout(clearPerfResetConfirm, 3500);
            return;
        }
        state.persisted.readingDurations = {};
        if (state.view === 'reader' && state.readingTimerBookId && document.visibilityState !== 'hidden') {
            state.readingTimerStartedAt = Date.now();
        } else {
            state.readingTimerStartedAt = 0;
        }
        savePersistedState();
        clearPerfResetConfirm();
        renderPerformanceList();
        showToast('Okuma süreleri sıfırlandı.');
    }

    function renderPerformanceList() {
        if (!els.perfItemsList) return;
        const esc = global.RisaleParser.escapeHtml;
        const catalog = global.BOOKS_CATALOG || [];
        const durations = ensureReadingDurations();
        let grandTotalMs = 0;

        // Yalnızca toplam açık kalma süresi en az 1 dakika (>= 60000 ms) olan kitapları dahil et
        const rows = [];
        for (let idx = 0; idx < catalog.length; idx++) {
            const book = catalog[idx];
            const ms = Math.max(0, Math.floor(Number(durations[book.id]) || 0));
            if (ms < 60000) continue;
            grandTotalMs += ms;
            rows.push({
                book: book,
                ms: ms,
                catalogIndex: idx
            });
        }

        rows.sort(function (a, b) {
            if (b.ms !== a.ms) return b.ms - a.ms;
            return a.catalogIndex - b.catalogIndex;
        });

        if (els.perfTotalBadge) els.perfTotalBadge.textContent = String(rows.length);
        if (els.perfSummaryText) els.perfSummaryText.textContent = formatReadingDuration(grandTotalMs);

        if (rows.length === 0) {
            els.perfItemsList.innerHTML = '<div class="perf-empty-state">En az 1 dakika okunan kitap henüz bulunmuyor.</div>';
            return;
        }

        let html = '';
        for (let i = 0; i < rows.length; i++) {
            const item = rows[i];
            html += '<div class="nh-card perf-card">' +
                '<div class="nh-card-accent"></div>' +
                '<div class="perf-card-body">' +
                '<div class="perf-card-left">' +
                '<span class="perf-card-rank is-active">' + (i + 1) + '</span>' +
                '<span class="perf-card-title">' + esc(item.book.title || item.book.id) + '</span>' +
                '</div>' +
                '<span class="perf-card-duration">' + formatReadingDuration(item.ms) + '</span>' +
                '</div>' +
                '</div>';
        }
        els.perfItemsList.innerHTML = html;
    }

    function openPerformanceOverlay() {
        closeNavDrawer();
        closeSettingsSheet();
        closeQuickSheet();
        closeNotesHighlightsOverlay();
        if (state.view === 'reader' && state.activeBookId) {
            flushReadingTimer({ keepRunning: true });
        }
        clearPerfResetConfirm();
        state.performanceOpen = true;
        syncHomeZoomAvailability();
        renderPerformanceList();
        if (els.perfItemsList) els.perfItemsList.scrollTop = 0;
        if (els.performanceOverlay) els.performanceOverlay.classList.remove('hidden');
    }

    function closePerformanceOverlay() {
        if (!state.performanceOpen) return;
        clearPerfResetConfirm();
        state.performanceOpen = false;
        if (els.performanceOverlay) els.performanceOverlay.classList.add('hidden');
        syncHomeZoomAvailability();
    }

    function openExternalFormUrl(rawUrl, emptyMessage, onBeforeOpen) {
        const targetUrl = String(rawUrl || '').trim();
        if (!targetUrl) {
            showToast(emptyMessage);
            return;
        }
        if (typeof onBeforeOpen === 'function') onBeforeOpen();
        if (global.AndroidBridge && typeof global.AndroidBridge.openExternalUrl === 'function') {
            try {
                const opened = global.AndroidBridge.openExternalUrl(targetUrl);
                if (opened === false) {
                    showToast('Bağlantı harici tarayıcıda açılamadı.');
                }
                return;
            } catch (e) {}
        }
        try {
            global.open(targetUrl, '_blank', 'noopener,noreferrer');
        } catch (e) {
            showToast('Bağlantı açılamadı.');
        }
    }

    function handleAskQuestionForm() {
        closeAskQuestionModal();
        if (global.RisaleForum && typeof global.RisaleForum.open === 'function') {
            global.RisaleForum.open();
        } else {
            showToast('Forum modülü yüklenemedi.');
        }
    }

    function handleLiveStreamRegister() {
        openExternalFormUrl(
            LIVE_STREAM_FORM_URL,
            'Kayıt formu bağlantısı yakında eklenecektir.',
            closeLiveStreamModal
        );
    }

    /* ==================== METİN KOORDİNAT & KELİME ETKİLEŞİMİ ==================== */
    function getDirectTextOffsetInBlock(blockEl, clientX, clientY) {
        let targetNode = null;
        let targetOffset = 0;

        if (typeof document.caretRangeFromPoint === 'function') {
            const range = document.caretRangeFromPoint(clientX, clientY);
            if (range && range.startContainer && range.startContainer.nodeType === Node.TEXT_NODE && blockEl.contains(range.startContainer)) {
                targetNode = range.startContainer;
                targetOffset = range.startOffset;
            }
        } else if (typeof document.caretPositionFromPoint === 'function') {
            const pos = document.caretPositionFromPoint(clientX, clientY);
            if (pos && pos.offsetNode && pos.offsetNode.nodeType === Node.TEXT_NODE && blockEl.contains(pos.offsetNode)) {
                targetNode = pos.offsetNode;
                targetOffset = pos.offset;
            }
        }

        if (!targetNode) return -1;

        let total = 0;
        const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
        let n;
        while ((n = walker.nextNode())) {
            if (n === targetNode) {
                return total + targetOffset;
            }
            total += (n.nodeValue || '').length;
        }
        return -1;
    }

    function createRangeForBlockOffsets(blockEl, startOffset, endOffset) {
        if (!blockEl || startOffset < 0 || endOffset <= startOffset) return null;
        const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
        let startNode = null;
        let startLocal = 0;
        let endNode = null;
        let endLocal = 0;
        let cursor = 0;
        let n;

        while ((n = walker.nextNode())) {
            const len = (n.nodeValue || '').length;
            const nStart = cursor;
            const nEnd = cursor + len;
            cursor = nEnd;

            if (!startNode && startOffset >= nStart && startOffset <= nEnd) {
                startNode = n;
                startLocal = startOffset - nStart;
            }
            if (endOffset >= nStart && endOffset <= nEnd) {
                endNode = n;
                endLocal = endOffset - nStart;
                break;
            }
        }

        if (!startNode || !endNode) return null;
        const range = document.createRange();
        range.setStart(startNode, startLocal);
        range.setEnd(endNode, endLocal);
        return range;
    }

    function isPointDirectlyOnWord(blockEl, startOffset, endOffset, clientX, clientY) {
        const range = createRangeForBlockOffsets(blockEl, startOffset, endOffset);
        if (!range) return false;
        const rects = range.getClientRects();
        const padX = 2;
        const padY = 1;
        for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            if (r.width <= 0 || r.height <= 0) continue;
            if (
                clientX >= r.left - padX &&
                clientX <= r.right + padX &&
                clientY >= r.top - padY &&
                clientY <= r.bottom + padY
            ) {
                return true;
            }
        }
        return false;
    }

    function findBlockMetaById(blockId) {
        if (!state.activeBook || !blockId) return null;
        if (state.activeBook._pageIndex && state.activeBook._pageIndex.blockById) {
            const fastHit = state.activeBook._pageIndex.blockById.get(blockId);
            if (fastHit) return fastHit;
        }
        const chapters = state.activeBook.chapters;
        const start = Math.max(0, Math.min(state.loadedChapterStart, state.activeChapterIndex));
        const end = Math.min(chapters.length - 1, Math.max(state.loadedChapterEnd, state.activeChapterIndex));
        for (let ci = start; ci <= end; ci++) {
            const ch = chapters[ci];
            if (!ch) continue;
            for (let i = 0; i < ch.blocks.length; i++) {
                if (ch.blocks[i].id === blockId) return ch.blocks[i];
            }
        }
        return null;
    }

    function handleEmptyReaderTap(isLongPress) {
        if (state.lugatOpen || state.mealPopupOpen || state.ottomanReadingOpen || state.actionBarOpen || state.hlPopoverOpen) {
            closeLugatPopup();
        }
        if (!isLongPress && global.RisaleGestures) {
            global.RisaleGestures.setAppBarHidden(false);
        }
    }

    async function handleArabicTap(arabicEl, blockEl, clientX, clientY, isLongPress) {
        if (!global.RisaleAyetHadis) return false;

        const charOffset = getDirectTextOffsetInBlock(arabicEl, clientX, clientY);
        if (charOffset < 0) {
            handleEmptyReaderTap(isLongPress);
            return true;
        }

        const fullArabic = arabicEl.textContent || '';
        if (!fullArabic.trim()) {
            handleEmptyReaderTap(isLongPress);
            return true;
        }

        let segStart = 0;
        let segEnd = fullArabic.length;
        if (fullArabic.indexOf('✽') !== -1 || fullArabic.indexOf('۞') !== -1) {
            const leftSep = Math.max(
                fullArabic.lastIndexOf('✽', Math.max(0, charOffset - 1)),
                fullArabic.lastIndexOf('۞', Math.max(0, charOffset - 1))
            );
            const r1 = fullArabic.indexOf('✽', charOffset);
            const r2 = fullArabic.indexOf('۞', charOffset);
            const rightSep = r1 === -1 ? r2 : (r2 === -1 ? r1 : Math.min(r1, r2));
            segStart = leftSep === -1 ? 0 : leftSep + 1;
            segEnd = rightSep === -1 ? fullArabic.length : rightSep;
        }

        while (segStart < segEnd && /\s/.test(fullArabic[segStart])) segStart++;
        while (segEnd > segStart && /\s/.test(fullArabic[segEnd - 1])) segEnd--;

        if (segEnd <= segStart) {
            handleEmptyReaderTap(isLongPress);
            return true;
        }

        if (!isPointDirectlyOnWord(arabicEl, segStart, segEnd, clientX, clientY)) {
            handleEmptyReaderTap(isLongPress);
            return true;
        }

        const arabicPhrase = fullArabic.slice(segStart, segEnd).trim();
        const blockMeta = findBlockMetaById(blockEl.dataset.blockId);
        const chapter = state.activeBook.chapters[state.activeChapterIndex];
        const ctx = {
            bookId: state.activeBook.meta.id,
            sectionTitle: chapter ? chapter.title : (blockMeta ? blockMeta.sectionTitle : ''),
            page: blockMeta ? blockMeta.page : ''
        };

        const localPos = blockMeta && blockMeta.rawText ? blockMeta.rawText.indexOf(arabicPhrase) : -1;
        const approxRawOffset = blockMeta && typeof blockMeta.rawOffset === 'number'
            ? blockMeta.rawOffset + (localPos >= 0 ? localPos : segStart)
            : -1;

        async function resolveArabicMeal(phrase, rawOff) {
            if (global.RisaleMealIndex && typeof global.RisaleMealIndex.lookupMeal === 'function') {
                return await global.RisaleMealIndex.lookupMeal({
                    book: state.activeBook,
                    arabicPhrase: phrase,
                    approxRawOffset: rawOff,
                    sectionTitle: ctx.sectionTitle,
                    page: ctx.page
                });
            }
            return await global.RisaleAyetHadis.findMeal(phrase, ctx);
        }

        try {
            let match = await resolveArabicMeal(arabicPhrase, approxRawOffset);
            let highlightTargets = [arabicEl];
            let effectivePhrase = arabicPhrase;
            let effectiveBlockEl = arabicEl;

            if ((!match || !match.entry) && blockEl !== arabicEl && blockEl.classList.contains('rn-arabic')) {
                const wholeBlockText = (blockEl.textContent || '').trim();
                const fullOff = blockMeta && typeof blockMeta.rawOffset === 'number' ? blockMeta.rawOffset : -1;
                const wholeMatch = await resolveArabicMeal(wholeBlockText, fullOff);
                if (wholeMatch && wholeMatch.entry) {
                    match = wholeMatch;
                    effectivePhrase = wholeBlockText;
                    effectiveBlockEl = blockEl;
                    const segs = Array.from(blockEl.querySelectorAll('.rn-arabic-seg'));
                    highlightTargets = segs.length > 0 ? segs : [blockEl];
                }
            }

            clearLugatHighlight();
            const activeClass = isLongPress ? 'rn-arabic-hl-active' : 'rn-arabic-tap-dotted';
            highlightTargets.forEach(function (el) {
                el.classList.add(activeClass);
            });

            const selectionObj = {
                isArabic: true,
                bookId: state.activeBook.meta.id,
                bookTitle: state.activeBook.meta.title,
                blockId: blockEl.dataset.blockId,
                blockEl: effectiveBlockEl,
                page: blockMeta ? blockMeta.page : '',
                sectionTitle: ctx.sectionTitle,
                clickedWord: effectivePhrase,
                matchedText: effectivePhrase,
                highlightStart: 0,
                highlightEnd: (effectiveBlockEl.textContent || '').length,
                mealEntry: match ? match.entry : null,
                mealSection: match ? match.section : null,
                entries: [],
                relatedCompounds: [],
                activeEntryIndex: 0
            };

            const existingArColor = highlightTargets[0] && highlightTargets[0].dataset
                ? (highlightTargets[0].dataset.userHlColor || '')
                : '';

            if (isLongPress) {
                if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
                if (els.mealPopup) els.mealPopup.classList.add('hidden');
                closeHighlightColorPopover();
                state.lugatOpen = false;
                state.mealPopupOpen = false;
                state.activeSelection = selectionObj;
                state.actionBarOpen = true;
                const bmKey = selectionObj.bookId + ':' + selectionObj.blockId;
                els.btnSelIsaret.classList.toggle('active', !!state.persisted.bookmarks[bmKey]);
                if (els.selectionActionBar) els.selectionActionBar.classList.remove('hidden');

                const arSegments = highlightTargets.map(function (tEl) {
                    return {
                        blockId: blockEl.dataset.blockId,
                        page: blockMeta ? blockMeta.page : '',
                        isArabic: true,
                        arabicSegIndex: getArabicAtomIndexInBlock(blockEl, tEl)
                    };
                });
                state.pendingHighlightSpec = { segments: arSegments };
                state.pendingHighlightRects = collectRectsFromElements(highlightTargets);
                state.pendingHighlightColor = existingArColor;

                if (state.splitViewOpen && state.splitViewMode === 'osmanlica') {
                    syncSplitOsmanlicaToSelection(selectionObj);
                }
            } else {
                openMealPopup(selectionObj, highlightTargets, {
                    showHandles: false,
                    showActionBar: false
                });
                if (existingArColor) {
                    const arSegments = highlightTargets.map(function (tEl) {
                        return {
                            blockId: blockEl.dataset.blockId,
                            page: blockMeta ? blockMeta.page : '',
                            isArabic: true,
                            arabicSegIndex: getArabicAtomIndexInBlock(blockEl, tEl)
                        };
                    });
                    openHighlightColorPopover({ segments: arSegments }, collectRectsFromElements(highlightTargets), existingArColor);
                } else {
                    closeHighlightColorPopover();
                }
            }
        } catch (err) {
            showToast('Meal verisi yüklenirken hata oluştu.');
        }

        return true;
    }

    async function processReaderWordInteraction(targetEl, clientX, clientY, isLongPress) {
        if (!state.activeBook || !global.RisaleLugat || !targetEl) return;

        const blockEl = targetEl.closest('[data-block-id]');
        if (!blockEl) {
            handleEmptyReaderTap(isLongPress);
            return;
        }

        const inlineArabicEl = targetEl.closest('.rn-arabic-inline');
        if (inlineArabicEl && blockEl.contains(inlineArabicEl)) {
            await handleArabicTap(inlineArabicEl, blockEl, clientX, clientY, isLongPress);
            return;
        }
        const arabicSegEl = targetEl.closest('.rn-arabic-seg');
        if (arabicSegEl && blockEl.contains(arabicSegEl)) {
            await handleArabicTap(arabicSegEl, blockEl, clientX, clientY, isLongPress);
            return;
        }
        if (blockEl.classList.contains('rn-arabic')) {
            await handleArabicTap(blockEl, blockEl, clientX, clientY, isLongPress);
            return;
        }

        if (state.activeBook.meta && (state.activeBook.meta.uniformArabic || state.activeBook.meta.ottomanBook || state.activeBook.meta.arabicBook)) {
            const existingUserHlSpan = targetEl.closest('span.rn-user-hl[data-user-hl-id]');
            const existingUserHlId = existingUserHlSpan ? existingUserHlSpan.dataset.userHlId : '';
            const existingUserHlColor = existingUserHlSpan ? (existingUserHlSpan.dataset.userHlColor || '') : '';

            if (!isLongPress) {
                if (state.activeBook.meta.ottomanBook && global.RisaleOsmanlica && typeof global.RisaleOsmanlica.lookupOttomanReading === 'function') {
                    const osOffset = getDirectTextOffsetInBlock(blockEl, clientX, clientY);
                    if (osOffset >= 0) {
                        const fullOsText = blockEl.textContent || '';
                        const osTokens = [];
                        const osRegex = /[\u0621-\u06FF\u200C]+/g;
                        let osM;
                        let hitIdx = -1;
                        while ((osM = osRegex.exec(fullOsText)) !== null) {
                            const st = osM.index;
                            const en = st + osM[0].length;
                            const tok = { start: st, end: en, text: osM[0] };
                            if (hitIdx === -1 && osOffset >= st && osOffset <= en && isPointDirectlyOnWord(blockEl, st, en, clientX, clientY)) {
                                hitIdx = osTokens.length;
                            }
                            osTokens.push(tok);
                        }
                        if (hitIdx !== -1) {
                            const curTok = osTokens[hitIdx];
                            const prevTok = hitIdx > 0 ? osTokens[hitIdx - 1] : null;
                            const nextTok = hitIdx + 1 < osTokens.length ? osTokens[hitIdx + 1] : null;
                            const readingRes = await global.RisaleOsmanlica.lookupOttomanReading(curTok.text, {
                                prevWord: prevTok ? prevTok.text : '',
                                nextWord: nextTok ? nextTok.text : ''
                            });
                            if (readingRes && readingRes.reading) {
                                let hlStart = curTok.start;
                                let hlEnd = curTok.end;
                                if (readingRes.matchType === 'phrase-next' && nextTok) {
                                    hlEnd = nextTok.end;
                                } else if (readingRes.matchType === 'phrase-prev' && prevTok) {
                                    hlStart = prevTok.start;
                                }
                                const hlSpansOs = applyLugatHighlight(blockEl, hlStart, hlEnd, false);
                                if (global.RisaleReaderUi && typeof global.RisaleReaderUi.openOttomanReadingPopup === 'function') {
                                    global.RisaleReaderUi.openOttomanReadingPopup(readingRes.reading, hlSpansOs);
                                }
                                return;
                            }
                        }
                    }
                }
                if (existingUserHlId) {
                    const blockMeta0 = findBlockMetaById(blockEl.dataset.blockId);
                    const savedMatch = getBookUserHighlights(state.activeBook.meta.id).find(function (h) {
                        return h.id === existingUserHlId;
                    });
                    const savedSpans = Array.from(blockEl.querySelectorAll('span.rn-user-hl[data-user-hl-id="' + existingUserHlId + '"]'));
                    openHighlightColorPopover({
                        segments: [{
                            blockId: blockEl.dataset.blockId,
                            page: blockMeta0 ? blockMeta0.page : '',
                            isArabic: false,
                            start: savedMatch ? savedMatch.start : 0,
                            end: savedMatch ? savedMatch.end : 0
                        }]
                    }, collectRectsFromElements(savedSpans), existingUserHlColor);
                } else {
                    handleEmptyReaderTap(false);
                }
                return;
            }

            const arOffset = getDirectTextOffsetInBlock(blockEl, clientX, clientY);
            if (arOffset < 0) {
                handleEmptyReaderTap(true);
                return;
            }
            const fullArText = blockEl.textContent || '';
            const arRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+/g;
            let arMatch;
            let hitTok = null;
            while ((arMatch = arRegex.exec(fullArText)) !== null) {
                const st = arMatch.index;
                const en = st + arMatch[0].length;
                if (arOffset >= st && arOffset <= en) {
                    hitTok = { start: st, end: en, text: arMatch[0] };
                    break;
                }
            }
            if (!hitTok) {
                handleEmptyReaderTap(true);
                return;
            }

            const hlSpans = applyLugatHighlight(blockEl, hitTok.start, hitTok.end, true);
            const blockMetaAr = findBlockMetaById(blockEl.dataset.blockId);
            const arSelectionObj = {
                isArabic: true,
                bookId: state.activeBook.meta.id,
                bookTitle: state.activeBook.meta.title,
                blockId: blockEl.dataset.blockId,
                blockEl: blockEl,
                page: blockMetaAr ? blockMetaAr.page : '',
                sectionTitle: blockMetaAr ? blockMetaAr.sectionTitle : '',
                clickedWord: hitTok.text,
                matchedText: hitTok.text,
                highlightStart: hitTok.start,
                highlightEnd: hitTok.end,
                entries: [],
                relatedCompounds: [],
                activeEntryIndex: 0
            };

            if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
            if (els.mealPopup) els.mealPopup.classList.add('hidden');
            closeHighlightColorPopover();
            state.lugatOpen = false;
            state.mealPopupOpen = false;
            state.activeSelection = arSelectionObj;
            state.actionBarOpen = true;
            const bmKeyAr = arSelectionObj.bookId + ':' + arSelectionObj.blockId;
            els.btnSelIsaret.classList.toggle('active', !!state.persisted.bookmarks[bmKeyAr]);
            if (els.selectionActionBar) els.selectionActionBar.classList.remove('hidden');

            state.pendingHighlightSpec = {
                segments: [{
                    blockId: blockEl.dataset.blockId,
                    page: blockMetaAr ? blockMetaAr.page : '',
                    isArabic: false,
                    start: hitTok.start,
                    end: hitTok.end
                }]
            };
            state.pendingHighlightRects = collectRectsFromElements(hlSpans);
            state.pendingHighlightColor = existingUserHlColor;
            return;
        }

        const charOffset = getDirectTextOffsetInBlock(blockEl, clientX, clientY);
        if (charOffset < 0) {
            handleEmptyReaderTap(isLongPress);
            return;
        }

        const fullText = blockEl.textContent || '';
        const tokens = global.RisaleLugat.tokenizeParagraph(fullText);
        if (tokens.length === 0) {
            handleEmptyReaderTap(isLongPress);
            return;
        }

        let clickedIdx = -1;
        for (let i = 0; i < tokens.length; i++) {
            if (charOffset >= tokens[i].start && charOffset <= tokens[i].end) {
                if (isPointDirectlyOnWord(blockEl, tokens[i].start, tokens[i].end, clientX, clientY)) {
                    clickedIdx = i;
                }
                break;
            }
        }

        if (clickedIdx === -1 || !tokens[clickedIdx].text.trim()) {
            handleEmptyReaderTap(isLongPress);
            return;
        }

        const existingUserHlSpan = targetEl.closest('span.rn-user-hl[data-user-hl-id]');
        const existingUserHlId = existingUserHlSpan ? existingUserHlSpan.dataset.userHlId : '';
        const existingUserHlColor = existingUserHlSpan ? (existingUserHlSpan.dataset.userHlColor || '') : '';
        const isKulliyatBook = !state.activeBook.meta.category ||
            state.activeBook.meta.category === 'kulliyat' ||
            state.activeBook.meta.category === 'diger' ||
            (state.activeBook.meta.category === 'islam_fikhi' && state.activeBook.meta.id !== 'ayet_hadis');

        if (!isLongPress && !isKulliyatBook) {
            if (existingUserHlId) {
                const blockMetaNonK = findBlockMetaById(blockEl.dataset.blockId);
                const savedMatchNonK = getBookUserHighlights(state.activeBook.meta.id).find(function (h) {
                    return h.id === existingUserHlId;
                });
                const savedSpansNonK = Array.from(blockEl.querySelectorAll('span.rn-user-hl[data-user-hl-id="' + existingUserHlId + '"]'));
                openHighlightColorPopover({
                    segments: [{
                        blockId: blockEl.dataset.blockId,
                        page: blockMetaNonK ? blockMetaNonK.page : '',
                        isArabic: false,
                        start: savedMatchNonK ? savedMatchNonK.start : tokens[clickedIdx].start,
                        end: savedMatchNonK ? savedMatchNonK.end : tokens[clickedIdx].end
                    }]
                }, collectRectsFromElements(savedSpansNonK), existingUserHlColor);
            } else if (state.lugatOpen || state.mealPopupOpen || state.actionBarOpen || state.hlPopoverOpen) {
                closeLugatPopup();
            }
            return;
        }

        try {
            const lookup = await global.RisaleLugat.lookupAtToken(tokens, clickedIdx);
            if (!lookup || !lookup.clickedWord || !lookup.clickedWord.trim()) {
                if (state.lugatOpen || state.mealPopupOpen || state.actionBarOpen || state.hlPopoverOpen) closeLugatPopup();
                return;
            }

            const hasLugatEntries = Array.isArray(lookup.entries) && lookup.entries.length > 0;
            if (!isLongPress && !hasLugatEntries) {
                if (existingUserHlId) {
                    const blockMetaHl = findBlockMetaById(blockEl.dataset.blockId);
                    const savedMatchHl = getBookUserHighlights(state.activeBook.meta.id).find(function (h) {
                        return h.id === existingUserHlId;
                    });
                    const savedSpansHl = Array.from(blockEl.querySelectorAll('span.rn-user-hl[data-user-hl-id="' + existingUserHlId + '"]'));
                    openHighlightColorPopover({
                        segments: [{
                            blockId: blockEl.dataset.blockId,
                            page: blockMetaHl ? blockMetaHl.page : '',
                            isArabic: false,
                            start: savedMatchHl ? savedMatchHl.start : lookup.highlightStart,
                            end: savedMatchHl ? savedMatchHl.end : lookup.highlightEnd
                        }]
                    }, collectRectsFromElements(savedSpansHl), existingUserHlColor);
                } else if (state.lugatOpen || state.mealPopupOpen || state.actionBarOpen || state.hlPopoverOpen) {
                    closeLugatPopup();
                }
                return;
            }

            const hlSpans = applyLugatHighlight(blockEl, lookup.highlightStart, lookup.highlightEnd, isLongPress);

            const blockMeta = findBlockMetaById(blockEl.dataset.blockId);
            const selectionObj = {
                isArabic: false,
                bookId: state.activeBook.meta.id,
                bookTitle: state.activeBook.meta.title,
                blockId: blockEl.dataset.blockId,
                blockEl: blockEl,
                page: blockMeta ? blockMeta.page : '',
                sectionTitle: blockMeta ? blockMeta.sectionTitle : '',
                clickedWord: lookup.clickedWord,
                matchedText: lookup.matchedText,
                highlightStart: lookup.highlightStart,
                highlightEnd: lookup.highlightEnd,
                entries: lookup.entries,
                relatedCompounds: lookup.relatedCompounds,
                activeEntryIndex: 0
            };

            if (isLongPress) {
                if (els.lugatPopup) els.lugatPopup.classList.add('hidden');
                if (els.mealPopup) els.mealPopup.classList.add('hidden');
                closeHighlightColorPopover();
                state.lugatOpen = false;
                state.mealPopupOpen = false;
                state.activeSelection = selectionObj;
                state.actionBarOpen = true;
                const bmKey = selectionObj.bookId + ':' + selectionObj.blockId;
                els.btnSelIsaret.classList.toggle('active', !!state.persisted.bookmarks[bmKey]);
                if (els.selectionActionBar) els.selectionActionBar.classList.remove('hidden');

                state.pendingHighlightSpec = {
                    segments: [{
                        blockId: blockEl.dataset.blockId,
                        page: blockMeta ? blockMeta.page : '',
                        isArabic: false,
                        start: lookup.highlightStart,
                        end: lookup.highlightEnd
                    }]
                };
                state.pendingHighlightRects = collectRectsFromElements(hlSpans);
                state.pendingHighlightColor = existingUserHlColor;

                if (state.splitViewOpen && state.splitViewMode === 'osmanlica') {
                    syncSplitOsmanlicaToSelection(selectionObj);
                }
            } else {
                openLugatPopup(selectionObj, {
                    showActionBar: false,
                    anchorEls: hlSpans
                });
                if (existingUserHlId) {
                    const savedMatch = getBookUserHighlights(state.activeBook.meta.id).find(function (h) {
                        return h.id === existingUserHlId;
                    });
                    const savedSpans = Array.from(blockEl.querySelectorAll('span.rn-user-hl[data-user-hl-id="' + existingUserHlId + '"]'));
                    openHighlightColorPopover({
                        segments: [{
                            blockId: blockEl.dataset.blockId,
                            page: blockMeta ? blockMeta.page : '',
                            isArabic: false,
                            start: savedMatch ? savedMatch.start : lookup.highlightStart,
                            end: savedMatch ? savedMatch.end : lookup.highlightEnd
                        }]
                    }, collectRectsFromElements(savedSpans.length > 0 ? savedSpans : hlSpans), existingUserHlColor);
                } else {
                    closeHighlightColorPopover();
                }
            }
        } catch (err) {
            showToast('Lügat yüklenirken hata oluştu.');
        }
    }

    function handleReaderTextTap(ev) {
        if (!state.activeBook || !global.RisaleLugat) return;

        if (state.quickSheetOpen) return;
        if (state.pinchActive || (state.lastPinchAt && Date.now() - state.lastPinchAt < 450)) return;
        if (state.lastSwipeAt && Date.now() - state.lastSwipeAt < 320) return;
        if (state.lastLongPressAt && Date.now() - state.lastLongPressAt < 600) return;
        if (state.lastDoubleTapAt && Date.now() - state.lastDoubleTapAt < 450) return;

        const nativeSel = window.getSelection();
        if (nativeSel && nativeSel.toString().trim().length > 0) return;

        processReaderWordInteraction(ev.target, ev.clientX, ev.clientY, false);
    }

    /* ==================== ALT HIZLI OKUMA MENÜSÜ (BOTTOM SHEET) ==================== */
    const AUTO_SCROLL_SPEEDS = [14, 22, 32, 44, 58, 76, 98, 125]; // px/sn (Seviye 1..8)

    function updateQuickSheetUi() {
        const lvl = Math.max(1, Math.min(8, state.autoScrollLevel || 3));
        if (els.quickScrollSpeedVal) els.quickScrollSpeedVal.textContent = 'Hız ' + lvl;
        if (els.pillSpeedVal) els.pillSpeedVal.textContent = String(lvl);
        if (els.btnQuickScrollToggle) {
            els.btnQuickScrollToggle.textContent = state.autoScrollActive ? 'Durdur' : 'Başlat';
        }
        if (els.btnQuickAutoScroll) {
            els.btnQuickAutoScroll.classList.toggle('active', !!state.autoScrollActive);
        }
        if (els.btnQuickFullscreen) {
            els.btnQuickFullscreen.classList.toggle('active', !!state.fullscreenActive);
        }
        if (els.autoScrollPill) {
            els.autoScrollPill.classList.toggle('hidden', !state.autoScrollActive || state.view !== 'reader');
        }
    }

    function autoScrollStep(ts) {
        if (!state.autoScrollActive || state.view !== 'reader' || !els.readerScrollContainer) {
            state.autoScrollRafId = null;
            return;
        }
        if (!state.autoScrollLastTs) state.autoScrollLastTs = ts;
        const dt = Math.min(0.1, Math.max(0, (ts - state.autoScrollLastTs) / 1000));
        state.autoScrollLastTs = ts;

        if (!state.quickSheetOpen && !state.fihristOpen && !state.settingsOpen && !state.searchOpen) {
            const sc = els.readerScrollContainer;
            const pxPerSec = AUTO_SCROLL_SPEEDS[Math.max(0, Math.min(AUTO_SCROLL_SPEEDS.length - 1, (state.autoScrollLevel || 3) - 1))];
            sc.scrollTop += pxPerSec * dt;
            const totalPages = (state.activeBook && state.activeBook._pages) ? state.activeBook._pages.length : 0;
            const atLastPage = totalPages > 0
                ? (state.loadedPageEnd >= totalPages - 1)
                : (state.activeBook && state.loadedChapterEnd >= state.activeBook.chapters.length - 1);
            if (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2 && atLastPage) {
                stopAutoScroll();
                showToast('Kitap sonuna ulaşıldı');
                return;
            }
        }
        state.autoScrollRafId = requestAnimationFrame(autoScrollStep);
    }

    function startAutoScroll() {
        if (state.view !== 'reader') return;
        state.autoScrollActive = true;
        state.autoScrollLastTs = 0;
        if (state.autoScrollRafId) cancelAnimationFrame(state.autoScrollRafId);
        state.autoScrollRafId = requestAnimationFrame(autoScrollStep);
        updateQuickSheetUi();
    }

    function stopAutoScroll() {
        state.autoScrollActive = false;
        state.autoScrollLastTs = 0;
        if (state.autoScrollRafId) {
            cancelAnimationFrame(state.autoScrollRafId);
            state.autoScrollRafId = null;
        }
        updateQuickSheetUi();
    }

    function changeAutoScrollLevel(delta) {
        state.autoScrollLevel = Math.max(1, Math.min(8, (state.autoScrollLevel || 3) + delta));
        updateQuickSheetUi();
    }

    function setFullscreenMode(enabled) {
        state.fullscreenActive = !!enabled;
        document.body.classList.toggle('reader-fullscreen', state.fullscreenActive);
        if (global.RisaleGestures) {
            global.RisaleGestures.setAppBarHidden(state.fullscreenActive);
        }
        if (global.AndroidBridge && typeof global.AndroidBridge.setFullscreenMode === 'function') {
            try {
                global.AndroidBridge.setFullscreenMode(state.fullscreenActive);
            } catch (e) {}
        }
        updateQuickSheetUi();
    }

    function toggleFullscreenMode(showFeedback) {
        if (state.view !== 'reader') return;
        const nextFs = !state.fullscreenActive;
        setFullscreenMode(nextFs);
        if (showFeedback !== false) {
            showToast(nextFs ? 'Tam ekran açıldı' : 'Tam ekran kapatıldı');
        }
    }

    function openQuickSheet() {
        if (state.view !== 'reader' || !els.readerQuickSheet) return;
        closeLugatPopup();
        hideReaderSwipeHint();
        state.quickSheetOpen = true;
        state.quickSheetOpenedAt = Date.now();
        if (els.quickAutoScrollBar) els.quickAutoScrollBar.classList.toggle('hidden', !state.autoScrollActive);
        if (els.quickGoPageBar) els.quickGoPageBar.classList.add('hidden');
        updateQuickSheetUi();

        if (els.quickSheetBackdrop) els.quickSheetBackdrop.classList.remove('hidden');
        els.readerQuickSheet.classList.remove('hidden');
        requestAnimationFrame(function () {
            if (state.quickSheetOpen && els.readerQuickSheet) {
                els.readerQuickSheet.classList.add('open');
            }
        });
    }

    function closeQuickSheet() {
        if (!state.quickSheetOpen && (!els.readerQuickSheet || els.readerQuickSheet.classList.contains('hidden'))) return;
        state.quickSheetOpen = false;
        if (els.quickSheetBackdrop) els.quickSheetBackdrop.classList.add('hidden');
        if (els.readerQuickSheet) {
            els.readerQuickSheet.classList.remove('open');
            setTimeout(function () {
                if (!state.quickSheetOpen && els.readerQuickSheet) {
                    els.readerQuickSheet.classList.add('hidden');
                }
            }, 220);
        }
        updateQuickSheetUi();
    }

    function handleQuickSheetAction(action) {
        if (action === 'autoscroll') {
            if (els.quickGoPageBar) els.quickGoPageBar.classList.add('hidden');
            if (els.quickAutoScrollBar) els.quickAutoScrollBar.classList.remove('hidden');
            if (state.autoScrollActive) {
                stopAutoScroll();
            } else {
                startAutoScroll();
            }
            return;
        }
        if (action === 'gopage') {
            if (els.quickAutoScrollBar) els.quickAutoScrollBar.classList.add('hidden');
            if (els.quickGoPageBar) {
                const willShow = els.quickGoPageBar.classList.contains('hidden');
                els.quickGoPageBar.classList.toggle('hidden', !willShow);
                if (willShow && els.quickGoPageInput) {
                    els.quickGoPageInput.value = '';
                    setTimeout(function () { els.quickGoPageInput.focus(); }, 40);
                }
            }
            return;
        }
        if (action === 'fullscreen') {
            closeQuickSheet();
            toggleFullscreenMode(true);
            return;
        }
        if (action === 'bookmark') {
            closeQuickSheet();
            openBookmarkSaveModal(null);
            return;
        }
        if (action === 'notes') {
            closeQuickSheet();
            openNotesHighlightsOverlay();
            return;
        }
        if (action === 'search') {
            closeQuickSheet();
            openSearchOverlay();
            return;
        }
        if (action === 'fihrist') {
            closeQuickSheet();
            openFihristPanel();
            return;
        }
        if (action === 'settings') {
            closeQuickSheet();
            openSettingsSheet();
            return;
        }
    }

    /* ==================== SEÇİM ÇUBUĞU İŞLEMLERİ ==================== */
    function buildSelectionFallbackFromDom() {
        if (!state.activeBook || !els.readerContent) return null;
        const nativeSel = window.getSelection();
        const text = nativeSel ? extractCleanSelectionText(nativeSel) : '';
        if (!text) return null;
        const rangeNode = nativeSel.rangeCount > 0 ? nativeSel.getRangeAt(0).startContainer : null;
        const node = rangeNode || nativeSel.anchorNode || nativeSel.focusNode;
        const el = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
        if (!el || !els.readerContent.contains(el)) return null;
        const blockEl = el.closest('[data-block-id]');
        const blockId = blockEl ? blockEl.dataset.blockId : '';
        const blockMeta = blockId ? findBlockMetaById(blockId) : null;
        const chapterSection = blockEl ? blockEl.closest('[data-chapter-index]') : null;
        const parsedChIdx = chapterSection ? parseInt(chapterSection.dataset.chapterIndex, 10) : NaN;
        const chapterIdx = !isNaN(parsedChIdx) ? parsedChIdx : state.activeChapterIndex;
        const chapter = state.activeBook.chapters[chapterIdx] || state.activeBook.chapters[state.activeChapterIndex];
        return {
            isArabic: /[\u0600-\u06FF]/.test(text),
            bookId: state.activeBook.meta.id,
            bookTitle: state.activeBook.meta.title,
            blockId: blockId,
            blockEl: blockEl || el,
            chapterIndex: chapterIdx,
            page: blockMeta ? blockMeta.page : detectCurrentVisiblePage(),
            sectionTitle: chapter ? chapter.title : (blockMeta ? blockMeta.sectionTitle : ''),
            clickedWord: text,
            matchedText: text,
            highlightStart: 0,
            highlightEnd: text.length,
            entries: [],
            relatedCompounds: [],
            activeEntryIndex: 0
        };
    }

    async function handleSelectionAction(action) {
        const sel = state.activeSelection || buildSelectionFallbackFromDom();
        if (!sel) return;

        if (action === 'ara') {
            const q = sel.matchedText || sel.clickedWord;
            const wasArabic = !!sel.isArabic;
            closeLugatPopup();
            openSearchOverlay();
            if (wasArabic && els.arabicSearchInput) {
                switchSearchTab('arabic');
                els.arabicSearchInput.value = q;
                executeArabicSearch();
            } else {
                switchSearchTab('turkish');
                els.searchQueryInput.value = q;
                executeTurkishSearch();
            }
            return;
        }

        if (action === 'vurgu') {
            if (state.hlPopoverOpen) {
                closeHighlightColorPopover();
                return;
            }
            let spec = state.pendingHighlightSpec;
            let rects = state.pendingHighlightRects;
            let curColor = state.pendingHighlightColor || '';
            if (!spec && sel) {
                const nativeSel = window.getSelection();
                if (nativeSel && nativeSel.rangeCount > 0 && nativeSel.toString().trim()) {
                    spec = buildHighlightTargetFromNativeSelection(nativeSel);
                    rects = Array.from(nativeSel.getRangeAt(0).getClientRects()).filter(function (r) {
                        return r.width > 0 && r.height > 0;
                    });
                } else if (sel.blockId) {
                    spec = {
                        segments: [{
                            blockId: sel.blockId,
                            page: sel.page || '',
                            isArabic: !!sel.isArabic,
                            arabicSegIndex: sel.isArabic && sel.blockEl ? getArabicAtomIndexInBlock(document.querySelector('[data-block-id="' + sel.blockId + '"]'), sel.blockEl) : -1,
                            start: sel.highlightStart || 0,
                            end: sel.highlightEnd || 0
                        }]
                    };
                    rects = collectRectsFromElements(Array.from(els.readerContent.querySelectorAll('.rn-lugat-hl, .rn-arabic-hl-active')));
                }
            }
            if (spec) {
                openHighlightColorPopover(spec, rects, curColor);
            }
            return;
        }

        if (action === 'isaret') {
            openBookmarkSaveModal(sel);
            return;
        }

        if (action === 'not') {
            openNoteModalForSelection(sel);
            return;
        }

        if (action === 'gecis') {
            openGecisModal(sel);
            return;
        }

        if (action === 'lugat') {
            const nativeSel = window.getSelection();
            const rawFromDom = (nativeSel && nativeSel.toString().trim())
                ? extractCleanSelectionText(nativeSel)
                : '';
            const rawQuery = rawFromDom || sel.matchedText || sel.clickedWord || '';
            const cleanQuery = String(rawQuery)
                .replace(/\s+/g, ' ')
                .trim()
                .replace(/^[\s.,:;!?…"“”'’‘ʼ`«»()\[\]{}<>\-–—/\\۞✽*]+/, '')
                .replace(/[\s.,:;!?…"“”'’‘ʼ`«»()\[\]{}<>\-–—/\\۞✽*]+$/, '')
                .trim();
            if (!cleanQuery) {
                showToast('Lügatta bulunamadı');
                return;
            }
            if (global.RisaleReaderUi && typeof global.RisaleReaderUi.openLugatSearchModal === 'function') {
                global.RisaleReaderUi.openLugatSearchModal(cleanQuery);
            }
            return;
        }

        if (action === 'kopyala') {
            const textToCopy = (sel.matchedText || sel.clickedWord || '').trim();
            if (!textToCopy) return;
            const formatted = appendCitationToText(textToCopy, sel.page);
            copyTextToClipboard(formatted);
            const citation = buildCopyCitation(sel.page);
            showToast(citation ? 'Kopyalandı ' + citation : 'Metin kopyalandı');
            return;
        }

        if (action === 'paylas' || action === 'yenipaylas') {
            openShareModal(sel);
        }
    }

    /* ==================== OTOMATİK KAYNAKÇA & KOPYALAMA ==================== */
    function shortenFihristHeading(rawTitle) {
        const clean = (rawTitle || '').replace(/\s+/g, ' ').trim();
        if (clean.length <= 20) return clean;
        return clean.slice(0, 19).trimEnd() + '…';
    }

    function resolveCurrentPageForNode(node) {
        let el = node && node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
        if (el && el.closest) {
            const blockEl = el.closest('[data-block-id]');
            if (blockEl) {
                const meta = findBlockMetaById(blockEl.dataset.blockId);
                if (meta && meta.page) return meta.page;
            }
            const pageMarker = el.closest('.rn-page-marker[data-page]');
            if (pageMarker && pageMarker.dataset.page) return pageMarker.dataset.page;
            let walkerEl = blockEl || el;
            while (walkerEl && walkerEl.parentElement === els.readerContent) {
                if (walkerEl.dataset && walkerEl.dataset.page) return walkerEl.dataset.page;
                if (walkerEl.dataset && walkerEl.dataset.blockId) {
                    const m = findBlockMetaById(walkerEl.dataset.blockId);
                    if (m && m.page) return m.page;
                }
                walkerEl = walkerEl.previousElementSibling;
            }
        }
        if (state.activeBook) {
            const chapter = state.activeBook.chapters[state.activeChapterIndex];
            if (chapter) {
                for (let i = 0; i < chapter.blocks.length; i++) {
                    if (chapter.blocks[i].page) return chapter.blocks[i].page;
                }
            }
        }
        return '';
    }

    function buildCopyCitation(pageOverride) {
        if (!state.activeBook) return '';
        const bookTitle = state.activeBook.meta.title;
        const chapter = state.activeBook.chapters[state.activeChapterIndex];
        let fihristFirstTitle = chapter ? chapter.title : bookTitle;
        if (chapter && typeof chapter.startFihristIndex === 'number') {
            const fNode = state.activeBook.fihrist.flat[chapter.startFihristIndex];
            if (fNode && fNode.title) fihristFirstTitle = fNode.title;
        }
        const shortHeading = shortenFihristHeading(fihristFirstTitle);
        const pageNo = (pageOverride || resolveCurrentPageForNode(null) || '').trim();

        const parts = [bookTitle];
        if (shortHeading) parts.push(shortHeading);
        if (pageNo) parts.push(pageNo);
        return '(' + parts.join(', ') + ')';
    }

    function appendCitationToText(text, pageOverride) {
        const clean = (text || '').trim();
        if (!clean) return '';
        const citation = buildCopyCitation(pageOverride);
        if (!citation || clean.endsWith(citation)) return clean;
        return clean + ' ' + citation;
    }

    function copyTextToClipboard(text) {
        if (!text) return;
        if (global.AndroidBridge && typeof global.AndroidBridge.copyToClipboard === 'function') {
            global.AndroidBridge.copyToClipboard(text);
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(function () {});
            return;
        }
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
    }

    const PAGE_MARKER_SELECTOR = '.rn-page-marker, .rn-divider, .rn-hadis-sep, .page-divider, .page-marker, .page-number, [data-page-label]';

    function stripStrayPageLabelText(text) {
        return String(text || '')
            .replace(/\r/g, '')
            .replace(/[ \t]*\n[ \t]*(?:Sayfa\s+\d+(?:\/\d+)?|#\d+(?:\/\d+)?|\(\d+\/\d+\))[ \t]*\n[ \t]*/gi, ' ')
            .replace(/^(?:Sayfa\s+\d+(?:\/\d+)?|#\d+(?:\/\d+)?)(?:\s+|$)/i, '')
            .replace(/(?:^|\s+)(?:Sayfa\s+\d+(?:\/\d+)?|#\d+(?:\/\d+)?)$/i, '')
            .replace(/[ \t]{2,}/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    /**
     * Seçili DOM aralığını klonlar, araya giren sayfa bilgisi/ayırıcı etiketlerini
     * (.rn-page-marker vb.) temizler ve sayfa geçişiyle bölünmüş paragrafı tek boşlukla
     * kesintisiz birleştirir.
     */
    function extractCleanSelectionText(selection) {
        if (!selection || selection.isCollapsed || selection.rangeCount === 0) return '';

        const range = selection.getRangeAt(0);
        const startEl = range.startContainer.nodeType === Node.ELEMENT_NODE
            ? range.startContainer
            : range.startContainer.parentElement;
        const endEl = range.endContainer.nodeType === Node.ELEMENT_NODE
            ? range.endContainer
            : range.endContainer.parentElement;

        const startMarker = startEl ? startEl.closest(PAGE_MARKER_SELECTOR) : null;
        const endMarker = endEl ? endEl.closest(PAGE_MARKER_SELECTOR) : null;
        if (startMarker && startMarker === endMarker) {
            return '';
        }

        const fragment = range.cloneContents();
        const container = document.createElement('div');
        container.appendChild(fragment);

        // Klon içindeki sayfa bilgisi / ayırıcı elemanlarını temizle ve sayfa geçişi olarak işaretle
        const markers = container.querySelectorAll(PAGE_MARKER_SELECTOR);
        const hadPageMarker = markers.length > 0;
        markers.forEach(function (marker) {
            const sentinel = document.createElement('span');
            sentinel.setAttribute('data-rn-page-gap', '1');
            if (marker.parentNode) {
                marker.parentNode.replaceChild(sentinel, marker);
            }
        });

        const parts = [];
        let inlineBuf = '';
        let pendingJoin = '';

        function flushInlineBuf() {
            const clean = inlineBuf.replace(/[ \t\r\n]+/g, ' ').trim();
            inlineBuf = '';
            if (!clean) return;
            if (parts.length > 0) {
                parts.push(pendingJoin || ' ');
            }
            parts.push(clean);
            pendingJoin = '';
        }

        function pushBlockText(rawBlockText) {
            flushInlineBuf();
            const clean = String(rawBlockText || '').replace(/[ \t\r\n]+/g, ' ').trim();
            if (!clean) return;
            if (parts.length > 0) {
                parts.push(pendingJoin === ' ' ? ' ' : '\n');
            }
            parts.push(clean);
            pendingJoin = '';
        }

        function walkNode(node) {
            if (!node) return;
            if (node.nodeType === Node.TEXT_NODE) {
                inlineBuf += node.nodeValue || '';
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;

            if (node.hasAttribute('data-rn-page-gap')) {
                flushInlineBuf();
                pendingJoin = ' ';
                return;
            }

            const tag = node.tagName;
            if (tag === 'SECTION' || node.classList.contains('rn-chapter-section')) {
                flushInlineBuf();
                for (let c = node.firstChild; c; c = c.nextSibling) {
                    walkNode(c);
                }
                flushInlineBuf();
                return;
            }

            const isBlock = tag === 'P' || tag === 'DIV' || tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'LI' || tag === 'BLOCKQUOTE';
            if (isBlock) {
                // Blok içinde sayfa ayırıcı sentinel yoksa doğrudan tam metnini al (satır içi span/noktalama korunur)
                if (!node.querySelector('[data-rn-page-gap]')) {
                    pushBlockText(node.textContent || '');
                } else {
                    flushInlineBuf();
                    for (let c = node.firstChild; c; c = c.nextSibling) {
                        walkNode(c);
                    }
                    flushInlineBuf();
                }
                return;
            }

            for (let c = node.firstChild; c; c = c.nextSibling) {
                walkNode(c);
            }
        }

        for (let child = container.firstChild; child; child = child.nextSibling) {
            walkNode(child);
        }
        flushInlineBuf();

        let result = parts.join('').replace(/[ \t]{2,}/g, ' ').trim();
        if (!result && !hadPageMarker) {
            result = selection.toString();
        }
        return stripStrayPageLabelText(result);
    }

    function handleDocumentCopy(ev) {
        if (state.view !== 'reader' || !state.activeBook || state.searchOpen || state.noteModalOpen) return;
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) return;

        const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
        const containerNode = range ? range.startContainer : selection.anchorNode;
        if (!containerNode || !els.readerContent.contains(containerNode)) return;

        const cleanCopied = extractCleanSelectionText(selection);
        if (!cleanCopied) return;

        const pageNo = resolveCurrentPageForNode(containerNode);
        const finalText = appendCitationToText(cleanCopied, pageNo);

        if (ev.clipboardData) {
            ev.preventDefault();
            ev.clipboardData.setData('text/plain', finalText);
            const citation = buildCopyCitation(pageNo);
            showToast(citation ? 'Kaynakça ile kopyalandı ' + citation : 'Metin kopyalandı');
        }
    }

    /* ==================== YAN MENÜ & AYARLAR ==================== */
    function openNavDrawer() {
        closeLugatPopup();
        closeSettingsSheet();
        renderNavFoldersList();
        updateNavNotesHlBadge();
        state.navOpen = true;
        syncHomeZoomAvailability();
        els.navDrawer.classList.remove('hidden');
        els.navDrawerBackdrop.classList.remove('hidden');
    }

    function closeNavDrawer() {
        state.navOpen = false;
        els.navDrawer.classList.add('hidden');
        els.navDrawerBackdrop.classList.add('hidden');
        syncHomeZoomAvailability();
    }

    function openSettingsSheet() {
        closeLugatPopup();
        hideReaderSwipeHint();
        if (global.RisaleGestures) global.RisaleGestures.setAppBarHidden(false);
        if (global.RisaleSettings && typeof global.RisaleSettings.resetNavigation === 'function') {
            global.RisaleSettings.resetNavigation();
        }
        state.settingsOpen = true;
        syncHomeZoomAvailability();
        els.settingsSheet.classList.remove('hidden');
        els.settingsSheetBackdrop.classList.remove('hidden');
    }

    function closeSettingsSheet() {
        state.settingsOpen = false;
        els.settingsSheet.classList.add('hidden');
        els.settingsSheetBackdrop.classList.add('hidden');
        if (global.RisaleSettings && typeof global.RisaleSettings.resetNavigation === 'function') {
            global.RisaleSettings.resetNavigation();
        }
        syncHomeZoomAvailability();
    }

    /* ==================== GELİŞMİŞ ARAMA (3 SEKMELİ) ==================== */
    function loadCountSpacesPref() {
        try {
            return localStorage.getItem(SEARCH_COUNT_SPACES_KEY) === '1';
        } catch (e) {
            return false;
        }
    }

    function saveAndSyncCountSpacesPref(enabled) {
        const val = !!enabled;
        try {
            localStorage.setItem(SEARCH_COUNT_SPACES_KEY, val ? '1' : '0');
        } catch (e) {}
        if (els.chkCountSpaces) els.chkCountSpaces.checked = val;
        if (els.chkArabicCountSpaces) els.chkArabicCountSpaces.checked = val;
        if (els.chkOttomanCountSpaces) els.chkOttomanCountSpaces.checked = val;
    }

    function cancelRunningSearches(tabName) {
        if (tabName) {
            if (state.activeSearchTokens[tabName]) {
                state.activeSearchTokens[tabName].canceled = true;
                state.activeSearchTokens[tabName] = null;
            }
            return;
        }
        ['turkish', 'arabic', 'ottoman'].forEach(function (t) {
            if (state.activeSearchTokens[t]) {
                state.activeSearchTokens[t].canceled = true;
                state.activeSearchTokens[t] = null;
            }
        });
    }

    function configureSearchScopeControls(activeRadio, activeLabel, activeText, allRadio, bookMeta, allowActive) {
        if (!activeRadio || !allRadio) return;
        if (allowActive && bookMeta) {
            activeRadio.disabled = false;
            if (activeLabel) activeLabel.classList.remove('disabled');
            if (activeText) activeText.textContent = 'Açık Kitapta Ara (' + bookMeta.title + ')';
            activeRadio.checked = true;
        } else {
            activeRadio.disabled = true;
            if (activeLabel) activeLabel.classList.add('disabled');
            if (activeText) activeText.textContent = 'Açık Kitapta Ara';
            allRadio.checked = true;
        }
    }

    function openSearchOverlay() {
        closeNavDrawer();
        closeSettingsSheet();
        closeLugatPopup();
        state.searchOpen = true;
        els.searchOverlay.classList.remove('hidden');

        const inReader = state.view === 'reader' && !!state.activeBookId;
        const meta = inReader ? getBookById(state.activeBookId) : null;

        configureSearchScopeControls(els.scopeActiveRadio, els.scopeActiveLabel, els.scopeActiveText, els.scopeAllRadio, meta, inReader);
        configureSearchScopeControls(els.arabicScopeActiveRadio, els.arabicScopeActiveLabel, els.arabicScopeActiveText, els.arabicScopeAllRadio, meta, inReader);
        configureSearchScopeControls(els.ottomanScopeActiveRadio, els.ottomanScopeActiveLabel, els.ottomanScopeActiveText, els.ottomanScopeAllRadio, meta, inReader && !!(meta && (meta.osmanlica || meta.ottomanBook)));

        if (meta && meta.rtlBook && typeof switchSearchTab === 'function') {
            switchSearchTab('arabic');
        }

        setTimeout(focusActiveSearchInput, 60);
    }

    const SEARCH_VK_LAYOUTS = {
        arabic: {
            title: 'Arapça Klavye (Elif-Ba)',
            mainRows: [
                ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ'],
                ['د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص'],
                ['ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق'],
                ['ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي']
            ],
            specialRow: ['ء', 'ئ', 'ؤ', 'أ', 'إ', 'آ', 'ة', 'ى', 'لا']
        },
        ottoman: {
            title: 'Osmanlıca Klavye (Elif-Ba)',
            mainRows: [
                ['ا', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح'],
                ['خ', 'د', 'ذ', 'ر', 'ز', 'ژ', 'س', 'ش'],
                ['ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق'],
                ['ك', 'گ', 'ل', 'م', 'ن', 'و', 'ه', 'ى']
            ],
            specialRow: ['ء', 'ؤ', 'ئ', 'آ', 'أ', 'ة', 'لا']
        }
    };

    function getSearchInputForLayout(layout) {
        if (layout === 'arabic') return els.arabicSearchInput || null;
        if (layout === 'ottoman') return els.ottomanSearchInput || null;
        return null;
    }

    function syncVkCaretFromInput(layout) {
        const inp = getSearchInputForLayout(layout);
        if (!inp) return;
        const len = (inp.value || '').length;
        const s = typeof inp.selectionStart === 'number' ? inp.selectionStart : len;
        const e = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : s;
        state.searchVkCaret[layout] = {
            start: Math.max(0, Math.min(len, s)),
            end: Math.max(0, Math.min(len, e))
        };
    }

    function updateVkToggleButtons() {
        const arActive = state.searchVkOpen && state.searchVkLayout === 'arabic';
        const osActive = state.searchVkOpen && state.searchVkLayout === 'ottoman';
        if (els.btnToggleArabicKb) {
            els.btnToggleArabicKb.classList.toggle('active', arActive);
            els.btnToggleArabicKb.setAttribute('aria-pressed', arActive ? 'true' : 'false');
        }
        if (els.btnToggleOttomanKb) {
            els.btnToggleOttomanKb.classList.toggle('active', osActive);
            els.btnToggleOttomanKb.setAttribute('aria-pressed', osActive ? 'true' : 'false');
        }
    }

    function renderSearchVirtualKeyboard(layout) {
        const cfg = SEARCH_VK_LAYOUTS[layout];
        if (!cfg || !els.searchVkRows) return;
        if (els.searchVkTitle) els.searchVkTitle.textContent = cfg.title;

        const esc = global.RisaleParser.escapeHtml;
        let html = '';

        for (let r = 0; r < cfg.mainRows.length; r++) {
            const row = cfg.mainRows[r];
            html += '<div class="search-vk-row" dir="rtl">';
            for (let c = 0; c < row.length; c++) {
                const ch = row[c];
                html += '<button class="search-vk-key" type="button" data-vk-char="' + esc(ch) + '">' + esc(ch) + '</button>';
            }
            html += '</div>';
        }

        html += '<div class="search-vk-row" dir="rtl">';
        for (let s = 0; s < cfg.specialRow.length; s++) {
            const ch = cfg.specialRow[s];
            html += '<button class="search-vk-key search-vk-key-special" type="button" data-vk-char="' + esc(ch) + '">' + esc(ch) + '</button>';
        }
        html += '</div>';

        html += '<div class="search-vk-action-row">' +
            '<button class="search-vk-action-btn search-vk-btn-search" type="button" data-vk-action="search">Ara</button>' +
            '<button class="search-vk-action-btn search-vk-btn-space" type="button" data-vk-action="space">Boşluk</button>' +
            '<button class="search-vk-action-btn search-vk-btn-backspace" type="button" data-vk-action="backspace" aria-label="Sil">⌫ Sil</button>' +
            '</div>';

        els.searchVkRows.innerHTML = html;
    }

    function openSearchVirtualKeyboard(layout) {
        if (!SEARCH_VK_LAYOUTS[layout] || !els.searchVirtualKeyboard) return;
        renderSearchVirtualKeyboard(layout);
        state.searchVkOpen = true;
        state.searchVkLayout = layout;

        if (els.arabicSearchInput) {
            els.arabicSearchInput.setAttribute('inputmode', layout === 'arabic' ? 'none' : 'text');
        }
        if (els.ottomanSearchInput) {
            els.ottomanSearchInput.setAttribute('inputmode', layout === 'ottoman' ? 'none' : 'text');
        }

        const activeInp = getSearchInputForLayout(layout);
        if (activeInp) {
            syncVkCaretFromInput(layout);
            // Sistem klavyesinin açılıp sanal klavyeyle çakışmasını önle
            try { activeInp.blur(); } catch (e) {}
        }

        els.searchVirtualKeyboard.classList.remove('hidden');
        updateVkToggleButtons();
    }

    function closeSearchVirtualKeyboard() {
        const wasOpen = state.searchVkOpen;
        state.searchVkOpen = false;
        state.searchVkLayout = null;
        if (els.arabicSearchInput) els.arabicSearchInput.setAttribute('inputmode', 'text');
        if (els.ottomanSearchInput) els.ottomanSearchInput.setAttribute('inputmode', 'text');
        if (els.searchVirtualKeyboard) els.searchVirtualKeyboard.classList.add('hidden');
        if (wasOpen) updateVkToggleButtons();
        else updateVkToggleButtons();
    }

    function toggleSearchVirtualKeyboard(layout) {
        if (state.searchVkOpen && state.searchVkLayout === layout) {
            closeSearchVirtualKeyboard();
        } else {
            openSearchVirtualKeyboard(layout);
        }
    }

    function insertTextAtVkCursor(text) {
        const layout = state.searchVkLayout;
        const inp = getSearchInputForLayout(layout);
        if (!inp || !text) return;

        const val = inp.value || '';
        const saved = state.searchVkCaret[layout];
        let start = (saved && typeof saved.start === 'number') ? saved.start : val.length;
        let end = (saved && typeof saved.end === 'number') ? saved.end : start;
        start = Math.max(0, Math.min(val.length, start));
        end = Math.max(start, Math.min(val.length, end));

        inp.value = val.slice(0, start) + text + val.slice(end);
        const nextPos = start + text.length;
        state.searchVkCaret[layout] = { start: nextPos, end: nextPos };

        try {
            inp.setSelectionRange(nextPos, nextPos);
        } catch (e) {}
    }

    function backspaceAtVkCursor() {
        const layout = state.searchVkLayout;
        const inp = getSearchInputForLayout(layout);
        if (!inp) return;

        const val = inp.value || '';
        if (!val) return;
        const saved = state.searchVkCaret[layout];
        let start = (saved && typeof saved.start === 'number') ? saved.start : val.length;
        let end = (saved && typeof saved.end === 'number') ? saved.end : start;
        start = Math.max(0, Math.min(val.length, start));
        end = Math.max(start, Math.min(val.length, end));

        let nextPos = start;
        if (end > start) {
            inp.value = val.slice(0, start) + val.slice(end);
            nextPos = start;
        } else if (start > 0) {
            inp.value = val.slice(0, start - 1) + val.slice(start);
            nextPos = start - 1;
        }
        state.searchVkCaret[layout] = { start: nextPos, end: nextPos };

        try {
            inp.setSelectionRange(nextPos, nextPos);
        } catch (e) {}
    }

    function focusActiveSearchInput() {
        if (state.searchVkOpen) return;
        if (state.searchTab === 'turkish' && els.searchQueryInput) els.searchQueryInput.focus();
        else if (state.searchTab === 'arabic' && els.arabicSearchInput) els.arabicSearchInput.focus();
        else if (state.searchTab === 'ottoman' && els.ottomanSearchInput) els.ottomanSearchInput.focus();
    }

    function closeSearchOverlay() {
        cancelRunningSearches();
        closeSearchShelfModal();
        closeSearchVirtualKeyboard();
        state.searchOpen = false;
        els.searchOverlay.classList.add('hidden');
    }

    const SEARCH_SHELF_STORAGE_KEYS = {
        turkish: 'lastSearchShelves_kulli',
        arabic: 'lastSearchShelves_ar',
        ottoman: 'lastSearchShelves_os'
    };

    const SEARCH_SHELF_MODE_LABELS = {
        turkish: 'Küllî Arama',
        arabic: 'Arapça Ara',
        ottoman: 'Osmanlıca Ara'
    };

    function loadSavedSearchShelves(mode, availableShelves) {
        const allIds = availableShelves.map(function (s) { return s.id; });
        const key = SEARCH_SHELF_STORAGE_KEYS[mode];
        if (!key) return allIds;
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return allIds;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return allIds;
            const validSet = new Set(allIds);
            const filtered = parsed.filter(function (id) { return validSet.has(id); });
            return filtered.length > 0 ? filtered : allIds;
        } catch (e) {
            return allIds;
        }
    }

    function saveSearchShelves(mode, shelfIds) {
        const key = SEARCH_SHELF_STORAGE_KEYS[mode];
        if (!key) return;
        try {
            localStorage.setItem(key, JSON.stringify(shelfIds));
        } catch (e) {
            // depolama kapalıysa yoksay
        }
    }

    function getCheckedShelfIdsFromModal() {
        if (!els.searchShelfList) return [];
        const boxes = els.searchShelfList.querySelectorAll('input.search-shelf-checkbox:checked');
        const ids = [];
        for (let i = 0; i < boxes.length; i++) {
            if (boxes[i].value) ids.push(boxes[i].value);
        }
        return ids;
    }

    function updateSearchShelfSummary() {
        if (!els.searchShelfList || !els.searchShelfSummary) return;
        const selectedIds = getCheckedShelfIdsFromModal();
        const selectedShelvesCount = selectedIds.length;
        if (selectedShelvesCount === 0) {
            els.searchShelfSummary.textContent = 'Raf seçilmedi';
        } else {
            const mode = state.searchShelfPendingMode || 'turkish';
            let selectedBooksCount = 0;
            if (global.RisaleSearch && typeof global.RisaleSearch.getTargetBookCount === 'function') {
                selectedBooksCount = global.RisaleSearch.getTargetBookCount(mode, 'all', null, selectedIds);
            } else {
                const boxes = els.searchShelfList.querySelectorAll('input.search-shelf-checkbox:checked');
                for (let i = 0; i < boxes.length; i++) {
                    selectedBooksCount += Number(boxes[i].dataset.bookCount) || 0;
                }
            }
            els.searchShelfSummary.textContent = selectedShelvesCount + ' raf • ' + selectedBooksCount + ' kitap';
            if (els.searchShelfWarning) els.searchShelfWarning.classList.add('hidden');
        }
    }

    function openSearchShelfModal(mode) {
        if (!global.RisaleSearch || typeof global.RisaleSearch.getAvailableShelves !== 'function') {
            if (mode === 'turkish') executeTurkishSearch();
            else if (mode === 'arabic') executeArabicSearch();
            else if (mode === 'ottoman') executeOttomanSearch();
            return;
        }

        const shelves = global.RisaleSearch.getAvailableShelves(mode);
        if (!shelves || shelves.length === 0) {
            if (mode === 'turkish') executeTurkishSearch();
            else if (mode === 'arabic') executeArabicSearch();
            else if (mode === 'ottoman') executeOttomanSearch();
            return;
        }

        const savedIds = new Set(loadSavedSearchShelves(mode, shelves));
        state.searchShelfPendingMode = mode;
        state.searchShelfModalOpen = true;
        syncHomeZoomAvailability();

        if (els.searchShelfModeBadge) {
            els.searchShelfModeBadge.textContent = SEARCH_SHELF_MODE_LABELS[mode] || 'Küllî Arama';
        }
        if (els.searchShelfWarning) {
            els.searchShelfWarning.classList.add('hidden');
        }

        if (els.searchShelfList) {
            const esc = global.RisaleParser.escapeHtml;
            let html = '';
            for (let i = 0; i < shelves.length; i++) {
                const s = shelves[i];
                const checkedAttr = savedIds.has(s.id) ? ' checked' : '';
                html += '<label class="search-shelf-item">' +
                    '<span class="search-shelf-item-left">' +
                    '<input class="search-shelf-checkbox" type="checkbox" value="' + esc(s.id) + '" data-book-count="' + s.bookCount + '"' + checkedAttr + ' />' +
                    '<span class="search-shelf-item-name">' + esc(s.title) + '</span>' +
                    '</span>' +
                    '<span class="search-shelf-item-count">' + s.bookCount + ' kitap</span>' +
                    '</label>';
            }
            els.searchShelfList.innerHTML = html;
        }

        updateSearchShelfSummary();

        if (els.searchShelfBackdrop) els.searchShelfBackdrop.classList.remove('hidden');
        if (els.searchShelfModal) els.searchShelfModal.classList.remove('hidden');
    }

    function closeSearchShelfModal() {
        if (!state.searchShelfModalOpen) return;
        state.searchShelfModalOpen = false;
        state.searchShelfPendingMode = null;
        if (els.searchShelfBackdrop) els.searchShelfBackdrop.classList.add('hidden');
        if (els.searchShelfModal) els.searchShelfModal.classList.add('hidden');
        if (els.searchShelfWarning) els.searchShelfWarning.classList.add('hidden');
        syncHomeZoomAvailability();
    }

    function confirmSearchShelfModal() {
        const mode = state.searchShelfPendingMode;
        if (!mode) {
            closeSearchShelfModal();
            return;
        }
        const selectedIds = getCheckedShelfIdsFromModal();
        if (selectedIds.length === 0) {
            if (els.searchShelfWarning) {
                els.searchShelfWarning.textContent = 'Lütfen en az bir raf seçin.';
                els.searchShelfWarning.classList.remove('hidden');
            }
            return;
        }
        saveSearchShelves(mode, selectedIds);
        state.lastConfirmedSearchShelves[mode] = selectedIds.slice();
        closeSearchShelfModal();

        if (mode === 'turkish') {
            executeTurkishSearch(selectedIds);
        } else if (mode === 'arabic') {
            executeArabicSearch(selectedIds);
        } else if (mode === 'ottoman') {
            executeOttomanSearch(selectedIds);
        }
    }

    function triggerSearchWithShelfPrompt(mode) {
        if (mode === 'turkish') {
            const rawQuery = els.searchQueryInput ? els.searchQueryInput.value : '';
            if (rawQuery.trim().length < 2) {
                if (els.searchStatus) els.searchStatus.textContent = 'Arama yapmak için en az 2 karakter girin.';
                return;
            }
            const scope = els.scopeActiveRadio && els.scopeActiveRadio.checked && !els.scopeActiveRadio.disabled ? 'active' : 'all';
            if (scope === 'all') {
                if (els.searchQueryInput) els.searchQueryInput.blur();
                openSearchShelfModal('turkish');
            } else {
                executeTurkishSearch();
            }
            return;
        }

        if (mode === 'arabic') {
            const rawQuery = els.arabicSearchInput ? els.arabicSearchInput.value : '';
            if (rawQuery.trim().length < 2) {
                if (els.arabicSearchStatus) els.arabicSearchStatus.textContent = 'Arapça arama için en az 2 harf girin.';
                return;
            }
            const scope = els.arabicScopeActiveRadio && els.arabicScopeActiveRadio.checked && !els.arabicScopeActiveRadio.disabled ? 'active' : 'all';
            if (scope === 'all') {
                if (els.arabicSearchInput) els.arabicSearchInput.blur();
                openSearchShelfModal('arabic');
            } else {
                executeArabicSearch();
            }
            return;
        }

        if (mode === 'ottoman') {
            const rawQuery = els.ottomanSearchInput ? els.ottomanSearchInput.value : '';
            if (rawQuery.trim().length < 2) {
                if (els.ottomanSearchStatus) els.ottomanSearchStatus.textContent = 'Osmanlıca arama için en az 2 harf girin.';
                return;
            }
            const scope = els.ottomanScopeActiveRadio && els.ottomanScopeActiveRadio.checked && !els.ottomanScopeActiveRadio.disabled ? 'active' : 'all';
            if (scope === 'all') {
                if (els.ottomanSearchInput) els.ottomanSearchInput.blur();
                openSearchShelfModal('ottoman');
            } else {
                executeOttomanSearch();
            }
        }
    }

    function switchSearchTab(tabName) {
        state.searchTab = tabName;
        document.querySelectorAll('#searchOverlay .search-tab').forEach(function (tab) {
            const active = tab.dataset.searchTab === tabName;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        els.searchTabTurkish.classList.toggle('hidden', tabName !== 'turkish');
        els.searchTabArabic.classList.toggle('hidden', tabName !== 'arabic');
        els.searchTabOttoman.classList.toggle('hidden', tabName !== 'ottoman');

        if (tabName === 'turkish') {
            closeSearchVirtualKeyboard();
        } else if (state.searchVkOpen) {
            openSearchVirtualKeyboard(tabName);
            return;
        }
        setTimeout(focusActiveSearchInput, 40);
    }

    function renderSearchProgressUi(statusEl, resultsEl, progressInfo) {
        const cur = progressInfo.current || 1;
        const tot = Math.max(1, progressInfo.total || 1);
        const pct = Math.min(100, Math.round((cur / tot) * 100));
        const label = 'Taranıyor: ' + cur + '/' + tot + (progressInfo.bookTitle ? ' (' + progressInfo.bookTitle + ')' : '') + '...';
        if (statusEl) {
            statusEl.textContent = label + (progressInfo.hitsSoFar > 0 ? ' • ' + progressInfo.hitsSoFar + ' sonuç' : '');
        }
        if (resultsEl) {
            const fill = resultsEl.querySelector('.search-progress-bar-fill');
            const textEl = resultsEl.querySelector('.search-progress-label');
            if (!fill || !textEl) {
                resultsEl.innerHTML =
                    '<div class="search-progress-wrap">' +
                    '<div class="spinner"></div>' +
                    '<div class="search-progress-label">' + global.RisaleParser.escapeHtml(label) + '</div>' +
                    '<div class="search-progress-bar-track"><div class="search-progress-bar-fill" style="width:' + pct + '%"></div></div>' +
                    '</div>';
            } else {
                textEl.textContent = label;
                fill.style.width = pct + '%';
            }
        }
    }

    async function executeTurkishSearch(selectedShelves) {
        const rawQuery = els.searchQueryInput ? els.searchQueryInput.value : '';
        const trimmedQuery = rawQuery.trim();
        if (trimmedQuery.length < 2) {
            els.searchStatus.textContent = 'Arama yapmak için en az 2 karakter girin.';
            return;
        }

        const countSpaces = !!(els.chkCountSpaces && els.chkCountSpaces.checked);
        const query = countSpaces ? rawQuery : trimmedQuery;

        cancelRunningSearches('turkish');
        const token = { canceled: false };
        state.activeSearchTokens.turkish = token;

        const scope = els.scopeActiveRadio.checked && !els.scopeActiveRadio.disabled ? 'active' : 'all';
        const effectiveShelves = scope === 'all'
            ? (Array.isArray(selectedShelves) && selectedShelves.length > 0
                ? selectedShelves
                : state.lastConfirmedSearchShelves.turkish)
            : null;
        const options = {
            scope: scope,
            activeBookId: state.activeBookId,
            selectedShelves: effectiveShelves,
            ignoreCircumflex: els.chkIgnoreCircumflex.checked,
            ignoreApostrophe: els.chkIgnoreApostrophe.checked,
            wholeWord: els.chkWholeWord.checked,
            countSpaces: countSpaces,
            cancelToken: token,
            onProgress: function (info) {
                if (token.canceled) return;
                renderSearchProgressUi(els.searchStatus, els.searchResultsContainer, info);
            }
        };

        const totalPlanned = (global.RisaleSearch && typeof global.RisaleSearch.getTargetBookCount === 'function')
            ? global.RisaleSearch.getTargetBookCount('turkish', scope, state.activeBookId, effectiveShelves)
            : (scope === 'active' ? 1 : (global.BOOKS_CATALOG || []).length);
        renderSearchProgressUi(els.searchStatus, els.searchResultsContainer, { current: 1, total: Math.max(1, totalPlanned), bookTitle: '', hitsSoFar: 0 });

        try {
            const t0 = performance.now();
            const res = await global.RisaleSearch.searchTurkish(query, options);
            if (token.canceled || res.canceled) return;
            const elapsedMs = Math.round(performance.now() - t0);
            state.lastSearchResults = res;
            state.lastSearchResultsByTab.turkish = res;
            renderKitapListesiResults(res, query, elapsedMs, {
                tab: 'turkish',
                statusEl: els.searchStatus,
                resultsEl: els.searchResultsContainer,
                emptyHint: 'Filtreleri (Takkeli Harfleri İhmal Et / Kesme İşaretini İhmal Et / Tam Kelime / Boşluğu Say) değiştirip tekrar deneyebilirsiniz.'
            });
        } catch (err) {
            if (token.canceled) return;
            els.searchStatus.textContent = 'Arama sırasında hata oluştu.';
            els.searchResultsContainer.innerHTML = '<div class="search-empty-state"><div class="search-empty-desc">' +
                global.RisaleParser.escapeHtml(err.message || String(err)) + '</div></div>';
        } finally {
            if (state.activeSearchTokens.turkish === token) state.activeSearchTokens.turkish = null;
        }
    }

    async function executeArabicSearch(selectedShelves) {
        const rawQuery = els.arabicSearchInput ? els.arabicSearchInput.value : '';
        const trimmedQuery = rawQuery.trim();
        if (trimmedQuery.length < 2) {
            if (els.arabicSearchStatus) els.arabicSearchStatus.textContent = 'Arapça arama için en az 2 harf girin.';
            return;
        }

        const countSpaces = !!(els.chkArabicCountSpaces && els.chkArabicCountSpaces.checked);
        const query = countSpaces ? rawQuery : trimmedQuery;

        cancelRunningSearches('arabic');
        const token = { canceled: false };
        state.activeSearchTokens.arabic = token;

        const scope = els.arabicScopeActiveRadio && els.arabicScopeActiveRadio.checked && !els.arabicScopeActiveRadio.disabled ? 'active' : 'all';
        const effectiveShelves = scope === 'all'
            ? (Array.isArray(selectedShelves) && selectedShelves.length > 0
                ? selectedShelves
                : state.lastConfirmedSearchShelves.arabic)
            : null;
        const options = {
            scope: scope,
            activeBookId: state.activeBookId,
            selectedShelves: effectiveShelves,
            ignoreHarakat: els.chkArabicIgnoreHarakat ? els.chkArabicIgnoreHarakat.checked : true,
            wholeWord: els.chkArabicWholeWord ? els.chkArabicWholeWord.checked : false,
            countSpaces: countSpaces,
            cancelToken: token,
            onProgress: function (info) {
                if (token.canceled) return;
                renderSearchProgressUi(els.arabicSearchStatus, els.arabicSearchResults, info);
            }
        };

        const totalPlanned = (global.RisaleSearch && typeof global.RisaleSearch.getTargetBookCount === 'function')
            ? global.RisaleSearch.getTargetBookCount('arabic', scope, state.activeBookId, effectiveShelves)
            : (scope === 'active' ? 1 : (global.BOOKS_CATALOG || []).length);
        renderSearchProgressUi(els.arabicSearchStatus, els.arabicSearchResults, { current: 1, total: Math.max(1, totalPlanned), bookTitle: '', hitsSoFar: 0 });

        try {
            const t0 = performance.now();
            const res = await global.RisaleSearch.searchArabic(query, options);
            if (token.canceled || res.canceled) return;
            const elapsedMs = Math.round(performance.now() - t0);
            state.lastSearchResultsByTab.arabic = res;
            renderKitapListesiResults(res, query, elapsedMs, {
                tab: 'arabic',
                statusEl: els.arabicSearchStatus,
                resultsEl: els.arabicSearchResults,
                emptyHint: 'Arapça harflerle yazıp "Harekeleri İhmal Et" seçeneğini açık bırakarak tekrar deneyebilirsiniz.'
            });
        } catch (err) {
            if (token.canceled) return;
            if (els.arabicSearchStatus) els.arabicSearchStatus.textContent = 'Arapça arama sırasında hata oluştu.';
            if (els.arabicSearchResults) {
                els.arabicSearchResults.innerHTML = '<div class="search-empty-state"><div class="search-empty-desc">' +
                    global.RisaleParser.escapeHtml(err.message || String(err)) + '</div></div>';
            }
        } finally {
            if (state.activeSearchTokens.arabic === token) state.activeSearchTokens.arabic = null;
        }
    }

    async function executeOttomanSearch(selectedShelves) {
        const rawQuery = els.ottomanSearchInput ? els.ottomanSearchInput.value : '';
        const trimmedQuery = rawQuery.trim();
        if (trimmedQuery.length < 2) {
            if (els.ottomanSearchStatus) els.ottomanSearchStatus.textContent = 'Osmanlıca arama için en az 2 harf girin.';
            return;
        }

        const countSpaces = !!(els.chkOttomanCountSpaces && els.chkOttomanCountSpaces.checked);
        const query = countSpaces ? rawQuery : trimmedQuery;

        cancelRunningSearches('ottoman');
        const token = { canceled: false };
        state.activeSearchTokens.ottoman = token;

        const scope = els.ottomanScopeActiveRadio && els.ottomanScopeActiveRadio.checked && !els.ottomanScopeActiveRadio.disabled ? 'active' : 'all';
        const effectiveShelves = scope === 'all'
            ? (Array.isArray(selectedShelves) && selectedShelves.length > 0
                ? selectedShelves
                : state.lastConfirmedSearchShelves.ottoman)
            : null;
        const options = {
            scope: scope,
            activeBookId: state.activeBookId,
            selectedShelves: effectiveShelves,
            exactLetters: els.chkOttomanExactLetters ? els.chkOttomanExactLetters.checked : false,
            wholeWord: els.chkOttomanWholeWord ? els.chkOttomanWholeWord.checked : false,
            countSpaces: countSpaces,
            cancelToken: token,
            onProgress: function (info) {
                if (token.canceled) return;
                renderSearchProgressUi(els.ottomanSearchStatus, els.ottomanSearchResults, info);
            }
        };

        const totalPlanned = (global.RisaleSearch && typeof global.RisaleSearch.getTargetBookCount === 'function')
            ? global.RisaleSearch.getTargetBookCount('ottoman', scope, state.activeBookId, effectiveShelves)
            : (scope === 'active' ? 1 : (global.BOOKS_CATALOG || []).filter(function (b) { return !!b.osmanlica; }).length);
        renderSearchProgressUi(els.ottomanSearchStatus, els.ottomanSearchResults, { current: 1, total: Math.max(1, totalPlanned), bookTitle: '', hitsSoFar: 0 });

        try {
            const t0 = performance.now();
            const res = await global.RisaleSearch.searchOttoman(query, options);
            if (token.canceled || res.canceled) return;
            const elapsedMs = Math.round(performance.now() - t0);
            state.lastSearchResultsByTab.ottoman = res;

            let extraPrefix = '';
            if (res.resolvedTerms && res.resolvedTerms.length > 0) {
                extraPrefix = 'Osmanlıca: ' + res.resolvedTerms.slice(0, 4).join('، ') + ' • ';
            }
            const emptyHint = res.latinLookupMissed
                ? 'Yazdığınız Türkçe kelimenin osmIndx karşılığı bulunamadı. Doğrudan Osmanlıca harflerle veya kelimenin kök haliyle (örn: şükür, tevhid) arayabilirsiniz.'
                : 'Farklı bir Osmanlıca yazım veya "Tam Harf" filtresini kapatarak tekrar deneyebilirsiniz.';

            renderKitapListesiResults(res, query, elapsedMs, {
                tab: 'ottoman',
                statusEl: els.ottomanSearchStatus,
                resultsEl: els.ottomanSearchResults,
                statusPrefix: extraPrefix,
                emptyHint: emptyHint
            });
        } catch (err) {
            if (token.canceled) return;
            if (els.ottomanSearchStatus) els.ottomanSearchStatus.textContent = 'Osmanlıca arama sırasında hata oluştu.';
            if (els.ottomanSearchResults) {
                els.ottomanSearchResults.innerHTML = '<div class="search-empty-state"><div class="search-empty-desc">' +
                    global.RisaleParser.escapeHtml(err.message || String(err)) + '</div></div>';
            }
        } finally {
            if (state.activeSearchTokens.ottoman === token) state.activeSearchTokens.ottoman = null;
        }
    }

    function renderKitapListesiResults(res, query, elapsedMs, cfg) {
        const opts = cfg || {};
        const tabKey = opts.tab || 'turkish';
        const statusEl = opts.statusEl || els.searchStatus;
        const resultsEl = opts.resultsEl || els.searchResultsContainer;

        statusEl.textContent = 'Toplam sonuç (' + res.totalHits + ')';

        if (res.totalHits === 0) {
            resultsEl.innerHTML =
                '<div class="search-empty-state">' +
                '<div class="search-empty-icon">🔍</div>' +
                '<div class="search-empty-title">Sonuç Bulunamadı</div>' +
                '<div class="search-empty-desc">' + global.RisaleParser.escapeHtml(opts.emptyHint || '') + '</div>' +
                '</div>';
            return;
        }

        const INITIAL_PAGE_SIZE = 40;
        let html = '';
        let openedFirstNonEmpty = false;

        res.bookResults.forEach(function (group) {
            const autoOpen = res.bookResults.length === 1 || (!openedFirstNonEmpty && group.totalCount > 0);
            if (autoOpen && group.totalCount > 0) openedFirstNonEmpty = true;

            html += '<div class="result-book-group" data-result-group="' + group.bookId + '">' +
                '<button class="result-book-header" type="button" data-toggle-result-book="' + group.bookId + '">' +
                '<span class="result-book-header-left">' +
                '<span class="result-book-swatch theme-' + group.coverTheme + '"></span>' +
                '<span>' + global.RisaleParser.escapeHtml(group.bookTitle) + ' (' + group.totalCount + ')</span>' +
                '</span>' +
                '<span>' +
                '<span class="result-book-count">' + group.totalCount + '</span>' +
                '<span class="result-book-chevron">' + (autoOpen ? '▾' : '▸') + '</span>' +
                '</span>' +
                '</button>' +
                '<div class="result-book-matches' + (autoOpen ? '' : ' collapsed') + '" data-result-matches="' + group.bookId + '">';

            if (group.matches.length === 0) {
                html += '<div style="padding:12px 14px;font-size:13px;color:var(--text-secondary);">Bu eserde eşleşme bulunamadı.</div>';
            } else {
                const limit = Math.min(group.matches.length, INITIAL_PAGE_SIZE);
                html += renderMatchItemsHtml(group.matches, 0, limit, tabKey);
                if (group.matches.length > limit) {
                    html += '<button class="load-more-btn" type="button" data-load-more="' + group.bookId + '" data-search-tab-src="' + tabKey + '" data-offset="' + limit + '">' +
                        'Daha fazla göster (' + (group.matches.length - limit) + ' paragraf kaldı)' +
                        '</button>';
                }
            }

            html += '</div></div>';
        });

        resultsEl.innerHTML = html;
    }

    function renderMatchItemsHtml(matches, startIdx, endIdx, tabKey) {
        const src = tabKey || 'turkish';
        let html = '';
        for (let i = startIdx; i < endIdx; i++) {
            const m = matches[i];
            const snippetCls = m.isRtlSnippet ? 'result-match-snippet rtl-snippet' : 'result-match-snippet';
            const snippetDir = m.isRtlSnippet ? ' dir="rtl"' : '';
            html += '<button class="result-match-item" type="button" data-jump-match="' + m.bookId + ':' + i + '" data-search-tab-src="' + src + '">' +
                '<div class="result-match-meta">' +
                '<span>' + global.RisaleParser.escapeHtml(m.sectionTitle) + '</span>' +
                '<span class="result-match-page">' + (m.page ? 'Sayfa ' + m.page : '') + '</span>' +
                '</div>' +
                '<div class="' + snippetCls + '"' + snippetDir + '>' + m.snippetHtml + '</div>' +
                '</button>';
        }
        return html;
    }

    function handleSearchResultsClick(ev, containerEl, tabKey) {
        const toggleGroup = ev.target.closest('[data-toggle-result-book]');
        if (toggleGroup) {
            const bookId = toggleGroup.dataset.toggleResultBook;
            const box = containerEl.querySelector('[data-result-matches="' + bookId + '"]');
            const chev = toggleGroup.querySelector('.result-book-chevron');
            if (box) {
                const collapsed = box.classList.toggle('collapsed');
                if (chev) chev.textContent = collapsed ? '▸' : '▾';
            }
            return;
        }

        const resObj = state.lastSearchResultsByTab[tabKey];
        if (!resObj) return;

        const loadMoreBtn = ev.target.closest('[data-load-more]');
        if (loadMoreBtn) {
            const bookId = loadMoreBtn.dataset.loadMore;
            const offset = Number(loadMoreBtn.dataset.offset);
            const group = resObj.bookResults.find(function (g) { return g.bookId === bookId; });
            if (group) {
                const nextLimit = Math.min(group.matches.length, offset + 40);
                const fragHtml = renderMatchItemsHtml(group.matches, offset, nextLimit, tabKey);
                loadMoreBtn.insertAdjacentHTML('beforebegin', fragHtml);
                if (nextLimit >= group.matches.length) {
                    loadMoreBtn.remove();
                } else {
                    loadMoreBtn.dataset.offset = String(nextLimit);
                    loadMoreBtn.textContent = 'Daha fazla göster (' + (group.matches.length - nextLimit) + ' paragraf kaldı)';
                }
            }
            return;
        }

        const matchBtn = ev.target.closest('[data-jump-match]');
        if (matchBtn) {
            const parts = matchBtn.dataset.jumpMatch.split(':');
            const bookId = parts[0];
            const mIdx = Number(parts[1]);
            const group = resObj.bookResults.find(function (g) { return g.bookId === bookId; });
            if (group && group.matches[mIdx]) {
                const m = group.matches[mIdx];
                closeSearchOverlay();
                if (m.isOttoman) {
                    openSplitOsmanlicaAtSearchMatch(bookId, m);
                } else {
                    openBook(bookId, {
                        chapterIndex: m.chapterIndex,
                        blockId: m.blockId,
                        highlightRanges: m.ranges,
                        openFihrist: false
                    });
                }
            }
        }
    }

    /* ==================== OLAY DİNLEYİCİLERİ ==================== */
    function bindEvents() {
        els.btnMenu.addEventListener('click', openNavDrawer);
        els.btnBackLibrary.addEventListener('click', backToLibrary);
        if (els.btnAskQuestion) els.btnAskQuestion.addEventListener('click', openAskQuestionModal);
        if (els.askQuestionBackdrop) els.askQuestionBackdrop.addEventListener('click', closeAskQuestionModal);
        if (els.btnCloseAskQuestion) els.btnCloseAskQuestion.addEventListener('click', closeAskQuestionModal);
        if (els.btnAskQuestionForm) els.btnAskQuestionForm.addEventListener('click', handleAskQuestionForm);
        if (els.btnLiveStream) els.btnLiveStream.addEventListener('click', openLiveStreamModal);
        if (els.liveStreamBackdrop) els.liveStreamBackdrop.addEventListener('click', closeLiveStreamModal);
        if (els.btnCloseLiveStream) els.btnCloseLiveStream.addEventListener('click', closeLiveStreamModal);
        if (els.btnLiveStreamRegister) els.btnLiveStreamRegister.addEventListener('click', handleLiveStreamRegister);
        if (els.btnReaderOsm) {
            els.btnReaderOsm.addEventListener('click', function () {
                const targetLang = els.btnReaderOsm.dataset.targetLang || 'os';
                if (global.RisaleReaderUi && typeof global.RisaleReaderUi.transitionToParallelLanguage === 'function') {
                    global.RisaleReaderUi.transitionToParallelLanguage(targetLang, null);
                }
            });
        }
        if (els.btnReaderAr) {
            els.btnReaderAr.addEventListener('click', function () {
                const targetLang = els.btnReaderAr.dataset.targetLang || 'ar';
                if (global.RisaleReaderUi && typeof global.RisaleReaderUi.transitionToParallelLanguage === 'function') {
                    global.RisaleReaderUi.transitionToParallelLanguage(targetLang, null);
                }
            });
        }
        if (els.btnParallelBack) {
            els.btnParallelBack.addEventListener('click', function (ev) {
                ev.stopPropagation();
                if (global.RisaleReaderUi && typeof global.RisaleReaderUi.returnFromParallelTransition === 'function') {
                    global.RisaleReaderUi.returnFromParallelTransition();
                }
            });
        }

        els.navDrawerBackdrop.addEventListener('click', closeNavDrawer);
        if (els.btnNavSettings) {
            els.btnNavSettings.addEventListener('click', function () {
                closeNavDrawer();
                openSettingsSheet();
            });
        }
        els.fihristBackdrop.addEventListener('click', closeFihristPanel);
        els.btnCloseFihrist.addEventListener('click', closeFihristPanel);
        els.settingsSheetBackdrop.addEventListener('click', closeSettingsSheet);
        els.btnCloseSearch.addEventListener('click', closeSearchOverlay);

        els.readerScrollContainer.addEventListener('click', handleReaderTextTap);
        document.addEventListener('click', function (ev) {
            if (!state.ottomanReadingOpen) return;
            if (els.ottomanReadingPopup && els.ottomanReadingPopup.contains(ev.target)) return;
            if (els.readerScrollContainer && els.readerScrollContainer.contains(ev.target)) return;
            closeLugatPopup();
        }, true);
        els.readerScrollContainer.addEventListener('scroll', function () {
            if ((state.mealPopupOpen || state.lugatOpen || state.ottomanReadingOpen || state.hlPopoverOpen) && !state.lugatSearchOpen) {
                closeLugatPopup();
            }
            handleContinuousChapterScroll();
            scheduleSaveBookPosition();
        }, { passive: true });

        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'hidden') {
                flushReadingTimer({ keepRunning: false });
                flushBookPositionNow();
            } else if (document.visibilityState === 'visible') {
                if (state.view === 'reader' && state.activeBookId) {
                    startReadingTimer(state.activeBookId);
                }
            }
        });
        window.addEventListener('pagehide', function () {
            flushReadingTimer({ keepRunning: false });
            flushBookPositionNow();
        });
        window.addEventListener('beforeunload', function () {
            flushReadingTimer({ keepRunning: false });
            flushBookPositionNow();
        });
        window.addEventListener('pageshow', function () {
            if (state.view === 'reader' && state.activeBookId && document.visibilityState !== 'hidden' && !state.readingTimerStartedAt) {
                startReadingTimer(state.activeBookId);
            }
        });
        window.addEventListener('focus', function () {
            if (state.view === 'reader' && state.activeBookId && document.visibilityState !== 'hidden' && !state.readingTimerStartedAt) {
                startReadingTimer(state.activeBookId);
            }
        });

        let resizeAnchorTimer = null;
        function handleViewportResizePreserveAnchor() {
            if (state.view !== 'reader' || !state.activeBook || !els.readerScrollContainer) return;
            const savedAnchor = state.lastVisibleAnchor;
            if (!savedAnchor || !savedAnchor.anchorBlockId) return;
            if (resizeAnchorTimer) clearTimeout(resizeAnchorTimer);
            resizeAnchorTimer = setTimeout(function () {
                resizeAnchorTimer = null;
                requestAnimationFrame(function () {
                    scrollToBlockAnchor(savedAnchor.anchorBlockId, savedAnchor.anchorRatio, -1);
                    saveCurrentBookPosition();
                });
            }, 90);
        }
        window.addEventListener('resize', handleViewportResizePreserveAnchor);
        window.addEventListener('orientationchange', handleViewportResizePreserveAnchor);

        document.addEventListener('focusin', updateNativeSelectionSuppression);
        document.addEventListener('focusout', function () {
            setTimeout(updateNativeSelectionSuppression, 30);
        });
        document.addEventListener('copy', handleDocumentCopy);

        els.selectionActionBar.addEventListener('mousedown', function (ev) {
            if (ev.target && ev.target.closest('[data-sel-action]')) {
                ev.preventDefault();
            }
        });
        els.selectionActionBar.addEventListener('click', function (ev) {
            const btn = ev.target.closest('[data-sel-action]');
            if (btn) handleSelectionAction(btn.dataset.selAction);
        });

        // Alt Hızlı Okuma Menüsü (Bottom Sheet) olayları
        if (els.quickSheetBackdrop) {
            els.quickSheetBackdrop.addEventListener('click', function () {
                if (state.quickSheetOpenedAt && Date.now() - state.quickSheetOpenedAt < 380) return;
                closeQuickSheet();
            });
        }
        if (els.readerQuickSheet) {
            els.readerQuickSheet.addEventListener('click', function (ev) {
                const btn = ev.target.closest('[data-quick-action]');
                if (btn) {
                    handleQuickSheetAction(btn.dataset.quickAction);
                }
            });
        }
        if (els.btnQuickScrollSlower) els.btnQuickScrollSlower.addEventListener('click', function () { changeAutoScrollLevel(-1); });
        if (els.btnQuickScrollFaster) els.btnQuickScrollFaster.addEventListener('click', function () { changeAutoScrollLevel(1); });
        if (els.btnQuickScrollToggle) {
            els.btnQuickScrollToggle.addEventListener('click', function () {
                if (state.autoScrollActive) {
                    stopAutoScroll();
                } else {
                    startAutoScroll();
                    closeQuickSheet();
                }
            });
        }
        if (els.quickGoPageBar) {
            els.quickGoPageBar.addEventListener('submit', function (ev) {
                ev.preventDefault();
                const val = els.quickGoPageInput ? els.quickGoPageInput.value : '';
                closeQuickSheet();
                jumpToFihristPage(val);
            });
        }
        if (els.btnPillSlower) els.btnPillSlower.addEventListener('click', function () { changeAutoScrollLevel(-1); });
        if (els.btnPillFaster) els.btnPillFaster.addEventListener('click', function () { changeAutoScrollLevel(1); });
        if (els.btnPillStop) els.btnPillStop.addEventListener('click', stopAutoScroll);

        // Ana ekranda iki parmakla yakınlaştırma (pinch-to-zoom) ve kitap kapağına basılı tutma (Özel Raf)
        if (els.libraryView) {
            let libraryPinchInProgress = false;
            let bookLpTimer = null;
            let bookLpStartX = 0;
            let bookLpStartY = 0;
            let bookLpTargetId = null;

            function cancelBookLongPress() {
                if (bookLpTimer) {
                    clearTimeout(bookLpTimer);
                    bookLpTimer = null;
                }
                bookLpTargetId = null;
            }

            function triggerBookLongPress(bookId) {
                cancelBookLongPress();
                if (!bookId || state.view !== 'library' || libraryPinchInProgress) return;
                state.lastBookLongPressAt = Date.now();
                try {
                    if (navigator.vibrate) navigator.vibrate(25);
                } catch (e) {}
                openCustomShelfModal(bookId);
            }

            els.libraryView.addEventListener('touchstart', function (ev) {
                if (state.view !== 'library') return;
                if (ev.touches && ev.touches.length >= 2) {
                    libraryPinchInProgress = true;
                    state.lastLibraryPinchAt = Date.now();
                    cancelBookLongPress();
                    return;
                }
                if (ev.touches && ev.touches.length === 1) {
                    const card = ev.target && ev.target.closest ? ev.target.closest('.book-card[data-open-book]') : null;
                    if (card) {
                        cancelBookLongPress();
                        bookLpTargetId = card.dataset.openBook || null;
                        bookLpStartX = ev.touches[0].clientX;
                        bookLpStartY = ev.touches[0].clientY;
                        bookLpTimer = setTimeout(function () {
                            triggerBookLongPress(bookLpTargetId);
                        }, BOOK_LONG_PRESS_MS);
                    }
                }
            }, { passive: true });
            els.libraryView.addEventListener('touchmove', function (ev) {
                if (state.view === 'library' && ev.touches && ev.touches.length >= 2) {
                    libraryPinchInProgress = true;
                    state.lastLibraryPinchAt = Date.now();
                    cancelBookLongPress();
                    return;
                }
                if (bookLpTimer && ev.touches && ev.touches.length === 1) {
                    const dx = Math.abs(ev.touches[0].clientX - bookLpStartX);
                    const dy = Math.abs(ev.touches[0].clientY - bookLpStartY);
                    if (dx > 10 || dy > 10) cancelBookLongPress();
                }
            }, { passive: true });
            els.libraryView.addEventListener('touchend', function (ev) {
                cancelBookLongPress();
                if (libraryPinchInProgress) {
                    state.lastLibraryPinchAt = Date.now();
                    if (!ev.touches || ev.touches.length === 0) {
                        libraryPinchInProgress = false;
                    }
                }
            }, { passive: true });
            els.libraryView.addEventListener('touchcancel', function () {
                cancelBookLongPress();
                if (libraryPinchInProgress) {
                    state.lastLibraryPinchAt = Date.now();
                    libraryPinchInProgress = false;
                }
            }, { passive: true });

            // Masaüstü / fare basılı tutma ve sağ tık desteği
            els.libraryView.addEventListener('mousedown', function (ev) {
                if (state.view !== 'library' || ev.button !== 0) return;
                const card = ev.target && ev.target.closest ? ev.target.closest('.book-card[data-open-book]') : null;
                if (!card) return;
                cancelBookLongPress();
                bookLpTargetId = card.dataset.openBook || null;
                bookLpStartX = ev.clientX;
                bookLpStartY = ev.clientY;
                bookLpTimer = setTimeout(function () {
                    triggerBookLongPress(bookLpTargetId);
                }, BOOK_LONG_PRESS_MS);
            });
            els.libraryView.addEventListener('mousemove', function (ev) {
                if (!bookLpTimer) return;
                if (Math.abs(ev.clientX - bookLpStartX) > 10 || Math.abs(ev.clientY - bookLpStartY) > 10) {
                    cancelBookLongPress();
                }
            });
            els.libraryView.addEventListener('mouseup', cancelBookLongPress);
            els.libraryView.addEventListener('mouseleave', cancelBookLongPress);
            els.libraryView.addEventListener('contextmenu', function (ev) {
                const card = ev.target && ev.target.closest ? ev.target.closest('.book-card[data-open-book]') : null;
                if (!card) return;
                ev.preventDefault();
            });

            // Kütüphane dikey ve tüm yatay raf kaydırma konumlarını canlı sakla
            els.libraryView.addEventListener('scroll', function () {
                cancelBookLongPress();
                if (state.view !== 'library') return;
                if (state.libraryScrollSaveTimer) clearTimeout(state.libraryScrollSaveTimer);
                state.libraryScrollSaveTimer = setTimeout(function () {
                    state.libraryScrollSaveTimer = null;
                    saveLibraryScrollPosition();
                }, 120);
            }, { passive: true, capture: true });
        }

        if (els.btnClosePerformance) els.btnClosePerformance.addEventListener('click', closePerformanceOverlay);
        if (els.btnResetReadingDurations) els.btnResetReadingDurations.addEventListener('click', handleResetReadingDurationsClick);

        if (els.btnCloseCustomShelf) els.btnCloseCustomShelf.addEventListener('click', closeCustomShelfModal);
        if (els.btnCancelCustomShelf) els.btnCancelCustomShelf.addEventListener('click', closeCustomShelfModal);
        if (els.customShelfBackdrop) els.customShelfBackdrop.addEventListener('click', closeCustomShelfModal);
        if (els.btnToggleCustomShelf) els.btnToggleCustomShelf.addEventListener('click', handleToggleCustomShelfAction);

        // Kitap açma (raflar) + Üst sekmeli raf + Akordeon raf aç/kapat + Sol menü navigasyon
        document.addEventListener('click', function (ev) {
            const smartCloseBtn = ev.target.closest('[data-smart-shelf-close]');
            if (smartCloseBtn) {
                if (state.lastLibraryPinchAt && Date.now() - state.lastLibraryPinchAt < 380) return;
                closeSmartShelf();
                return;
            }

            const smartTabBtn = ev.target.closest('[data-smart-tab]');
            if (smartTabBtn) {
                if (state.lastLibraryPinchAt && Date.now() - state.lastLibraryPinchAt < 380) return;
                toggleSmartShelfTab(smartTabBtn.dataset.smartTab);
                return;
            }

            const bookBtn = ev.target.closest('[data-open-book]');
            if (bookBtn) {
                if (state.lastLibraryPinchAt && Date.now() - state.lastLibraryPinchAt < 380) return;
                if (state.lastBookLongPressAt && Date.now() - state.lastBookLongPressAt < 650) return;
                openBook(bookBtn.dataset.openBook);
                return;
            }

            const shelfAcc = ev.target.closest('[data-shelf-accordion]');
            if (shelfAcc) {
                if (state.lastLibraryPinchAt && Date.now() - state.lastLibraryPinchAt < 380) return;
                toggleAccordionShelf(shelfAcc.dataset.shelfAccordion);
                return;
            }

            const accBtn = ev.target.closest('[data-nav-accordion]');
            if (accBtn) {
                const bodyId = accBtn.dataset.navAccordion;
                const bodyEl = bodyId ? document.getElementById(bodyId) : null;
                if (bodyEl) {
                    const willOpen = bodyEl.classList.contains('hidden');
                    bodyEl.classList.toggle('hidden', !willOpen);
                    accBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
                }
                return;
            }

            const navBtn = ev.target.closest('[data-nav]');
            if (navBtn) {
                const action = navBtn.dataset.nav;
                if (action === 'search') {
                    openSearchOverlay();
                } else if (action === 'notes-highlights') {
                    openNotesHighlightsOverlay();
                } else if (action === 'performance') {
                    openPerformanceOverlay();
                } else if (action === 'bookmark-current') {
                    closeNavDrawer();
                    openBookmarkSaveModal(null);
                } else if (action === 'desktop-app') {
                    ev.preventDefault();
                    openExternalFormUrl(
                        DESKTOP_APP_DOWNLOAD_URL,
                        'Masaüstü uygulaması bağlantısı tanımlı değil.',
                        closeNavDrawer
                    );
                }
                return;
            }

            const themeBtn = ev.target.closest('[data-theme]');
            if (themeBtn) applyTheme(themeBtn.dataset.theme);

            const uiFontBtn = ev.target.closest('[data-ui-font-scale]');
            if (uiFontBtn) {
                applyUiFontScale(uiFontBtn.dataset.uiFontScale, true);
                return;
            }
        });

        if (els.readerSwipeHint) {
            els.readerSwipeHint.addEventListener('click', hideReaderSwipeHint);
        }

        if (els.fihristPageForm) {
            els.fihristPageForm.addEventListener('submit', function (ev) {
                ev.preventDefault();
                if (els.fihristPageInput) jumpToFihristPage(els.fihristPageInput.value);
            });
        }

        if (els.fihristTabsBar) {
            els.fihristTabsBar.addEventListener('click', function (ev) {
                const btn = ev.target.closest('[data-fihrist-tab]');
                if (btn) switchFihristTab(btn.dataset.fihristTab);
            });
        }

        els.fihristTree.addEventListener('click', function (ev) {
            const toggleBtn = ev.target.closest('[data-fihrist-toggle]');
            if (toggleBtn) {
                const idx = toggleBtn.dataset.fihristToggle;
                const childBox = els.fihristTree.querySelector('[data-fihrist-children="' + idx + '"]');
                if (childBox) {
                    const collapsed = childBox.classList.toggle('collapsed');
                    toggleBtn.classList.toggle('expanded', !collapsed);
                    toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
                }
                return;
            }
            const jumpBtn = ev.target.closest('[data-fihrist-jump]');
            if (jumpBtn && state.activeBook) {
                const idx = Number(jumpBtn.dataset.fihristJump);
                const activeFihrist = getActiveFihristData();
                const node = activeFihrist.flat[idx];
                if (node) {
                    if (node.targetBlockId) {
                        renderChapter(node.chapterIndex, { targetBlockId: node.targetBlockId });
                    } else if (node.targetPage) {
                        renderChapter(node.chapterIndex, { targetPage: node.targetPage });
                    } else if (typeof node.targetAnchorIndex === 'number') {
                        renderChapter(node.chapterIndex, { targetAnchorIndex: node.targetAnchorIndex });
                    } else {
                        renderChapter(node.chapterIndex, { targetAnchorIndex: node.index });
                    }
                    if (window.innerWidth < 820) closeFihristPanel();
                }
            }
        });

        els.fihristFilterInput.addEventListener('input', function () {
            if (state.activeBook) {
                renderFihristTree(getActiveFihristData().roots, els.fihristFilterInput.value);
            }
        });

        // Arama sekmeleri
        document.querySelectorAll('#searchOverlay .search-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                switchSearchTab(tab.dataset.searchTab);
            });
        });

        els.searchForm.addEventListener('submit', function (ev) {
            ev.preventDefault();
            triggerSearchWithShelfPrompt('turkish');
        });
        [
            els.scopeActiveRadio,
            els.scopeAllRadio,
            els.chkIgnoreCircumflex,
            els.chkIgnoreApostrophe,
            els.chkWholeWord,
            els.chkCountSpaces
        ].forEach(function (ctrl) {
            if (!ctrl) return;
            ctrl.addEventListener('change', function () {
                if (ctrl === els.chkCountSpaces) saveAndSyncCountSpacesPref(ctrl.checked);
                if (ctrl === els.scopeAllRadio) return;
                if (els.searchQueryInput.value.trim().length >= 2 && state.lastSearchResultsByTab.turkish) {
                    executeTurkishSearch();
                }
            });
        });
        els.searchResultsContainer.addEventListener('click', function (ev) {
            handleSearchResultsClick(ev, els.searchResultsContainer, 'turkish');
        });

        if (els.arabicSearchForm) {
            els.arabicSearchForm.addEventListener('submit', function (ev) {
                ev.preventDefault();
                closeSearchVirtualKeyboard();
                triggerSearchWithShelfPrompt('arabic');
            });
        }
        [
            els.arabicScopeActiveRadio,
            els.arabicScopeAllRadio,
            els.chkArabicIgnoreHarakat,
            els.chkArabicWholeWord,
            els.chkArabicCountSpaces
        ].forEach(function (ctrl) {
            if (!ctrl) return;
            ctrl.addEventListener('change', function () {
                if (ctrl === els.chkArabicCountSpaces) saveAndSyncCountSpacesPref(ctrl.checked);
                if (ctrl === els.arabicScopeAllRadio) return;
                if (els.arabicSearchInput && els.arabicSearchInput.value.trim().length >= 2 && state.lastSearchResultsByTab.arabic) {
                    executeArabicSearch();
                }
            });
        });
        if (els.arabicSearchResults) {
            els.arabicSearchResults.addEventListener('click', function (ev) {
                handleSearchResultsClick(ev, els.arabicSearchResults, 'arabic');
            });
        }

        if (els.ottomanSearchForm) {
            els.ottomanSearchForm.addEventListener('submit', function (ev) {
                ev.preventDefault();
                closeSearchVirtualKeyboard();
                triggerSearchWithShelfPrompt('ottoman');
            });
        }
        [
            els.ottomanScopeActiveRadio,
            els.ottomanScopeAllRadio,
            els.chkOttomanExactLetters,
            els.chkOttomanWholeWord,
            els.chkOttomanCountSpaces
        ].forEach(function (ctrl) {
            if (!ctrl) return;
            ctrl.addEventListener('change', function () {
                if (ctrl === els.chkOttomanCountSpaces) saveAndSyncCountSpacesPref(ctrl.checked);
                if (ctrl === els.ottomanScopeAllRadio) return;
                if (els.ottomanSearchInput && els.ottomanSearchInput.value.trim().length >= 2 && state.lastSearchResultsByTab.ottoman) {
                    executeOttomanSearch();
                }
            });
        });
        if (els.ottomanSearchResults) {
            els.ottomanSearchResults.addEventListener('click', function (ev) {
                handleSearchResultsClick(ev, els.ottomanSearchResults, 'ottoman');
            });
        }

        // Gelişmiş Arama: Çoklu Raf Seçim Modalı olayları
        if (els.searchShelfBackdrop) {
            els.searchShelfBackdrop.addEventListener('click', closeSearchShelfModal);
        }
        if (els.btnCloseSearchShelfModal) {
            els.btnCloseSearchShelfModal.addEventListener('click', closeSearchShelfModal);
        }
        if (els.btnCancelSearchShelf) {
            els.btnCancelSearchShelf.addEventListener('click', closeSearchShelfModal);
        }
        if (els.btnStartShelfSearch) {
            els.btnStartShelfSearch.addEventListener('click', confirmSearchShelfModal);
        }
        if (els.btnSearchShelfSelectAll) {
            els.btnSearchShelfSelectAll.addEventListener('click', function () {
                if (!els.searchShelfList) return;
                els.searchShelfList.querySelectorAll('input.search-shelf-checkbox').forEach(function (cb) {
                    cb.checked = true;
                });
                updateSearchShelfSummary();
            });
        }
        if (els.btnSearchShelfClearAll) {
            els.btnSearchShelfClearAll.addEventListener('click', function () {
                if (!els.searchShelfList) return;
                els.searchShelfList.querySelectorAll('input.search-shelf-checkbox').forEach(function (cb) {
                    cb.checked = false;
                });
                updateSearchShelfSummary();
            });
        }
        if (els.searchShelfList) {
            els.searchShelfList.addEventListener('change', function (ev) {
                if (ev.target && ev.target.classList && ev.target.classList.contains('search-shelf-checkbox')) {
                    updateSearchShelfSummary();
                }
            });
        }

        // Açılır Arapça / Osmanlıca Sanal Klavye olayları
        if (els.btnToggleArabicKb) {
            els.btnToggleArabicKb.addEventListener('click', function () {
                toggleSearchVirtualKeyboard('arabic');
            });
        }
        if (els.btnToggleOttomanKb) {
            els.btnToggleOttomanKb.addEventListener('click', function () {
                toggleSearchVirtualKeyboard('ottoman');
            });
        }
        if (els.btnCloseSearchVk) {
            els.btnCloseSearchVk.addEventListener('click', closeSearchVirtualKeyboard);
        }
        [
            { el: els.arabicSearchInput, layout: 'arabic' },
            { el: els.ottomanSearchInput, layout: 'ottoman' }
        ].forEach(function (item) {
            if (!item.el) return;
            ['click', 'keyup', 'select', 'input'].forEach(function (evtName) {
                item.el.addEventListener(evtName, function () {
                    syncVkCaretFromInput(item.layout);
                });
            });
        });

        if (els.searchVkRows) {
            let bsHoldTimer = null;
            let bsRepeatTimer = null;
            let bsHoldUsed = false;

            function stopBackspaceHold() {
                if (bsHoldTimer) { clearTimeout(bsHoldTimer); bsHoldTimer = null; }
                if (bsRepeatTimer) { clearInterval(bsRepeatTimer); bsRepeatTimer = null; }
            }

            els.searchVkRows.addEventListener('pointerdown', function (ev) {
                const bsBtn = ev.target.closest('[data-vk-action="backspace"]');
                if (!bsBtn) return;
                stopBackspaceHold();
                bsHoldUsed = false;
                bsHoldTimer = setTimeout(function () {
                    bsHoldUsed = true;
                    backspaceAtVkCursor();
                    bsRepeatTimer = setInterval(backspaceAtVkCursor, 75);
                }, 380);
            });
            ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evtName) {
                els.searchVkRows.addEventListener(evtName, stopBackspaceHold);
            });

            els.searchVkRows.addEventListener('mousedown', function (ev) {
                if (ev.target.closest('button')) ev.preventDefault();
            });

            els.searchVkRows.addEventListener('click', function (ev) {
                const charBtn = ev.target.closest('[data-vk-char]');
                if (charBtn) {
                    insertTextAtVkCursor(charBtn.dataset.vkChar);
                    return;
                }
                const actionBtn = ev.target.closest('[data-vk-action]');
                if (!actionBtn) return;
                const act = actionBtn.dataset.vkAction;
                if (act === 'space') {
                    insertTextAtVkCursor(' ');
                } else if (act === 'backspace') {
                    if (bsHoldUsed) {
                        bsHoldUsed = false;
                        return;
                    }
                    backspaceAtVkCursor();
                } else if (act === 'search') {
                    const layout = state.searchVkLayout;
                    closeSearchVirtualKeyboard();
                    if (layout === 'arabic') triggerSearchWithShelfPrompt('arabic');
                    else if (layout === 'ottoman') triggerSearchWithShelfPrompt('ottoman');
                }
            });
        }

        // Ayrıştırılmış modül olaylarını bağla
        if (global.RisaleFolders) global.RisaleFolders.bindEvents();
        if (global.RisaleHighlights) global.RisaleHighlights.bindEvents();
        if (global.RisaleForum) global.RisaleForum.bindEvents();
        if (global.RisaleGestures) global.RisaleGestures.bindAll();
        if (global.RisaleReaderUi) global.RisaleReaderUi.bindEvents();
    }

    /* ==================== ANDROID KÖPRÜ FONKSİYONLARI ==================== */
    global.onBackupExportResult = function (success, message) {
        if (message) showToast(message);
    };

    global.onBackupImportBase64 = function (b64) {
        if (!global.RisaleFolders) return;
        try {
            const text = global.RisaleFolders.decodeBase64Utf8(b64);
            global.RisaleFolders.restoreBackupFromJsonString(text);
        } catch (e) {
            showToast('Yedek dosyası çözümlenemedi');
        }
    };

    global.applySystemInsets = function (topDp, bottomDp) {
        document.documentElement.style.setProperty('--safe-top', Math.max(0, Number(topDp) || 0) + 'px');
        document.documentElement.style.setProperty('--safe-bottom', Math.max(0, Number(bottomDp) || 0) + 'px');
    };

    global.flushReadingPosition = function () {
        flushReadingTimer({ keepRunning: false });
        flushBookPositionNow();
    };

    global.handleAndroidBack = function () {
        if (state.searchShelfModalOpen) {
            closeSearchShelfModal();
            return true;
        }
        if (state.customShelfModalOpen) {
            closeCustomShelfModal();
            return true;
        }
        if (state.liveStreamOpen) {
            closeLiveStreamModal();
            return true;
        }
        if (state.askQuestionOpen) {
            closeAskQuestionModal();
            return true;
        }
        if (state.quickSheetOpen) {
            closeQuickSheet();
            return true;
        }
        if (state.folderFormOpen) {
            closeFolderFormModal();
            return true;
        }
        if (state.bookmarkSaveOpen) {
            closeBookmarkSaveModal();
            return true;
        }
        if (state.folderViewOpen) {
            closeFolderViewModal();
            return true;
        }
        if (state.shareModalOpen) {
            closeShareModal();
            return true;
        }
        if (state.lugatSearchOpen) {
            closeLugatSearchModal();
            return true;
        }
        if (state.noteModalOpen) {
            closeNoteModal();
            return true;
        }
        if (state.gecisViewerOpen) {
            closeGecisViewerModal();
            return true;
        }
        if (state.gecisModalOpen) {
            closeGecisModal();
            return true;
        }
        if (hasActiveTextSelection()) {
            const nativeSel = window.getSelection();
            if (nativeSel) {
                try { nativeSel.removeAllRanges(); } catch (e) {}
            }
            closeLugatPopup();
            return true;
        }
        if (state.lugatOpen || state.mealPopupOpen || state.ottomanReadingOpen || state.actionBarOpen || state.hlPopoverOpen) {
            closeLugatPopup();
            return true;
        }
        if (state.forumOpen && global.RisaleForum && typeof global.RisaleForum.handleBack === 'function') {
            if (global.RisaleForum.handleBack()) return true;
        }
        if (state.performanceOpen) {
            closePerformanceOverlay();
            return true;
        }
        if (state.notesHlOpen) {
            closeNotesHighlightsOverlay();
            return true;
        }
        if (state.searchOpen) {
            if (state.searchVkOpen) {
                closeSearchVirtualKeyboard();
                return true;
            }
            closeSearchOverlay();
            return true;
        }
        if (state.settingsOpen) {
            if (global.RisaleSettings && typeof global.RisaleSettings.goBack === 'function' && global.RisaleSettings.goBack()) {
                return true;
            }
            closeSettingsSheet();
            return true;
        }
        if (state.navOpen) {
            closeNavDrawer();
            return true;
        }
        if (state.fihristOpen && window.innerWidth < 820) {
            closeFihristPanel();
            return true;
        }
        if (state.splitViewOpen) {
            closeSplitAyetView();
            return true;
        }
        if (state.view === 'reader' && Array.isArray(state.parallelReturnStack) && state.parallelReturnStack.length > 0) {
            if (global.RisaleReaderUi && typeof global.RisaleReaderUi.returnFromParallelTransition === 'function') {
                global.RisaleReaderUi.returnFromParallelTransition();
                return true;
            }
        }
        if (state.view === 'reader') {
            backToLibrary();
            return true;
        }
        return false;
    };

    function updateNativeSelectionSuppression() {
        if (!global.AndroidBridge || typeof global.AndroidBridge.setSuppressNativeSelectionMenu !== 'function') {
            return;
        }
        const activeEl = document.activeElement;
        const tag = activeEl && activeEl.tagName ? activeEl.tagName.toLowerCase() : '';
        const isEditable = tag === 'input' || tag === 'textarea' || (activeEl && activeEl.isContentEditable);
        const shouldSuppress = state.view === 'reader' && !isEditable;
        try {
            global.AndroidBridge.setSuppressNativeSelectionMenu(shouldSuppress);
        } catch (e) {}
    }

    /* ==================== BAŞLATMA ==================== */
    function init() {
        cacheDom();

        const sharedCtx = {
            STORAGE_KEY: STORAGE_KEY,
            LAST_POS_PREFIX: LAST_POS_PREFIX,
            state: state,
            els: els,
            showToast: showToast,
            getBookById: getBookById,
            loadPersistedState: loadPersistedState,
            savePersistedState: savePersistedState,
            loadCountSpacesPref: loadCountSpacesPref,
            saveAndSyncCountSpacesPref: saveAndSyncCountSpacesPref,
            renderLibraryShelves: renderLibraryShelves,
            openBook: openBook,
            renderChapter: renderChapter,
            ensureBookPageIndex: ensureBookPageIndex,
            getFastScrollSnapshot: getFastScrollSnapshot,
            jumpToFastScrollPage: jumpToFastScrollPage,
            openFihristPanel: openFihristPanel,
            closeFihristPanel: closeFihristPanel,
            closeNavDrawer: closeNavDrawer,
            openSettingsSheet: openSettingsSheet,
            closeSettingsSheet: closeSettingsSheet,
            openQuickSheet: openQuickSheet,
            closeQuickSheet: closeQuickSheet,
            toggleFullscreenMode: toggleFullscreenMode,
            detectCurrentVisiblePage: detectCurrentVisiblePage,
            detectVisibleAnchorBlock: detectVisibleAnchorBlock,
            saveCurrentBookPosition: saveCurrentBookPosition,
            flushBookPositionNow: flushBookPositionNow,
            applyBookmarkIndicators: applyBookmarkIndicators,
            findBlockMetaById: findBlockMetaById,
            getDirectTextOffsetInBlock: getDirectTextOffsetInBlock,
            processReaderWordInteraction: processReaderWordInteraction,
            clearLugatHighlight: clearLugatHighlight,
            closeLugatPopup: closeLugatPopup,
            buildCopyCitation: buildCopyCitation,
            copyTextToClipboard: copyTextToClipboard,
            extractCleanSelectionText: extractCleanSelectionText,
            syncHomeZoomAvailability: syncHomeZoomAvailability
        };

        if (global.RisaleFolders) global.RisaleFolders.init(sharedCtx);
        if (global.RisaleHighlights) global.RisaleHighlights.init(sharedCtx);
        if (global.RisaleGestures) global.RisaleGestures.init(sharedCtx);
        if (global.RisaleReaderUi) global.RisaleReaderUi.init(sharedCtx);
        if (global.RisaleForum) global.RisaleForum.init(sharedCtx);

        saveAndSyncCountSpacesPref(loadCountSpacesPref());
        applyUiFontScale(loadUiFontScalePref(), true);
        if (global.RisaleSettings && typeof global.RisaleSettings.init === 'function') {
            global.RisaleSettings.init({
                onToast: showToast,
                onClose: closeSettingsSheet
            });
        } else {
            applyTheme(state.persisted.theme);
        }
        loadLibraryScrollState();
        renderLibraryShelves();
        restoreLibraryScrollPosition();
        syncHomeZoomAvailability();
        bindEvents();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})(window);

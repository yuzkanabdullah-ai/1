/* ============================================================================
 * Risale-i Nur Okuma — Windows 11 / Fluent Masaüstü Kabuk Kontrolcüsü
 * - Üst araç çubuğu, 3 sütunlu okuma yerleşimi ve yeniden boyutlandırılabilir paneller
 * - Kitap Listesi akordeon grupları + İşaretler sekmesi
 * - Kelime Taharri 3 sütunlu arama, indeks, sanal klavye ve önizleme ekranı
 * - Ayarlar (Canlı Önizlemeli), Kâtib ve Malumat pencereleri
 * - Tauri v2 yerel tam ekran ve çıkış komutları
 * ============================================================================ */
(function (global) {
    'use strict';

    const LAYOUT_STORAGE_KEY = 'rn_desktop_layout_v1';
    const SEARCH_HISTORY_KEY = 'rn_desktop_search_history_v1';
    const KATIB_STORAGE_KEY = 'rn_desktop_katib_notes_v1';

    const LARGE_RISALE_ORDER = [
        'asamusa', 'sozler', 'mektubat', 'lemalar', 'sualar',
        'tarihce', 'mesnevi', 'isarat'
    ];
    const LAHIKA_ORDER = ['barla', 'kastamonu', 'emirdag1', 'emirdag2', 'stgayb'];
    const SMALL_RISALE_PRIORITY = [
        'munazarat', 'muhakemat', 'dvan', 'gencreh', 'hutbe', 'konferans',
        'sunuhat', 'nurilkka', 'nurcesme', 'hanimreh', 'hizmetreh',
        'zulfikar', 'siracnur', 'tilsimlar', 'tr_rumuzat', 'abed', 'fihrist', 'imankufur'
    ];
    const KURAN_ILMIHAL_ORDER = [
        'kuran', 'kuranmeal', 'bilmen_talu', 'safii', 'nimet',
        'cevsen', 'cevsenmeal', 'tesbihat', 'hizbkuran', 'hizbulhakaik',
        'celcelutiye', 'ayet_hadis', 'muhtarul_ehadis'
    ];

    const VK_LAYOUTS = {
        arabic: [
            ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ'],
            ['ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع'],
            ['غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'],
            ['ء', 'أ', 'إ', 'آ', 'ؤ', 'ئ', 'ة', 'ى', 'لا']
        ],
        ottoman: [
            ['ا', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح', 'خ'],
            ['د', 'ذ', 'ر', 'ز', 'ژ', 'س', 'ش', 'ص', 'ض'],
            ['ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'گ', 'ڭ'],
            ['ل', 'م', 'ن', 'و', 'ه', 'ى', 'ء', 'ة', 'لا']
        ]
    };

    const dtState = {
        mode: 'reader', // 'reader' | 'search'
        booksOpen: true,
        fihristOpen: true,
        leftTab: 'books', // 'books' | 'bookmarks'
        expandedBookGroups: {
            buyuk: true,
            lahikalar: true,
            kucuk: false,
            kuran_ilmihal: false,
            osmanlica: false,
            arapca: false,
            tefsir_hadis: false
        },
        searchTab: 'arama', // 'arama' | 'indeks' | 'ararama' | 'arindeks'
        searchVkMode: 'arabic',
        searchCancelToken: null,
        searchFlatResults: [],
        selectedSearchIdx: -1,
        selectedSearchGroups: {
            buyuk: true,
            lahikalar: true,
            kucuk: true,
            kuran_ilmihal: false,
            osmanlica: false,
            arapca: false,
            tefsir_hadis: false
        },
        selectedBookIds: new Set(),
        expandedSearchGroups: {},
        settingsSnapshot: null,
        settingsDraft: null,
        isFullscreen: false
    };

    function $(id) {
        return document.getElementById(id);
    }

    function api() {
        return global.RisaleDesktopApi || null;
    }

    function escapeHtml(str) {
        if (global.RisaleParser && typeof global.RisaleParser.escapeHtml === 'function') {
            return global.RisaleParser.escapeHtml(str);
        }
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function tauriInvoke(cmd, args) {
        try {
            const t = global.__TAURI__;
            if (t && t.core && typeof t.core.invoke === 'function') {
                return t.core.invoke(cmd, args || {});
            }
        } catch (e) {}
        return null;
    }

    /* ==================== KİTAP GÖSTERİM ADI (ARAPÇA/OSMANLICA ORİJİNAL) ==================== */
    const ARABIC_SCRIPT_RE = /[\u0600-\u06FF]/;

    function getBookDisplayInfo(book) {
        if (!book) return { title: '', isRtl: false, lang: 'tr' };
        const isOttoman = !!(book.ottomanBook || book.category === 'osmanlica');
        const isArabicRisale = !!(book.arabicBook || book.category === 'arapca');
        const isTefsirOrHadis = book.category === 'tefsir' || book.category === 'hadis_serh';

        if (isTefsirOrHadis) {
            const arTitle = (book.subtitle && ARABIC_SCRIPT_RE.test(book.subtitle))
                ? book.subtitle.trim()
                : ((book.shortTitle && ARABIC_SCRIPT_RE.test(book.shortTitle)) ? book.shortTitle.trim() : book.title);
            return { title: arTitle, isRtl: true, lang: 'ar' };
        }

        if (isOttoman) {
            const osTitle = (book.shortTitle && ARABIC_SCRIPT_RE.test(book.shortTitle))
                ? book.shortTitle.trim()
                : book.title;
            return { title: osTitle, isRtl: true, lang: 'ota' };
        }

        if (isArabicRisale) {
            let arTitle = (book.shortTitle && ARABIC_SCRIPT_RE.test(book.shortTitle))
                ? book.shortTitle.trim()
                : book.title;
            if (book.subtitle && book.subtitle.indexOf('مشكّل') !== -1 && arTitle.indexOf('مشكّل') === -1) {
                arTitle += ' (مشكّل)';
            }
            return { title: arTitle, isRtl: true, lang: 'ar' };
        }

        return { title: book.title || '', isRtl: false, lang: 'tr' };
    }

    /* ==================== KİTAP GRUPLANDIRMA (121 ESERİN TAMAMI) ==================== */
    function buildBookGroups() {
        const catalog = Array.isArray(global.BOOKS_CATALOG) ? global.BOOKS_CATALOG : [];
        const byId = new Map();
        catalog.forEach(function (b) { byId.set(b.id, b); });

        const assigned = new Set();
        function pickByIds(idList) {
            const out = [];
            idList.forEach(function (id) {
                const b = byId.get(id);
                if (b && !assigned.has(b.id)) {
                    assigned.add(b.id);
                    out.push(b);
                }
            });
            return out;
        }

        const trCmp = function (a, b) {
            return (a.title || '').localeCompare(b.title || '', 'tr', { sensitivity: 'base' });
        };

        const buyuk = pickByIds(LARGE_RISALE_ORDER);
        const lahikalar = pickByIds(LAHIKA_ORDER);
        const kucukPriority = pickByIds(SMALL_RISALE_PRIORITY);
        const kuranIlmihal = pickByIds(KURAN_ILMIHAL_ORDER);

        const tefsirHadis = catalog.filter(function (b) {
            return !assigned.has(b.id) && (b.category === 'tefsir' || b.category === 'hadis_serh');
        });
        tefsirHadis.forEach(function (b) { assigned.add(b.id); });

        const osmanlica = catalog.filter(function (b) {
            return !assigned.has(b.id) && b.category === 'osmanlica';
        });
        osmanlica.forEach(function (b) { assigned.add(b.id); });

        const arapca = catalog.filter(function (b) {
            return !assigned.has(b.id) && b.category === 'arapca';
        });
        arapca.forEach(function (b) { assigned.add(b.id); });

        const english = catalog.filter(function (b) {
            return !assigned.has(b.id) && b.category === 'english';
        });
        english.forEach(function (b) { assigned.add(b.id); });

        // Geriye kalan tüm Türkçe Risale / Diğer küçük eserler
        const kucukRest = catalog.filter(function (b) {
            return !assigned.has(b.id);
        }).sort(trCmp);
        kucukRest.forEach(function (b) { assigned.add(b.id); });

        return [
            { id: 'buyuk', title: 'Büyük Kitaplar', searchTitle: 'Büyük Kitaplar', books: buyuk },
            { id: 'lahikalar', title: 'Lahikalar', searchTitle: 'Lahikalar', books: lahikalar },
            { id: 'kucuk', title: 'Küçük Kitaplar', searchTitle: 'Küçük Kitaplar', books: kucukPriority.concat(kucukRest) },
            { id: 'kuran_ilmihal', title: 'Kuran İlmihal Cevşen', searchTitle: 'Kuran ve İlmihaller', books: kuranIlmihal },
            { id: 'osmanlica', title: 'Osmanlıca', searchTitle: 'Osmanlıca', books: osmanlica },
            { id: 'arapca', title: 'Arapça Risale-i Nur', searchTitle: 'Arapça Risale-i Nur', books: arapca },
            { id: 'english', title: 'English Books', searchTitle: 'English Books', books: english },
            { id: 'tefsir_hadis', title: 'Tefsir ve Hadis Şerhleri', searchTitle: 'Tefsir ve Hadis Şerhleri', books: tefsirHadis }
        ].filter(function (group) {
            return Array.isArray(group.books) && group.books.length > 0;
        });
    }

    let cachedGroups = [];

    /* ==================== YERLEŞİM & PANEL DURUMU ==================== */
    function loadLayoutState() {
        try {
            const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (typeof parsed.booksOpen === 'boolean') dtState.booksOpen = parsed.booksOpen;
            if (typeof parsed.fihristOpen === 'boolean') dtState.fihristOpen = parsed.fihristOpen;
            if (parsed.booksWidth) document.documentElement.style.setProperty('--dt-books-width', parsed.booksWidth + 'px');
            if (parsed.fihristWidth) document.documentElement.style.setProperty('--dt-fihrist-width', parsed.fihristWidth + 'px');
            if (parsed.searchLeftWidth) document.documentElement.style.setProperty('--dt-search-left-width', parsed.searchLeftWidth + 'px');
            if (parsed.searchMidWidth) document.documentElement.style.setProperty('--dt-search-mid-width', parsed.searchMidWidth + 'px');
        } catch (e) {}
    }

    function saveLayoutState() {
        try {
            const rs = getComputedStyle(document.documentElement);
            localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({
                booksOpen: dtState.booksOpen,
                fihristOpen: dtState.fihristOpen,
                booksWidth: parseInt(rs.getPropertyValue('--dt-books-width'), 10) || 244,
                fihristWidth: parseInt(rs.getPropertyValue('--dt-fihrist-width'), 10) || 274,
                searchLeftWidth: parseInt(rs.getPropertyValue('--dt-search-left-width'), 10) || 288,
                searchMidWidth: parseInt(rs.getPropertyValue('--dt-search-mid-width'), 10) || 340
            }));
        } catch (e) {}
    }

    function syncWorkspacePanels() {
        const readerView = $('readerView');
        const searchWs = $('dtSearchWorkspace');
        const booksPanel = $('dtBooksPanel');
        const splitLeft = $('dtSplitterLeft');
        const fihristPanel = $('fihristPanel');
        const splitMid = $('dtSplitterMiddle');

        const isReader = dtState.mode === 'reader';
        if (readerView) readerView.classList.toggle('hidden', !isReader);
        if (searchWs) searchWs.classList.toggle('hidden', isReader);

        if (booksPanel) booksPanel.classList.toggle('hidden', !dtState.booksOpen);
        if (splitLeft) splitLeft.classList.toggle('hidden', !dtState.booksOpen);

        if (fihristPanel) fihristPanel.classList.toggle('hidden', !dtState.fihristOpen);
        if (splitMid) splitMid.classList.toggle('hidden', !dtState.fihristOpen);

        const a = api();
        if (a && a.getState) {
            a.getState().fihristOpen = dtState.fihristOpen;
        }

        const btnBooks = $('dtBtnBooks');
        const btnSearch = $('dtBtnSearch');
        const btnReader = $('dtBtnReader');
        const btnFihrist = $('dtBtnToggleFihrist');
        const btnFs = $('dtBtnFullscreen');

        if (btnBooks) btnBooks.classList.toggle('active', isReader && dtState.booksOpen);
        if (btnSearch) btnSearch.classList.toggle('active', !isReader);
        if (btnReader) btnReader.classList.toggle('active', isReader && !dtState.booksOpen);
        if (btnFihrist) btnFihrist.classList.toggle('active', dtState.fihristOpen);
        if (btnFs) btnFs.classList.toggle('active', dtState.isFullscreen);

        saveLayoutState();
    }

    function setDesktopMode(mode) {
        dtState.mode = mode === 'search' ? 'search' : 'reader';
        syncWorkspacePanels();
        if (dtState.mode === 'search') {
            const inp = $('dtSearchInput');
            if (inp) setTimeout(function () { inp.focus(); inp.select(); }, 40);
        }
    }

    /* ==================== SOL PANEL: KİTAPLAR AKORDEON & İŞARETLER ==================== */
    function renderBooksAccordion(filterText) {
        const container = $('dtBooksAccordion');
        if (!container) return;
        const a = api();
        const st = a ? a.getState() : null;
        const activeId = st ? st.activeBookId : null;
        const progress = (st && st.persisted && st.persisted.progress) ? st.persisted.progress : {};

        const q = String(filterText || '').trim().toLocaleLowerCase('tr-TR');
        let html = '';

        cachedGroups.forEach(function (group) {
            if (!group || !Array.isArray(group.books) || group.books.length === 0) return;

            const filteredBooks = q
                ? group.books.filter(function (b) {
                    const disp = getBookDisplayInfo(b);
                    return (b.title || '').toLocaleLowerCase('tr-TR').indexOf(q) !== -1 ||
                        (b.shortTitle || '').toLocaleLowerCase('tr-TR').indexOf(q) !== -1 ||
                        (b.subtitle || '').toLocaleLowerCase('tr-TR').indexOf(q) !== -1 ||
                        (disp.title || '').toLocaleLowerCase('tr-TR').indexOf(q) !== -1;
                })
                : group.books;

            if (!filteredBooks || filteredBooks.length === 0) return;

            const isExpanded = q ? true : !!dtState.expandedBookGroups[group.id];
            const titleHtml = '<span class="dt-acc-title-text">' + escapeHtml(group.title) + '</span>';

            html += '<div class="dt-acc-group' + (isExpanded ? ' expanded' : '') + '" data-book-group="' + escapeHtml(group.id) + '">' +
                '<button class="dt-acc-header" type="button" data-toggle-group="' + escapeHtml(group.id) + '" aria-expanded="' + (isExpanded ? 'true' : 'false') + '" title="' + escapeHtml(group.title) + '">' +
                '<span class="dt-acc-title-wrap">' + titleHtml + '</span>' +
                '<span class="dt-acc-chevron-ring" aria-hidden="true"><svg class="dt-acc-chevron" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span>' +
                '</button>' +
                '<div class="dt-acc-body">';

            filteredBooks.forEach(function (b) {
                const isActive = b.id === activeId;
                const disp = getBookDisplayInfo(b);
                const rtlCls = disp.isRtl ? ' is-rtl' : '';
                const dirAttr = disp.isRtl ? ' dir="rtl" lang="' + disp.lang + '"' : ' dir="ltr" lang="tr"';
                html += '<button class="dt-book-item' + (isActive ? ' active' : '') + rtlCls + '" type="button" data-dt-open-book="' + escapeHtml(b.id) + '"' + dirAttr + ' title="' + escapeHtml(disp.title) + '">' +
                    '<span class="dt-book-item-label">' + escapeHtml(disp.title) + '</span>' +
                    '</button>';
            });

            html += '</div></div>';
        });

        container.innerHTML = html || '<div class="dt-book-empty-group">Eşleşen kitap bulunamadı.</div>';
    }

    function renderLeftBookmarks() {
        const container = $('dtBookmarksTree');
        if (!container || !global.RisaleFolders) return;
        const folders = global.RisaleFolders.loadFolders();
        if (!folders || folders.length === 0) {
            container.innerHTML = '<div class="dt-book-empty-group">Henüz yer işareti klasörü yok.</div>';
            return;
        }

        let html = '';
        folders.forEach(function (folder) {
            const items = Array.isArray(folder.items) ? folder.items : [];
            html += '<div class="dt-bm-folder-card">' +
                '<button class="dt-bm-folder-head" type="button" data-dt-open-folder="' + escapeHtml(folder.id) + '">' +
                '<span>📁 ' + escapeHtml(folder.name) + '</span>' +
                '<span class="dt-acc-count">' + items.length + '</span>' +
                '</button>';

            if (items.length > 0) {
                const sorted = items.slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
                html += '<div class="dt-bm-items-list">';
                sorted.forEach(function (bm) {
                    html += '<button class="dt-bm-entry" type="button" data-dt-bm-book="' + escapeHtml(bm.bookId) +
                        '" data-dt-bm-ch="' + (bm.chapterIndex || 0) +
                        '" data-dt-bm-page="' + escapeHtml(bm.page || '') +
                        '" data-dt-bm-block="' + escapeHtml(bm.blockId || '') + '">' +
                        '<span class="dt-bm-entry-top">' +
                        '<span>' + escapeHtml(bm.bookTitle || bm.bookId) + '</span>' +
                        (bm.page ? '<span class="dt-book-item-page">#' + escapeHtml(bm.page) + '</span>' : '') +
                        '</span>' +
                        '<span class="dt-bm-entry-sub">' + escapeHtml(bm.note || bm.chapterTitle || '') + '</span>' +
                        '</button>';
                });
                html += '</div>';
            }
            html += '</div>';
        });

        container.innerHTML = html;
    }

    function switchLeftTab(tab) {
        dtState.leftTab = tab === 'bookmarks' ? 'bookmarks' : 'books';
        const isBooks = dtState.leftTab === 'books';
        const tBooks = $('dtTabKitaplar');
        const tBm = $('dtTabIsaretler');
        const pBooks = $('dtBooksTabContent');
        const pBm = $('dtBookmarksTabContent');
        if (tBooks) {
            tBooks.classList.toggle('active', isBooks);
            tBooks.setAttribute('aria-selected', isBooks ? 'true' : 'false');
        }
        if (tBm) {
            tBm.classList.toggle('active', !isBooks);
            tBm.setAttribute('aria-selected', !isBooks ? 'true' : 'false');
        }
        if (pBooks) pBooks.classList.toggle('hidden', !isBooks);
        if (pBm) pBm.classList.toggle('hidden', isBooks);
        if (!isBooks) renderLeftBookmarks();
    }

    /* ==================== OKUMA ÜST BAŞLIK & ALT DURUM ÇUBUĞU ==================== */
    function syncReaderChrome() {
        const a = api();
        if (!a) return;
        const st = a.getState();
        const book = st.activeBook;
        const titleEl = $('dtReaderBookPageTitle');
        const secEl = $('dtReaderSectionTitle');
        const pageInput = $('dtPageInput');
        const progEl = $('dtPageProgressText');
        const zoomLbl = $('dtZoomLabel');

        if (book && book.meta) {
            const visiblePage = a.detectCurrentVisiblePage() || '';
            const ch = book.chapters && book.chapters[st.activeChapterIndex];
            const sectionTitle = ch ? ch.title : '';
            const disp = getBookDisplayInfo(book.meta);

            if (titleEl) {
                titleEl.textContent = disp.title + (visiblePage ? ' - ' + visiblePage : '');
                titleEl.classList.toggle('is-rtl', disp.isRtl);
                titleEl.setAttribute('dir', disp.isRtl ? 'rtl' : 'ltr');
            }
            if (secEl) {
                secEl.textContent = sectionTitle || '';
            }
            if (pageInput && document.activeElement !== pageInput) {
                pageInput.value = visiblePage || '';
            }

            const idx = a.ensureBookPageIndex(book);
            const totalUnits = idx && idx.pages ? idx.pages.length : 0;
            if (progEl && totalUnits > 0) {
                const snap = a.getFastScrollSnapshot();
                const curIdx = snap ? (snap.pageIdx + 1) : 1;
                progEl.textContent = curIdx + ' / ' + totalUnits;
            }

            // Paralel dil butonlarını senkronize et
            const pBar = $('dtParallelLangBar');
            const pOsm = $('dtBtnParallelOsm');
            const pAr = $('dtBtnParallelAr');
            const origOsm = $('btnReaderOsm');
            const origAr = $('btnReaderAr');
            const origWrap = $('readerLangButtons');
            const showParallel = origWrap && !origWrap.classList.contains('hidden');
            if (pBar) pBar.classList.toggle('hidden', !showParallel);
            if (pOsm && origOsm) {
                pOsm.classList.toggle('hidden', origOsm.classList.contains('hidden'));
                pOsm.textContent = origOsm.textContent === 'Tr' ? 'Türkçe' : (origOsm.textContent === 'Ar' ? 'Arapça' : 'Osmanlıca');
            }
            if (pAr && origAr) {
                pAr.classList.toggle('hidden', origAr.classList.contains('hidden'));
                pAr.textContent = origAr.textContent === 'Tr' ? 'Türkçe' : (origAr.textContent === 'Osm' ? 'Osmanlıca' : 'Arapça');
            }
        }

        if (global.RisaleSettings) {
            const p = global.RisaleSettings.getPrefs();
            if (zoomLbl) zoomLbl.textContent = (p.latinSize || 27) + ' pt';
            syncReaderZoomLayout(p.latinSize || 27);
            document.querySelectorAll('[data-dt-theme]').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.dtTheme === p.bgPreset);
            });
        }

        // Sol kitap listesindeki aktif kitap vurgusunu güncelle
        const acc = $('dtBooksAccordion');
        if (acc && st.activeBookId) {
            acc.querySelectorAll('.dt-book-item').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.dtOpenBook === st.activeBookId);
            });
        }
    }

    function stepReaderPage(delta) {
        const a = api();
        if (!a) return;
        const st = a.getState();
        if (!st.activeBook) return;
        const idx = a.ensureBookPageIndex(st.activeBook);
        const total = idx && idx.pages ? idx.pages.length : 0;
        if (total === 0) return;

        const snap = a.getFastScrollSnapshot();
        const curIdx = snap ? snap.pageIdx : 0;
        let nextIdx;
        if (delta === -Infinity) nextIdx = 0;
        else if (delta === Infinity) nextIdx = total - 1;
        else nextIdx = Math.max(0, Math.min(total - 1, curIdx + delta));

        a.jumpToFastScrollPage(nextIdx, 0, true);
        syncReaderChrome();
    }

    let wheelZoomHudTimer = null;
    let wheelPersistTimer = null;
    let wheelSessionRatio = null;
    let wheelSessionIdleTimer = null;

    function syncReaderZoomLayout(latinSize) {
        const size = Math.max(8, Math.min(48, Number(latinSize) || 27));
        const scale = size / 27;
        // Satır genişliği her zaman tam okuma alanını (100%) doldurur;
        // uzaklaştıkça (punto küçüldükçe) yan boşluk da hafifçe daralarak satıra daha fazla kelime sığar.
        const padX = Math.max(14, Math.min(32, Math.round(24 * scale)));
        document.documentElement.style.setProperty('--dt-reader-pad-x', padX + 'px');
    }

    function showDesktopZoomHud(latinSize, arabicSize) {
        const hud = $('pinchZoomHud');
        if (!hud) return;
        hud.textContent = 'Latin ' + latinSize + ' pt  •  Arabi ' + arabicSize + ' pt';
        hud.classList.remove('hidden');
        if (wheelZoomHudTimer) clearTimeout(wheelZoomHudTimer);
        wheelZoomHudTimer = setTimeout(function () {
            hud.classList.add('hidden');
            wheelZoomHudTimer = null;
        }, 900);
    }

    function findWheelAnchor(scrollEl, clientX, clientY) {
        if (!scrollEl) return null;
        const selector = '[data-block-id], [data-os-block-id], .split-ayet-card, p';
        let anchorEl = null;
        if (document.elementFromPoint) {
            const hit = document.elementFromPoint(clientX, clientY);
            if (hit && scrollEl.contains(hit)) {
                anchorEl = hit.closest(selector);
            }
        }
        if (!anchorEl) {
            const rect = scrollEl.getBoundingClientRect();
            const probeY = Math.max(rect.top + 8, Math.min(rect.bottom - 8, clientY));
            const nodes = scrollEl.querySelectorAll(selector);
            let bestDist = Infinity;
            for (let i = 0; i < nodes.length; i++) {
                const r = nodes[i].getBoundingClientRect();
                if (r.height === 0) continue;
                if (r.top <= probeY && r.bottom >= probeY) {
                    anchorEl = nodes[i];
                    break;
                }
                const d = Math.min(Math.abs(r.top - probeY), Math.abs(r.bottom - probeY));
                if (d < bestDist) {
                    bestDist = d;
                    anchorEl = nodes[i];
                }
            }
        }
        if (!anchorEl) return null;
        const ar = anchorEl.getBoundingClientRect();
        return {
            el: anchorEl,
            clientY: clientY,
            ratio: ar.height > 0 ? Math.max(0, Math.min(1, (clientY - ar.top) / ar.height)) : 0
        };
    }

    function applyZoomStep(deltaPt, options) {
        if (!global.RisaleSettings || !deltaPt) return;
        const opts = options || {};
        const p = global.RisaleSettings.getPrefs();
        const curLatin = p.latinSize || 27;
        const curArabic = p.arabicSize || 42;

        if (wheelSessionRatio === null) {
            wheelSessionRatio = Math.max(1.25, Math.min(2.0, curArabic / Math.max(8, curLatin)));
        }
        if (wheelSessionIdleTimer) clearTimeout(wheelSessionIdleTimer);
        wheelSessionIdleTimer = setTimeout(function () {
            wheelSessionRatio = null;
            wheelSessionIdleTimer = null;
        }, 650);

        const nextLatin = Math.max(8, Math.min(48, curLatin + deltaPt));
        const nextArabic = Math.max(12, Math.min(76, Math.round(nextLatin * wheelSessionRatio)));

        const scrollEl = opts.scrollEl || $('readerScrollContainer');
        const anchor = (opts.anchorX != null && opts.anchorY != null)
            ? findWheelAnchor(scrollEl, opts.anchorX, opts.anchorY)
            : null;

        const persistNow = opts.persist !== false;
        global.RisaleSettings.setFontSizesLive(nextLatin, nextArabic, persistNow);
        syncReaderZoomLayout(nextLatin);

        if (scrollEl && anchor && anchor.el && scrollEl.contains(anchor.el)) {
            const newRect = anchor.el.getBoundingClientRect();
            const newY = newRect.top + anchor.ratio * newRect.height;
            const shiftY = newY - anchor.clientY;
            if (Math.abs(shiftY) > 0.5) {
                scrollEl.scrollTop += shiftY;
            }
        }

        const zoomLbl = $('dtZoomLabel');
        if (zoomLbl) zoomLbl.textContent = nextLatin + ' pt';
        if (opts.showHud) showDesktopZoomHud(nextLatin, nextArabic);

        if (!persistNow) {
            if (wheelPersistTimer) clearTimeout(wheelPersistTimer);
            wheelPersistTimer = setTimeout(function () {
                global.RisaleSettings.setFontSizesLive(nextLatin, nextArabic, true);
                wheelPersistTimer = null;
            }, 260);
        }
    }

    function adjustZoom(deltaPt) {
        applyZoomStep(deltaPt, { persist: true, showHud: true });
        syncReaderChrome();
    }

    function bindCtrlWheelZoom() {
        let deltaAcc = 0;
        let accResetTimer = null;

        document.addEventListener('wheel', function (ev) {
            if (!ev.ctrlKey || ev.altKey) return;
            const settingsOpen = $('dtSettingsModal') && !$('dtSettingsModal').classList.contains('hidden');
            const katibOpen = $('dtKatibModal') && !$('dtKatibModal').classList.contains('hidden');
            const malumatOpen = $('dtMalumatModal') && !$('dtMalumatModal').classList.contains('hidden');
            if (settingsOpen || katibOpen || malumatOpen) return;

            const inSearchPreview = dtState.mode === 'search' && ev.target && ev.target.closest('#dtSearchPreviewBody');
            if (dtState.mode !== 'reader' && !inSearchPreview) return;

            ev.preventDefault();
            if (!ev.deltaY) return;

            const splitScroll = $('splitScrollContainer');
            const activeScroll = inSearchPreview
                ? $('dtSearchPreviewBody')
                : ((splitScroll && ev.target && splitScroll.contains(ev.target)) ? splitScroll : $('readerScrollContainer'));

            if (Math.abs(ev.deltaY) >= 50) {
                deltaAcc = 0;
                const step = ev.deltaY < 0 ? 2 : -2;
                applyZoomStep(step, {
                    persist: false,
                    showHud: true,
                    scrollEl: activeScroll,
                    anchorX: ev.clientX,
                    anchorY: ev.clientY
                });
                return;
            }

            deltaAcc += ev.deltaY;
            if (accResetTimer) clearTimeout(accResetTimer);
            accResetTimer = setTimeout(function () {
                deltaAcc = 0;
                accResetTimer = null;
            }, 180);

            if (Math.abs(deltaAcc) >= 24) {
                const step = deltaAcc < 0 ? 1 : -1;
                deltaAcc = 0;
                applyZoomStep(step, {
                    persist: false,
                    showHud: true,
                    scrollEl: activeScroll,
                    anchorX: ev.clientX,
                    anchorY: ev.clientY
                });
            }
        }, { passive: false });
    }

    function updateClock() {
        const el = $('dtLiveClock');
        if (!el) return;
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        el.textContent = hh + ':' + mm;
    }

    /* ==================== TAM EKRAN & ÇIKIŞ (TAURİ YEREL KÖPRÜSÜ) ==================== */
    async function toggleDesktopFullscreen() {
        const nextFs = !dtState.isFullscreen;
        const res = tauriInvoke('set_fullscreen', { fullscreen: nextFs });
        if (res && typeof res.then === 'function') {
            try {
                const actual = await res;
                dtState.isFullscreen = !!actual;
            } catch (e) {
                dtState.isFullscreen = nextFs;
            }
        } else {
            try {
                if (nextFs && document.documentElement.requestFullscreen) {
                    await document.documentElement.requestFullscreen();
                } else if (!nextFs && document.fullscreenElement && document.exitFullscreen) {
                    await document.exitFullscreen();
                }
            } catch (e) {}
            dtState.isFullscreen = nextFs;
        }

        document.body.classList.toggle('dt-native-fullscreen', dtState.isFullscreen);
        const pill = $('dtFullscreenExitPill');
        if (pill) pill.classList.toggle('hidden', !dtState.isFullscreen);
        syncWorkspacePanels();
    }

    function exitDesktopApp() {
        const a = api();
        if (a && typeof a.flushBookPositionNow === 'function') {
            a.flushBookPositionNow();
        }
        saveLayoutState();
        const res = tauriInvoke('exit_app');
        if (!res) {
            try { global.close(); } catch (e) {}
            if (a && a.showToast) a.showToast('Uygulama kapatılabilir.');
        }
    }

    /* ==================== SÜTUN AYIRICI SÜRÜKLEME (RESIZABLE SPLITTERS) ==================== */
    function bindVerticalSplitter(splitterId, cssVarName, targetElId, minW, maxW) {
        const handle = $(splitterId);
        if (!handle) return;

        let dragging = false;
        let startX = 0;
        let startW = 0;

        handle.addEventListener('mousedown', function (ev) {
            const target = $(targetElId) || document.querySelector(targetElId);
            if (!target) return;
            ev.preventDefault();
            dragging = true;
            startX = ev.clientX;
            startW = target.getBoundingClientRect().width;
            handle.classList.add('dragging');
            document.body.classList.add('dt-resizing-cols');
        });

        window.addEventListener('mousemove', function (ev) {
            if (!dragging) return;
            const nextW = Math.max(minW, Math.min(maxW, Math.round(startW + (ev.clientX - startX))));
            document.documentElement.style.setProperty(cssVarName, nextW + 'px');
        });

        window.addEventListener('mouseup', function () {
            if (!dragging) return;
            dragging = false;
            handle.classList.remove('dragging');
            document.body.classList.remove('dt-resizing-cols');
            saveLayoutState();
        });
    }

    /* ==================== KELİME TAHARRİ (3 SÜTUNLU ARAMA MOTORU) ==================== */
    function initSelectedSearchBooks() {
        dtState.selectedBookIds.clear();
        cachedGroups.forEach(function (g) {
            if (dtState.selectedSearchGroups[g.id]) {
                g.books.forEach(function (b) { dtState.selectedBookIds.add(b.id); });
            }
        });
    }

    function renderSearchBookTree() {
        const container = $('dtSearchBookTree');
        if (!container) return;

        let html = '';
        cachedGroups.forEach(function (g) {
            if (!g || !Array.isArray(g.books) || g.books.length === 0) return;
            const total = g.books.length;
            let checkedCount = 0;
            g.books.forEach(function (b) {
                if (dtState.selectedBookIds.has(b.id)) checkedCount++;
            });
            const allChecked = total > 0 && checkedCount === total;
            const partial = checkedCount > 0 && checkedCount < total;
            const expanded = !!dtState.expandedSearchGroups[g.id];

            html += '<div class="dt-sb-group" data-sb-group="' + escapeHtml(g.id) + '">' +
                '<div class="dt-sb-group-row">' +
                '<button class="dt-sb-expand" type="button" data-sb-toggle="' + escapeHtml(g.id) + '" aria-label="Grubu aç/kapat">' + (expanded ? '−' : '+') + '</button>' +
                '<label class="dt-sb-group-label">' +
                '<input type="checkbox" class="dt-sb-group-chk" data-sb-gchk="' + escapeHtml(g.id) + '"' + (allChecked ? ' checked' : '') + (partial ? ' data-indeterminate="1"' : '') + (total === 0 ? ' disabled' : '') + ' />' +
                '<span>' + escapeHtml(g.searchTitle || g.title) + ' (' + total + ')</span>' +
                '</label>' +
                '</div>';

            if (total > 0) {
                html += '<div class="dt-sb-children' + (expanded ? '' : ' hidden') + '">';
                g.books.forEach(function (b) {
                    const isChk = dtState.selectedBookIds.has(b.id);
                    const disp = getBookDisplayInfo(b);
                    html += '<label class="dt-sb-book-label' + (disp.isRtl ? ' is-rtl' : '') + '">' +
                        '<input type="checkbox" class="dt-sb-book-chk" data-sb-bchk="' + escapeHtml(b.id) + '" data-sb-parent="' + escapeHtml(g.id) + '"' + (isChk ? ' checked' : '') + ' />' +
                        '<span' + (disp.isRtl ? ' dir="rtl" lang="' + disp.lang + '"' : '') + '>' + escapeHtml(disp.title) + '</span>' +
                        '</label>';
                });
                html += '</div>';
            }
            html += '</div>';
        });

        container.innerHTML = html;
        container.querySelectorAll('input[data-indeterminate="1"]').forEach(function (cb) {
            cb.indeterminate = true;
        });
    }

    function loadSearchHistory() {
        try {
            const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (e) {
            return [];
        }
    }

    function saveSearchHistory(term) {
        const clean = String(term || '').trim();
        if (!clean) return;
        const list = loadSearchHistory().filter(function (item) { return item !== clean; });
        list.unshift(clean);
        try {
            localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list.slice(0, 18)));
        } catch (e) {}
    }

    function renderSearchHistoryMenu() {
        const menu = $('dtSearchHistoryMenu');
        if (!menu) return;
        const list = loadSearchHistory();
        if (list.length === 0) {
            menu.innerHTML = '<div class="dt-book-empty-group">Son arama kaydı yok.</div>';
            return;
        }
        menu.innerHTML = list.map(function (q) {
            return '<button class="dt-history-item" type="button" data-dt-hist="' + escapeHtml(q) + '">' + escapeHtml(q) + '</button>';
        }).join('');
    }

    function renderInlineVirtualKeyboard(layoutName) {
        const rowsEl = $('dtSearchVkRows');
        if (!rowsEl) return;
        dtState.searchVkMode = layoutName === 'ottoman' ? 'ottoman' : 'arabic';
        document.querySelectorAll('[data-dt-vk]').forEach(function (b) {
            b.classList.toggle('active', b.dataset.dtVk === dtState.searchVkMode);
        });
        const rows = VK_LAYOUTS[dtState.searchVkMode] || VK_LAYOUTS.arabic;
        let html = '';
        rows.forEach(function (row) {
            html += '<div class="dt-vk-row">';
            row.forEach(function (ch) {
                html += '<button class="dt-vk-key" type="button" data-dt-vk-char="' + escapeHtml(ch) + '">' + escapeHtml(ch) + '</button>';
            });
            html += '</div>';
        });
        html += '<div class="dt-vk-row">' +
            '<button class="dt-vk-key dt-vk-key-action" type="button" data-dt-vk-act="space">Boşluk</button>' +
            '<button class="dt-vk-key dt-vk-key-action" type="button" data-dt-vk-act="backspace">⌫ Sil</button>' +
            '<button class="dt-vk-key dt-vk-key-action" type="button" data-dt-vk-act="clear">Temizle</button>' +
            '</div>';
        rowsEl.innerHTML = html;
    }

    function insertVkIntoSearchInput(text) {
        const inp = $('dtSearchInput');
        if (!inp) return;
        const start = typeof inp.selectionStart === 'number' ? inp.selectionStart : inp.value.length;
        const end = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : start;
        inp.value = inp.value.slice(0, start) + text + inp.value.slice(end);
        const next = start + text.length;
        inp.focus();
        try { inp.setSelectionRange(next, next); } catch (e) {}
    }

    function switchDesktopSearchTab(tab) {
        dtState.searchTab = tab;
        document.querySelectorAll('[data-dt-stab]').forEach(function (btn) {
            const act = btn.dataset.dtStab === tab;
            btn.classList.toggle('active', act);
            btn.setAttribute('aria-selected', act ? 'true' : 'false');
        });
        const inp = $('dtSearchInput');
        const isAr = tab === 'ararama' || tab === 'arindeks';
        if (inp) {
            inp.classList.toggle('is-rtl', isAr);
            inp.setAttribute('dir', isAr ? 'rtl' : 'ltr');
            inp.placeholder = isAr
                ? 'Arapça / Osmanlıca ibare yazın (örn: بسم الله)...'
                : (tab === 'indeks' ? 'Fihrist başlığı ara (örn: Birinci Mektub)...' : 'Aranacak kelime veya ibare...');
        }
    }

    function getSelectedMatchMode() {
        const checked = document.querySelector('input[name="dtMatchMode"]:checked');
        return checked ? checked.value : 'sentence';
    }

    function cancelDesktopSearch() {
        if (dtState.searchCancelToken) {
            dtState.searchCancelToken.canceled = true;
            dtState.searchCancelToken = null;
        }
        const stopBtn = $('dtBtnStopSearch');
        const runBtn = $('dtBtnRunSearch');
        const progWrap = $('dtSearchProgressWrap');
        if (stopBtn) stopBtn.classList.add('hidden');
        if (runBtn) runBtn.disabled = false;
        if (progWrap) progWrap.classList.add('hidden');
    }

    async function runDesktopSearch() {
        const inp = $('dtSearchInput');
        const summaryEl = $('dtSearchSummary');
        const listEl = $('dtSearchResultsList');
        const progWrap = $('dtSearchProgressWrap');
        const progBar = $('dtSearchProgressBar');
        const stopBtn = $('dtBtnStopSearch');
        const runBtn = $('dtBtnRunSearch');
        if (!inp || !global.RisaleSearch) return;

        const query = inp.value.trim();
        const isIndexTab = dtState.searchTab === 'indeks' || dtState.searchTab === 'arindeks';
        if (!query && !isIndexTab) {
            if (summaryEl) summaryEl.textContent = 'Lütfen aranacak bir kelime yazın.';
            inp.focus();
            return;
        }

        const selectedIds = Array.from(dtState.selectedBookIds);
        if (selectedIds.length === 0) {
            if (summaryEl) summaryEl.textContent = 'Lütfen sol alttan en az bir kitap grubu seçin.';
            return;
        }

        if (query) saveSearchHistory(query);
        cancelDesktopSearch();

        const token = { canceled: false };
        dtState.searchCancelToken = token;
        dtState.searchFlatResults = [];
        dtState.selectedSearchIdx = -1;

        if (stopBtn) stopBtn.classList.remove('hidden');
        if (runBtn) runBtn.disabled = true;
        if (progWrap) progWrap.classList.remove('hidden');
        if (progBar) progBar.style.width = '4%';
        if (summaryEl) summaryEl.textContent = 'Taranıyor...';
        if (listEl) listEl.innerHTML = '<div class="dt-search-placeholder"><div class="dt-placeholder-title">Aranıyor...</div><div class="dt-placeholder-desc">Seçili eserler taranıyor, lütfen bekleyin.</div></div>';

        const matchMode = getSelectedMatchMode();
        const ignoreCircumflex = !!($('dtChkIgnoreCircumflex') && $('dtChkIgnoreCircumflex').checked);
        const ignoreApostrophe = !!($('dtChkIgnoreApostrophe') && $('dtChkIgnoreApostrophe').checked);
        const wholeWord = !!($('dtChkWholeWord') && $('dtChkWholeWord').checked);
        const ignoreHarakat = !!($('dtChkIgnoreHarakat') && $('dtChkIgnoreHarakat').checked);

        const onProgress = function (p) {
            if (token.canceled) return;
            const pct = p.total > 0 ? Math.round((p.current / p.total) * 100) : 0;
            if (progBar) progBar.style.width = Math.max(4, pct) + '%';
            if (summaryEl) {
                summaryEl.textContent = 'Taranıyor (' + p.current + '/' + p.total + '): ' + p.bookTitle + ' • ' + p.hitsSoFar + ' sonuç';
            }
        };

        try {
            let result;
            if (dtState.searchTab === 'arama') {
                result = await global.RisaleSearch.searchTurkish(query, {
                    bookIds: selectedIds,
                    matchMode: matchMode,
                    ignoreCircumflex: ignoreCircumflex,
                    ignoreApostrophe: ignoreApostrophe,
                    wholeWord: wholeWord,
                    onProgress: onProgress,
                    cancelToken: token
                });
            } else if (dtState.searchTab === 'ararama') {
                result = await global.RisaleSearch.searchArabic(query, {
                    bookIds: selectedIds,
                    matchMode: matchMode,
                    ignoreHarakat: ignoreHarakat,
                    wholeWord: wholeWord,
                    onProgress: onProgress,
                    cancelToken: token
                });
            } else if (dtState.searchTab === 'indeks') {
                result = await global.RisaleSearch.searchFihristIndex(query, {
                    bookIds: selectedIds,
                    arabicMode: false,
                    matchMode: matchMode,
                    onProgress: onProgress,
                    cancelToken: token
                });
            } else {
                result = await global.RisaleSearch.searchFihristIndex(query, {
                    bookIds: selectedIds,
                    arabicMode: true,
                    matchMode: matchMode,
                    onProgress: onProgress,
                    cancelToken: token
                });
            }

            if (token.canceled) {
                if (summaryEl) summaryEl.textContent = 'Arama durduruldu.';
                return;
            }

            renderDesktopSearchResults(result);
        } catch (err) {
            if (summaryEl) summaryEl.textContent = 'Arama sırasında bir hata oluştu.';
            console.error(err);
        } finally {
            if (dtState.searchCancelToken === token) {
                dtState.searchCancelToken = null;
            }
            if (stopBtn) stopBtn.classList.add('hidden');
            if (runBtn) runBtn.disabled = false;
            if (progWrap) progWrap.classList.add('hidden');
        }
    }

    function renderDesktopSearchResults(result) {
        const summaryEl = $('dtSearchSummary');
        const listEl = $('dtSearchResultsList');
        if (!listEl) return;

        const flat = [];
        let html = '';
        const booksWithHits = (result.bookResults || []).filter(function (br) {
            return br.matches && br.matches.length > 0;
        });

        if (booksWithHits.length === 0) {
            if (summaryEl) summaryEl.textContent = '0 sonuç bulundu.';
            listEl.innerHTML = '<div class="dt-search-placeholder"><div class="dt-placeholder-icon">📄</div><div class="dt-placeholder-title">Sonuç Bulunamadı</div><div class="dt-placeholder-desc">Farklı bir arama şekli veya daha fazla eser grubu seçerek tekrar deneyebilirsiniz.</div></div>';
            resetSearchPreview();
            return;
        }

        const MAX_RENDER = 450;
        let renderedCount = 0;

        for (let bi = 0; bi < booksWithHits.length; bi++) {
            const br = booksWithHits[bi];
            html += '<div class="dt-res-group-head"><span>' + escapeHtml(br.bookTitle) + '</span><span>' + br.totalCount + '</span></div>';

            for (let mi = 0; mi < br.matches.length; mi++) {
                if (renderedCount >= MAX_RENDER) break;
                const m = br.matches[mi];
                const idx = flat.length;
                flat.push(m);
                renderedCount++;

                const rtlCls = m.isRtlSnippet ? ' is-rtl' : '';
                const pageTag = m.page ? ('#' + m.page) : ('Bölüm ' + ((m.chapterIndex || 0) + 1));
                html += '<button class="dt-res-card" type="button" data-dt-res-idx="' + idx + '">' +
                    '<div class="dt-res-card-top">' +
                    '<span class="dt-res-section">' + escapeHtml(m.sectionTitle || br.bookTitle) + '</span>' +
                    '<span class="dt-res-page-pill">' + escapeHtml(pageTag) + '</span>' +
                    '</div>' +
                    '<div class="dt-res-snippet' + rtlCls + '">' + m.snippetHtml + '</div>' +
                    '</button>';
            }
            if (renderedCount >= MAX_RENDER) break;
        }

        dtState.searchFlatResults = flat;
        if (summaryEl) {
            summaryEl.textContent = result.totalHits + ' eşleşme • ' + booksWithHits.length + ' eserde' +
                (result.totalHits > MAX_RENDER ? ' (ilk ' + MAX_RENDER + ' gösteriliyor)' : '');
        }
        listEl.innerHTML = html;

        if (flat.length > 0) {
            selectSearchResult(0);
        }
    }

    function resetSearchPreview() {
        const titleEl = $('dtSearchPreviewTitle');
        const metaEl = $('dtSearchPreviewMeta');
        const openBtn = $('dtBtnOpenPreviewInReader');
        const bodyEl = $('dtSearchPreviewBody');
        if (titleEl) titleEl.textContent = 'Sonuç Önizlemesi';
        if (metaEl) metaEl.textContent = 'Bir sonuç seçtiğinizde tam bağlam burada görünür.';
        if (openBtn) openBtn.classList.add('hidden');
        if (bodyEl) bodyEl.innerHTML = '<div class="dt-preview-empty">Listeden bir arama sonucuna tıklayarak önizleyin; çift tıklayarak doğrudan okuma sayfasına geçebilirsiniz.</div>';
    }

    async function selectSearchResult(idx) {
        const m = dtState.searchFlatResults[idx];
        if (!m) return;
        dtState.selectedSearchIdx = idx;

        const listEl = $('dtSearchResultsList');
        if (listEl) {
            listEl.querySelectorAll('.dt-res-card.active').forEach(function (c) { c.classList.remove('active'); });
            const activeCard = listEl.querySelector('[data-dt-res-idx="' + idx + '"]');
            if (activeCard) activeCard.classList.add('active');
        }

        const titleEl = $('dtSearchPreviewTitle');
        const metaEl = $('dtSearchPreviewMeta');
        const openBtn = $('dtBtnOpenPreviewInReader');
        const bodyEl = $('dtSearchPreviewBody');

        if (titleEl) titleEl.textContent = m.bookTitle + (m.page ? ' — Sayfa #' + m.page : '');
        if (metaEl) metaEl.textContent = m.sectionTitle || '';
        if (openBtn) openBtn.classList.remove('hidden');

        if (!bodyEl) return;
        bodyEl.innerHTML = '<div class="dt-preview-empty">Önizleme yükleniyor...</div>';

        try {
            const book = await global.RisaleParser.loadBook(m.bookId);
            const ch = book && book.chapters ? book.chapters[m.chapterIndex || 0] : null;
            const blocks = ch && ch.blocks ? ch.blocks : [];

            let focusIdx = -1;
            if (m.blockId) {
                focusIdx = blocks.findIndex(function (b) { return b.id === m.blockId; });
            } else if (typeof m.anchorIndex === 'number') {
                focusIdx = blocks.findIndex(function (b) { return b.anchorIndex === m.anchorIndex; });
            }
            if (focusIdx < 0) focusIdx = 0;

            const start = Math.max(0, focusIdx - 2);
            const end = Math.min(blocks.length - 1, focusIdx + 4);
            let inner = '';
            for (let i = start; i <= end; i++) {
                const b = blocks[i];
                if (!b || b.type === 'divider') continue;
                if (i === focusIdx && m.ranges && m.ranges.length > 0 && !m.isIndexMatch) {
                    inner += '<div class="dt-prev-focus-block">' + global.RisaleParser.renderBlockHtml(b, m.ranges) + '</div>';
                } else {
                    inner += global.RisaleParser.renderBlockHtml(b, null);
                }
            }
            const dirAttr = (book && book.meta && book.meta.rtlBook) ? ' dir="rtl"' : '';
            bodyEl.innerHTML = '<div class="dt-preview-paper"' + dirAttr + '>' + (inner || m.snippetHtml) + '</div>';
        } catch (err) {
            bodyEl.innerHTML = '<div class="dt-preview-paper"><div class="dt-prev-focus-block">' + m.snippetHtml + '</div></div>';
        }
    }

    async function openSearchResultInReader(idx) {
        const m = dtState.searchFlatResults[idx];
        const a = api();
        if (!m || !a) return;

        setDesktopMode('reader');
        await a.openBook(m.bookId, {
            chapterIndex: m.chapterIndex || 0,
            blockId: m.blockId || undefined,
            anchorIndex: typeof m.anchorIndex === 'number' ? m.anchorIndex : undefined,
            targetPage: m.page || undefined,
            highlightRanges: (!m.isIndexMatch && m.ranges) ? m.ranges : null,
            openFihrist: dtState.fihristOpen
        });
        syncWorkspacePanels();
        syncReaderChrome();
    }

    /* ==================== AYARLAR PENCERESİ (CANLI ÖNİZLEME + TAMAM/İPTAL) ==================== */
    function populateSettingsSizeDropdowns() {
        function fill(id, min, max, step) {
            const sel = $(id);
            if (!sel || sel.options.length > 0) return;
            for (let v = min; v <= max; v += step) {
                const opt = document.createElement('option');
                opt.value = String(v);
                opt.textContent = String(v);
                sel.appendChild(opt);
            }
        }
        fill('dtSetLatinSize', 8, 48, 1);
        fill('dtSetArabicSize', 12, 76, 2);
        fill('dtSetMehazSize', 8, 28, 1);
    }

    function renderSettingsLivePreview(draft) {
        if (!draft || !global.RisaleSettings) return;
        const profiles = global.RisaleSettings.getProfiles();
        const preset = profiles.bg[draft.bgPreset] || profiles.bg.cream;
        const latinP = profiles.latin[draft.latinFont] || profiles.latin.souvenir;
        const arabicP = profiles.arabic[draft.arabicFont] || profiles.arabic.klasik;
        const mehazP = profiles.latin[draft.mehazFont] || profiles.latin.souvenir;

        const box = $('dtSettingsLivePreview');
        const ar1 = $('dtPrevArabic1');
        const ar2 = $('dtPrevArabic2');
        const head = $('dtPrevHeading');
        const lat = $('dtPrevLatin');
        const meh = $('dtPrevMehaz');
        if (!box) return;

        const latinColor = draft.latinColorCustom ? draft.latinColor : preset.defaultText;
        const arabicColor = draft.arabicColorCustom ? draft.arabicColor : preset.defaultArabic;
        const harakaColor = draft.harakaSameAsText ? arabicColor : (draft.harakaColor || '#0000cc');
        const mehazColor = draft.mehazColorCustom ? draft.mehazColor : preset.defaultHasiye;

        box.style.background = preset.bg;

        [ar1, ar2].forEach(function (el) {
            if (!el) return;
            el.style.fontFamily = arabicP.family;
            el.style.fontSize = (draft.arabicSize || 42) + 'px';
            el.style.color = arabicColor;
            if (arabicP.dualLayer) {
                const rawText = el.getAttribute('data-orig-ar') || el.textContent;
                el.setAttribute('data-orig-ar', rawText);
                el.innerHTML = rawText.split(/\s+/).map(function (w) {
                    return '<span class="rn-ar-w" data-ar-text="' + escapeHtml(w) + '" style="font-family:' + arabicP.family + ';color:' + arabicColor + ';--reader-arabic-haraka-family:' + arabicP.harakaFamily + ';--reader-haraka-color:' + harakaColor + '">' + escapeHtml(w) + '</span>';
                }).join(' ');
            } else {
                const rawText = el.getAttribute('data-orig-ar') || el.textContent;
                el.setAttribute('data-orig-ar', rawText);
                el.textContent = rawText;
            }
        });

        if (head) {
            head.style.fontFamily = latinP.family;
            head.style.fontSize = Math.round((draft.latinSize || 27) * 1.05) + 'px';
            head.style.color = latinColor;
        }
        if (lat) {
            lat.style.fontFamily = latinP.family;
            lat.style.fontSize = (draft.latinSize || 27) + 'px';
            lat.style.color = latinColor;
            lat.style.fontWeight = draft.latinStyle === 'bold' ? '700' : '400';
            lat.style.fontStyle = draft.latinStyle === 'italic' ? 'italic' : 'normal';
            lat.style.lineHeight = String(draft.lineHeight || 1.28);
            lat.style.textAlign = draft.textAlign || 'left';
        }
        if (meh) {
            meh.style.fontFamily = mehazP.family;
            meh.style.fontSize = (draft.mehazSize || 15) + 'px';
            meh.style.color = mehazColor;
            meh.style.fontStyle = draft.hasiyeStyle === 'italic' ? 'italic' : 'normal';
        }
    }

    function syncSettingsModalFromDraft() {
        const d = dtState.settingsDraft;
        if (!d || !global.RisaleSettings) return;
        const profiles = global.RisaleSettings.getProfiles();
        const preset = profiles.bg[d.bgPreset] || profiles.bg.cream;

        const setV = function (id, v) { const n = $(id); if (n) n.value = String(v); };
        const setT = function (id, t) { const n = $(id); if (n) n.textContent = t; };

        setV('dtSetLatinFont', d.latinFont || 'souvenir');
        setV('dtSetLatinSize', d.latinSize || 27);
        setV('dtSetLatinColor', d.latinColorCustom ? d.latinColor : preset.defaultText);

        setV('dtSetArabicFont', d.arabicFont || 'klasik');
        const arSizeRounded = Math.round((d.arabicSize || 42) / 2) * 2;
        setV('dtSetArabicSize', Math.max(12, Math.min(76, arSizeRounded)));
        setV('dtSetArabicColor', d.arabicColorCustom ? d.arabicColor : preset.defaultArabic);
        setV('dtSetHarakaColor', d.harakaColor || '#0000cc');
        const sameChk = $('dtSetHarakaSame');
        if (sameChk) sameChk.checked = !!d.harakaSameAsText;
        const harColor = $('dtSetHarakaColor');
        if (harColor) harColor.disabled = !!d.harakaSameAsText;

        setV('dtSetMehazFont', d.mehazFont || 'souvenir');
        setV('dtSetMehazSize', d.mehazSize || 15);
        setV('dtSetMehazColor', d.mehazColorCustom ? d.mehazColor : preset.defaultHasiye);
        setV('dtSetOttomanFont', d.ottomanFont || 'klasik-nesih');

        document.querySelectorAll('[data-dt-lstyle]').forEach(function (b) {
            b.classList.toggle('active', b.dataset.dtLstyle === (d.latinStyle || 'normal'));
        });
        document.querySelectorAll('[data-dt-align]').forEach(function (b) {
            b.classList.toggle('active', b.dataset.dtAlign === (d.textAlign || 'left'));
        });
        document.querySelectorAll('[data-dt-bg]').forEach(function (b) {
            b.classList.toggle('active', b.dataset.dtBg === (d.bgPreset || 'cream'));
        });

        setV('dtSetLineHeight', d.lineHeight || 1.28);
        setT('dtSetLineHeightVal', Number(d.lineHeight || 1.28).toFixed(2));
        setV('dtSetParaGap', d.paragraphSpacing || 9);
        setT('dtSetParaGapVal', (d.paragraphSpacing || 9) + ' px');
        setV('dtSetMarginH', d.marginStart || 7);
        setT('dtSetMarginHVal', (d.marginStart || 7) + ' px');
        setV('dtSetMarginTop', d.marginTop || 12);
        setT('dtSetMarginTopVal', (d.marginTop || 12) + ' px');
        setV('dtSetBrightness', d.brightness || 100);
        setT('dtSetBrightnessVal', (d.brightness || 100) + '%');
        setV('dtSetWarmth', d.warmth || 0);
        setT('dtSetWarmthVal', (d.warmth || 0) + '%');

        const startChk = $('dtSetStartupLastBook');
        if (startChk) startChk.checked = d.startupLastBook !== false;
        setV('dtSetDefaultPageChunk', d.defaultPageChunk || 20);
        setV('dtSetSpeedMode', d.startupSpeedMode || 'fast');

        renderSettingsLivePreview(d);
    }

    function openDesktopSettingsModal() {
        if (!global.RisaleSettings) return;
        populateSettingsSizeDropdowns();
        dtState.settingsSnapshot = global.RisaleSettings.getPrefs();
        dtState.settingsDraft = Object.assign({}, dtState.settingsSnapshot);
        syncSettingsModalFromDraft();
        switchSettingsModalTab('fonts');
        const bd = $('dtSettingsBackdrop');
        const mod = $('dtSettingsModal');
        if (bd) bd.classList.remove('hidden');
        if (mod) mod.classList.remove('hidden');
    }

    function closeDesktopSettingsModal(commit) {
        const bd = $('dtSettingsBackdrop');
        const mod = $('dtSettingsModal');
        if (bd) bd.classList.add('hidden');
        if (mod) mod.classList.add('hidden');

        if (global.RisaleSettings) {
            if (commit && dtState.settingsDraft) {
                global.RisaleSettings.updatePref(dtState.settingsDraft);
                const a = api();
                if (a && dtState.settingsDraft.defaultPageChunk) {
                    a.setPageChunkSize(dtState.settingsDraft.defaultPageChunk);
                    const psSel = $('dtPageSizeSelect');
                    if (psSel) psSel.value = String(dtState.settingsDraft.defaultPageChunk);
                }
                if (a && a.showToast) a.showToast('Ayarlar kaydedildi');
            } else if (dtState.settingsSnapshot) {
                global.RisaleSettings.updatePref(dtState.settingsSnapshot);
            }
        }
        dtState.settingsSnapshot = null;
        dtState.settingsDraft = null;
        syncReaderChrome();
    }

    function switchSettingsModalTab(tab) {
        document.querySelectorAll('[data-dt-set-tab]').forEach(function (b) {
            const act = b.dataset.dtSetTab === tab;
            b.classList.toggle('active', act);
            b.setAttribute('aria-selected', act ? 'true' : 'false');
        });
        const panes = {
            fonts: $('dtSetTabFonts'),
            paragraph: $('dtSetTabParagraph'),
            startup: $('dtSetTabStartup')
        };
        Object.keys(panes).forEach(function (k) {
            if (panes[k]) panes[k].classList.toggle('hidden', k !== tab);
        });
    }

    /* ==================== KÂTİB & MALUMAT MODALLARI ==================== */
    function openKatibModal() {
        const ta = $('dtKatibTextarea');
        if (ta) {
            try {
                ta.value = localStorage.getItem(KATIB_STORAGE_KEY) || '';
            } catch (e) {}
        }
        const bd = $('dtKatibBackdrop');
        const mod = $('dtKatibModal');
        if (bd) bd.classList.remove('hidden');
        if (mod) mod.classList.remove('hidden');
        if (ta) setTimeout(function () { ta.focus(); }, 40);
    }

    function closeKatibModal() {
        const bd = $('dtKatibBackdrop');
        const mod = $('dtKatibModal');
        if (bd) bd.classList.add('hidden');
        if (mod) mod.classList.add('hidden');
    }

    function openMalumatModal() {
        const statsEl = $('dtAboutCatalogStats');
        if (statsEl) {
            const totalBooks = (global.BOOKS_CATALOG || []).length;
            statsEl.textContent = 'Kütüphane: ' + totalBooks + ' eser (Türkçe Külliyat, Osmanlıca, Arapça, Kur\'an-ı Kerim, Tefsir, Hadis Şerhleri, İlmihal ve Ezkar)';
        }
        const bd = $('dtMalumatBackdrop');
        const mod = $('dtMalumatModal');
        if (bd) bd.classList.remove('hidden');
        if (mod) mod.classList.remove('hidden');
    }

    function closeMalumatModal() {
        const bd = $('dtMalumatBackdrop');
        const mod = $('dtMalumatModal');
        if (bd) bd.classList.add('hidden');
        if (mod) mod.classList.add('hidden');
    }

    /* ==================== TÜM OLAY BAĞLANTILARI ==================== */
    function bindDesktopEvents() {
        // 1. Üst Araç Çubuğu
        const btnBooks = $('dtBtnBooks');
        if (btnBooks) {
            btnBooks.addEventListener('click', function () {
                if (dtState.mode !== 'reader') {
                    dtState.booksOpen = true;
                    setDesktopMode('reader');
                } else {
                    dtState.booksOpen = !dtState.booksOpen;
                    syncWorkspacePanels();
                }
            });
        }
        const btnSearch = $('dtBtnSearch');
        if (btnSearch) {
            btnSearch.addEventListener('click', function () {
                setDesktopMode(dtState.mode === 'search' ? 'reader' : 'search');
            });
        }
        const btnFs = $('dtBtnFullscreen');
        if (btnFs) btnFs.addEventListener('click', toggleDesktopFullscreen);

        const fsExit = $('dtFullscreenExitPill');
        if (fsExit) fsExit.addEventListener('click', toggleDesktopFullscreen);

        const btnReader = $('dtBtnReader');
        if (btnReader) {
            btnReader.addEventListener('click', function () {
                setDesktopMode('reader');
            });
        }
        const btnSettings = $('dtBtnSettings');
        if (btnSettings) btnSettings.addEventListener('click', openDesktopSettingsModal);

        const btnKatib = $('dtBtnKatib');
        if (btnKatib) btnKatib.addEventListener('click', openKatibModal);

        const btnLugat = $('dtBtnLugat');
        if (btnLugat) {
            btnLugat.addEventListener('click', function () {
                const a = api();
                if (a && a.openLugatSearchModal) a.openLugatSearchModal('');
            });
        }
        const btnMalumat = $('dtBtnMalumat');
        if (btnMalumat) btnMalumat.addEventListener('click', openMalumatModal);

        const btnExit = $('dtBtnExit');
        if (btnExit) btnExit.addEventListener('click', exitDesktopApp);

        // 2. Sol Panel (Kitaplar / İşaretler)
        const btnCloseBooks = $('dtBtnCloseBooks');
        if (btnCloseBooks) {
            btnCloseBooks.addEventListener('click', function () {
                dtState.booksOpen = false;
                syncWorkspacePanels();
            });
        }
        const btnCloseFihrist = $('btnCloseFihrist');
        if (btnCloseFihrist) {
            btnCloseFihrist.addEventListener('click', function () {
                dtState.fihristOpen = false;
                syncWorkspacePanels();
            });
        }
        document.querySelectorAll('[data-left-tab]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                switchLeftTab(btn.dataset.leftTab);
            });
        });

        const bookFilter = $('dtBookFilterInput');
        if (bookFilter) {
            bookFilter.addEventListener('input', function () {
                renderBooksAccordion(bookFilter.value);
            });
        }

        const acc = $('dtBooksAccordion');
        if (acc) {
            acc.addEventListener('click', function (ev) {
                const toggleBtn = ev.target.closest('[data-toggle-group]');
                if (toggleBtn) {
                    const gid = toggleBtn.dataset.toggleGroup;
                    dtState.expandedBookGroups[gid] = !dtState.expandedBookGroups[gid];
                    const grpEl = toggleBtn.closest('.dt-acc-group');
                    if (grpEl) {
                        const exp = !!dtState.expandedBookGroups[gid];
                        grpEl.classList.toggle('expanded', exp);
                        toggleBtn.setAttribute('aria-expanded', exp ? 'true' : 'false');
                        if (exp && typeof grpEl.scrollIntoView === 'function') {
                            grpEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                        }
                    }
                    return;
                }
                const bookBtn = ev.target.closest('[data-dt-open-book]');
                if (bookBtn) {
                    const bookId = bookBtn.dataset.dtOpenBook;
                    const a = api();
                    if (a && bookId) {
                        setDesktopMode('reader');
                        a.openBook(bookId, { openFihrist: dtState.fihristOpen }).then(function () {
                            syncWorkspacePanels();
                            syncReaderChrome();
                        });
                    }
                }
            });
        }

        const bmTree = $('dtBookmarksTree');
        if (bmTree) {
            bmTree.addEventListener('click', function (ev) {
                const fBtn = ev.target.closest('[data-dt-open-folder]');
                if (fBtn) {
                    const a = api();
                    if (a && a.openFolderViewModal) a.openFolderViewModal(fBtn.dataset.dtOpenFolder);
                    return;
                }
                const bmBtn = ev.target.closest('[data-dt-bm-book]');
                if (bmBtn) {
                    const a = api();
                    if (!a) return;
                    setDesktopMode('reader');
                    a.openBook(bmBtn.dataset.dtBmBook, {
                        chapterIndex: parseInt(bmBtn.dataset.dtBmCh, 10) || 0,
                        targetPage: bmBtn.dataset.dtBmPage || undefined,
                        blockId: bmBtn.dataset.dtBmBlock || undefined,
                        openFihrist: dtState.fihristOpen
                    }).then(function () {
                        syncWorkspacePanels();
                        syncReaderChrome();
                    });
                }
            });
        }

        const btnSaveBm = $('dtBtnSaveCurrentBm');
        if (btnSaveBm) {
            btnSaveBm.addEventListener('click', function () {
                const a = api();
                if (a && a.openBookmarkSaveModal) a.openBookmarkSaveModal(null);
            });
        }
        const btnQuickBm = $('dtBtnQuickBookmark');
        if (btnQuickBm) {
            btnQuickBm.addEventListener('click', function () {
                const a = api();
                if (a && a.openBookmarkSaveModal) a.openBookmarkSaveModal(null);
            });
        }
        const btnNewFolder = $('dtBtnNewFolderLeft');
        if (btnNewFolder) {
            btnNewFolder.addEventListener('click', function () {
                const a = api();
                if (a && a.openFolderFormModal) a.openFolderFormModal('create');
            });
        }

        // 3. Okuma Üst & Alt Şeridi
        const pOsm = $('dtBtnParallelOsm');
        if (pOsm) {
            pOsm.addEventListener('click', function () {
                const orig = $('btnReaderOsm');
                if (orig) orig.click();
            });
        }
        const pAr = $('dtBtnParallelAr');
        if (pAr) {
            pAr.addEventListener('click', function () {
                const orig = $('btnReaderAr');
                if (orig) orig.click();
            });
        }

        document.querySelectorAll('[data-dt-theme]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                if (!global.RisaleSettings) return;
                global.RisaleSettings.updatePref({
                    bgPreset: btn.dataset.dtTheme,
                    latinColorCustom: false,
                    ottomanColorCustom: false,
                    arabicColorCustom: false,
                    hasiyeColorCustom: false,
                    mehazColorCustom: false
                });
                syncReaderChrome();
            });
        });

        const btnFocus = $('dtBtnFocusPanels');
        if (btnFocus) {
            btnFocus.addEventListener('click', function () {
                const anyOpen = dtState.booksOpen || dtState.fihristOpen;
                dtState.booksOpen = !anyOpen;
                dtState.fihristOpen = !anyOpen;
                syncWorkspacePanels();
            });
        }

        const btnToggleFihrist = $('dtBtnToggleFihrist');
        if (btnToggleFihrist) {
            btnToggleFihrist.addEventListener('click', function () {
                dtState.fihristOpen = !dtState.fihristOpen;
                syncWorkspacePanels();
            });
        }

        const btnFirst = $('dtBtnFirstPage');
        const btnPrev = $('dtBtnPrevPage');
        const btnNext = $('dtBtnNextPage');
        const btnLast = $('dtBtnLastPage');
        if (btnFirst) btnFirst.addEventListener('click', function () { stepReaderPage(-Infinity); });
        if (btnPrev) btnPrev.addEventListener('click', function () { stepReaderPage(-1); });
        if (btnNext) btnNext.addEventListener('click', function () { stepReaderPage(1); });
        if (btnLast) btnLast.addEventListener('click', function () { stepReaderPage(Infinity); });

        const pageForm = $('dtFooterPageForm');
        if (pageForm) {
            pageForm.addEventListener('submit', function (ev) {
                ev.preventDefault();
                const inp = $('dtPageInput');
                const a = api();
                if (inp && a && a.jumpToFihristPage) {
                    a.jumpToFihristPage(inp.value);
                    syncReaderChrome();
                }
            });
        }

        const btnZOut = $('dtBtnZoomOut');
        const btnZIn = $('dtBtnZoomIn');
        const btnZReset = $('dtBtnZoomReset');
        if (btnZOut) btnZOut.addEventListener('click', function () { adjustZoom(-2); });
        if (btnZIn) btnZIn.addEventListener('click', function () { adjustZoom(2); });
        if (btnZReset) {
            btnZReset.addEventListener('click', function () {
                if (global.RisaleSettings) {
                    const def = global.RisaleSettings.getDefaults ? global.RisaleSettings.getDefaults() : { latinSize: 27, arabicSize: 42 };
                    global.RisaleSettings.setFontSizesLive(def.latinSize || 27, def.arabicSize || 42, true);
                    syncReaderChrome();
                }
            });
        }

        const psSelect = $('dtPageSizeSelect');
        if (psSelect) {
            psSelect.addEventListener('change', function () {
                const n = parseInt(psSelect.value, 10) || 20;
                const a = api();
                if (a) a.setPageChunkSize(n);
                if (global.RisaleSettings) {
                    global.RisaleSettings.updatePref({ defaultPageChunk: n });
                }
                if (a && a.showToast) a.showToast('Sayfa paketi: ' + n + ' sayfa');
            });
        }

        // 4. Kelime Taharri Olayları
        document.querySelectorAll('[data-dt-stab]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                switchDesktopSearchTab(btn.dataset.dtStab);
            });
        });

        const searchForm = $('dtSearchForm');
        if (searchForm) {
            searchForm.addEventListener('submit', function (ev) {
                ev.preventDefault();
                runDesktopSearch();
            });
        }
        const stopBtn = $('dtBtnStopSearch');
        if (stopBtn) stopBtn.addEventListener('click', cancelDesktopSearch);

        const histBtn = $('dtSearchHistoryBtn');
        const histMenu = $('dtSearchHistoryMenu');
        if (histBtn && histMenu) {
            histBtn.addEventListener('click', function (ev) {
                ev.stopPropagation();
                renderSearchHistoryMenu();
                histMenu.classList.toggle('hidden');
            });
            histMenu.addEventListener('click', function (ev) {
                const item = ev.target.closest('[data-dt-hist]');
                if (!item) return;
                const inp = $('dtSearchInput');
                if (inp) inp.value = item.dataset.dtHist;
                histMenu.classList.add('hidden');
                runDesktopSearch();
            });
            document.addEventListener('click', function () {
                if (!histMenu.classList.contains('hidden')) histMenu.classList.add('hidden');
            });
        }

        const kbBtn = $('dtBtnSearchKeyboard');
        const vkPanel = $('dtSearchVkPanel');
        if (kbBtn && vkPanel) {
            kbBtn.addEventListener('click', function () {
                const willOpen = vkPanel.classList.contains('hidden');
                vkPanel.classList.toggle('hidden', !willOpen);
                kbBtn.classList.toggle('active', willOpen);
                if (willOpen) renderInlineVirtualKeyboard(dtState.searchVkMode);
            });
        }
        const btnCloseVk = $('dtBtnCloseVk');
        if (btnCloseVk && vkPanel) {
            btnCloseVk.addEventListener('click', function () {
                vkPanel.classList.add('hidden');
                if (kbBtn) kbBtn.classList.remove('active');
            });
        }
        document.querySelectorAll('[data-dt-vk]').forEach(function (b) {
            b.addEventListener('click', function () {
                renderInlineVirtualKeyboard(b.dataset.dtVk);
            });
        });
        const vkRows = $('dtSearchVkRows');
        if (vkRows) {
            vkRows.addEventListener('click', function (ev) {
                const chBtn = ev.target.closest('[data-dt-vk-char]');
                if (chBtn) {
                    insertVkIntoSearchInput(chBtn.dataset.dtVkChar);
                    return;
                }
                const actBtn = ev.target.closest('[data-dt-vk-act]');
                if (!actBtn) return;
                const inp = $('dtSearchInput');
                if (!inp) return;
                if (actBtn.dataset.dtVkAct === 'space') {
                    insertVkIntoSearchInput(' ');
                } else if (actBtn.dataset.dtVkAct === 'backspace') {
                    const s = typeof inp.selectionStart === 'number' ? inp.selectionStart : inp.value.length;
                    const e = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : s;
                    if (e > s) {
                        inp.value = inp.value.slice(0, s) + inp.value.slice(e);
                        inp.setSelectionRange(s, s);
                    } else if (s > 0) {
                        inp.value = inp.value.slice(0, s - 1) + inp.value.slice(s);
                        inp.setSelectionRange(s - 1, s - 1);
                    }
                    inp.focus();
                } else if (actBtn.dataset.dtVkAct === 'clear') {
                    inp.value = '';
                    inp.focus();
                }
            });
        }

        const prefsToggle = $('dtBtnSearchPrefsToggle');
        const prefsBody = $('dtSearchPrefsBody');
        if (prefsToggle && prefsBody) {
            prefsToggle.addEventListener('click', function () {
                const exp = prefsBody.classList.contains('hidden');
                prefsBody.classList.toggle('hidden', !exp);
                prefsToggle.setAttribute('aria-expanded', exp ? 'true' : 'false');
                const plus = prefsToggle.querySelector('.dt-prefs-plus');
                if (plus) plus.textContent = exp ? '−' : '+';
            });
        }

        const sbTree = $('dtSearchBookTree');
        if (sbTree) {
            sbTree.addEventListener('click', function (ev) {
                const tog = ev.target.closest('[data-sb-toggle]');
                if (tog) {
                    const gid = tog.dataset.sbToggle;
                    dtState.expandedSearchGroups[gid] = !dtState.expandedSearchGroups[gid];
                    renderSearchBookTree();
                }
            });
            sbTree.addEventListener('change', function (ev) {
                const gChk = ev.target.closest('[data-sb-gchk]');
                if (gChk) {
                    const gid = gChk.dataset.sbGchk;
                    const grp = cachedGroups.find(function (g) { return g.id === gid; });
                    if (grp) {
                        grp.books.forEach(function (b) {
                            if (gChk.checked) dtState.selectedBookIds.add(b.id);
                            else dtState.selectedBookIds.delete(b.id);
                        });
                    }
                    renderSearchBookTree();
                    return;
                }
                const bChk = ev.target.closest('[data-sb-bchk]');
                if (bChk) {
                    const bid = bChk.dataset.sbBchk;
                    if (bChk.checked) dtState.selectedBookIds.add(bid);
                    else dtState.selectedBookIds.delete(bid);
                    renderSearchBookTree();
                }
            });
        }

        const btnSelAll = $('dtBtnSearchSelAll');
        const btnSelNone = $('dtBtnSearchSelNone');
        if (btnSelAll) {
            btnSelAll.addEventListener('click', function () {
                cachedGroups.forEach(function (g) {
                    g.books.forEach(function (b) { dtState.selectedBookIds.add(b.id); });
                });
                renderSearchBookTree();
            });
        }
        if (btnSelNone) {
            btnSelNone.addEventListener('click', function () {
                dtState.selectedBookIds.clear();
                renderSearchBookTree();
            });
        }

        const resList = $('dtSearchResultsList');
        if (resList) {
            resList.addEventListener('click', function (ev) {
                const card = ev.target.closest('[data-dt-res-idx]');
                if (!card) return;
                selectSearchResult(parseInt(card.dataset.dtResIdx, 10));
            });
            resList.addEventListener('dblclick', function (ev) {
                const card = ev.target.closest('[data-dt-res-idx]');
                if (!card) return;
                openSearchResultInReader(parseInt(card.dataset.dtResIdx, 10));
            });
        }

        const btnOpenPrev = $('dtBtnOpenPreviewInReader');
        if (btnOpenPrev) {
            btnOpenPrev.addEventListener('click', function () {
                if (dtState.selectedSearchIdx >= 0) {
                    openSearchResultInReader(dtState.selectedSearchIdx);
                }
            });
        }

        // 5. Ayarlar Modalı Olayları
        document.querySelectorAll('[data-dt-set-tab]').forEach(function (b) {
            b.addEventListener('click', function () {
                switchSettingsModalTab(b.dataset.dtSetTab);
            });
        });

        function updateDraft(patch) {
            if (!dtState.settingsDraft) return;
            Object.assign(dtState.settingsDraft, patch);
            syncSettingsModalFromDraft();
        }

        const bindSel = function (id, fn) {
            const n = $(id);
            if (n) n.addEventListener('change', function () { fn(n.value); });
        };
        const bindInp = function (id, fn) {
            const n = $(id);
            if (n) n.addEventListener('input', function () { fn(n.value); });
        };

        bindSel('dtSetLatinFont', function (v) { updateDraft({ latinFont: v }); });
        bindSel('dtSetLatinSize', function (v) { updateDraft({ latinSize: parseInt(v, 10) }); });
        bindInp('dtSetLatinColor', function (v) { updateDraft({ latinColor: v, latinColorCustom: true }); });

        bindSel('dtSetArabicFont', function (v) { updateDraft({ arabicFont: v }); });
        bindSel('dtSetArabicSize', function (v) {
            const s = parseInt(v, 10);
            updateDraft({ arabicSize: s, ottomanSize: s });
        });
        bindInp('dtSetArabicColor', function (v) { updateDraft({ arabicColor: v, arabicColorCustom: true }); });
        bindInp('dtSetHarakaColor', function (v) { updateDraft({ harakaColor: v, harakaSameAsText: false }); });
        const sameChk = $('dtSetHarakaSame');
        if (sameChk) {
            sameChk.addEventListener('change', function () {
                updateDraft({ harakaSameAsText: sameChk.checked });
            });
        }

        bindSel('dtSetMehazFont', function (v) { updateDraft({ mehazFont: v }); });
        bindSel('dtSetMehazSize', function (v) { updateDraft({ mehazSize: parseInt(v, 10) }); });
        bindInp('dtSetMehazColor', function (v) { updateDraft({ mehazColor: v, mehazColorCustom: true, hasiyeColor: v, hasiyeColorCustom: true }); });
        bindSel('dtSetOttomanFont', function (v) { updateDraft({ ottomanFont: v }); });

        document.querySelectorAll('[data-dt-lstyle]').forEach(function (b) {
            b.addEventListener('click', function () { updateDraft({ latinStyle: b.dataset.dtLstyle }); });
        });
        document.querySelectorAll('[data-dt-align]').forEach(function (b) {
            b.addEventListener('click', function () { updateDraft({ textAlign: b.dataset.dtAlign }); });
        });
        document.querySelectorAll('[data-dt-bg]').forEach(function (b) {
            b.addEventListener('click', function () {
                updateDraft({
                    bgPreset: b.dataset.dtBg,
                    latinColorCustom: false,
                    ottomanColorCustom: false,
                    arabicColorCustom: false,
                    hasiyeColorCustom: false,
                    mehazColorCustom: false
                });
            });
        });

        bindInp('dtSetLineHeight', function (v) { updateDraft({ lineHeight: parseFloat(v) }); });
        bindInp('dtSetParaGap', function (v) { updateDraft({ paragraphSpacing: parseInt(v, 10) }); });
        bindInp('dtSetMarginH', function (v) {
            const px = parseInt(v, 10);
            updateDraft({ marginStart: px, marginEnd: px });
        });
        bindInp('dtSetMarginTop', function (v) { updateDraft({ marginTop: parseInt(v, 10) }); });
        bindInp('dtSetBrightness', function (v) { updateDraft({ brightness: parseInt(v, 10) }); });
        bindInp('dtSetWarmth', function (v) { updateDraft({ warmth: parseInt(v, 10) }); });

        const startChk = $('dtSetStartupLastBook');
        if (startChk) {
            startChk.addEventListener('change', function () {
                updateDraft({ startupLastBook: startChk.checked });
            });
        }
        bindSel('dtSetDefaultPageChunk', function (v) { updateDraft({ defaultPageChunk: parseInt(v, 10) }); });
        bindSel('dtSetSpeedMode', function (v) { updateDraft({ startupSpeedMode: v }); });

        const btnResetDef = $('dtBtnResetDefaults');
        if (btnResetDef) {
            btnResetDef.addEventListener('click', function () {
                if (global.RisaleSettings && global.RisaleSettings.getDefaults) {
                    dtState.settingsDraft = global.RisaleSettings.getDefaults();
                    syncSettingsModalFromDraft();
                }
            });
        }

        const btnOk = $('dtBtnSettingsOk');
        const btnCancel = $('dtBtnSettingsCancel');
        const btnCloseSet = $('dtBtnCloseSettingsModal');
        const setBd = $('dtSettingsBackdrop');
        if (btnOk) btnOk.addEventListener('click', function () { closeDesktopSettingsModal(true); });
        if (btnCancel) btnCancel.addEventListener('click', function () { closeDesktopSettingsModal(false); });
        if (btnCloseSet) btnCloseSet.addEventListener('click', function () { closeDesktopSettingsModal(false); });
        if (setBd) setBd.addEventListener('click', function () { closeDesktopSettingsModal(false); });

        // 6. Kâtib Modalı Olayları
        const katibTa = $('dtKatibTextarea');
        const katibStatus = $('dtKatibStatus');
        if (katibTa) {
            let saveT = null;
            katibTa.addEventListener('input', function () {
                if (katibStatus) katibStatus.textContent = 'Kaydediliyor...';
                clearTimeout(saveT);
                saveT = setTimeout(function () {
                    try { localStorage.setItem(KATIB_STORAGE_KEY, katibTa.value); } catch (e) {}
                    if (katibStatus) katibStatus.textContent = 'Otomatik kaydedildi';
                }, 300);
            });
        }
        const btnKatibCite = $('dtBtnKatibInsertCitation');
        if (btnKatibCite && katibTa) {
            btnKatibCite.addEventListener('click', function () {
                const a = api();
                const cite = a && a.buildCopyCitation ? a.buildCopyCitation() : '';
                if (!cite) return;
                const sep = katibTa.value && !katibTa.value.endsWith('\n') ? '\n' : '';
                katibTa.value += sep + cite + ' ';
                try { localStorage.setItem(KATIB_STORAGE_KEY, katibTa.value); } catch (e) {}
                katibTa.focus();
            });
        }
        const btnKatibNotes = $('dtBtnKatibOpenBookNotes');
        if (btnKatibNotes) {
            btnKatibNotes.addEventListener('click', function () {
                closeKatibModal();
                const a = api();
                if (a && a.openNotesHighlightsOverlay) a.openNotesHighlightsOverlay();
            });
        }
        const btnKatibCopy = $('dtBtnKatibCopy');
        if (btnKatibCopy && katibTa) {
            btnKatibCopy.addEventListener('click', function () {
                const a = api();
                if (a && a.copyTextToClipboard) a.copyTextToClipboard(katibTa.value);
                if (a && a.showToast) a.showToast('Kâtib notları kopyalandı');
            });
        }
        const btnKatibExp = $('dtBtnKatibExport');
        if (btnKatibExp && katibTa) {
            btnKatibExp.addEventListener('click', function () {
                const blob = new Blob([katibTa.value || ''], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = 'risale-katib-notlar.txt';
                link.click();
                setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            });
        }
        ['dtBtnCloseKatib', 'dtBtnKatibCloseFooter', 'dtKatibBackdrop'].forEach(function (id) {
            const n = $(id);
            if (n) n.addEventListener('click', closeKatibModal);
        });

        // 7. Malumat Modalı Olayları
        ['dtBtnCloseMalumat', 'dtBtnMalumatOk', 'dtMalumatBackdrop'].forEach(function (id) {
            const n = $(id);
            if (n) n.addEventListener('click', closeMalumatModal);
        });
        const btnMalExp = $('dtBtnMalumatExport');
        if (btnMalExp) {
            btnMalExp.addEventListener('click', function () {
                if (global.RisaleFolders && global.RisaleFolders.triggerExportBackup) {
                    global.RisaleFolders.triggerExportBackup();
                }
            });
        }
        const btnMalImp = $('dtBtnMalumatImport');
        if (btnMalImp) {
            btnMalImp.addEventListener('click', function () {
                if (global.RisaleFolders && global.RisaleFolders.triggerImportBackup) {
                    global.RisaleFolders.triggerImportBackup();
                }
            });
        }
        const btnMalAsk = $('dtBtnMalumatAsk');
        if (btnMalAsk) {
            btnMalAsk.addEventListener('click', function () {
                closeMalumatModal();
                const a = api();
                if (a && a.openAskQuestionModal) a.openAskQuestionModal();
            });
        }
        const btnMalLive = $('dtBtnMalumatLive');
        if (btnMalLive) {
            btnMalLive.addEventListener('click', function () {
                closeMalumatModal();
                const a = api();
                if (a && a.openLiveStreamModal) a.openLiveStreamModal();
            });
        }

        // 8. Sütun Ayırıcılar
        bindVerticalSplitter('dtSplitterLeft', '--dt-books-width', 'dtBooksPanel', 180, 390);
        bindVerticalSplitter('dtSplitterMiddle', '--dt-fihrist-width', 'fihristPanel', 200, 460);
        bindVerticalSplitter('dtSearchSplit1', '--dt-search-left-width', '.dt-search-left', 240, 420);
        bindVerticalSplitter('dtSearchSplit2', '--dt-search-mid-width', '.dt-search-middle', 240, 560);

        // 9. Global Klavye Kısayolları
        document.addEventListener('keydown', function (ev) {
            if (ev.key === 'F11') {
                ev.preventDefault();
                toggleDesktopFullscreen();
                return;
            }
            if (ev.key === 'Escape') {
                if (!$('dtSettingsModal').classList.contains('hidden')) {
                    closeDesktopSettingsModal(false);
                    return;
                }
                if (!$('dtKatibModal').classList.contains('hidden')) {
                    closeKatibModal();
                    return;
                }
                if (!$('dtMalumatModal').classList.contains('hidden')) {
                    closeMalumatModal();
                    return;
                }
                if (dtState.isFullscreen) {
                    toggleDesktopFullscreen();
                    return;
                }
            }
            if (ev.ctrlKey && !ev.altKey) {
                const k = ev.key.toLowerCase();
                if (k === 'f') {
                    ev.preventDefault();
                    setDesktopMode('search');
                } else if (k === 'b') {
                    ev.preventDefault();
                    if (dtState.mode !== 'reader') setDesktopMode('reader');
                    dtState.booksOpen = !dtState.booksOpen;
                    syncWorkspacePanels();
                } else if (k === 'r') {
                    ev.preventDefault();
                    setDesktopMode('reader');
                } else if (k === 'l') {
                    ev.preventDefault();
                    const a = api();
                    if (a && a.openLugatSearchModal) a.openLugatSearchModal('');
                } else if (k === ',') {
                    ev.preventDefault();
                    openDesktopSettingsModal();
                } else if (ev.key === '+' || ev.key === '=') {
                    ev.preventDefault();
                    adjustZoom(2);
                } else if (ev.key === '-') {
                    ev.preventDefault();
                    adjustZoom(-2);
                } else if (ev.key === '0') {
                    ev.preventDefault();
                    if (global.RisaleSettings) {
                        const def = global.RisaleSettings.getDefaults ? global.RisaleSettings.getDefaults() : { latinSize: 27, arabicSize: 42 };
                        global.RisaleSettings.setFontSizesLive(def.latinSize || 27, def.arabicSize || 42, true);
                        syncReaderZoomLayout(def.latinSize || 27);
                        showDesktopZoomHud(def.latinSize || 27, def.arabicSize || 42);
                        syncReaderChrome();
                    }
                }
            }
        });

        bindCtrlWheelZoom();

        // 10. Reader & Settings Değişiklik Dinleyicileri
        global.addEventListener('rn:reader-state-change', function () {
            syncReaderChrome();
            if (dtState.leftTab === 'bookmarks') renderLeftBookmarks();
        });
        global.addEventListener('rn:settings-changed', function () {
            syncReaderChrome();
        });
    }

    /* ==================== BAŞLATMA ==================== */
    function bootDesktopShell() {
        cachedGroups = buildBookGroups();
        loadLayoutState();
        initSelectedSearchBooks();
        renderBooksAccordion('');
        renderSearchBookTree();
        renderInlineVirtualKeyboard('arabic');
        bindDesktopEvents();
        updateClock();
        setInterval(updateClock, 10000);

        const a = api();
        if (global.RisaleSettings) {
            const p = global.RisaleSettings.getPrefs();
            const chunk = Number(p.defaultPageChunk) || 20;
            if (a) a.setPageChunkSize(chunk);
            const psSel = $('dtPageSizeSelect');
            if (psSel) psSel.value = String(chunk);
        }

        // Açılışta son okunan kitabı (yoksa Mektubat / Sözler) doğrudan 3 sütunlu okuma ekranında aç
        let initialBookId = 'mektubat';
        if (a) {
            const st = a.getState();
            const prefs = global.RisaleSettings ? global.RisaleSettings.getPrefs() : null;
            const openLast = !prefs || prefs.startupLastBook !== false;
            if (openLast && st && st.persisted && Array.isArray(st.persisted.recentOrder) && st.persisted.recentOrder.length > 0) {
                const candidate = st.persisted.recentOrder[0];
                if (a.getBookById(candidate)) initialBookId = candidate;
            }
            if (!a.getBookById(initialBookId)) initialBookId = 'sozler';

            syncWorkspacePanels();
            a.openBook(initialBookId, { openFihrist: dtState.fihristOpen }).then(function () {
                syncWorkspacePanels();
                syncReaderChrome();
                renderBooksAccordion('');
            });
        } else {
            syncWorkspacePanels();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            setTimeout(bootDesktopShell, 0);
        });
    } else {
        setTimeout(bootDesktopShell, 0);
    }
})(window);

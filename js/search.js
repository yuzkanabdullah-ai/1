(function (global) {
    'use strict';

    const WORD_CHAR_REGEX = /[a-z0-9çğıöşüâîû]/;
    const APOSTROPHE_REGEX = /['’‘ʼ`]/;
    const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
    const ARABIC_COMBINING_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/;
    const ARABIC_SKIP_HARAKAT_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DE\u273D\u200C\u200D]/;
    const ARABIC_LETTER_REGEX = /[\u0621-\u064A\u067E\u0686\u0698\u06AF\u06AD\u06A4]/;
    const CHUNK_BLOCKS = 600;

    /**
     * Ana iş parçacığını (UI thread) kilitlememek için tarama dilimleri arasında
     * tarayıcıya/WebView'a çizim ve dokunma fırsatı verir.
     */
    function yieldToUi() {
        return new Promise(function (resolve) {
            setTimeout(resolve, 0);
        });
    }

    function isCanceled(token) {
        return !!(token && token.canceled);
    }

    function getBookMeta(bookId) {
        return (global.BOOKS_CATALOG || []).find(function (b) { return b.id === bookId; }) || null;
    }

    /**
     * Arama raf tanımları — kütüphane raflarıyla birebir uyumlu tek kaynak.
     */
    const SHELF_DEFINITIONS = [
        {
            id: 'kuran_sunnet',
            title: "Kur'an-ı Kerim ve Sünnet",
            matchBook: function (b) { return b.category === 'kuran' || b.category === 'sunnet'; }
        },
        {
            id: 'kulliyat',
            title: 'Külliyat',
            matchBook: function (b) { return !b.category || b.category === 'kulliyat'; }
        },
        {
            id: 'tefsirler',
            title: 'Tefsirler',
            matchBook: function (b) { return b.category === 'tefsir'; }
        },
        {
            id: 'hadis_serhleri',
            title: 'Hadis Şerhleri',
            matchBook: function (b) { return b.category === 'hadis_serh'; }
        },
        {
            id: 'islam_fikhi',
            title: 'İslam Fıkhı',
            matchBook: function (b) { return b.category === 'fikih' || b.category === 'islam_fikhi'; }
        },
        {
            id: 'diger',
            title: 'Diğer',
            matchBook: function (b) { return b.category === 'diger'; }
        },
        {
            id: 'osmanlica',
            title: 'Osmanlıca',
            matchBook: function (b) { return b.category === 'osmanlica'; }
        },
        {
            id: 'arapca',
            title: 'Arapça Risale-i Nur',
            matchBook: function (b) { return b.category === 'arapca'; }
        },
        {
            id: 'ezkar',
            title: 'Ezkar',
            matchBook: function (b) { return b.category === 'ezkar'; }
        }
    ];

    function isBookEligibleForModeInShelf(book, mode, shelfId) {
        if (!book) return false;
        if (mode === 'turkish') {
            return book.category !== 'osmanlica' &&
                book.category !== 'tefsir' &&
                book.category !== 'arapca' &&
                !book.uniformArabic &&
                !book.rtlBook;
        }
        if (mode === 'arabic') {
            return true;
        }
        if (mode === 'ottoman') {
            if (shelfId === 'osmanlica') return book.category === 'osmanlica';
            return !!book.osmanlica;
        }
        return false;
    }

    /**
     * Belirtilen arama modu ('turkish' | 'arabic' | 'ottoman') için kitap içeren
     * rafları sırayla döndürür.
     */
    function getAvailableShelves(mode) {
        const catalog = global.BOOKS_CATALOG || [];
        const result = [];
        for (let i = 0; i < SHELF_DEFINITIONS.length; i++) {
            const def = SHELF_DEFINITIONS[i];
            let count = 0;
            for (let j = 0; j < catalog.length; j++) {
                const b = catalog[j];
                if (def.matchBook(b) && isBookEligibleForModeInShelf(b, mode, def.id)) {
                    count++;
                }
            }
            if (count > 0) {
                result.push({
                    id: def.id,
                    title: def.title,
                    bookCount: count
                });
            }
        }
        return result;
    }

    function resolveTargetBooks(mode, scope, activeBookId, selectedShelves) {
        const catalog = global.BOOKS_CATALOG || [];
        const shelfFilter = Array.isArray(selectedShelves) && selectedShelves.length > 0
            ? new Set(selectedShelves)
            : null;

        if (mode === 'turkish') {
            if (scope === 'active' && activeBookId) return [activeBookId];
            const ids = [];
            const seen = new Set();
            for (let i = 0; i < SHELF_DEFINITIONS.length; i++) {
                const def = SHELF_DEFINITIONS[i];
                if (shelfFilter && !shelfFilter.has(def.id)) continue;
                for (let j = 0; j < catalog.length; j++) {
                    const b = catalog[j];
                    if (seen.has(b.id)) continue;
                    if (def.matchBook(b) && isBookEligibleForModeInShelf(b, 'turkish', def.id)) {
                        seen.add(b.id);
                        ids.push(b.id);
                    }
                }
            }
            return ids;
        }

        if (mode === 'arabic') {
            if (scope === 'active' && activeBookId) return [activeBookId];
            const ids = [];
            const seen = new Set();
            for (let i = 0; i < SHELF_DEFINITIONS.length; i++) {
                const def = SHELF_DEFINITIONS[i];
                if (shelfFilter && !shelfFilter.has(def.id)) continue;
                for (let j = 0; j < catalog.length; j++) {
                    const b = catalog[j];
                    if (seen.has(b.id)) continue;
                    if (def.matchBook(b) && isBookEligibleForModeInShelf(b, 'arabic', def.id)) {
                        seen.add(b.id);
                        ids.push(b.id);
                    }
                }
            }
            return ids;
        }

        if (mode === 'ottoman') {
            if (scope === 'active' && activeBookId) {
                const activeMeta = getBookMeta(activeBookId);
                if (activeMeta) {
                    if (activeMeta.category === 'osmanlica' || activeMeta.ottomanBook) {
                        return [{ meta: activeMeta, mode: 'direct' }];
                    }
                    if (activeMeta.osmanlica) {
                        return [{ meta: activeMeta, mode: 'osmanlica' }];
                    }
                }
            }
            const entries = [];
            const seenParts = new Set();
            for (let i = 0; i < SHELF_DEFINITIONS.length; i++) {
                const def = SHELF_DEFINITIONS[i];
                if (shelfFilter && !shelfFilter.has(def.id)) continue;
                for (let j = 0; j < catalog.length; j++) {
                    const b = catalog[j];
                    if (!def.matchBook(b) || !isBookEligibleForModeInShelf(b, 'ottoman', def.id)) continue;
                    const entryMode = (def.id === 'osmanlica') ? 'direct' : 'osmanlica';
                    const partsArr = entryMode === 'direct' ? (b.parts || []) : (b.osmanlica && b.osmanlica.parts ? b.osmanlica.parts : []);
                    const partsKey = partsArr.join('|') || b.id;
                    if (seenParts.has(partsKey)) continue;
                    seenParts.add(partsKey);
                    entries.push({ meta: b, mode: entryMode });
                }
            }
            return entries;
        }

        return [];
    }

    function getTargetBookCount(mode, scope, activeBookId, selectedShelves) {
        return resolveTargetBooks(mode, scope, activeBookId, selectedShelves).length;
    }

    /**
     * Tüm Android WebView sürümlerinde yerel ayardan bağımsız
     * kesin Türkçe küçük harf dönüşümü.
     */
    function toTurkishLowerChar(ch) {
        switch (ch) {
            case 'İ': return 'i';
            case 'I': return 'ı';
            case 'Ş': return 'ş';
            case 'Ğ': return 'ğ';
            case 'Ü': return 'ü';
            case 'Ö': return 'ö';
            case 'Ç': return 'ç';
            case 'Â': return 'â';
            case 'Î': return 'î';
            case 'Û': return 'û';
            default: return ch.toLowerCase();
        }
    }

    function stripCircumflexChar(ch) {
        switch (ch) {
            case 'â': return 'a';
            case 'î': return 'i';
            case 'û': return 'u';
            default: return ch;
        }
    }

    /**
     * Türkçe metni seçilen filtrelere göre normalize eder ve her normalize karakterin
     * orijinal metindeki indeksini map dizisinde tutar.
     */
    function normalizeWithMap(text, options) {
        let norm = '';
        const map = [];

        for (let i = 0; i < text.length; i++) {
            const rawCh = text[i];
            if (rawCh === '\u0307') continue;

            if (options.ignoreApostrophe && APOSTROPHE_REGEX.test(rawCh)) {
                continue;
            }

            let ch = toTurkishLowerChar(rawCh);
            if (options.ignoreCircumflex) {
                ch = stripCircumflexChar(ch);
            }

            if (/\s/.test(ch)) {
                if (norm.length === 0 || norm[norm.length - 1] !== ' ') {
                    norm += ' ';
                    map.push(i);
                }
                continue;
            }

            for (let k = 0; k < ch.length; k++) {
                norm += ch[k];
                map.push(i);
            }
        }

        return { norm: norm, map: map };
    }

    function normalizeQuery(query, options) {
        return normalizeWithMap(query.trim(), options).norm.trim();
    }

    function isWordBoundary(normText, start, end) {
        const beforeOk = start === 0 || !WORD_CHAR_REGEX.test(normText[start - 1]);
        const afterOk = end >= normText.length || !WORD_CHAR_REGEX.test(normText[end]);
        return beforeOk && afterOk;
    }

    function extendEndOverLatinCombining(text, endIdx) {
        let e = endIdx;
        while (e < text.length && /[\u0300-\u036f]/.test(text[e])) {
            e++;
        }
        return e;
    }

    /**
     * Tek bir Türkçe metin bloğunda tüm eşleşmelerin orijinal [start, end) aralıklarını bulur.
     */
    function findMatchesInText(plainText, normQuery, options) {
        if (!normQuery) return [];
        const { norm, map } = normalizeWithMap(plainText, options);
        const qLen = normQuery.length;
        const ranges = [];
        const needBefore = !!(options.wholeWord || options.requireLeadingBoundary);
        const needAfter = !!(options.wholeWord || options.requireTrailingBoundary);

        let pos = 0;
        while (pos <= norm.length - qLen) {
            const found = norm.indexOf(normQuery, pos);
            if (found === -1) break;

            const endPos = found + qLen;
            const beforeOk = !needBefore || found === 0 || !WORD_CHAR_REGEX.test(norm[found - 1]);
            const afterOk = !needAfter || endPos >= norm.length || !WORD_CHAR_REGEX.test(norm[endPos]);

            if (beforeOk && afterOk) {
                const origStart = map[found];
                const origEnd = extendEndOverLatinCombining(plainText, map[endPos - 1] + 1);
                ranges.push({ start: origStart, end: origEnd });
                pos = endPos;
            } else {
                pos = found + 1;
            }
        }

        return ranges;
    }

    /**
     * Arapça / Osmanlıca metni ayet-hadis.js ve osmanlica.js normalizasyon kurallarına göre
     * normalize eder ve orijinal karakter indeks haritasını (map) korur.
     *
     * opts:
     *   - ignoreHarakat (bool, default true)
     *   - looseOttomanLetters (bool, default false: گ→ك, ڭ→ن, پ→ب, چ→ج)
     */
    function normalizeArabicScriptWithMap(text, opts) {
        const ignoreHarakat = opts.ignoreHarakat !== false;
        const looseOttoman = !!opts.looseOttomanLetters;
        let norm = '';
        const map = [];

        for (let i = 0; i < text.length; i++) {
            const rawCh = text[i];

            if (ignoreHarakat) {
                if (ARABIC_SKIP_HARAKAT_REGEX.test(rawCh)) continue;
            } else {
                if (rawCh === '\u0640' || rawCh === '\u200C' || rawCh === '\u200D') continue;
            }

            // Lam-Elif birleşik sunum gliflerini (ﻻ، ﻷ، ﻹ، ﻵ) "ل" + "ا" olarak aç
            if (rawCh >= '\uFEF5' && rawCh <= '\uFEFC') {
                norm += 'ل';
                map.push(i);
                norm += 'ا';
                map.push(i);
                continue;
            }

            let ch = rawCh;
            // Android / Farsça klavye varyantlarını (ک، ی، ۀ، ە) standart Arapça/Osmanlıca harfe eşle
            switch (ch) {
                case 'ک': ch = 'ك'; break;
                case 'ی': ch = 'ي'; break;
                case 'ۀ':
                case 'ە': ch = 'ه'; break;
                default: break;
            }

            if (ignoreHarakat) {
                switch (ch) {
                    case 'أ':
                    case 'إ':
                    case 'آ':
                    case 'ٱ':
                        ch = 'ا';
                        break;
                    case 'ى':
                    case 'ئ':
                        ch = 'ي';
                        break;
                    case 'ة':
                        ch = 'ه';
                        break;
                    case 'ؤ':
                        ch = 'و';
                        break;
                    case 'ء':
                        continue;
                    default:
                        break;
                }
            }

            if (looseOttoman) {
                switch (ch) {
                    case 'گ': ch = 'ك'; break;
                    case 'ڭ': ch = 'ن'; break;
                    case 'پ': ch = 'ب'; break;
                    case 'چ': ch = 'ج'; break;
                    default: break;
                }
            }

            const keepChar = ARABIC_LETTER_REGEX.test(ch) || (!ignoreHarakat && ARABIC_COMBINING_REGEX.test(ch));
            if (keepChar) {
                norm += ch;
                map.push(i);
            } else if (norm.length > 0 && norm[norm.length - 1] !== ' ') {
                norm += ' ';
                map.push(i);
            }
        }

        if (norm.endsWith(' ')) {
            norm = norm.slice(0, -1);
            map.pop();
        }

        return { norm: norm, map: map };
    }

    function isArabicWordBoundary(normText, start, end) {
        const beforeOk = start === 0 || normText[start - 1] === ' ';
        const afterOk = end >= normText.length || normText[end] === ' ';
        return beforeOk && afterOk;
    }

    /**
     * Eşleşme sonu bir Arapça harfte bitiyorsa, o harfe bağlı harekeleri de
     * <mark> içine dahil ederek harf/hareke ayrışmasını ve kaymasını önler.
     */
    function extendEndOverTrailingHarakat(text, endIdx) {
        let e = endIdx;
        while (e < text.length && ARABIC_COMBINING_REGEX.test(text[e])) {
            e++;
        }
        return e;
    }

    function mergeOverlappingRanges(ranges) {
        if (ranges.length <= 1) return ranges;
        ranges.sort(function (a, b) { return a.start - b.start || a.end - b.end; });
        const merged = [ranges[0]];
        for (let i = 1; i < ranges.length; i++) {
            const prev = merged[merged.length - 1];
            const cur = ranges[i];
            if (cur.start <= prev.end) {
                if (cur.end > prev.end) prev.end = cur.end;
            } else {
                merged.push(cur);
            }
        }
        return merged;
    }

    function findArabicScriptMatchesInText(plainText, normQueries, opts) {
        if (!plainText || !normQueries || normQueries.length === 0) return [];
        const { norm, map } = normalizeArabicScriptWithMap(plainText, opts);
        if (!norm) return [];

        const needBefore = !!(opts.wholeWord || opts.requireLeadingBoundary);
        const needAfter = !!(opts.wholeWord || opts.requireTrailingBoundary);
        const ranges = [];
        for (let qi = 0; qi < normQueries.length; qi++) {
            const q = normQueries[qi];
            if (!q) continue;
            const qLen = q.length;
            let pos = 0;
            while (pos <= norm.length - qLen) {
                const found = norm.indexOf(q, pos);
                if (found === -1) break;

                const endPos = found + qLen;
                const beforeOk = !needBefore || found === 0 || norm[found - 1] === ' ';
                const afterOk = !needAfter || endPos >= norm.length || norm[endPos] === ' ';
                if (beforeOk && afterOk) {
                    const origStart = map[found];
                    const origEnd = extendEndOverTrailingHarakat(plainText, map[endPos - 1] + 1);
                    ranges.push({ start: origStart, end: origEnd });
                    pos = endPos;
                } else {
                    pos = found + 1;
                }
            }
        }

        return mergeOverlappingRanges(ranges);
    }

    /**
     * Eşleşme etrafında okunabilir bir bağlam özeti (snippet) oluşturur.
     */
    function buildSnippetHtml(plainText, ranges) {
        const first = ranges[0];
        const radius = 62;
        let sliceStart = Math.max(0, first.start - radius);
        let sliceEnd = Math.min(plainText.length, first.end + radius + 24);

        if (sliceStart > 0) {
            const spaceIdx = plainText.indexOf(' ', sliceStart);
            if (spaceIdx !== -1 && spaceIdx < first.start) {
                sliceStart = spaceIdx + 1;
            }
        }
        if (sliceEnd < plainText.length) {
            const lastSpace = plainText.lastIndexOf(' ', sliceEnd);
            if (lastSpace > first.end) {
                sliceEnd = lastSpace;
            }
        }
        sliceEnd = extendEndOverTrailingHarakat(plainText, sliceEnd);

        const snippet = plainText.slice(sliceStart, sliceEnd);
        const shiftedRanges = ranges
            .filter(function (r) { return r.start < sliceEnd && r.end > sliceStart; })
            .map(function (r) {
                return {
                    start: Math.max(0, r.start - sliceStart),
                    end: Math.min(snippet.length, r.end - sliceStart)
                };
            });

        const prefix = sliceStart > 0 ? '…' : '';
        const suffix = sliceEnd < plainText.length ? '…' : '';
        return prefix + global.RisaleParser.buildHighlightedHtml(snippet, shiftedRanges) + suffix;
    }

    /**
     * Türkçe Arama Motoru (Sıralı, Parçalı / Asenkron):
     * Kitapları tek seferde ana iş parçacığında ayrıştırmak yerine sırayla yükleyip
     * dilimler halinde tarar; her adımda ilerleme (onProgress) bildirir.
     */
    async function searchTurkish(query, options) {
        const rawQuery = String(query || '');
        const countSpaces = !!(options && options.countSpaces);
        const opts = {
            scope: (options && options.scope) || 'all',
            activeBookId: (options && options.activeBookId) || null,
            ignoreCircumflex: !!(options && options.ignoreCircumflex),
            ignoreApostrophe: !!(options && options.ignoreApostrophe),
            wholeWord: !!(options && options.wholeWord),
            countSpaces: countSpaces,
            requireLeadingBoundary: countSpaces && /^\s/.test(rawQuery),
            requireTrailingBoundary: countSpaces && /\s$/.test(rawQuery),
            selectedShelves: Array.isArray(options && options.selectedShelves) ? options.selectedShelves : null,
            onProgress: options && typeof options.onProgress === 'function' ? options.onProgress : null,
            cancelToken: (options && options.cancelToken) || null
        };

        const normQuery = normalizeQuery(rawQuery, opts);
        if (!normQuery) {
            return { canceled: false, totalHits: 0, bookResults: [], normQuery: '' };
        }

        const bookIds = resolveTargetBooks('turkish', opts.scope, opts.activeBookId, opts.selectedShelves);

        const bookResults = [];
        let totalHits = 0;

        for (let bi = 0; bi < bookIds.length; bi++) {
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
            }

            const bookId = bookIds[bi];
            const meta = getBookMeta(bookId);
            if (opts.onProgress) {
                opts.onProgress({
                    current: bi + 1,
                    total: bookIds.length,
                    bookId: bookId,
                    bookTitle: meta ? meta.title : bookId,
                    hitsSoFar: totalHits
                });
            }

            await yieldToUi();
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
            }

            const book = await global.RisaleParser.loadBook(bookId);
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
            }

            const matches = [];
            let bookHitCount = 0;
            const blocks = book.blocks || [];

            for (let i = 0; i < blocks.length; i++) {
                if (i > 0 && (i % CHUNK_BLOCKS === 0)) {
                    await yieldToUi();
                    if (isCanceled(opts.cancelToken)) {
                        return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
                    }
                }

                const block = blocks[i];
                if (!block.plainText || block.type === 'page' || block.type === 'divider' || block.type === 'arabic') {
                    continue;
                }

                const ranges = findMatchesInText(block.plainText, normQuery, opts);
                if (ranges.length > 0) {
                    bookHitCount += ranges.length;
                    matches.push({
                        bookId: book.meta.id,
                        bookTitle: book.meta.title,
                        blockId: block.id,
                        chapterIndex: block.chapterIndex,
                        sectionTitle: block.sectionTitle,
                        page: block.page,
                        hitCount: ranges.length,
                        ranges: ranges,
                        snippetHtml: buildSnippetHtml(block.plainText, ranges)
                    });
                }
            }

            totalHits += bookHitCount;
            bookResults.push({
                bookId: book.meta.id,
                bookTitle: book.meta.title,
                coverTheme: book.meta.coverTheme,
                totalCount: bookHitCount,
                matches: matches
            });
        }

        return {
            canceled: false,
            totalHits: totalHits,
            bookResults: bookResults,
            normQuery: normQuery
        };
    }

    /**
     * Arapça Arama Motoru (Sıralı, Parçalı / Asenkron):
     * ayet-hadis.js Arapça normalizasyon kurallarıyla tüm bağımsız Arapça bloklarda ve
     * satır içi Arapça ibarelerde harekeli / harekesiz arama yapar.
     */
    async function searchArabic(query, options) {
        const rawInput = String(query || '');
        const countSpaces = !!(options && options.countSpaces);
        const opts = {
            scope: (options && options.scope) || 'all',
            activeBookId: (options && options.activeBookId) || null,
            ignoreHarakat: options && options.ignoreHarakat !== undefined ? !!options.ignoreHarakat : true,
            wholeWord: !!(options && options.wholeWord),
            countSpaces: countSpaces,
            requireLeadingBoundary: countSpaces && /^\s/.test(rawInput),
            requireTrailingBoundary: countSpaces && /\s$/.test(rawInput),
            looseOttomanLetters: false,
            selectedShelves: Array.isArray(options && options.selectedShelves) ? options.selectedShelves : null,
            onProgress: options && typeof options.onProgress === 'function' ? options.onProgress : null,
            cancelToken: (options && options.cancelToken) || null
        };

        const rawQuery = rawInput.trim();
        let normQuery = normalizeArabicScriptWithMap(rawQuery, opts).norm;
        if (!normQuery && opts.ignoreHarakat && global.RisaleAyetHadis && typeof global.RisaleAyetHadis.normalizeArabic === 'function') {
            normQuery = global.RisaleAyetHadis.normalizeArabic(rawQuery);
        }

        if (!normQuery) {
            return { canceled: false, totalHits: 0, bookResults: [], normQuery: '' };
        }

        const bookIds = resolveTargetBooks('arabic', opts.scope, opts.activeBookId, opts.selectedShelves);

        const bookResults = [];
        let totalHits = 0;

        for (let bi = 0; bi < bookIds.length; bi++) {
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
            }

            const bookId = bookIds[bi];
            const meta = getBookMeta(bookId);
            if (opts.onProgress) {
                opts.onProgress({
                    current: bi + 1,
                    total: bookIds.length,
                    bookId: bookId,
                    bookTitle: meta ? meta.title : bookId,
                    hitsSoFar: totalHits
                });
            }

            await yieldToUi();
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
            }

            const book = await global.RisaleParser.loadBook(bookId);
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
            }

            const matches = [];
            let bookHitCount = 0;
            const blocks = book.blocks || [];

            for (let i = 0; i < blocks.length; i++) {
                if (i > 0 && (i % CHUNK_BLOCKS === 0)) {
                    await yieldToUi();
                    if (isCanceled(opts.cancelToken)) {
                        return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQuery: normQuery };
                    }
                }

                const block = blocks[i];
                if (!block.plainText || block.type === 'page' || block.type === 'divider') {
                    continue;
                }
                if (block.type !== 'arabic' && !ARABIC_CHAR_REGEX.test(block.plainText)) {
                    continue;
                }

                const ranges = findArabicScriptMatchesInText(block.plainText, [normQuery], opts);
                if (ranges.length > 0) {
                    bookHitCount += ranges.length;
                    matches.push({
                        bookId: book.meta.id,
                        bookTitle: book.meta.title,
                        blockId: block.id,
                        chapterIndex: block.chapterIndex,
                        sectionTitle: block.sectionTitle,
                        page: block.page,
                        hitCount: ranges.length,
                        ranges: ranges,
                        isArabic: block.type === 'arabic',
                        isRtlSnippet: block.type === 'arabic',
                        snippetHtml: buildSnippetHtml(block.plainText, ranges)
                    });
                }
            }

            totalHits += bookHitCount;
            bookResults.push({
                bookId: book.meta.id,
                bookTitle: book.meta.title,
                coverTheme: book.meta.coverTheme,
                totalCount: bookHitCount,
                matches: matches
            });
        }

        return {
            canceled: false,
            totalHits: totalHits,
            bookResults: bookResults,
            normQuery: normQuery
        };
    }

    /**
     * Osmanlıca Arama Motoru (Sıralı, Parçalı / Asenkron):
     * - Kullanıcı doğrudan Osmanlıca/Arapça harflerle yazarsa os*.and eserlerinde arar.
     * - Kullanıcı Latin Türkçe bir kelime yazarsa osmanlica.js (osmIndx) üzerinden
     *   Osmanlıca karşılıklarını otomatik çözerek tüm os*.and eserlerinde arar.
     */
    async function searchOttoman(query, options) {
        const rawInput = String(query || '');
        const countSpaces = !!(options && options.countSpaces);
        const opts = {
            scope: (options && options.scope) || 'all',
            activeBookId: (options && options.activeBookId) || null,
            exactLetters: !!(options && options.exactLetters),
            wholeWord: !!(options && options.wholeWord),
            countSpaces: countSpaces,
            selectedShelves: Array.isArray(options && options.selectedShelves) ? options.selectedShelves : null,
            onProgress: options && typeof options.onProgress === 'function' ? options.onProgress : null,
            cancelToken: (options && options.cancelToken) || null
        };

        if (!global.RisaleOsmanlica || typeof global.RisaleOsmanlica.loadOttomanBook !== 'function') {
            return { canceled: false, totalHits: 0, bookResults: [], normQueries: [], resolvedTerms: [] };
        }

        const rawQuery = rawInput.trim();
        if (!rawQuery) {
            return { canceled: false, totalHits: 0, bookResults: [], normQueries: [], resolvedTerms: [] };
        }

        const scriptOpts = {
            ignoreHarakat: true,
            looseOttomanLetters: !opts.exactLetters,
            wholeWord: opts.wholeWord,
            requireLeadingBoundary: countSpaces && /^\s/.test(rawInput),
            requireTrailingBoundary: countSpaces && /\s$/.test(rawInput)
        };

        const normQueries = [];
        const resolvedTerms = [];
        const hasArabicInput = ARABIC_CHAR_REGEX.test(rawQuery);

        if (hasArabicInput) {
            const normalized = normalizeArabicScriptWithMap(rawQuery, scriptOpts).norm;
            if (normalized) {
                normQueries.push(normalized);
            }
        } else if (typeof global.RisaleOsmanlica.lookupOttomanEquivalents === 'function') {
            // Latin harfli sorguyu osmIndx üzerinden Osmanlıca karşılıklarına çevir
            const eq = await global.RisaleOsmanlica.lookupOttomanEquivalents(rawQuery);
            const rawCandidates = (eq.exact && eq.exact.length > 0)
                ? eq.exact.slice(0, 8)
                : (eq.stems || []).slice(0, 6);
            const seenNorm = new Set();
            for (let i = 0; i < rawCandidates.length; i++) {
                const term = rawCandidates[i];
                const n = normalizeArabicScriptWithMap(term, scriptOpts).norm;
                if (n && n.length >= 2 && !seenNorm.has(n)) {
                    seenNorm.add(n);
                    normQueries.push(n);
                    resolvedTerms.push(term);
                }
            }
        }

        if (normQueries.length === 0) {
            return {
                canceled: false,
                totalHits: 0,
                bookResults: [],
                normQueries: [],
                resolvedTerms: resolvedTerms,
                latinLookupMissed: !hasArabicInput
            };
        }

        const targetEntries = resolveTargetBooks('ottoman', opts.scope, opts.activeBookId, opts.selectedShelves);
        const bookResults = [];
        let totalHits = 0;

        for (let bi = 0; bi < targetEntries.length; bi++) {
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQueries: normQueries, resolvedTerms: resolvedTerms };
            }

            const entry = targetEntries[bi];
            const meta = entry.meta;
            const isDirectBook = entry.mode === 'direct';
            const displayTitle = isDirectBook
                ? meta.title
                : (meta.title + ' (' + meta.osmanlica.title + ')');

            if (opts.onProgress) {
                opts.onProgress({
                    current: bi + 1,
                    total: targetEntries.length,
                    bookId: meta.id,
                    bookTitle: displayTitle,
                    hitsSoFar: totalHits
                });
            }

            await yieldToUi();
            if (isCanceled(opts.cancelToken)) {
                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQueries: normQueries, resolvedTerms: resolvedTerms };
            }

            const matches = [];
            let bookHitCount = 0;

            if (isDirectBook) {
                const book = await global.RisaleParser.loadBook(meta.id);
                if (!book || isCanceled(opts.cancelToken)) {
                    if (isCanceled(opts.cancelToken)) {
                        return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQueries: normQueries, resolvedTerms: resolvedTerms };
                    }
                    continue;
                }

                const blocks = book.blocks || [];
                for (let k = 0; k < blocks.length; k++) {
                    if (k > 0 && (k % CHUNK_BLOCKS === 0)) {
                        await yieldToUi();
                        if (isCanceled(opts.cancelToken)) {
                            return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQueries: normQueries, resolvedTerms: resolvedTerms };
                        }
                    }

                    const block = blocks[k];
                    if (!block.plainText || block.type === 'page' || block.type === 'divider') {
                        continue;
                    }

                    const ranges = findArabicScriptMatchesInText(block.plainText, normQueries, scriptOpts);
                    if (ranges.length > 0) {
                        bookHitCount += ranges.length;
                        matches.push({
                            bookId: book.meta.id,
                            bookTitle: book.meta.title,
                            isOttoman: false,
                            isRtlSnippet: true,
                            blockId: block.id,
                            chapterIndex: block.chapterIndex,
                            sectionTitle: block.sectionTitle || book.meta.title,
                            page: block.page,
                            hitCount: ranges.length,
                            ranges: ranges,
                            snippetHtml: buildSnippetHtml(block.plainText, ranges)
                        });
                    }
                }
            } else {
                const osBook = await global.RisaleOsmanlica.loadOttomanBook(meta.id);
                if (!osBook || isCanceled(opts.cancelToken)) {
                    if (isCanceled(opts.cancelToken)) {
                        return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQueries: normQueries, resolvedTerms: resolvedTerms };
                    }
                    continue;
                }

                let scannedBlocks = 0;
                const chapters = osBook.chapters || [];

                for (let ci = 0; ci < chapters.length; ci++) {
                    const ch = chapters[ci];
                    const blocks = ch.blocks || [];

                    for (let k = 0; k < blocks.length; k++) {
                        scannedBlocks++;
                        if (scannedBlocks % CHUNK_BLOCKS === 0) {
                            await yieldToUi();
                            if (isCanceled(opts.cancelToken)) {
                                return { canceled: true, totalHits: totalHits, bookResults: bookResults, normQueries: normQueries, resolvedTerms: resolvedTerms };
                            }
                        }

                        const block = blocks[k];
                        if (!block.plainText || block.type === 'page' || block.type === 'divider') {
                            continue;
                        }

                        const ranges = findArabicScriptMatchesInText(block.plainText, normQueries, scriptOpts);
                        if (ranges.length > 0) {
                            bookHitCount += ranges.length;
                            matches.push({
                                bookId: meta.id,
                                bookTitle: meta.title + ' — ' + meta.osmanlica.title,
                                isOttoman: true,
                                isRtlSnippet: true,
                                osChapterIndex: ci,
                                osTotalChapters: chapters.length,
                                osBlockId: block.id,
                                sectionTitle: ch.title || meta.osmanlica.title,
                                page: block.page,
                                hitCount: ranges.length,
                                ranges: ranges,
                                snippetHtml: buildSnippetHtml(block.plainText, ranges)
                            });
                        }
                    }
                }
            }

            totalHits += bookHitCount;
            bookResults.push({
                bookId: meta.id,
                bookTitle: displayTitle,
                coverTheme: meta.coverTheme,
                totalCount: bookHitCount,
                matches: matches
            });
        }

        return {
            canceled: false,
            totalHits: totalHits,
            bookResults: bookResults,
            normQueries: normQueries,
            resolvedTerms: resolvedTerms
        };
    }

    global.RisaleSearch = {
        searchTurkish: searchTurkish,
        searchArabic: searchArabic,
        searchOttoman: searchOttoman,
        getAvailableShelves: getAvailableShelves,
        getTargetBookCount: getTargetBookCount,
        normalizeArabicScriptWithMap: normalizeArabicScriptWithMap
    };
})(window);

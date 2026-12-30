(function (global) {
    'use strict';

    const AYET_HADIS_PARTS = [
        'kutubhane/risaleler/ayet_hadis1.and',
        'kutubhane/risaleler/ayet_hadis2.and'
    ];
    const AYET_HADIS_FIHRIST = 'kutubhane/risaleler/ayet_hadisF.txt';

    const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
    const LATIN_CHAR_REGEX = /[a-zA-ZçğıöşüÇĞİÖŞÜâîûÂÎÛ]/;

    let cachedData = null;
    let loadingPromise = null;

    function toTurkishLower(str) {
        let out = '';
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (ch === '\u0307') continue;
            switch (ch) {
                case 'İ': out += 'i'; break;
                case 'I': out += 'ı'; break;
                case 'Ş': out += 'ş'; break;
                case 'Ğ': out += 'ğ'; break;
                case 'Ü': out += 'ü'; break;
                case 'Ö': out += 'ö'; break;
                case 'Ç': out += 'ç'; break;
                case 'Â': out += 'a'; break;
                case 'Î': out += 'i'; break;
                case 'Û': out += 'u'; break;
                default: out += ch.toLowerCase(); break;
            }
        }
        return out;
    }

    function normalizeTitleKey(str) {
        return toTurkishLower(str || '')
            .replace(/â/g, 'a')
            .replace(/î/g, 'i')
            .replace(/û/g, 'u')
            .replace(/['’‘ʼ`]/g, '')
            .replace(/[^a-zçğıöşü0-9]+/g, ' ')
            .trim();
    }

    /**
     * Kitap adını standart katalog kimliğine (sozler, lemalar, mektubat, sualar vb.) eşler.
     */
    function resolveBookIdFromHeading(heading) {
        const key = normalizeTitleKey(heading);
        if (key.indexOf('sozler') !== -1) return 'sozler';
        if (key.indexOf('lemalar') !== -1 || key.indexOf('lem alar') !== -1) return 'lemalar';
        if (key.indexOf('mektubat') !== -1) return 'mektubat';
        if (key.indexOf('sualar') !== -1) return 'sualar';
        if (key.indexOf('asa') !== -1) return 'asa';
        if (key.indexOf('mesnevi') !== -1) return 'mesnevi';
        if (key.indexOf('isarat') !== -1) return 'isarat';
        if (key.indexOf('barla') !== -1) return 'barla';
        if (key.indexOf('kastamonu') !== -1) return 'kastamonu';
        if (key.indexOf('emirdag') !== -1) return 'emirdag';
        if (key.indexOf('tarihce') !== -1) return 'tarihce';
        if (key.indexOf('sikke') !== -1) return 'sikke';
        return key.replace(/\s+/g, '');
    }

    /**
     * Arapça ifadeleri hareke, tatvil, noktalama ve elif/ye/he varyasyonlarından
     * arındırarak kesin eşleştirme anahtarı üretir.
     */
    function normalizeArabic(str) {
        if (!str) return '';
        return str
            // Harekeler, şedde, cezm, tenvin, üst elif, med, Kur'an işaretleri, tatvil, ayırıcı
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DE\u273D]/g, '')
            // Elif, ye, hemze ve te-i merbuta birleştirme
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/[ىئ]/g, 'ي')
            .replace(/ة/g, 'ه')
            .replace(/ؤ/g, 'و')
            .replace(/ء/g, '')
            // Arapça dışı noktalama/karakterleri boşluğa çevir
            .replace(/[^\u0621-\u064A\u067E\u0686\u0698\u06AF\u06AD]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeArabicCompact(str) {
        return normalizeArabic(str).replace(/\s+/g, '');
    }

    function cleanInlineMarkers(rawLine) {
        let s = rawLine.trim();
        if (s.startsWith('|')) s = s.slice(1).trim();
        else if (s.startsWith('<')) s = s.slice(1).trim();
        else if (s.startsWith('§H') || s.startsWith('§C') || s.startsWith('§R')) s = s.slice(2).trim();
        // Önce satır içi \...> vurgularını düz metne aç, sonra sonda kalan başlık '>' işaretini temizle
        s = s.replace(/\\([^>]+)>/g, '$1');
        if (s.endsWith('>')) s = s.slice(0, -1).trim();
        return s.replace(/\s+/g, ' ').trim();
    }

    function parseFihristLines(fihristText) {
        const lines = fihristText.replace(/\r/g, '').split('\n');
        const nodes = [];
        let currentBookTitle = '';
        let currentBookId = '';

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;
            let level = 0;
            while (level < line.length && line[level] === '\t') level++;
            const title = line.slice(level).trim();

            if (level === 1) {
                currentBookTitle = title;
                currentBookId = resolveBookIdFromHeading(title);
            }
            nodes.push({
                index: nodes.length,
                level: level,
                title: title,
                normTitle: normalizeTitleKey(title),
                bookTitle: currentBookTitle,
                bookId: currentBookId
            });
        }
        return nodes;
    }

    /**
     * ayet_hadis1.and + ayet_hadis2.and içeriğini bölümlere (sections) ve
     * Arapça -> Türkçe Meal kayıtlarına (entries) ayrıştırır.
     */
    function parseAyetHadis(rawText, fihristText) {
        const fihristNodes = parseFihristLines(fihristText);
        const normalizedRaw = rawText.replace(/\r/g, '');
        const lines = normalizedRaw.split('\n');

        const sectionMarkerOffsets = [];
        for (let si = 0; si < normalizedRaw.length; si++) {
            if (normalizedRaw.charCodeAt(si) === 0x00A7) {
                sectionMarkerOffsets.push(si - sectionMarkerOffsets.length);
            }
        }

        const sections = [];
        const entries = [];
        const exactMap = new Map();
        const compactMap = new Map();

        let currentSection = null;
        let currentAhPage = '';
        let currentSourcePage = '';
        let fihristCursor = 0;
        let lineRawOffset = 0;

        let pendingEntry = null;
        let pendingSourceRef = '';

        function flushPendingEntry() {
            if (!pendingEntry) return;
            pendingEntry.arabic = pendingEntry.arabicLines.join('\n').trim();
            pendingEntry.meaning = pendingEntry.meaningLines.join('\n').trim();
            pendingEntry.normArabic = normalizeArabic(pendingEntry.arabic);
            pendingEntry.compactArabic = pendingEntry.normArabic.replace(/\s+/g, '');

            if (pendingEntry.arabic && pendingEntry.meaning) {
                entries.push(pendingEntry);
                if (currentSection) {
                    currentSection.items.push({
                        type: 'entry',
                        entry: pendingEntry
                    });
                }

                if (pendingEntry.normArabic) {
                    if (!exactMap.has(pendingEntry.normArabic)) {
                        exactMap.set(pendingEntry.normArabic, []);
                    }
                    exactMap.get(pendingEntry.normArabic).push(pendingEntry);
                }
                if (pendingEntry.compactArabic) {
                    if (!compactMap.has(pendingEntry.compactArabic)) {
                        compactMap.set(pendingEntry.compactArabic, []);
                    }
                    compactMap.get(pendingEntry.compactArabic).push(pendingEntry);
                }
            }
            pendingEntry = null;
        }

        function startSection(fNode) {
            flushPendingEntry();
            currentSection = {
                index: sections.length,
                anchorIndex: fNode ? fNode.index : -1,
                level: fNode ? fNode.level : 0,
                bookId: fNode ? fNode.bookId : '',
                bookTitle: fNode ? fNode.bookTitle : '',
                title: fNode ? fNode.title : 'Ayet ve Hadis Mealleri',
                normTitle: fNode ? fNode.normTitle : '',
                startAhPage: currentAhPage,
                items: []
            };
            sections.push(currentSection);
        }

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const thisLineOffset = lineRawOffset;
            lineRawOffset += rawLine.length + 1;
            const trimmed = rawLine.trim();
            if (!trimmed) continue;

            // ayet_hadis kitabının kendi sayfa numarası (#18, #19, ...)
            if (/^#\d+$/.test(trimmed)) {
                currentAhPage = trimmed.slice(1);
                if (currentSection && !currentSection.startAhPage) {
                    currentSection.startAhPage = currentAhPage;
                }
                continue;
            }

            // Fihrist başlık çapası (%)
            if (rawLine.startsWith('%')) {
                const fNode = fihristNodes[fihristCursor++] || null;
                startSection(fNode);
                continue;
            }

            if (!currentSection) {
                startSection(fihristNodes[0] || null);
            }

            // Kaynak sayfa etiketi: \(Sözler sh: 32)> veya (Sözler sh: 32)
            const cleaned = cleanInlineMarkers(rawLine);
            const shMatch = cleaned.match(/^\(([^)]+\bsh\s*:\s*(\d+)[^)]*)\)$/i);
            if (shMatch) {
                flushPendingEntry();
                currentSourcePage = shMatch[2];
                pendingSourceRef = '(' + shMatch[1] + ')';
                currentSection.items.push({
                    type: 'sourceRef',
                    text: pendingSourceRef,
                    sourcePage: currentSourcePage,
                    ahPage: currentAhPage
                });
                continue;
            }

            // Ayraç satırı (*-*-*)
            if (/^[\*\-\s]+$/.test(cleaned)) {
                flushPendingEntry();
                continue;
            }

            const hasArabic = ARABIC_CHAR_REGEX.test(cleaned);
            const hasLatin = LATIN_CHAR_REGEX.test(cleaned);
            const isArabicLine = hasArabic && !hasLatin;

            if (isArabicLine) {
                // Yeni bir Arapça ifade başlıyor (veya önceki Arapça ifadenin devam satırı)
                if (pendingEntry && pendingEntry.meaningLines.length === 0) {
                    pendingEntry.arabicLines.push(cleaned);
                } else {
                    flushPendingEntry();
                    pendingEntry = {
                        id: 'ah-e-' + entries.length,
                        sectionIndex: currentSection.index,
                        bookId: currentSection.bookId,
                        bookTitle: currentSection.bookTitle,
                        sectionTitle: currentSection.title,
                        normSectionTitle: currentSection.normTitle,
                        ahPage: currentAhPage,
                        sourcePage: currentSourcePage,
                        sourceRef: pendingSourceRef,
                        arabicLines: [cleaned],
                        meaningLines: [],
                        arabicRawStart: thisLineOffset,
                        meaningRawStart: -1,
                        meaningRawEnd: -1,
                        arabic: '',
                        meaning: '',
                        normArabic: '',
                        compactArabic: ''
                    };
                }
            } else {
                // Türkçe meal satırı
                if (pendingEntry) {
                    if (pendingEntry.meaningRawStart === -1) {
                        pendingEntry.meaningRawStart = thisLineOffset;
                    }
                    pendingEntry.meaningRawEnd = thisLineOffset + rawLine.length;
                    pendingEntry.meaningLines.push(cleaned);
                } else {
                    // Başlık altı açıklama / önsöz paragrafı
                    currentSection.items.push({
                        type: 'note',
                        text: cleaned,
                        ahPage: currentAhPage
                    });
                }
            }
        }

        flushPendingEntry();

        return {
            sections: sections,
            entries: entries,
            exactMap: exactMap,
            compactMap: compactMap,
            rawLength: normalizedRaw.length,
            sectionMarkerOffsets: sectionMarkerOffsets
        };
    }

    /**
     * RisaleParser.loadBook('ayet_hadis') üzerinden tek seferde yüklenip ayrıştırılmış
     * ortak kitap önbelleğini kullanarak Ayet-Hadis bölümlerini ve meal eşleştirme
     * haritalarını türetir. Böylece ~2.3 MB'lık ayet_hadis1/2.and dosyaları iki kez
     * okunup belleğe alınmaz.
     */
    function buildAyetHadisFromParsedBook(book) {
        const flat = (book && book.fihrist && book.fihrist.flat) ? book.fihrist.flat : [];
        const fihristNodes = [];
        let currentBookTitle = '';
        let currentBookId = '';

        for (let i = 0; i < flat.length; i++) {
            const node = flat[i];
            if (node.level === 1) {
                currentBookTitle = node.title;
                currentBookId = resolveBookIdFromHeading(node.title);
            }
            fihristNodes.push({
                index: node.index,
                level: node.level,
                title: node.title,
                normTitle: normalizeTitleKey(node.title),
                bookTitle: currentBookTitle,
                bookId: currentBookId
            });
        }

        const sections = [];
        const entries = [];
        const exactMap = new Map();
        const compactMap = new Map();

        let currentSection = null;
        let currentAhPage = '';
        let currentSourcePage = '';
        let pendingEntry = null;
        let pendingSourceRef = '';

        function flushPendingEntry() {
            if (!pendingEntry) return;
            pendingEntry.arabic = pendingEntry.arabicLines.join('\n').trim();
            pendingEntry.meaning = pendingEntry.meaningLines.join('\n').trim();
            pendingEntry.normArabic = normalizeArabic(pendingEntry.arabic);
            pendingEntry.compactArabic = pendingEntry.normArabic.replace(/\s+/g, '');

            if (pendingEntry.arabic && pendingEntry.meaning) {
                entries.push(pendingEntry);
                if (currentSection) {
                    currentSection.items.push({
                        type: 'entry',
                        entry: pendingEntry
                    });
                }

                if (pendingEntry.normArabic) {
                    if (!exactMap.has(pendingEntry.normArabic)) {
                        exactMap.set(pendingEntry.normArabic, []);
                    }
                    exactMap.get(pendingEntry.normArabic).push(pendingEntry);
                }
                if (pendingEntry.compactArabic) {
                    if (!compactMap.has(pendingEntry.compactArabic)) {
                        compactMap.set(pendingEntry.compactArabic, []);
                    }
                    compactMap.get(pendingEntry.compactArabic).push(pendingEntry);
                }
            }
            pendingEntry = null;
        }

        function startSection(fNode) {
            flushPendingEntry();
            currentSection = {
                index: sections.length,
                anchorIndex: fNode ? fNode.index : -1,
                level: fNode ? fNode.level : 0,
                bookId: fNode ? fNode.bookId : '',
                bookTitle: fNode ? fNode.bookTitle : '',
                title: fNode ? fNode.title : 'Ayet ve Hadis Mealleri',
                normTitle: fNode ? fNode.normTitle : '',
                startAhPage: currentAhPage,
                items: []
            };
            sections.push(currentSection);
        }

        const blocks = (book && book.blocks) ? book.blocks : [];
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            if (block.page) {
                currentAhPage = block.page;
                if (currentSection && !currentSection.startAhPage) {
                    currentSection.startAhPage = currentAhPage;
                }
            }

            // Fihrist başlık çapası (%)
            if (typeof block.anchorIndex === 'number' && block.anchorIndex >= 0) {
                const fNode = fihristNodes[block.anchorIndex] || null;
                startSection(fNode);
                continue;
            }

            if (!currentSection) {
                startSection(fihristNodes[0] || null);
            }

            if (block.type === 'divider') {
                flushPendingEntry();
                continue;
            }

            const cleaned = (block.plainText || '').replace(/\s+/g, ' ').trim();
            if (!cleaned) continue;

            // Kaynak sayfa etiketi: \(Sözler sh: 32)> veya (Sözler sh: 32)
            const shMatch = cleaned.match(/^\(([^)]+\bsh\s*:\s*(\d+)[^)]*)\)$/i);
            if (shMatch) {
                flushPendingEntry();
                currentSourcePage = shMatch[2];
                pendingSourceRef = '(' + shMatch[1] + ')';
                currentSection.items.push({
                    type: 'sourceRef',
                    text: pendingSourceRef,
                    sourcePage: currentSourcePage,
                    ahPage: currentAhPage
                });
                continue;
            }

            // Ayraç satırı (*-*-*)
            if (/^[\*\-\s]+$/.test(cleaned)) {
                flushPendingEntry();
                continue;
            }

            const hasArabic = ARABIC_CHAR_REGEX.test(cleaned);
            const hasLatin = LATIN_CHAR_REGEX.test(cleaned);
            const isArabicLine = block.type === 'arabic' || (hasArabic && !hasLatin);
            const rawStart = typeof block.rawOffset === 'number' ? block.rawOffset : -1;
            const rawLen = typeof block.rawLength === 'number' ? block.rawLength : 0;

            if (isArabicLine) {
                if (pendingEntry && pendingEntry.meaningLines.length === 0) {
                    pendingEntry.arabicLines.push(cleaned);
                } else {
                    flushPendingEntry();
                    pendingEntry = {
                        id: 'ah-e-' + entries.length,
                        sectionIndex: currentSection.index,
                        bookId: currentSection.bookId,
                        bookTitle: currentSection.bookTitle,
                        sectionTitle: currentSection.title,
                        normSectionTitle: currentSection.normTitle,
                        ahPage: currentAhPage,
                        sourcePage: currentSourcePage,
                        sourceRef: pendingSourceRef,
                        arabicLines: [cleaned],
                        meaningLines: [],
                        arabicRawStart: rawStart,
                        meaningRawStart: -1,
                        meaningRawEnd: -1,
                        arabic: '',
                        meaning: '',
                        normArabic: '',
                        compactArabic: ''
                    };
                }
            } else {
                if (pendingEntry) {
                    if (pendingEntry.meaningRawStart === -1 && rawStart >= 0) {
                        pendingEntry.meaningRawStart = rawStart;
                    }
                    if (rawStart >= 0) {
                        pendingEntry.meaningRawEnd = rawStart + rawLen;
                    }
                    pendingEntry.meaningLines.push(cleaned);
                } else {
                    currentSection.items.push({
                        type: 'note',
                        text: cleaned,
                        ahPage: currentAhPage
                    });
                }
            }
        }

        flushPendingEntry();

        return {
            sections: sections,
            entries: entries,
            exactMap: exactMap,
            compactMap: compactMap,
            rawLength: book ? book.rawLength : 0,
            sectionMarkerOffsets: book ? book.sectionMarkerOffsets : []
        };
    }

    async function fetchText(path) {
        const res = await fetch(path);
        if (!res.ok) {
            throw new Error('Ayet-Hadis dosyası okunamadı: ' + path);
        }
        return await res.text();
    }

    async function loadAyetHadis() {
        if (cachedData) return cachedData;
        if (loadingPromise) return loadingPromise;

        loadingPromise = (async function () {
            if (global.RisaleParser && typeof global.RisaleParser.loadBook === 'function') {
                const parsedBook = await global.RisaleParser.loadBook('ayet_hadis');
                const derived = buildAyetHadisFromParsedBook(parsedBook);
                cachedData = derived;
                return derived;
            }
            const [fihristText, partTexts] = await Promise.all([
                fetchText(AYET_HADIS_FIHRIST),
                Promise.all(AYET_HADIS_PARTS.map(fetchText))
            ]);
            const merged = partTexts.join('');
            const parsed = parseAyetHadis(merged, fihristText);
            cachedData = parsed;
            return parsed;
        })();

        try {
            return await loadingPromise;
        } catch (err) {
            loadingPromise = null;
            throw err;
        }
    }

    function scoreCandidate(entry, ctx) {
        let score = 0;
        const bookId = ctx && ctx.bookId ? ctx.bookId : '';
        const normSec = ctx && ctx.sectionTitle ? normalizeTitleKey(ctx.sectionTitle) : '';
        const pageNum = ctx && ctx.page ? parseInt(ctx.page, 10) : NaN;

        if (bookId && entry.bookId === bookId) score += 100;
        if (normSec && entry.normSectionTitle) {
            if (entry.normSectionTitle === normSec) {
                score += 80;
            } else if (entry.normSectionTitle.indexOf(normSec) !== -1 || normSec.indexOf(entry.normSectionTitle) !== -1) {
                score += 45;
            }
        }
        if (!isNaN(pageNum) && entry.sourcePage) {
            const entryPage = parseInt(entry.sourcePage, 10);
            if (!isNaN(entryPage)) {
                const diff = Math.abs(entryPage - pageNum);
                if (diff === 0) score += 60;
                else if (diff <= 2) score += 35;
                else if (diff <= 6) score += 15;
            }
        }
        return score;
    }

    /**
     * Tıklanan Arapça ifadeyi ayet_hadis1/2.and veritabanında eşleştirir.
     * Önce tam eşleşme (aynı kitap/bölüm öncelikli), ardından alt-dize/parça eşleşmesi uygular.
     */
    async function findMeal(arabicText, context) {
        const data = await loadAyetHadis();
        const ctx = context || {};
        const normQ = normalizeArabic(arabicText);
        const compQ = normQ.replace(/\s+/g, '');
        if (!normQ || compQ.length < 2) {
            return { entry: null, section: null };
        }

        // 1. Kesin eşleşme (exactMap & compactMap)
        let candidates = [];
        const exactHits = data.exactMap.get(normQ);
        if (exactHits && exactHits.length > 0) {
            candidates = candidates.concat(exactHits);
        }
        const compactHits = data.compactMap.get(compQ);
        if (compactHits && compactHits.length > 0) {
            for (let i = 0; i < compactHits.length; i++) {
                if (candidates.indexOf(compactHits[i]) === -1) {
                    candidates.push(compactHits[i]);
                }
            }
        }

        if (candidates.length > 0) {
            candidates.sort(function (a, b) {
                return scoreCandidate(b, ctx) - scoreCandidate(a, ctx);
            });
            const best = candidates[0];
            return {
                entry: best,
                section: data.sections[best.sectionIndex] || null
            };
        }

        // 2. Kısmi / kapsama eşleşmesi (uzun dualar veya tek ayet parçası için)
        if (compQ.length >= 5) {
            let bestEntry = null;
            let bestScore = -1;

            for (let i = 0; i < data.entries.length; i++) {
                const e = data.entries[i];
                if (!e.compactArabic || e.compactArabic.length < 4) continue;

                let matchQuality = 0;
                if (e.compactArabic.indexOf(compQ) !== -1) {
                    const ratio = compQ.length / e.compactArabic.length;
                    matchQuality = 30 + Math.round(ratio * 40);
                } else if (compQ.indexOf(e.compactArabic) !== -1 && e.compactArabic.length >= 6) {
                    const ratio = e.compactArabic.length / compQ.length;
                    matchQuality = 25 + Math.round(ratio * 40);
                }

                if (matchQuality > 0) {
                    const totalScore = matchQuality + scoreCandidate(e, ctx);
                    if (totalScore > bestScore) {
                        bestScore = totalScore;
                        bestEntry = e;
                    }
                }
            }

            if (bestEntry) {
                return {
                    entry: bestEntry,
                    section: data.sections[bestEntry.sectionIndex] || null
                };
            }
        }

        return { entry: null, section: null };
    }

    /**
     * Bölünmüş ekran (Split View) için açık kitap ve bölüme karşılık gelen
     * Ayet-Hadis bölümünü bulur.
     */
    async function findSectionForBookChapter(bookId, chapterTitle, preferredEntry) {
        const data = await loadAyetHadis();

        if (preferredEntry && typeof preferredEntry.sectionIndex === 'number') {
            const sec = data.sections[preferredEntry.sectionIndex];
            if (sec && sec.items.length > 0) {
                return sec;
            }
        }

        const normCh = normalizeTitleKey(chapterTitle);
        let bookSections = data.sections.filter(function (s) {
            return s.bookId === bookId && s.items.length > 0;
        });

        if (bookSections.length === 0) {
            bookSections = data.sections.filter(function (s) { return s.items.length > 0; });
        }

        // Tam başlık eşleşmesi
        for (let i = 0; i < bookSections.length; i++) {
            if (bookSections[i].normTitle === normCh) {
                return bookSections[i];
            }
        }

        // Kısmi başlık eşleşmesi (örn. "14. Sözün Zeyli" vb.)
        for (let i = 0; i < bookSections.length; i++) {
            const nt = bookSections[i].normTitle;
            if (nt && normCh && (nt.indexOf(normCh) !== -1 || normCh.indexOf(nt) !== -1)) {
                return bookSections[i];
            }
        }

        return bookSections[0] || data.sections[0] || null;
    }

    global.RisaleAyetHadis = {
        loadAyetHadis: loadAyetHadis,
        findMeal: findMeal,
        findSectionForBookChapter: findSectionForBookChapter,
        normalizeArabic: normalizeArabic
    };
})(window);

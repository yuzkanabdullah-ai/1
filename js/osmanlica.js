(function (global) {
    'use strict';

    const OSM_INDX_BASE = 'kutubhane/osmIndx/osm_indx_';

    /**
     * Türkçe baş harf -> karşılık gelen Osmanlıca osm_indx_XX.and dosya numaraları.
     * Bu sayede yalnızca tıklanan kelimenin baş harfine ait 1-4 küçük indeks dosyası
     * anlık (lazy) yüklenip önbelleğe alınır.
     */
    const LATIN_INIT_TO_INDX = {
        a: ['01', '02', '21'],
        e: ['01', '02', '21', '30'],
        ı: ['01', '02', '21'],
        i: ['01', '02', '21'],
        o: ['01', '02', '21'],
        ö: ['01', '02', '21'],
        u: ['01', '02', '21'],
        ü: ['01', '02', '21'],
        b: ['03'],
        p: ['04', '03'],
        t: ['05', '19'],
        c: ['07'],
        ç: ['08', '07'],
        h: ['09', '10', '30'],
        d: ['11', '18', '19'],
        z: ['12', '14', '18', '20'],
        r: ['13'],
        s: ['06', '15', '17'],
        ş: ['16'],
        g: ['22', '25', '26'],
        ğ: ['22', '25', '26'],
        f: ['23'],
        k: ['24', '25', '26', '10'],
        l: ['27'],
        m: ['28'],
        n: ['29'],
        v: ['31'],
        y: ['32'],
        j: ['14']
    };

    const TR_SUFFIXES = [
        'larından', 'lerinden', 'larıyla', 'leriyle', 'larında', 'lerinde',
        'larının', 'lerinin', 'larına', 'lerine', 'larını', 'lerini',
        'lardan', 'lerden', 'ındaki', 'indeki', 'ından', 'inden',
        'ıyla', 'iyle', 'sıyla', 'siyle', 'ında', 'inde', 'ının', 'inin',
        'sından', 'sinden', 'sında', 'sinde', 'sının', 'sinin', 'sına', 'sine', 'sını', 'sini',
        'lardır', 'lerdir', 'larda', 'lerde', 'ların', 'lerin', 'ları', 'leri',
        'lara', 'lere', 'lar', 'ler', 'dır', 'dir', 'dur', 'dür', 'tır', 'tir', 'tur', 'tür',
        'dan', 'den', 'tan', 'ten', 'nın', 'nin', 'nun', 'nün', 'yla', 'yle', 'la', 'le',
        'ına', 'ine', 'una', 'üne', 'ını', 'ini', 'unu', 'ünü', 'nda', 'nde', 'ndan', 'nden',
        'lık', 'lik', 'luk', 'lük', 'da', 'de', 'ta', 'te', 'ya', 'ye', 'yı', 'yi',
        'na', 'ne', 'nı', 'ni', 'sı', 'si', 'su', 'sü', 'ın', 'in', 'un', 'ün',
        'ım', 'im', 'um', 'üm', 'ca', 'ce', 'ça', 'çe', 'ki', 'ı', 'i', 'u', 'ü', 'a', 'e'
    ];

    const osBookCache = new Map();
    const indxFileCache = new Map(); // fileCode ('16') -> Map<normLatin, string[]>
    const indxReverseCache = new Map(); // fileCode ('16') -> { exactMap: Map, looseMap: Map }
    const indxReadingCache = new Map(); // fileCode ('16') -> { exactMap, looseMap, phraseExactMap, phraseLooseMap }

    /**
     * Osmanlıca baş harf -> karşılık gelen osm_indx_XX.and dosya numaraları (ters senkron).
     */
    const OSM_INIT_TO_INDX = {
        'ئ': ['01', '02'],
        'أ': ['02', '01'],
        'إ': ['02', '01'],
        'آ': ['02', '01'],
        'ٱ': ['02', '01'],
        'ا': ['02', '01'],
        'ب': ['03', '04'],
        'پ': ['04', '03'],
        'ت': ['05'],
        'ث': ['06'],
        'ج': ['07', '08'],
        'چ': ['08', '07'],
        'ح': ['09'],
        'خ': ['10'],
        'د': ['11'],
        'ذ': ['12'],
        'ر': ['13'],
        'ز': ['14'],
        'ژ': ['14'],
        'س': ['15'],
        'ش': ['16'],
        'ص': ['17'],
        'ض': ['18'],
        'ط': ['19'],
        'ظ': ['20'],
        'ع': ['21'],
        'غ': ['22'],
        'ف': ['23'],
        'ق': ['24'],
        'ك': ['25', '26'],
        'ک': ['25', '26'],
        'ڭ': ['25'],
        'گ': ['26', '25'],
        'ل': ['27'],
        'م': ['28'],
        'ن': ['29'],
        'ه': ['30'],
        'ة': ['30'],
        'و': ['31'],
        'ؤ': ['31'],
        'ي': ['32'],
        'ى': ['32'],
        'ی': ['32']
    };

    const OSM_SUFFIXES = ['لرندن', 'لرنده', 'لرينى', 'لرينه', 'لرى', 'لر', 'سندن', 'سنده', 'سينى', 'سينه', 'سى', 'ندن', 'نده', 'نى', 'نك', 'در', 'دن', 'ده', 'جه', 'لك', 'لى', 'ى', 'ه'];

    function escapeHtml(str) {
        return (str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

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

    function normalizeLatinWord(str) {
        return toTurkishLower(str || '')
            .replace(/â/g, 'a')
            .replace(/î/g, 'i')
            .replace(/û/g, 'u')
            .replace(/['’‘ʼ`]/g, '')
            .replace(/[^a-zçğıöşü0-9\-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Osmanlıca/Arapça kelimeyi hareke ve harf varyasyonlarından arındırarak
     * karşılaştırma anahtarı üretir.
     */
    function normalizeOttoman(str) {
        if (!str) return '';
        return str
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DE\u273D\u200C\u200D]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/[ىئ]/g, 'ي')
            .replace(/ة/g, 'ه')
            .replace(/ؤ/g, 'و')
            .replace(/گ/g, 'ك')
            .replace(/ڭ/g, 'ن')
            .replace(/پ/g, 'ب')
            .replace(/چ/g, 'ج')
            .replace(/ء/g, '')
            .replace(/[^\u0621-\u064A\u067E\u0686\u0698\u06AF\u06AD\u06A4]+/g, '')
            .trim();
    }

    function normalizeOttomanExactLetters(str) {
        if (!str) return '';
        return str
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DE\u273D\u200C\u200D]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/[ىئ]/g, 'ي')
            .replace(/ة/g, 'ه')
            .replace(/ؤ/g, 'و')
            .replace(/ء/g, '')
            .replace(/[^\u0621-\u064A\u067E\u0686\u0698\u06AF\u06AD\u06A4]+/g, '')
            .trim();
    }

    async function fetchText(path) {
        const res = await fetch(path);
        if (!res.ok) {
            throw new Error('Osmanlıca dosya okunamadı: ' + path + ' (' + res.status + ')');
        }
        return await res.text();
    }

    /**
     * Tek bir osm_indx_XX.and dosyasını yükler ve Latin -> Osmanlıca kelime haritası oluşturur.
     */
    async function loadIndxFile(code) {
        if (indxFileCache.has(code)) {
            return indxFileCache.get(code);
        }

        const promise = (async function () {
            const text = await fetchText(OSM_INDX_BASE + code + '.and');
            const map = new Map();
            const lines = text.replace(/\r/g, '').split('\n');
            for (let i = 0; i < lines.length; i++) {
                const ln = lines[i];
                const tab = ln.indexOf('\t');
                if (tab === -1) continue;
                const osmWord = ln.slice(0, tab).trim();
                const latWord = ln.slice(tab + 1).trim();
                if (!osmWord || !latWord) continue;

                const latNorm = normalizeLatinWord(latWord);
                if (!latNorm) continue;

                const keys = [latNorm];
                const noHyphen = latNorm.replace(/-/g, '');
                if (noHyphen !== latNorm) keys.push(noHyphen);
                const spaceHyphen = latNorm.replace(/-/g, ' ');
                if (spaceHyphen !== latNorm) keys.push(spaceHyphen);

                for (let k = 0; k < keys.length; k++) {
                    const key = keys[k];
                    let arr = map.get(key);
                    if (!arr) {
                        arr = [];
                        map.set(key, arr);
                    }
                    if (arr.indexOf(osmWord) === -1) {
                        arr.push(osmWord);
                    }
                }
            }
            return map;
        })();

        indxFileCache.set(code, promise);
        try {
            const parsed = await promise;
            indxFileCache.set(code, parsed);
            return parsed;
        } catch (err) {
            indxFileCache.delete(code);
            return new Map();
        }
    }

    function generateLatinStems(rawWord) {
        const out = [];
        const seen = new Set();
        function add(w) {
            const n = normalizeLatinWord(w);
            if (n && n.length >= 2 && !seen.has(n)) {
                seen.add(n);
                out.push(n);
                const compact = n.replace(/-/g, '');
                if (compact !== n && !seen.has(compact)) {
                    seen.add(compact);
                    out.push(compact);
                }
            }
        }

        add(rawWord);
        const lastApos = Math.max(rawWord.lastIndexOf("'"), rawWord.lastIndexOf('’'));
        if (lastApos > 1) add(rawWord.slice(0, lastApos));

        const base = normalizeLatinWord(rawWord);
        for (let s = 0; s < TR_SUFFIXES.length; s++) {
            const suf = TR_SUFFIXES[s];
            if (base.length > suf.length + 2 && base.endsWith(suf)) {
                const stem = base.slice(0, base.length - suf.length);
                add(stem);
                const last = stem[stem.length - 1];
                if (last === 'b') add(stem.slice(0, -1) + 'p');
                else if (last === 'c') add(stem.slice(0, -1) + 'ç');
                else if (last === 'd') add(stem.slice(0, -1) + 't');
                else if (last === 'ğ') add(stem.slice(0, -1) + 'k');
            }
        }

        return out;
    }

    /**
     * Bir Latin kelimenin osmIndx dosyalarındaki Osmanlıca karşılıklarını getirir.
     */
    async function lookupOttomanEquivalents(latinWord) {
        const stems = generateLatinStems(latinWord);
        if (stems.length === 0) return { exact: [], stems: [] };

        const firstChar = stems[0][0];
        const fileCodes = LATIN_INIT_TO_INDX[firstChar] || ['01', '02'];
        const maps = await Promise.all(fileCodes.map(loadIndxFile));

        const exactList = [];
        const stemList = [];
        const seenExact = new Set();
        const seenStem = new Set();

        for (let mi = 0; mi < maps.length; mi++) {
            const m = maps[mi];
            // 1. Tam kelime eşleşmesi
            const direct = m.get(stems[0]);
            if (direct) {
                for (let j = 0; j < direct.length; j++) {
                    const w = direct[j];
                    if (!seenExact.has(w)) {
                        seenExact.add(w);
                        exactList.push(w);
                    }
                }
            }
            // 2. Kök / ek soyulmuş adaylar
            for (let si = 1; si < stems.length; si++) {
                const hits = m.get(stems[si]);
                if (hits) {
                    for (let j = 0; j < hits.length; j++) {
                        const w = hits[j];
                        if (!seenExact.has(w) && !seenStem.has(w)) {
                            seenStem.add(w);
                            stemList.push(w);
                        }
                    }
                }
            }
        }

        return { exact: exactList, stems: stemList };
    }

    /**
     * Osmanlıca metin satırındaki §A...§E (Arapça ayet/kırmızı) ve \...> (kalın)
     * etiketlerini temiz HTML veya düz metne çevirir.
     */
    function stripOttomanMarkupToPlain(raw) {
        return raw
            .replace(/§A/g, '')
            .replace(/§E/g, '')
            .replace(/\\([^>]+)>/g, ' $1 ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function renderOttomanInlineHtml(rawText, highlightSpan) {
        // Vurgu aralığı verilmişse plainText üzerinden tam konumda vurgula
        if (highlightSpan && highlightSpan.start >= 0 && highlightSpan.end > highlightSpan.start) {
            const plain = stripOttomanMarkupToPlain(rawText);
            const s = Math.max(0, Math.min(highlightSpan.start, plain.length));
            const e = Math.max(s, Math.min(highlightSpan.end, plain.length));
            return (escapeHtml(plain.slice(0, s)) +
                '<mark class="rn-os-sync-hl">' + escapeHtml(plain.slice(s, e)) + '</mark>' +
                escapeHtml(plain.slice(e))).replace(/\s*[۞✽]\s*/g, ' <span class="rn-ar-sep">✽</span> ');
        }

        // Normal render: §A...§E kırmızı Arapça ayet, \...> koyu vurgu
        let out = '';
        let i = 0;
        const len = rawText.length;
        while (i < len) {
            if (rawText[i] === '§' && rawText[i + 1] === 'A') {
                const closeIdx = rawText.indexOf('§E', i + 2);
                if (closeIdx !== -1) {
                    const inner = rawText.slice(i + 2, closeIdx);
                    out += '<span class="rn-os-verse">' + escapeHtml(inner) + '</span>';
                    i = closeIdx + 2;
                    continue;
                }
                i += 2;
                continue;
            }
            if (rawText[i] === '§' && rawText[i + 1] === 'E') {
                i += 2;
                continue;
            }
            if (rawText[i] === '\\') {
                const closeIdx = rawText.indexOf('>', i + 1);
                if (closeIdx !== -1) {
                    const inner = rawText.slice(i + 1, closeIdx);
                    if (out.length > 0 && !/\s$/.test(out)) out += ' ';
                    out += '<span class="rn-os-em">' + escapeHtml(inner) + '</span>';
                    const next = rawText[closeIdx + 1];
                    if (next && !/[\s.,;:!؟،؛)\]}»"'-]/.test(next)) out += ' ';
                    i = closeIdx + 1;
                    continue;
                }
            }
            out += escapeHtml(rawText[i]);
            i++;
        }
        return out.replace(/\s*[۞✽]\s*/g, ' <span class="rn-ar-sep">✽</span> ');
    }

    function tokenizeOttomanWords(plainText) {
        const tokens = [];
        const regex = /[\u0621-\u06FF\u200C]+/g;
        let m;
        while ((m = regex.exec(plainText)) !== null) {
            const raw = m[0];
            const normExact = normalizeOttomanExactLetters(raw);
            const normLoose = normalizeOttoman(raw);
            if (!normLoose) continue;
            tokens.push({
                raw: raw,
                normExact: normExact,
                normLoose: normLoose,
                start: m.index,
                end: m.index + raw.length
            });
        }
        return tokens;
    }

    function parseOttomanFihrist(fihristText) {
        const lines = fihristText.replace(/\r/g, '').split('\n');
        const flat = [];
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;
            let level = 0;
            while (level < line.length && line[level] === '\t') level++;
            flat.push({
                index: flat.length,
                level: level,
                title: line.slice(level).trim(),
                chapterIndex: 0
            });
        }
        return flat;
    }

    function parseOttomanBook(bookMeta, rawText, fihristText) {
        const fihristFlat = parseOttomanFihrist(fihristText);
        const lines = rawText.replace(/\r/g, '').split('\n');
        const chapters = [];
        let currentChapter = null;
        let currentPage = '';
        let fihristCursor = 0;
        let blockSeq = 0;

        function startNewChapter(title, anchorIndex) {
            currentChapter = {
                index: chapters.length,
                title: title || bookMeta.osmanlica.title,
                startFihristIndex: anchorIndex,
                blocks: []
            };
            chapters.push(currentChapter);
        }

        function ensureChapter(title, anchorIndex) {
            if (!currentChapter) {
                startNewChapter(title, anchorIndex);
            }
        }

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const trimmed = rawLine.trim();
            if (!trimmed) continue;

            if (/^#\d+$/.test(trimmed)) {
                currentPage = trimmed.slice(1);
                ensureChapter(bookMeta.osmanlica.title, 0);
                currentChapter.blocks.push({
                    id: 'os-b-' + (blockSeq++),
                    type: 'page',
                    page: currentPage,
                    rawText: '',
                    plainText: ''
                });
                continue;
            }

            let isAnchor = false;
            let anchorIndex = -1;
            let work = rawLine;

            if (work.startsWith('%')) {
                isAnchor = true;
                anchorIndex = fihristCursor++;
                work = work.slice(1);

                const fNode = fihristFlat[anchorIndex];
                if (fNode && fNode.level <= 1) {
                    const hasReal = currentChapter && currentChapter.blocks.some(function (b) { return b.type !== 'page'; });
                    if (!currentChapter) {
                        startNewChapter(fNode.title, anchorIndex);
                    } else if (hasReal) {
                        let trailingPage = null;
                        const prev = currentChapter.blocks;
                        if (prev.length > 0 && prev[prev.length - 1].type === 'page') {
                            trailingPage = prev.pop();
                        }
                        startNewChapter(fNode.title, anchorIndex);
                        if (trailingPage) currentChapter.blocks.push(trailingPage);
                    } else {
                        currentChapter.title = fNode.title;
                        currentChapter.startFihristIndex = anchorIndex;
                    }
                    fNode.chapterIndex = currentChapter.index;
                } else {
                    ensureChapter(fNode ? fNode.title : bookMeta.osmanlica.title, anchorIndex);
                    if (fNode) fNode.chapterIndex = currentChapter.index;
                }
            } else {
                ensureChapter(bookMeta.osmanlica.title, 0);
            }

            let blockType = 'p';
            let cleaned = work.trim();

            if (cleaned.startsWith('|')) {
                blockType = 'h1';
                cleaned = cleaned.slice(1).trim();
                if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
            } else if (cleaned.startsWith('<')) {
                blockType = isAnchor ? 'h2' : 'sub';
                cleaned = cleaned.slice(1).trim();
                if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
            } else if (cleaned.startsWith('§H')) {
                blockType = 'h3';
                cleaned = cleaned.slice(2).trim();
                if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
            } else if (cleaned.startsWith('§C')) {
                blockType = 'center';
                cleaned = cleaned.slice(2).trim();
                if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                if (/^[۞✽\*\-\s]+$/.test(cleaned)) blockType = 'divider';
            } else if (cleaned.startsWith('§R')) {
                blockType = 'right';
                cleaned = cleaned.slice(2).trim();
                if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
            } else if (cleaned.startsWith('{')) {
                blockType = 'hasiye';
                cleaned = cleaned.slice(1).trim();
                if (cleaned.endsWith('}')) cleaned = cleaned.slice(0, -1).trim();
            }

            const plainText = stripOttomanMarkupToPlain(cleaned);
            currentChapter.blocks.push({
                id: 'os-b-' + (blockSeq++),
                type: blockType,
                page: currentPage,
                rawText: cleaned,
                plainText: plainText,
                tokens: null // lazy tokenize per chapter
            });
        }

        return {
            meta: bookMeta.osmanlica,
            bookId: bookMeta.id,
            chapters: chapters
        };
    }

    async function loadOttomanBook(bookId) {
        if (osBookCache.has(bookId)) {
            return osBookCache.get(bookId);
        }

        const meta = (global.BOOKS_CATALOG || []).find(function (b) { return b.id === bookId; });
        if (!meta || !meta.osmanlica) {
            return null;
        }

        const promise = (async function () {
            const [fihristText, partTexts] = await Promise.all([
                fetchText(meta.osmanlica.fihristPath),
                Promise.all(meta.osmanlica.parts.map(fetchText))
            ]);
            return parseOttomanBook(meta, partTexts.join(''), fihristText);
        })();

        osBookCache.set(bookId, promise);
        try {
            const parsed = await promise;
            osBookCache.set(bookId, parsed);
            return parsed;
        } catch (err) {
            osBookCache.delete(bookId);
            throw err;
        }
    }

    function ensureChapterTokenized(osChapter) {
        for (let i = 0; i < osChapter.blocks.length; i++) {
            const b = osChapter.blocks[i];
            if (b.type !== 'page' && b.type !== 'divider' && !b.tokens) {
                b.tokens = tokenizeOttomanWords(b.plainText);
            }
        }
    }

    /**
     * Latin bölüm başlığı ile en uyumlu Osmanlıca bölümü seçer.
     * (Örn. Şuâlar'da Latin fihristi İkinci Şuâ ile başlarken Osmanlıca Birinci Şuâ ile başlar,
     * İşârâtü'l-İ'câz'da ise Osmanlıca alt başlık sayısı daha fazladır.)
     */
    async function resolveOttomanChapterIndex(osBook, chapterIndex, opts) {
        const totalOs = osBook.chapters.length;
        if (totalOs === 0) return 0;
        const options = opts || {};
        const latinTitle = options.latinChapterTitle || '';
        const latinTotal = options.latinTotalChapters || 0;

        const directIdx = Math.max(0, Math.min(chapterIndex, totalOs - 1));
        if (!latinTitle) return directIdx;

        // Bölüm başlığındaki anlamlı Türkçe kelimelerin Osmanlıca karşılıklarını çıkar
        const titleWords = normalizeLatinWord(latinTitle).split(' ').filter(function (w) {
            return w.length >= 3 && !/^\d+$/.test(w);
        });
        if (titleWords.length === 0) return directIdx;

        const wordCandidates = [];
        for (let i = 0; i < Math.min(titleWords.length, 4); i++) {
            const eq = await lookupOttomanEquivalents(titleWords[i]);
            const norms = new Set();
            eq.exact.concat(eq.stems).forEach(function (w) {
                const n = normalizeOttoman(w);
                if (n.length >= 2) norms.add(n);
            });
            if (norms.size > 0) wordCandidates.push(norms);
        }

        if (wordCandidates.length === 0) {
            if (latinTotal > 1 && totalOs !== latinTotal) {
                return Math.min(totalOs - 1, Math.round((chapterIndex / (latinTotal - 1)) * (totalOs - 1)));
            }
            return directIdx;
        }

        const expectedIdx = (latinTotal > 1 && totalOs !== latinTotal)
            ? Math.round((chapterIndex / (latinTotal - 1)) * (totalOs - 1))
            : directIdx;

        let bestIdx = directIdx;
        let bestScore = -1e9;

        for (let ci = 0; ci < totalOs; ci++) {
            const osTitleTokens = tokenizeOttomanWords(osBook.chapters[ci].title || '');
            let matchedWords = 0;
            for (let wi = 0; wi < wordCandidates.length; wi++) {
                const candSet = wordCandidates[wi];
                let hit = false;
                for (let ti = 0; ti < osTitleTokens.length; ti++) {
                    const tNorm = osTitleTokens[ti].normLoose;
                    if (candSet.has(tNorm)) {
                        hit = true;
                        break;
                    }
                    for (const c of candSet) {
                        if (c.length >= 3 && (tNorm.startsWith(c) || c.startsWith(tNorm))) {
                            hit = true;
                            break;
                        }
                    }
                    if (hit) break;
                }
                if (hit) matchedWords++;
            }

            if (matchedWords > 0) {
                const distPenalty = Math.abs(ci - expectedIdx) * 18;
                const score = matchedWords * 500 - distPenalty;
                if (score > bestScore) {
                    bestScore = score;
                    bestIdx = ci;
                }
            }
        }

        return bestScore > 0 ? bestIdx : expectedIdx;
    }

    /**
     * Üst panelde seçilen Türkçe/Arapça kelimenin alt Osmanlıca bölümündeki
     * en doğru karşılığını ve konumunu (osmIndx + bölüm içi göreceli konum) bulur.
     */
    async function findSyncMatch(bookId, chapterIndex, queryText, latinRatio, isArabic, opts) {
        const osBook = await loadOttomanBook(bookId);
        if (!osBook || osBook.chapters.length === 0) return null;

        const safeChIdx = await resolveOttomanChapterIndex(osBook, chapterIndex, opts);
        const osChapter = osBook.chapters[safeChIdx];
        ensureChapterTokenized(osChapter);

        const contentBlocks = osChapter.blocks.filter(function (b) {
            return b.type !== 'page' && b.type !== 'divider';
        });
        const totalContent = Math.max(1, contentBlocks.length);
        const ratio = typeof latinRatio === 'number' && !isNaN(latinRatio)
            ? Math.max(0, Math.min(1, latinRatio))
            : 0;

        let exactTargets = [];
        let stemTargets = [];

        if (queryText && queryText.trim()) {
            if (isArabic) {
                const arTokens = tokenizeOttomanWords(queryText);
                for (let i = 0; i < arTokens.length; i++) {
                    exactTargets.push({
                        exact: arTokens[i].normExact,
                        loose: arTokens[i].normLoose
                    });
                }
            } else {
                // Tamlama ise tüm parçalarını ve ilk kelimesini değerlendir
                const words = queryText.trim().split(/\s+/).filter(Boolean);
                const eq = await lookupOttomanEquivalents(words[0]);
                for (let i = 0; i < eq.exact.length; i++) {
                    exactTargets.push({
                        exact: normalizeOttomanExactLetters(eq.exact[i]),
                        loose: normalizeOttoman(eq.exact[i])
                    });
                }
                for (let i = 0; i < eq.stems.length; i++) {
                    stemTargets.push({
                        exact: normalizeOttomanExactLetters(eq.stems[i]),
                        loose: normalizeOttoman(eq.stems[i])
                    });
                }
            }
        }

        let bestMatch = null;
        let bestScore = -1e9;

        if (exactTargets.length > 0 || stemTargets.length > 0) {
            const exactSet = new Set(exactTargets.map(function (t) { return t.exact; }).filter(Boolean));
            const exactLooseSet = new Set(exactTargets.map(function (t) { return t.loose; }).filter(Boolean));
            const stemLooseList = stemTargets.map(function (t) { return t.loose; }).filter(function (s) { return s.length >= 3; });
            const exactLooseList = Array.from(exactLooseSet).filter(function (s) { return s.length >= 3; });

            for (let bi = 0; bi < contentBlocks.length; bi++) {
                const block = contentBlocks[bi];
                const osRatio = bi / totalContent;
                const posScore = Math.round((1 - Math.abs(osRatio - ratio)) * 650);
                const tokens = block.tokens || [];

                for (let ti = 0; ti < tokens.length; ti++) {
                    const tok = tokens[ti];
                    let matchScore = 0;

                    if (exactSet.has(tok.normExact)) {
                        matchScore = 1400;
                    } else if (exactLooseSet.has(tok.normLoose)) {
                        matchScore = 1200;
                    } else {
                        // Önek / kapsama eşleşmesi (Osmanlıca ekli kelime, örn. شكردر / شفاعتجيسى)
                        for (let k = 0; k < exactLooseList.length; k++) {
                            const cand = exactLooseList[k];
                            if (tok.normLoose.startsWith(cand) || (tok.normLoose.length >= 3 && cand.startsWith(tok.normLoose))) {
                                matchScore = Math.max(matchScore, 880 - Math.abs(tok.normLoose.length - cand.length) * 30);
                            }
                        }
                        if (matchScore === 0) {
                            for (let k = 0; k < stemLooseList.length; k++) {
                                const cand = stemLooseList[k];
                                if (tok.normLoose === cand) {
                                    matchScore = Math.max(matchScore, 950);
                                } else if (tok.normLoose.startsWith(cand)) {
                                    matchScore = Math.max(matchScore, 720 - Math.abs(tok.normLoose.length - cand.length) * 25);
                                }
                            }
                        }
                    }

                    if (matchScore > 0) {
                        const total = matchScore + posScore;
                        if (total > bestScore) {
                            bestScore = total;
                            bestMatch = {
                                blockId: block.id,
                                page: block.page,
                                matchedWord: tok.raw,
                                start: tok.start,
                                end: tok.end
                            };
                        }
                    }
                }
            }
        }

        // Eğer indeks eşleşmesi çıkmadıysa, bölüm içi aynı göreceli paragrafa kaydır
        if (!bestMatch && contentBlocks.length > 0) {
            const approxIdx = Math.min(contentBlocks.length - 1, Math.round(ratio * (contentBlocks.length - 1)));
            const fbBlock = contentBlocks[approxIdx];
            bestMatch = {
                blockId: fbBlock.id,
                page: fbBlock.page,
                matchedWord: '',
                start: -1,
                end: -1
            };
        }

        return {
            osBook: osBook,
            chapterIndex: safeChIdx,
            osChapter: osChapter,
            match: bestMatch
        };
    }

    function renderOttomanChapterHtml(osChapter, highlightInfo) {
        let html = '';
        let prevContentBlock = null;
        let sawPageBreak = false;

        function endsWithOsSentenceTerminator(text) {
            const t = String(text || '').trim();
            if (!t) return true;
            return /[.!?:…»”"؟۔][)\]]*$/.test(t);
        }

        for (let i = 0; i < osChapter.blocks.length; i++) {
            const b = osChapter.blocks[i];
            if (b.type === 'page') {
                html += '<div class="rn-os-page" data-os-page="' + escapeHtml(b.page) + '">صحيفه ' + escapeHtml(b.page) + '</div>';
                sawPageBreak = true;
                continue;
            }
            if (b.type === 'divider') {
                html += '<div class="rn-divider" aria-hidden="true">✽ ✽ ✽</div>';
                prevContentBlock = b;
                sawPageBreak = false;
                continue;
            }

            const hl = (highlightInfo && highlightInfo.blockId === b.id && highlightInfo.start >= 0)
                ? highlightInfo
                : null;
            const inner = renderOttomanInlineHtml(b.rawText, hl);
            const idAttr = ' data-os-block-id="' + b.id + '"';
            const isBody = b.type !== 'h1' && b.type !== 'h2' && b.type !== 'h3' && b.type !== 'sub' && b.type !== 'center' && b.type !== 'right';
            const prevBody = !!(prevContentBlock && prevContentBlock.type !== 'h1' && prevContentBlock.type !== 'h2' && prevContentBlock.type !== 'h3' && prevContentBlock.type !== 'sub' && prevContentBlock.type !== 'center' && prevContentBlock.type !== 'right' && prevContentBlock.type !== 'divider');
            const contCls = (sawPageBreak && isBody && prevBody && !endsWithOsSentenceTerminator(prevContentBlock.plainText || prevContentBlock.rawText))
                ? ' continued-paragraph'
                : '';

            switch (b.type) {
                case 'h1':
                    html += '<h2 class="rn-os-h1"' + idAttr + '>' + inner + '</h2>';
                    break;
                case 'h2':
                case 'h3':
                    html += '<h3 class="rn-os-h2"' + idAttr + '>' + inner + '</h3>';
                    break;
                case 'sub':
                case 'center':
                    html += '<p class="rn-os-center"' + idAttr + '>' + inner + '</p>';
                    break;
                case 'right':
                    html += '<p class="rn-os-sig"' + idAttr + '>' + inner + '</p>';
                    break;
                case 'hasiye':
                    html += '<p class="rn-os-hasiye' + contCls + '"' + idAttr + '>' + inner + '</p>';
                    break;
                default:
                    html += '<p class="rn-os-p' + contCls + '"' + idAttr + '>' + inner + '</p>';
                    break;
            }
            prevContentBlock = b;
            sawPageBreak = false;
        }
        return html;
    }

    /**
     * Ters senkron (Osmanlıca -> Türkçe) için tek bir osm_indx_XX.and dosyasını
     * Osmanlıca anahtar -> Latin Türkçe kelimeler haritası olarak önbelleğe alır.
     */
    async function loadIndxReverseFile(code) {
        if (indxReverseCache.has(code)) {
            return indxReverseCache.get(code);
        }

        const promise = (async function () {
            const text = await fetchText(OSM_INDX_BASE + code + '.and');
            const exactMap = new Map();
            const looseMap = new Map();
            const lines = text.replace(/\r/g, '').split('\n');

            function pushTo(map, key, val) {
                if (!key || !val) return;
                let arr = map.get(key);
                if (!arr) {
                    arr = [];
                    map.set(key, arr);
                }
                if (arr.indexOf(val) === -1 && arr.length < 12) {
                    arr.push(val);
                }
            }

            for (let i = 0; i < lines.length; i++) {
                const ln = lines[i];
                const tab = ln.indexOf('\t');
                if (tab === -1) continue;
                const osmWord = ln.slice(0, tab).trim();
                const latWord = ln.slice(tab + 1).trim();
                if (!osmWord || !latWord) continue;

                const latNorm = normalizeLatinWord(latWord);
                if (!latNorm) continue;

                const nExact = normalizeOttomanExactLetters(osmWord);
                const nLoose = normalizeOttoman(osmWord);
                pushTo(exactMap, nExact, latNorm);
                pushTo(looseMap, nLoose, latNorm);
            }
            return { exactMap: exactMap, looseMap: looseMap };
        })();

        indxReverseCache.set(code, promise);
        try {
            const parsed = await promise;
            indxReverseCache.set(code, parsed);
            return parsed;
        } catch (err) {
            indxReverseCache.delete(code);
            return { exactMap: new Map(), looseMap: new Map() };
        }
    }

    /**
     * Alt Osmanlıca panelde dokunulan bir kelimenin osmIndx üzerinden
     * Latin Türkçe karşılıklarını getirir.
     */
    async function lookupLatinEquivalents(ottomanWord) {
        const cleanExact = normalizeOttomanExactLetters(ottomanWord);
        const cleanLoose = normalizeOttoman(ottomanWord);
        if (!cleanLoose || cleanLoose.length < 2) {
            return { exact: [], stems: [] };
        }

        const rawFirst = (ottomanWord || '').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\s]/g, '')[0] || cleanExact[0];
        const fileCodes = OSM_INIT_TO_INDX[rawFirst] || OSM_INIT_TO_INDX[cleanExact[0]] || ['02'];
        const revMaps = await Promise.all(fileCodes.map(loadIndxReverseFile));

        const exactList = [];
        const stemList = [];
        const seenExact = new Set();
        const seenStem = new Set();

        function collect(arr, target, seen, excludeSet) {
            if (!arr) return;
            for (let i = 0; i < arr.length; i++) {
                const w = arr[i];
                if (!seen.has(w) && (!excludeSet || !excludeSet.has(w))) {
                    seen.add(w);
                    target.push(w);
                }
            }
        }

        for (let mi = 0; mi < revMaps.length; mi++) {
            const rm = revMaps[mi];
            collect(rm.exactMap.get(cleanExact), exactList, seenExact, null);
            collect(rm.looseMap.get(cleanLoose), exactList, seenExact, null);
        }

        // Ekli Osmanlıca kelimeler için son ekleri soyup kök adaylarını da ara
        for (let si = 0; si < OSM_SUFFIXES.length; si++) {
            const suf = OSM_SUFFIXES[si];
            if (cleanLoose.length > suf.length + 2 && cleanLoose.endsWith(suf)) {
                const stemLoose = cleanLoose.slice(0, cleanLoose.length - suf.length);
                const stemExact = cleanExact.length > suf.length + 2 && cleanExact.endsWith(suf)
                    ? cleanExact.slice(0, cleanExact.length - suf.length)
                    : stemLoose;
                for (let mi = 0; mi < revMaps.length; mi++) {
                    const rm = revMaps[mi];
                    collect(rm.exactMap.get(stemExact), stemList, seenStem, seenExact);
                    collect(rm.looseMap.get(stemLoose), stemList, seenStem, seenExact);
                }
            }
        }

        return { exact: exactList, stems: stemList };
    }

    /**
     * Çift yönlü senkron: Alt Osmanlıca panelde dokunulan kelimenin
     * üst Türkçe bölümdeki (latinChapter) en uyumlu karşılığını bulur.
     */
    async function findReverseSyncMatch(latinBook, latinChapterIndex, ottomanWord, osRatio) {
        if (!latinBook || !latinBook.chapters || latinBook.chapters.length === 0) return null;
        const safeIdx = Math.max(0, Math.min(latinChapterIndex, latinBook.chapters.length - 1));
        const chapter = latinBook.chapters[safeIdx];
        const contentBlocks = (chapter.blocks || []).filter(function (b) {
            return b.type !== 'page' && b.type !== 'divider' && b.plainText;
        });
        if (contentBlocks.length === 0) return null;

        const ratio = typeof osRatio === 'number' && !isNaN(osRatio)
            ? Math.max(0, Math.min(1, osRatio))
            : 0;

        const eq = await lookupLatinEquivalents(ottomanWord);
        const exactSet = new Set();
        const stemList = [];

        function addCandidates(src, isExact) {
            for (let i = 0; i < src.length; i++) {
                const raw = src[i];
                const parts = raw.split(/[\s\-]+/).filter(function (p) { return p.length >= 2; });
                for (let k = 0; k < parts.length; k++) {
                    if (isExact) exactSet.add(parts[k]);
                    else if (parts[k].length >= 3 && stemList.indexOf(parts[k]) === -1) stemList.push(parts[k]);
                }
                const compact = raw.replace(/[\s\-]+/g, '');
                if (compact.length >= 2) {
                    if (isExact) exactSet.add(compact);
                    else if (compact.length >= 3 && stemList.indexOf(compact) === -1) stemList.push(compact);
                }
            }
        }
        addCandidates(eq.exact, true);
        addCandidates(eq.stems, false);
        const exactArr = Array.from(exactSet).filter(function (s) { return s.length >= 3; });
        const osmNormLoose = normalizeOttoman(ottomanWord);

        const totalContent = Math.max(1, contentBlocks.length);
        const wordRegex = /[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9]+(?:['’‘ʼ\-][A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9]+)*/g;
        let best = null;
        let bestScore = -1e9;

        for (let bi = 0; bi < contentBlocks.length; bi++) {
            const block = contentBlocks[bi];
            const bRatio = bi / totalContent;
            const posScore = Math.round((1 - Math.abs(bRatio - ratio)) * 650);
            const text = block.plainText;

            // Eğer blok Arapça/satır içi Arapça içeriyorsa doğrudan Osmanlıca/Arapça eşleşmesi de kontrol et
            if (osmNormLoose.length >= 2 && /[\u0600-\u06FF]/.test(text)) {
                const arToks = tokenizeOttomanWords(text);
                for (let ti = 0; ti < arToks.length; ti++) {
                    const tok = arToks[ti];
                    let arScore = 0;
                    if (tok.normLoose === osmNormLoose) arScore = 1350;
                    else if (osmNormLoose.length >= 3 && (tok.normLoose.startsWith(osmNormLoose) || osmNormLoose.startsWith(tok.normLoose))) {
                        arScore = 900;
                    }
                    if (arScore > 0 && arScore + posScore > bestScore) {
                        bestScore = arScore + posScore;
                        best = {
                            chapterIndex: safeIdx,
                            blockId: block.id,
                            page: block.page,
                            matchedWord: tok.raw,
                            start: tok.start,
                            end: tok.end,
                            isArabic: true
                        };
                    }
                }
            }

            if (exactSet.size === 0 && stemList.length === 0) continue;

            wordRegex.lastIndex = 0;
            let m;
            while ((m = wordRegex.exec(text)) !== null) {
                const rawW = m[0];
                const normW = normalizeLatinWord(rawW).replace(/-/g, '');
                if (normW.length < 2) continue;

                let matchScore = 0;
                if (exactSet.has(normW)) {
                    matchScore = 1400;
                } else {
                    for (let k = 0; k < exactArr.length; k++) {
                        const cand = exactArr[k];
                        if (normW.startsWith(cand) || (normW.length >= 3 && cand.startsWith(normW))) {
                            matchScore = Math.max(matchScore, 960 - Math.abs(normW.length - cand.length) * 28);
                        }
                    }
                    if (matchScore === 0) {
                        for (let k = 0; k < stemList.length; k++) {
                            const cand = stemList[k];
                            if (normW === cand) {
                                matchScore = Math.max(matchScore, 980);
                            } else if (normW.startsWith(cand)) {
                                matchScore = Math.max(matchScore, 760 - Math.abs(normW.length - cand.length) * 24);
                            }
                        }
                    }
                }

                if (matchScore > 0) {
                    const total = matchScore + posScore;
                    if (total > bestScore) {
                        bestScore = total;
                        best = {
                            chapterIndex: safeIdx,
                            blockId: block.id,
                            page: block.page,
                            matchedWord: rawW,
                            start: m.index,
                            end: m.index + rawW.length,
                            isArabic: false
                        };
                    }
                }
            }
        }

        // Eşleşme bulunamazsa göreceli paragrafa kaydır
        if (!best) {
            const approxIdx = Math.min(contentBlocks.length - 1, Math.round(ratio * (contentBlocks.length - 1)));
            const fb = contentBlocks[approxIdx];
            best = {
                chapterIndex: safeIdx,
                blockId: fb.id,
                page: fb.page,
                matchedWord: '',
                start: -1,
                end: -1,
                isArabic: false
            };
        }

        return best;
    }

    /**
     * osmIndx satırındaki Türkçe okunuşu (şapka, kesme ve tireleri koruyarak)
     * doğal Türkçe küçük harfe çevirir (örn. "BÂBDAKİ" -> "bâbdaki", "Bİ'R-İ" -> "bi'r-i").
     */
    function formatTurkishReading(rawLat) {
        if (!rawLat) return '';
        let out = '';
        for (let i = 0; i < rawLat.length; i++) {
            const ch = rawLat[i];
            if (ch === '\u0307') continue;
            switch (ch) {
                case 'İ': out += 'i'; break;
                case 'I': out += 'ı'; break;
                case 'Ş': out += 'ş'; break;
                case 'Ğ': out += 'ğ'; break;
                case 'Ü': out += 'ü'; break;
                case 'Ö': out += 'ö'; break;
                case 'Ç': out += 'ç'; break;
                case 'Â': out += 'â'; break;
                case 'Î': out += 'î'; break;
                case 'Û': out += 'û'; break;
                default: out += ch.toLowerCase(); break;
            }
        }
        return out.replace(/\s+/g, ' ').trim();
    }

    function normalizeOttomanPhraseKey(str, loose) {
        const parts = (str || '').trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) return '';
        const fn = loose ? normalizeOttoman : normalizeOttomanExactLetters;
        const mapped = [];
        for (let i = 0; i < parts.length; i++) {
            const k = fn(parts[i]);
            if (k) mapped.push(k);
        }
        return mapped.join(' ');
    }

    function getIndxCodesForOttomanWord(ottomanWord) {
        const cleaned = (ottomanWord || '')
            .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DE\u273D\u200C\u200D\s]/g, '');
        if (!cleaned) return [];
        const codes = [];
        function addCodes(ch) {
            const arr = OSM_INIT_TO_INDX[ch];
            if (!arr) return;
            for (let i = 0; i < arr.length; i++) {
                if (codes.indexOf(arr[i]) === -1) codes.push(arr[i]);
            }
        }
        addCodes(cleaned[0]);
        const exactFirst = normalizeOttomanExactLetters(cleaned)[0];
        if (exactFirst && exactFirst !== cleaned[0]) addCodes(exactFirst);
        // "ال..." ile başlayan kelimelerde hem Elif indeksini hem "ال" sonrası ilk harfi de kontrol et
        if (cleaned.length >= 4 && (cleaned[0] === 'ا' || cleaned[0] === 'أ' || cleaned[0] === 'إ' || cleaned[0] === 'ٱ') && cleaned[1] === 'ل') {
            addCodes(cleaned[2]);
        }
        return codes.length > 0 ? codes : ['02'];
    }

    /**
     * Osmanlıca -> Türkçe okunuş haritasını (şapka/imla korunmuş olarak) yükler.
     * Veri kaynağı: kutubhane/osmIndx/osm_indx_01.and .. osm_indx_32.and
     */
    async function loadIndxReadingFile(code) {
        if (indxReadingCache.has(code)) {
            return indxReadingCache.get(code);
        }

        const promise = (async function () {
            const text = await fetchText(OSM_INDX_BASE + code + '.and');
            const exactMap = new Map();
            const looseMap = new Map();
            const phraseExactMap = new Map();
            const phraseLooseMap = new Map();
            const lines = text.replace(/\r/g, '').split('\n');

            function pushReading(map, key, reading) {
                if (!key || !reading) return;
                let arr = map.get(key);
                if (!arr) {
                    arr = [];
                    map.set(key, arr);
                }
                if (arr.length >= 6) return;
                const normNew = normalizeLatinWord(reading);
                for (let i = 0; i < arr.length; i++) {
                    if (arr[i] === reading) return;
                    if (normNew && normalizeLatinWord(arr[i]) === normNew) return;
                }
                arr.push(reading);
            }

            for (let i = 0; i < lines.length; i++) {
                const ln = lines[i];
                const tab = ln.indexOf('\t');
                if (tab === -1) continue;
                const osmRaw = ln.slice(0, tab).trim();
                const latRaw = ln.slice(tab + 1).trim();
                if (!osmRaw || !latRaw) continue;

                const reading = formatTurkishReading(latRaw);
                if (!reading) continue;

                if (osmRaw.indexOf(' ') !== -1) {
                    const pe = normalizeOttomanPhraseKey(osmRaw, false);
                    const pl = normalizeOttomanPhraseKey(osmRaw, true);
                    if (pe) pushReading(phraseExactMap, pe, reading);
                    if (pl) pushReading(phraseLooseMap, pl, reading);
                } else {
                    const ke = normalizeOttomanExactLetters(osmRaw);
                    const kl = normalizeOttoman(osmRaw);
                    if (ke) pushReading(exactMap, ke, reading);
                    if (kl) pushReading(looseMap, kl, reading);
                }
            }

            return {
                exactMap: exactMap,
                looseMap: looseMap,
                phraseExactMap: phraseExactMap,
                phraseLooseMap: phraseLooseMap
            };
        })();

        indxReadingCache.set(code, promise);
        try {
            const parsed = await promise;
            indxReadingCache.set(code, parsed);
            return parsed;
        } catch (err) {
            indxReadingCache.delete(code);
            return {
                exactMap: new Map(),
                looseMap: new Map(),
                phraseExactMap: new Map(),
                phraseLooseMap: new Map()
            };
        }
    }

    function formatReadingCandidates(list, rawOttomanWord) {
        if (!list || list.length === 0) return '';
        const hasTrailingKasra = /\u0650$/.test((rawOttomanWord || '').trim());
        const izafetEndRe = /-[ıiuü]$/;

        const unique = [];
        const seen = new Set();
        for (let i = 0; i < list.length; i++) {
            const r = list[i];
            const key = normalizeLatinWord(r);
            if (!r || seen.has(key)) continue;
            seen.add(key);
            unique.push(r);
        }
        if (unique.length === 0) return '';

        // Kelime sonunda izafet kesresi (ـِ) yoksa "-ı/-i" izafet ekli tekrarları arkaya at
        const preferred = unique.filter(function (r) {
            return hasTrailingKasra ? izafetEndRe.test(r) : !izafetEndRe.test(r);
        });
        const ordered = preferred.length > 0 ? preferred : unique;

        // Aynı kökün sadece izafet/kesme varyantlarını tekrar etme
        const out = [];
        const baseSeen = new Set();
        for (let i = 0; i < ordered.length; i++) {
            const r = ordered[i];
            const baseKey = normalizeLatinWord(r.replace(izafetEndRe, ''));
            if (baseSeen.has(baseKey)) continue;
            baseSeen.add(baseKey);
            out.push(r);
            if (out.length >= 2) break;
        }
        return out.join(' / ');
    }

    /**
     * Osmanlıca metinde dokunulan kelimenin Türkçe okunuşunu döndürür.
     * Harekeleri, şeddeyi ve imla varyantlarını (گ/ك، پ/ب، چ/ج، ڭ/ن، ى/ي، ة/ه/ت) tolere eder.
     * Eşleşme yoksa null döner (boş/hatalı balon açılmaz).
     */
    async function lookupOttomanReading(ottomanWord, opts) {
        const cleanExact = normalizeOttomanExactLetters(ottomanWord);
        const cleanLoose = normalizeOttoman(ottomanWord);
        if (!cleanLoose || cleanLoose.length < 1) return null;

        const codes = getIndxCodesForOttomanWord(ottomanWord);
        const maps = await Promise.all(codes.map(loadIndxReadingFile));

        function collectFromMaps(targetMaps, exactKey, looseKey) {
            let found = [];
            for (let i = 0; i < targetMaps.length; i++) {
                const a1 = exactKey ? targetMaps[i].exactMap.get(exactKey) : null;
                if (a1 && a1.length > 0) found = found.concat(a1);
            }
            if (found.length > 0) return found;
            for (let i = 0; i < targetMaps.length; i++) {
                const a2 = looseKey ? targetMaps[i].looseMap.get(looseKey) : null;
                if (a2 && a2.length > 0) found = found.concat(a2);
            }
            return found;
        }

        // 1. Tek kelimede tam / toleranslı harf eşleşmesi
        let hits = collectFromMaps(maps, cleanExact, cleanLoose);
        if (hits.length > 0) {
            return { reading: formatReadingCandidates(hits, ottomanWord), matchType: 'exact', spanCount: 1 };
        }

        // 2. Tâ-i merbûta (ة/ه -> ت) Osmanlıca imla eşleşmesi (örn. حقيقه -> حقيقت)
        if (cleanLoose.length >= 3 && cleanLoose.endsWith('ه')) {
            const taExact = cleanExact.endsWith('ه') ? cleanExact.slice(0, -1) + 'ت' : '';
            const taLoose = cleanLoose.slice(0, -1) + 'ت';
            hits = collectFromMaps(maps, taExact, taLoose);
            if (hits.length > 0) {
                return { reading: formatReadingCandidates(hits, ottomanWord), matchType: 'ta-marbuta', spanCount: 1 };
            }
        }

        // 3. İki kelimelik tamlama/ibare kontrolü (mevcut + sonraki / önceki + mevcut)
        const nextWord = opts && opts.nextWord ? opts.nextWord : '';
        const prevWord = opts && opts.prevWord ? opts.prevWord : '';
        if (nextWord) {
            const pExact = normalizeOttomanPhraseKey(ottomanWord + ' ' + nextWord, false);
            const pLoose = normalizeOttomanPhraseKey(ottomanWord + ' ' + nextWord, true);
            for (let i = 0; i < maps.length; i++) {
                const a1 = maps[i].phraseExactMap.get(pExact);
                if (a1 && a1.length > 0) hits = hits.concat(a1);
                else {
                    const a2 = maps[i].phraseLooseMap.get(pLoose);
                    if (a2 && a2.length > 0) hits = hits.concat(a2);
                }
            }
            if (hits.length > 0) {
                return { reading: formatReadingCandidates(hits, nextWord), matchType: 'phrase-next', spanCount: 2 };
            }
        }
        if (prevWord) {
            const prevCodes = getIndxCodesForOttomanWord(prevWord);
            const prevMaps = await Promise.all(prevCodes.map(loadIndxReadingFile));
            const pExact = normalizeOttomanPhraseKey(prevWord + ' ' + ottomanWord, false);
            const pLoose = normalizeOttomanPhraseKey(prevWord + ' ' + ottomanWord, true);
            for (let i = 0; i < prevMaps.length; i++) {
                const a1 = prevMaps[i].phraseExactMap.get(pExact);
                if (a1 && a1.length > 0) hits = hits.concat(a1);
                else {
                    const a2 = prevMaps[i].phraseLooseMap.get(pLoose);
                    if (a2 && a2.length > 0) hits = hits.concat(a2);
                }
            }
            if (hits.length > 0) {
                return { reading: formatReadingCandidates(hits, ottomanWord), matchType: 'phrase-prev', spanCount: 2 };
            }
        }

        // 4. Başta "ال" takısı varsa soyup kökü ve tâ-i merbûta (ه->ت) varyantını ara (örn. الطريقه -> طريقت)
        if (cleanLoose.length >= 4 && cleanLoose.indexOf('ال') === 0) {
            const noAlExact = cleanExact.indexOf('ال') === 0 ? cleanExact.slice(2) : cleanLoose.slice(2);
            const noAlLoose = cleanLoose.slice(2);
            hits = collectFromMaps(maps, noAlExact, noAlLoose);
            if (hits.length === 0 && noAlLoose.length >= 3 && noAlLoose.endsWith('ه')) {
                hits = collectFromMaps(maps, noAlExact.slice(0, -1) + 'ت', noAlLoose.slice(0, -1) + 'ت');
            }
            if (hits.length > 0) {
                return { reading: formatReadingCandidates(hits, ottomanWord), matchType: 'al-stem', spanCount: 1 };
            }
        }

        // 5. Yaygın Osmanlıca ekleri soyarak kök okunuşunu bul
        const readingSuffixes = OSM_SUFFIXES.concat(['يله', 'له', 'ڭ']);
        for (let si = 0; si < readingSuffixes.length; si++) {
            const suf = readingSuffixes[si];
            if (cleanLoose.length > suf.length + 2 && cleanLoose.endsWith(suf)) {
                const stemLoose = cleanLoose.slice(0, cleanLoose.length - suf.length);
                const stemExact = cleanExact.length > suf.length + 2 && cleanExact.endsWith(suf)
                    ? cleanExact.slice(0, cleanExact.length - suf.length)
                    : stemLoose;
                hits = collectFromMaps(maps, stemExact, stemLoose);
                if (hits.length > 0) {
                    return { reading: formatReadingCandidates(hits, ottomanWord), matchType: 'stem', spanCount: 1 };
                }
            }
        }

        return null;
    }

    /**
     * Bir sayfa bloğundaki Osmanlıca kelimelerin gerektirdiği osmIndx dosyalarını
     * paralel önyükler (kırmızı nokta vurgusu için).
     */
    async function preloadReadingIndexesForWords(words) {
        if (!words || words.length === 0) return;
        const needed = new Set();
        for (let i = 0; i < words.length; i++) {
            const codes = getIndxCodesForOttomanWord(words[i]);
            for (let k = 0; k < codes.length; k++) {
                const cached = indxReadingCache.get(codes[k]);
                if (!cached || typeof cached.then === 'function') {
                    needed.add(codes[k]);
                }
            }
        }
        if (needed.size === 0) return;
        await Promise.all(Array.from(needed).map(loadIndxReadingFile));
    }

    /**
     * Önbellekteki osmIndx haritalarında kelimenin okunuş kaydı olup olmadığını O(1) hızda kontrol eder.
     */
    function hasOttomanReadingSync(ottomanWord) {
        const cleanExact = normalizeOttomanExactLetters(ottomanWord);
        const cleanLoose = normalizeOttoman(ottomanWord);
        if (!cleanLoose || cleanLoose.length < 2) return false;
        const codes = getIndxCodesForOttomanWord(ottomanWord);
        for (let i = 0; i < codes.length; i++) {
            const rm = indxReadingCache.get(codes[i]);
            if (!rm || !rm.exactMap) continue;
            if (rm.exactMap.has(cleanExact) || rm.looseMap.has(cleanLoose)) {
                return true;
            }
            if (cleanLoose.length >= 4 && cleanLoose.indexOf('ال') === 0) {
                const noAl = cleanLoose.slice(2);
                if (rm.looseMap.has(noAl)) return true;
            }
        }
        return false;
    }

    global.RisaleOsmanlica = {
        loadOttomanBook: loadOttomanBook,
        lookupOttomanEquivalents: lookupOttomanEquivalents,
        lookupLatinEquivalents: lookupLatinEquivalents,
        lookupOttomanReading: lookupOttomanReading,
        preloadReadingIndexesForWords: preloadReadingIndexesForWords,
        hasOttomanReadingSync: hasOttomanReadingSync,
        findSyncMatch: findSyncMatch,
        findReverseSyncMatch: findReverseSyncMatch,
        renderOttomanChapterHtml: renderOttomanChapterHtml,
        tokenizeOttomanWords: tokenizeOttomanWords,
        normalizeOttoman: normalizeOttoman,
        normalizeOttomanExactLetters: normalizeOttomanExactLetters
    };
})(window);

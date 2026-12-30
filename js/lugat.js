(function (global) {
    'use strict';

    const LUGAT_BASE_PATH = 'kutubhane/yeni_lugat/';

    /**
     * Baş harf -> .lgd dosya adı eşlemesi (28 harf dosyası).
     */
    const LETTER_TO_FILE = {
        a: 'yeniLugatA.lgd',
        b: 'yeniLugatB.lgd',
        c: 'yeniLugatC.lgd',
        ç: 'yeniLugat_c.lgd',
        d: 'yeniLugatD.lgd',
        e: 'yeniLugatE.lgd',
        f: 'yeniLugatF.lgd',
        g: 'yeniLugatG.lgd',
        ğ: 'yeniLugatG.lgd',
        h: 'yeniLugatH.lgd',
        ı: 'yeniLugatI.lgd',
        i: 'yeniLugat_i.lgd',
        j: 'yeniLugatJ.lgd',
        k: 'yeniLugatK.lgd',
        l: 'yeniLugatL.lgd',
        m: 'yeniLugatM.lgd',
        n: 'yeniLugatN.lgd',
        o: 'yeniLugatO.lgd',
        ö: 'yeniLugat_o.lgd',
        p: 'yeniLugatP.lgd',
        r: 'yeniLugatR.lgd',
        s: 'yeniLugatS.lgd',
        ş: 'yeniLugat_s.lgd',
        t: 'yeniLugatT.lgd',
        u: 'yeniLugatU.lgd',
        ü: 'yeniLugat_u.lgd',
        v: 'yeniLugatV.lgd',
        y: 'yeniLugatY.lgd',
        z: 'yeniLugatZ.lgd'
    };

    // Yaygın Türkçe çekim ve yapım ekleri (uzundan kısaya sıralı)
    const TR_SUFFIXES = [
        'larından', 'lerinden', 'larındaki', 'lerindeki',
        'larımızdan', 'lerimizden', 'larımızın', 'lerimizin',
        'larından', 'lerinden', 'larıyla', 'leriyle',
        'larında', 'lerinde', 'larının', 'lerinin',
        'larına', 'lerine', 'larını', 'lerini',
        'lardan', 'lerden', 'larıyla', 'leriyle',
        'ındaki', 'indeki', 'undaki', 'ündeki',
        'ından', 'inden', 'undan', 'ünden',
        'ıyla', 'iyle', 'uyla', 'üyle',
        'sıyla', 'siyle', 'suyla', 'süyle',
        'ında', 'inde', 'unda', 'ünde',
        'ının', 'inin', 'unun', 'ünün',
        'sından', 'sinden', 'sundan', 'sünden',
        'sında', 'sinde', 'sunda', 'sünde',
        'sının', 'sinin', 'sunun', 'sünün',
        'sına', 'sine', 'suna', 'süne',
        'sını', 'sini', 'sunu', 'sünü',
        'lardır', 'lerdir', 'larda', 'lerde',
        'ların', 'lerin', 'ları', 'leri',
        'lara', 'lere', 'lar', 'ler',
        'dır', 'dir', 'dur', 'dür', 'tır', 'tir', 'tur', 'tür',
        'dan', 'den', 'tan', 'ten',
        'nın', 'nin', 'nun', 'nün',
        'yla', 'yle', 'la', 'le',
        'ına', 'ine', 'una', 'üne',
        'ını', 'ini', 'unu', 'ünü',
        'nda', 'nde', 'ndan', 'nden',
        'daki', 'deki', 'taki', 'teki',
        'ımız', 'imiz', 'umuz', 'ümüz',
        'ınız', 'iniz', 'unuz', 'ünüz',
        'lık', 'lik', 'luk', 'lük',
        'lığı', 'liği', 'luğu', 'lüğü',
        'da', 'de', 'ta', 'te',
        'ya', 'ye', 'yı', 'yi', 'yu', 'yü',
        'na', 'ne', 'nı', 'ni', 'nu', 'nü',
        'sı', 'si', 'su', 'sü',
        'ın', 'in', 'un', 'ün',
        'ım', 'im', 'um', 'üm',
        'ca', 'ce', 'ça', 'çe',
        'ki', 'ı', 'i', 'u', 'ü', 'a', 'e'
    ];

    // Harf bazlı bellek önbelleği (lazy loading)
    const letterCache = new Map();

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
                case 'Â': out += 'â'; break;
                case 'Î': out += 'î'; break;
                case 'Û': out += 'û'; break;
                default: out += ch.toLowerCase(); break;
            }
        }
        return out;
    }

    function toTurkishUpper(str) {
        let out = '';
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            switch (ch) {
                case 'i': out += 'İ'; break;
                case 'ı': out += 'I'; break;
                case 'ş': out += 'Ş'; break;
                case 'ğ': out += 'Ğ'; break;
                case 'ü': out += 'Ü'; break;
                case 'ö': out += 'Ö'; break;
                case 'ç': out += 'Ç'; break;
                case 'â': out += 'Â'; break;
                case 'î': out += 'Î'; break;
                case 'û': out += 'Û'; break;
                default: out += ch.toUpperCase(); break;
            }
        }
        return out;
    }

    function foldCircumflex(str) {
        return str
            .replace(/â/g, 'a')
            .replace(/î/g, 'i')
            .replace(/û/g, 'u');
    }

    /**
     * Kelime veya tamlamayı eşleştirme için normalize eder:
     * küçük harf + takkeli harfleri düzeltme + kesme işareti temizliği + tire/boşluk sadeleştirme.
     */
    function normalizeKey(str) {
        return foldCircumflex(toTurkishLower(str))
            .replace(/['’‘ʼ`]/g, '')
            .replace(/[-–—]/g, ' ')
            .replace(/[^a-zçğıöşü0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Boşluk ve tireleri tamamen kaldırarak kompakt anahtar üretir
     * (örn. "Kur'ân-ı Mu'ciz-ül-Beyan" ve "Kur'an-ı Mu'cizü'l-Beyan" aynı anahtara düşer).
     */
    function compactKey(str) {
        return normalizeKey(str).replace(/\s+/g, '');
    }

    /**
     * İlk harfe göre karşılık gelen .lgd dosya adını belirler.
     */
    function getLetterKey(word) {
        const cleaned = normalizeKey(word);
        if (!cleaned) return null;
        const first = cleaned[0];
        return LETTER_TO_FILE[first] ? first : null;
    }

    /**
     * Bir .lgd dosyasının satırlarını ayrıştırır.
     * Format: #MADDE BAŞI: Arapça/Osmanlıca\tTürkçe Anlam
     * '#' ile başlamayan satırlar bir önceki maddenin devamıdır.
     */
    function parseLgdText(rawText) {
        const lines = rawText.replace(/\r/g, '').split('\n');
        const entries = [];
        const exactMap = new Map();
        const compactMap = new Map();
        let lastEntry = null;

        function indexEntry(entry) {
            if (!exactMap.has(entry.normKey)) {
                exactMap.set(entry.normKey, []);
            }
            exactMap.get(entry.normKey).push(entry);

            if (!compactMap.has(entry.compactKey)) {
                compactMap.set(entry.compactKey, []);
            }
            compactMap.get(entry.compactKey).push(entry);
        }

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;

            if (line.startsWith('#')) {
                const body = line.slice(1);
                const tabIdx = body.indexOf('\t');
                let headPart;
                let meaning;

                if (tabIdx !== -1) {
                    headPart = body.slice(0, tabIdx).trim();
                    meaning = body.slice(tabIdx + 1).trim();
                } else {
                    headPart = body.trim();
                    meaning = '';
                }

                let headword = headPart;
                let arabic = '';
                const colonIdx = headPart.indexOf(':');
                if (colonIdx !== -1) {
                    headword = headPart.slice(0, colonIdx).trim();
                    arabic = headPart.slice(colonIdx + 1).trim();
                }

                const norm = normalizeKey(headword);
                if (!norm) continue;

                const entry = {
                    headword: headword,
                    arabic: arabic,
                    meaning: meaning,
                    normKey: norm,
                    compactKey: norm.replace(/\s+/g, '')
                };
                entries.push(entry);
                indexEntry(entry);
                lastEntry = entry;
            } else if (lastEntry) {
                lastEntry.meaning = lastEntry.meaning
                    ? lastEntry.meaning + '\n' + line.trim()
                    : line.trim();
            }
        }

        return {
            entries: entries,
            exactMap: exactMap,
            compactMap: compactMap
        };
    }

    /**
     * Sadece gereken harfin .lgd dosyasını anlık (lazy) yükler ve önbellekte tutar.
     */
    async function loadLetterDict(letterKey) {
        const fileName = LETTER_TO_FILE[letterKey];
        if (!fileName) return null;

        if (letterCache.has(fileName)) {
            return letterCache.get(fileName);
        }

        const promise = (async function () {
            const res = await fetch(LUGAT_BASE_PATH + fileName);
            if (!res.ok) {
                throw new Error('Lügat dosyası okunamadı: ' + fileName);
            }
            const text = await res.text();
            return parseLgdText(text);
        })();

        letterCache.set(fileName, promise);
        try {
            const parsed = await promise;
            letterCache.set(fileName, parsed);
            return parsed;
        } catch (err) {
            letterCache.delete(fileName);
            throw err;
        }
    }

    /**
     * Bir Türkçe/Osmanlıca kelimenin olası kök adaylarını üretir
     * (ek temizleme + ünsüz yumuşaması geri dönüşü + Osmanlıca izafet temizliği).
     */
    function generateStemCandidates(rawWord) {
        const results = [];
        const seen = new Set();

        function add(w) {
            const n = normalizeKey(w);
            if (n && n.length >= 2 && !seen.has(n)) {
                seen.add(n);
                results.push(n);
            }
        }

        const base = normalizeKey(rawWord);
        if (!base) return [];
        add(base);

        // Tireli kelimede kesme öncesi parça (örn. "Kur'an'ın" -> "Kur'an")
        const aposIdx = rawWord.search(/['’‘ʼ]/);
        if (aposIdx > 1) {
            // Sadece sondaki çekim kesmesi için (örn. Allah'ın, Kur'an'ın -> son kesme)
            const lastApos = Math.max(
                rawWord.lastIndexOf("'"),
                rawWord.lastIndexOf('’'),
                rawWord.lastIndexOf('‘')
            );
            if (lastApos > 1) {
                add(rawWord.slice(0, lastApos));
            }
        }

        // İzafet (-ı, -i, -u, -ü, -yı, -yi) ile biten parça
        const strippedBase = base.replace(/\s+[ıiuü]$/, '');
        if (strippedBase !== base) add(strippedBase);

        // Ek soyma (1. ve 2. kademe)
        const stage1 = results.slice();
        for (let i = 0; i < stage1.length; i++) {
            const w = stage1[i];
            for (let s = 0; s < TR_SUFFIXES.length; s++) {
                const suf = TR_SUFFIXES[s];
                if (w.length > suf.length + 2 && w.endsWith(suf)) {
                    const stem = w.slice(0, w.length - suf.length);
                    add(stem);
                    // Ünsüz yumuşaması ters dönüşümü (b->p, c->ç, d->t, ğ->k)
                    const last = stem[stem.length - 1];
                    if (last === 'b') add(stem.slice(0, -1) + 'p');
                    else if (last === 'c') add(stem.slice(0, -1) + 'ç');
                    else if (last === 'd') add(stem.slice(0, -1) + 't');
                    else if (last === 'ğ') add(stem.slice(0, -1) + 'k');
                    else if (last === 'p') add(stem.slice(0, -1) + 'b');
                    else if (last === 't') add(stem.slice(0, -1) + 'd');
                }
            }
        }

        // İkinci kademe ek soyma (örn. temsilat+ıyla -> temsilat -> temsil)
        const stage2 = results.slice(0, 8);
        for (let i = 0; i < stage2.length; i++) {
            const w = stage2[i];
            for (let s = 0; s < TR_SUFFIXES.length; s++) {
                const suf = TR_SUFFIXES[s];
                if (w.length > suf.length + 2 && w.endsWith(suf)) {
                    add(w.slice(0, w.length - suf.length));
                }
            }
        }

        return results;
    }

    function findExactInDict(dict, candidateStr) {
        if (!dict || !candidateStr) return [];
        const norm = normalizeKey(candidateStr);
        if (!norm) return [];
        const direct = dict.exactMap.get(norm);
        if (direct && direct.length > 0) return direct;

        const comp = norm.replace(/\s+/g, '');
        const viaCompact = dict.compactMap.get(comp);
        if (viaCompact && viaCompact.length > 0) return viaCompact;

        // "i" / "ı" izafet varyasyonu (örn. "kur'an-ı hakim" vs "kur'an-i hakim")
        const altNorm = norm.replace(/ ı /g, ' i ').replace(/ u /g, ' ü ');
        if (altNorm !== norm) {
            const alt = dict.exactMap.get(altNorm) || dict.compactMap.get(altNorm.replace(/\s+/g, ''));
            if (alt && alt.length > 0) return alt;
        }
        return [];
    }

    /**
     * Bir kelime grubunun son kelimesindeki Türkçe ekleri soyarak tamlama adayları üretir.
     * Örn: "Kur'ân-ı Mu'cizü'l-Beyan'ın" -> "Kur'ân-ı Mu'cizü'l-Beyan"
     */
    function generatePhraseVariants(phraseText) {
        const variants = [];
        const seen = new Set();
        function push(v) {
            const k = normalizeKey(v);
            if (k && !seen.has(k)) {
                seen.add(k);
                variants.push(k);
            }
        }

        push(phraseText);
        const parts = phraseText.trim().split(/\s+/);
        if (parts.length > 0) {
            const last = parts[parts.length - 1];
            const prefix = parts.slice(0, -1).join(' ');
            const lastStems = generateStemCandidates(last);
            for (let i = 0; i < Math.min(lastStems.length, 6); i++) {
                push(prefix ? (prefix + ' ' + lastStems[i]) : lastStems[i]);
            }
        }
        return variants;
    }

    /**
     * Paragrafta tıklanan kelime ve çevresindeki kelimeleri analiz ederek:
     * 1) En uzun eşleşen tamlamayı (örn. "Kur'an-ı Azîmüşşan", "Kur'ân-ı Mu'cizü'l-Beyan")
     * 2) Tıklanan tek kelimenin kendisini / kökünü
     * 3) Bu kelimeyle başlayan ilgili tamlamaları (örnek olarak)
     * döndürür.
     *
     * @param {Array<{text:string, start:number, end:number}>} tokens Paragraf kelimeleri
     * @param {number} clickedIndex Tıklanan kelimenin tokens dizisindeki indeksi
     */
    async function lookupAtToken(tokens, clickedIndex) {
        if (!tokens || clickedIndex < 0 || clickedIndex >= tokens.length) {
            return {
                matchedText: '',
                highlightStart: -1,
                highlightEnd: -1,
                entries: [],
                relatedCompounds: []
            };
        }

        const clickedToken = tokens[clickedIndex];
        const primaryMatches = [];
        const seenEntryKeys = new Set();
        let bestHighlightStart = clickedToken.start;
        let bestHighlightEnd = clickedToken.end;
        let matchedPhraseText = clickedToken.text;
        let foundPhraseSpan = false;

        function pushEntries(list, isPhrase) {
            for (let i = 0; i < list.length; i++) {
                const e = list[i];
                const dedup = e.headword + '|' + e.arabic + '|' + e.meaning.slice(0, 32);
                if (!seenEntryKeys.has(dedup)) {
                    seenEntryKeys.add(dedup);
                    primaryMatches.push({
                        headword: e.headword,
                        arabic: e.arabic,
                        meaning: e.meaning,
                        isPhrase: isPhrase
                    });
                }
            }
        }

        // 1. Önce tıklanan kelimeyi kapsayan 4, 3 ve 2 kelimelik tamlamaları ara (en uzundan kısaya)
        // Gereksiz .lgd dosyası yüklememek için önceki kelimelere yalnızca 1 adım gerideyse
        // veya arada tireli izafet (-ı/-i/-u/-ü) bağı varsa uzan.
        const maxWindow = 4;
        for (let winSize = maxWindow; winSize >= 2; winSize--) {
            const minStart = Math.max(0, clickedIndex - winSize + 1);
            const maxStart = Math.min(clickedIndex, tokens.length - winSize);

            for (let s = minStart; s <= maxStart; s++) {
                const eIdx = s + winSize - 1;
                if (s < clickedIndex - 1) {
                    let hasCompoundChain = true;
                    for (let c = s; c < clickedIndex; c++) {
                        if (tokens[c].text.indexOf('-') === -1) {
                            hasCompoundChain = false;
                            break;
                        }
                    }
                    if (!hasCompoundChain) continue;
                }

                const firstTok = tokens[s];
                const letter = getLetterKey(firstTok.text);
                if (!letter) continue;

                const dict = await loadLetterDict(letter);
                if (!dict) continue;

                const sliceWords = [];
                for (let k = s; k <= eIdx; k++) {
                    sliceWords.push(tokens[k].text);
                }
                const rawPhrase = sliceWords.join(' ');
                const variants = generatePhraseVariants(rawPhrase);

                for (let v = 0; v < variants.length; v++) {
                    const hits = findExactInDict(dict, variants[v]);
                    if (hits.length > 0) {
                        pushEntries(hits, true);
                        if (!foundPhraseSpan) {
                            foundPhraseSpan = true;
                            bestHighlightStart = tokens[s].start;
                            bestHighlightEnd = tokens[eIdx].end;
                            matchedPhraseText = rawPhrase;
                        }
                        break;
                    }
                }
            }
        }

        // 2. Tıklanan tek kelimenin kendi karşılığını ve kökünü ara
        const singleLetter = getLetterKey(clickedToken.text);
        let singleDict = null;
        let matchedStem = null;

        if (singleLetter) {
            singleDict = await loadLetterDict(singleLetter);
            if (singleDict) {
                const stems = generateStemCandidates(clickedToken.text);
                for (let i = 0; i < stems.length; i++) {
                    const hits = findExactInDict(singleDict, stems[i]);
                    if (hits.length > 0) {
                        pushEntries(hits, false);
                        matchedStem = stems[i];
                        break;
                    }
                }

                // Eğer tireli bir birleşik kelimeyse (örn. "lisan-ı" veya "hüsn-ü" veya "Kur'an-ı"),
                // ilk parçasını da ara
                if (clickedToken.text.indexOf('-') !== -1) {
                    const hyphenParts = clickedToken.text.split('-').filter(Boolean);
                    for (let hp = 0; hp < hyphenParts.length; hp++) {
                        const pLetter = getLetterKey(hyphenParts[hp]);
                        const pDict = pLetter === singleLetter ? singleDict : (pLetter ? await loadLetterDict(pLetter) : null);
                        if (!pDict) continue;
                        const pStems = generateStemCandidates(hyphenParts[hp]);
                        for (let ps = 0; ps < pStems.length; ps++) {
                            const hits = findExactInDict(pDict, pStems[ps]);
                            if (hits.length > 0) {
                                pushEntries(hits, false);
                                if (!matchedStem && hp === 0) matchedStem = pStems[ps];
                                break;
                            }
                        }
                    }
                }

                // Hâlâ bulunamadıysa en yakın önek (prefix) eşleşmesi dene (en az 4 harfli köklerde)
                if (primaryMatches.length === 0) {
                    const normWord = normalizeKey(clickedToken.text);
                    if (normWord.length >= 4) {
                        let bestPrefix = null;
                        for (let i = 0; i < singleDict.entries.length; i++) {
                            const entry = singleDict.entries[i];
                            if (entry.normKey.indexOf(' ') !== -1) continue;
                            if (entry.normKey.length >= 4 && normWord.startsWith(entry.normKey)) {
                                if (!bestPrefix || entry.normKey.length > bestPrefix.normKey.length) {
                                    bestPrefix = entry;
                                }
                            }
                        }
                        if (bestPrefix) {
                            pushEntries([bestPrefix], false);
                            matchedStem = bestPrefix.normKey;
                        }
                    }
                }
            }
        }

        // 3. Tıklanan kelimenin geçtiği tamlamaları topla (ilgili tamlama önerileri)
        const relatedCompounds = [];
        if (singleDict) {
            const baseStem = matchedStem || normalizeKey(clickedToken.text.split('-')[0]);
            if (baseStem && baseStem.length >= 3) {
                const prefixWithSpace = baseStem + ' ';
                for (let i = 0; i < singleDict.entries.length && relatedCompounds.length < 10; i++) {
                    const e = singleDict.entries[i];
                    if (e.normKey.startsWith(prefixWithSpace) || e.normKey.startsWith(baseStem + ' ı ') || e.normKey.startsWith(baseStem + ' i ')) {
                        const dedup = e.headword + '|' + e.arabic + '|' + e.meaning.slice(0, 32);
                        if (!seenEntryKeys.has(dedup)) {
                            relatedCompounds.push({
                                headword: e.headword,
                                arabic: e.arabic,
                                meaning: e.meaning
                            });
                        }
                    }
                }
            }
        }

        return {
            clickedWord: clickedToken.text,
            matchedText: matchedPhraseText,
            displayTitle: toTurkishUpper(matchedPhraseText),
            highlightStart: bestHighlightStart,
            highlightEnd: bestHighlightEnd,
            entries: primaryMatches,
            relatedCompounds: relatedCompounds
        };
    }

    /**
     * Düz metni (bir paragrafı) kelime konumlarıyla birlikte token dizisine ayırır.
     */
    function tokenizeParagraph(text) {
        const tokens = [];
        const regex = /[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9]+(?:['’‘ʼ\-][A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9]+)*/g;
        let m;
        while ((m = regex.exec(text)) !== null) {
            tokens.push({
                text: m[0],
                start: m.index,
                end: m.index + m[0].length
            });
        }
        return tokens;
    }

    const TURKISH_SIBLING_LETTER = {
        c: 'ç',
        ç: 'c',
        i: 'ı',
        ı: 'i',
        o: 'ö',
        ö: 'o',
        s: 'ş',
        ş: 's',
        u: 'ü',
        ü: 'u'
    };

    /**
     * Lügat Arama Modalı için baş harfe göre önbellekli (.lgd) anlık arama yapar.
     * limitOrOptions: sayı (limit) veya { limit, searchInMeaning, cancelToken, onProgress }
     */
    async function searchEntries(rawQuery, limitOrOptions) {
        const opts = (typeof limitOrOptions === 'object' && limitOrOptions !== null)
            ? limitOrOptions
            : { limit: limitOrOptions };
        const maxCount = typeof opts.limit === 'number' && opts.limit > 0 ? opts.limit : 80;
        const searchInMeaning = !!opts.searchInMeaning;
        const cancelToken = opts.cancelToken || null;
        const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

        const trimmed = (rawQuery || '').trim();
        const normQ = normalizeKey(trimmed);
        const compQ = normQ.replace(/\s+/g, '');

        if (!normQ) {
            return { query: trimmed, totalMatches: 0, entries: [], canceled: false };
        }

        const primaryLetter = getLetterKey(normQ);
        if (!primaryLetter && !searchInMeaning) {
            return { query: trimmed, totalMatches: 0, entries: [], canceled: false };
        }

        const primaryDict = primaryLetter ? await loadLetterDict(primaryLetter) : null;
        if (cancelToken && cancelToken.canceled) {
            return { query: trimmed, totalMatches: 0, entries: [], canceled: true };
        }

        // Kök adayları (tek kelimede veya tamlamanın son kelimesindeki Türkçe ekleri arındırarak ara)
        let stems = [];
        if (normQ.indexOf(' ') === -1) {
            stems = generateStemCandidates(trimmed).slice(1);
        } else {
            const parts = normQ.split(/\s+/);
            if (parts.length >= 2 && parts.length <= 4) {
                const prefixWords = parts.slice(0, -1).join(' ');
                const lastStems = generateStemCandidates(parts[parts.length - 1]);
                for (let si = 1; si < lastStems.length; si++) {
                    stems.push(prefixWords + ' ' + lastStems[si]);
                }
            }
        }
        const stemSet = new Set(stems);

        function collectFromDict(dict) {
            const tierExact = [];
            const tierStem = [];
            const tierCompoundPrefix = [];
            const tierWordPrefix = [];
            const tierContains = [];
            const seen = new Set();

            const prefixWithSpace = normQ + ' ';

            function pushUnique(arr, entry) {
                const key = entry.headword + '|' + entry.arabic + '|' + entry.meaning.slice(0, 40);
                if (seen.has(key)) return;
                seen.add(key);
                arr.push({
                    headword: entry.headword,
                    arabic: entry.arabic,
                    meaning: entry.meaning
                });
            }

            for (let i = 0; i < dict.entries.length; i++) {
                const e = dict.entries[i];
                const nk = e.normKey;
                const ck = e.compactKey;

                if (nk === normQ || ck === compQ) {
                    pushUnique(tierExact, e);
                } else if (stemSet.size > 0 && stemSet.has(nk)) {
                    pushUnique(tierStem, e);
                } else if (nk.startsWith(prefixWithSpace)) {
                    pushUnique(tierCompoundPrefix, e);
                } else if (nk.startsWith(normQ) || ck.startsWith(compQ)) {
                    pushUnique(tierWordPrefix, e);
                } else if (stemSet.size > 0) {
                    let matchedStemPrefix = false;
                    for (const st of stemSet) {
                        if (st.length >= 3 && nk.startsWith(st + ' ')) {
                            pushUnique(tierCompoundPrefix, e);
                            matchedStemPrefix = true;
                            break;
                        }
                    }
                    if (!matchedStemPrefix && normQ.length >= 3 && (nk.indexOf(normQ) !== -1 || ck.indexOf(compQ) !== -1)) {
                        pushUnique(tierContains, e);
                    }
                } else if (normQ.length >= 3 && (nk.indexOf(normQ) !== -1 || ck.indexOf(compQ) !== -1)) {
                    pushUnique(tierContains, e);
                }
            }

            return tierExact
                .concat(tierStem)
                .concat(tierCompoundPrefix)
                .concat(tierWordPrefix)
                .concat(tierContains);
        }

        let results = primaryDict ? collectFromDict(primaryDict) : [];

        // İlk harfin noktalı/noktasız kardeşi varsa (örn. s/ş, c/ç, i/ı) ve hiç sonuç çıkmadıysa onu da tara
        if (results.length === 0 && primaryLetter && TURKISH_SIBLING_LETTER[primaryLetter]) {
            const sibLetter = TURKISH_SIBLING_LETTER[primaryLetter];
            const sibDict = await loadLetterDict(sibLetter);
            if (sibDict) {
                const altNorm = sibLetter + normQ.slice(1);
                const altComp = altNorm.replace(/\s+/g, '');
                const seen = new Set();
                for (let i = 0; i < sibDict.entries.length; i++) {
                    const e = sibDict.entries[i];
                    if (e.normKey === altNorm || e.normKey.startsWith(altNorm) || e.compactKey.startsWith(altComp)) {
                        const key = e.headword + '|' + e.arabic + '|' + e.meaning.slice(0, 40);
                        if (!seen.has(key)) {
                            seen.add(key);
                            results.push({
                                headword: e.headword,
                                arabic: e.arabic,
                                meaning: e.meaning
                            });
                        }
                    }
                }
            }
        }

        // "Anlamda Ara" seçiliyse tüm 28 harf dosyasının Türkçe anlamlarında asenkron tara
        if (searchInMeaning && normQ.length >= 2) {
            const seenKeys = new Set();
            for (let r = 0; r < results.length; r++) {
                seenKeys.add(results[r].headword + '|' + results[r].arabic + '|' + results[r].meaning.slice(0, 40));
            }
            const uniqueLetters = [];
            const seenFiles = new Set();
            Object.keys(LETTER_TO_FILE).forEach(function (lk) {
                const fn = LETTER_TO_FILE[lk];
                if (!seenFiles.has(fn)) {
                    seenFiles.add(fn);
                    uniqueLetters.push(lk);
                }
            });

            const meaningMatches = [];
            for (let li = 0; li < uniqueLetters.length; li++) {
                if (cancelToken && cancelToken.canceled) {
                    return { query: trimmed, totalMatches: 0, entries: [], canceled: true };
                }
                if (onProgress) {
                    onProgress({ current: li + 1, total: uniqueLetters.length });
                }
                await new Promise(function (resolve) { setTimeout(resolve, 0); });
                if (cancelToken && cancelToken.canceled) {
                    return { query: trimmed, totalMatches: 0, entries: [], canceled: true };
                }
                const dict = await loadLetterDict(uniqueLetters[li]);
                if (!dict) continue;
                for (let i = 0; i < dict.entries.length; i++) {
                    const e = dict.entries[i];
                    if (e.normMeaning === undefined) {
                        e.normMeaning = normalizeKey(e.meaning);
                    }
                    if (e.normMeaning.indexOf(normQ) !== -1) {
                        const key = e.headword + '|' + e.arabic + '|' + e.meaning.slice(0, 40);
                        if (!seenKeys.has(key)) {
                            seenKeys.add(key);
                            meaningMatches.push({
                                headword: e.headword,
                                arabic: e.arabic,
                                meaning: e.meaning,
                                matchedInMeaning: true
                            });
                        }
                    }
                }
            }
            results = results.concat(meaningMatches);
        }

        return {
            query: trimmed,
            totalMatches: results.length,
            entries: results.slice(0, maxCount),
            canceled: false
        };
    }

    global.RisaleLugat = {
        lookupAtToken: lookupAtToken,
        searchEntries: searchEntries,
        loadLetterDict: loadLetterDict,
        tokenizeParagraph: tokenizeParagraph,
        toTurkishUpper: toTurkishUpper,
        normalizeKey: normalizeKey
    };
})(window);

(function (global) {
    'use strict';

    /**
     * Modüler Meal İndeks Okuyucu (*MealIndx.ind).
     *
     * İkili (binary) dosya yapısı — her kayıt 10 bayt (Little-Endian):
     *   [0..2] uint24 LE: Kitap metnindeki Arapça ifadenin başlangıç ofseti (srcOff)
     *   [3..4] uint16 LE: Kitap metnindeki Arapça ifadenin uzunluğu (srcLen)
     *   [5..7] uint24 LE: ayet_hadis1+2.and içindeki Türkçe mealin başlangıç ofseti (dstOff)
     *   [8..9] uint16 LE: ayet_hadis1+2.and içindeki Türkçe mealin uzunluğu (dstLen)
     *
     * Her kitabın .ind dosyası yalnızca ilk ihtiyaçta (lazy) yüklenir ve bellekte tutulur.
     */
    const RECORD_SIZE = 10;
    const indexCache = new Map();

    function parseBinaryMealIndex(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);
        const count = Math.floor(bytes.length / RECORD_SIZE);
        const srcOffs = new Uint32Array(count);
        const srcLens = new Uint16Array(count);
        const dstOffs = new Uint32Array(count);
        const dstLens = new Uint16Array(count);

        for (let i = 0; i < count; i++) {
            const o = i * RECORD_SIZE;
            srcOffs[i] = bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16);
            srcLens[i] = bytes[o + 3] | (bytes[o + 4] << 8);
            dstOffs[i] = bytes[o + 5] | (bytes[o + 6] << 8) | (bytes[o + 7] << 16);
            dstLens[i] = bytes[o + 8] | (bytes[o + 9] << 8);
        }

        return {
            count: count,
            srcOffs: srcOffs,
            srcLens: srcLens,
            dstOffs: dstOffs,
            dstLens: dstLens
        };
    }

    function getMealIndexPathForBook(bookId) {
        const catalog = global.BOOKS_CATALOG || [];
        const meta = catalog.find(function (b) { return b.id === bookId; });
        return meta && meta.mealIndexPath ? meta.mealIndexPath : null;
    }

    async function loadMealIndex(bookId) {
        const path = getMealIndexPathForBook(bookId);
        if (!path) return null;

        if (indexCache.has(bookId)) {
            return indexCache.get(bookId);
        }

        const promise = (async function () {
            const res = await fetch(path);
            if (!res.ok) {
                throw new Error('Meal indeks dosyası okunamadı: ' + path + ' (' + res.status + ')');
            }
            const buf = await res.arrayBuffer();
            return parseBinaryMealIndex(buf);
        })();

        indexCache.set(bookId, promise);
        try {
            const parsed = await promise;
            indexCache.set(bookId, parsed);
            return parsed;
        } catch (err) {
            indexCache.delete(bookId);
            return null;
        }
    }

    /**
     * Orijinal tek-bayt .and ofsetini, § işaretlerinin (1 bayt -> 2 karakter)
     * sayısını ekleyerek UTF-16 karakter ofsetine yaklaştırır.
     */
    function mapOrigToUtf16(sectionMarkerOffsets, origOff) {
        if (!sectionMarkerOffsets || sectionMarkerOffsets.length === 0) return origOff;
        let lo = 0;
        let hi = sectionMarkerOffsets.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (sectionMarkerOffsets[mid] < origOff) {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        return origOff + lo;
    }

    /**
     * Sıralı srcOffs dizisinde hedef ofsete en yakın ilk indeksi ikili arama (O(log N)) ile bulur.
     */
    function lowerBoundUint32(arr, target) {
        let lo = 0;
        let hi = arr.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (arr[mid] < target) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    /**
     * ayet_hadis.entries dizisinde meaningRawStart konumuna göre en yakın kaydı bulur.
     */
    function findEntryNearOffset(ahData, targetOffset, expectedLen, normQueryCompact) {
        const entries = ahData.entries;
        if (!entries || entries.length === 0) return null;

        // İkili arama ile meaningRawStart >= targetOffset olan ilk kaydı bul
        let lo = 0;
        let hi = entries.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (entries[mid].meaningRawStart < targetOffset) lo = mid + 1;
            else hi = mid;
        }

        // Yakın penceredeki (önceki 12 ve sonraki 12 kayıt) adayları puanla
        const startIdx = Math.max(0, lo - 12);
        const endIdx = Math.min(entries.length - 1, lo + 12);
        let bestEntry = null;
        let bestScore = -1e9;

        for (let i = startIdx; i <= endIdx; i++) {
            const e = entries[i];
            const dist = Math.abs(e.meaningRawStart - targetOffset);
            if (dist > 3200) continue;

            let score = 2000 - dist;

            // Uzunluk uyumu bonusu
            const actualLen = Math.max(1, e.meaningRawEnd - e.meaningRawStart);
            const lenDiff = Math.abs(actualLen - expectedLen);
            if (lenDiff <= 12) score += 450;
            else if (lenDiff <= 40) score += 200;

            // Arapça metin örtüşmesi güçlü doğrulama bonusu
            if (normQueryCompact && e.compactArabic) {
                if (e.compactArabic === normQueryCompact) {
                    score += 3500;
                } else if (
                    normQueryCompact.length >= 5 &&
                    (e.compactArabic.indexOf(normQueryCompact) !== -1 ||
                        normQueryCompact.indexOf(e.compactArabic) !== -1)
                ) {
                    score += 1800;
                }
            }

            if (score > bestScore) {
                bestScore = score;
                bestEntry = e;
            }
        }

        return bestEntry;
    }

    /**
     * Öncelikle ilgili kitabın *MealIndx.ind dosyasından konum + uzunluk + metin doğrulamasıyla
     * kesin meal kaydını çözer; kayıt bulunamazsa ayet_hadis metin eşleştirmesine (fallback) geçer.
     *
     * @param {Object} params
     *   - book: RisaleParser.loadBook() çıktısı (meta, sectionMarkerOffsets, rawLength)
     *   - arabicPhrase: Tıklanan Arapça ifade
     *   - approxRawOffset: Tıklanan bloğun/ifadenin kitap metnindeki UTF-16 karakter ofseti
     *   - sectionTitle: Mevcut bölüm başlığı
     *   - page: Mevcut sayfa numarası
     */
    async function lookupMeal(params) {
        const book = params && params.book;
        const arabicPhrase = (params && params.arabicPhrase) || '';
        const approxRawOffset = typeof params.approxRawOffset === 'number' ? params.approxRawOffset : -1;
        const ctx = {
            bookId: book && book.meta ? book.meta.id : (params.bookId || ''),
            sectionTitle: params.sectionTitle || '',
            page: params.page || ''
        };

        const ahData = await global.RisaleAyetHadis.loadAyetHadis();
        const normQuery = global.RisaleAyetHadis.normalizeArabic(arabicPhrase);
        const normQueryCompact = normQuery.replace(/\s+/g, '');

        // 1. Öncelik: Kitabın binary *MealIndx.ind dosyasından konum tabanlı kesin eşleştirme
        if (book && book.meta && approxRawOffset >= 0) {
            const idxData = await loadMealIndex(book.meta.id);
            if (idxData && idxData.count > 0) {
                // approxRawOffset'e karşılık gelen yaklaşık orijinal bayt ofseti
                const secOffsets = book.sectionMarkerOffsets || [];
                const approxOrigOff = Math.max(0, approxRawOffset - countSectionsBefore(secOffsets, approxRawOffset));

                const pivot = lowerBoundUint32(idxData.srcOffs, approxOrigOff);
                const winStart = Math.max(0, pivot - 8);
                const winEnd = Math.min(idxData.count - 1, pivot + 8);

                let bestRecScore = -1e9;
                let bestResolvedEntry = null;

                for (let r = winStart; r <= winEnd; r++) {
                    const mappedSrc = mapOrigToUtf16(secOffsets, idxData.srcOffs[r]);
                    const srcLen = idxData.srcLens[r];
                    const srcDist = Math.abs(mappedSrc - approxRawOffset);
                    // Çok uzak kayıtları ele (aynı sayfa/komşu paragraf aralığı)
                    if (srcDist > 1600) continue;

                    // ayet_hadis hedef ofsetini haritala
                    const mappedDst = mapOrigToUtf16(ahData.sectionMarkerOffsets, idxData.dstOffs[r]);
                    const entry = findEntryNearOffset(ahData, mappedDst, idxData.dstLens[r], normQueryCompact);
                    if (!entry) continue;

                    let score = 1600 - srcDist;
                    const lenDiff = Math.abs(srcLen - arabicPhrase.length);
                    if (lenDiff <= 6) score += 350;
                    else if (lenDiff <= 20) score += 150;

                    if (normQueryCompact && entry.compactArabic) {
                        if (entry.compactArabic === normQueryCompact) {
                            score += 4000;
                        } else if (
                            normQueryCompact.length >= 5 &&
                            (entry.compactArabic.indexOf(normQueryCompact) !== -1 ||
                                normQueryCompact.indexOf(entry.compactArabic) !== -1)
                        ) {
                            score += 2000;
                        } else {
                            // Farklı bir ayet/ifade ise konum çok yakın değilse puanı düşür
                            if (srcDist > 120) score -= 1800;
                        }
                    }

                    if (score > bestRecScore) {
                        bestRecScore = score;
                        bestResolvedEntry = entry;
                    }
                }

                if (bestResolvedEntry && bestRecScore > 600) {
                    return {
                        source: 'meal-index',
                        entry: bestResolvedEntry,
                        section: ahData.sections[bestResolvedEntry.sectionIndex] || null
                    };
                }
            }
        }

        // 2. Fallback: ayet_hadis1.and / ayet_hadis2.and metin & bağlam eşleştirmesi
        const fallback = await global.RisaleAyetHadis.findMeal(arabicPhrase, ctx);
        return {
            source: fallback && fallback.entry ? 'ayet-hadis' : 'none',
            entry: fallback ? fallback.entry : null,
            section: fallback ? fallback.section : null
        };
    }

    function countSectionsBefore(secOffsets, utf16Pos) {
        if (!secOffsets || secOffsets.length === 0) return 0;
        let lo = 0;
        let hi = secOffsets.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (secOffsets[mid] + mid < utf16Pos) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    global.RisaleMealIndex = {
        loadMealIndex: loadMealIndex,
        lookupMeal: lookupMeal
    };
})(window);

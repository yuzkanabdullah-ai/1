(function (global) {
    'use strict';

    const ARABIC_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
    const bookCache = new Map();

    function escapeHtml(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    const ARABIC_INLINE_RUN_REGEX = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF](?:[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u06DE\u273D\u060C\u061B«»—\s]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF])?)/g;
    const ARABIC_SEP_HTML = ' <span class="rn-ar-sep">✽</span> ';
    const ARABIC_SEP_INLINE_HTML = ' <span class="rn-ar-sep rn-ar-sep-inline">✽</span> ';

    function replaceArabicSepHtml(str) {
        if (!str || (str.indexOf('۞') === -1 && str.indexOf('✽') === -1)) return str;
        return str.replace(/\s*[۞✽]\s*/g, ARABIC_SEP_HTML);
    }

    /**
     * Arapça kelimeleri çift katmanlı (harf + hareke TTF) eşleşmeyle sarar.
     * Taban metin *_harfler.ttf ile, ::after katmanı ise data-ar-text üzerinden
     * *_harekeler.ttf ile 0px kaymasız üst üste çizilir; kopyalamada metin çoğalmaz.
     */
    function wrapDualLayerArabicHtml(escapedArabic) {
        if (!escapedArabic) return '';
        const normalized = escapedArabic.replace(/[\s\u00A0]+/g, ' ');
        const wrapped = normalized.replace(/([^\s۞✽]+)/g, function (word) {
            return '<span class="rn-ar-w" data-ar-text="' + word + '">' + word + '</span>';
        });
        return replaceArabicSepHtml(wrapped);
    }

    /**
     * Bağımsız Arapça bloğu (varsa ۞/✽ ayırıcılarıyla) tek parça vurgulanabilir
     * .rn-arabic-seg kapsayıcılarına böler; harf/hareke arasına kesinlikle bölme yapmaz.
     */
    function wrapArabicBlockSegmentsHtml(escapedArabic) {
        if (escapedArabic.indexOf('۞') === -1 && escapedArabic.indexOf('✽') === -1) {
            return '<span class="rn-arabic-seg" dir="rtl">' + wrapDualLayerArabicHtml(escapedArabic) + '</span>';
        }
        const parts = escapedArabic.split(/[۞✽]/);
        return parts.map(function (part) {
            const core = part.trim();
            if (!core) return '';
            return '<span class="rn-arabic-seg" dir="rtl">' + wrapDualLayerArabicHtml(core) + '</span>';
        }).join(ARABIC_SEP_HTML).trim();
    }

    function wrapInlineArabicHtml(escapedText) {
        if (!ARABIC_REGEX.test(escapedText)) return escapedText;
        return escapedText.replace(ARABIC_INLINE_RUN_REGEX, function (match) {
            if (match.indexOf('۞') !== -1 || match.indexOf('✽') !== -1) {
                const leadAll = match.match(/^\s*/)[0];
                const trailAll = match.match(/\s*$/)[0];
                const joined = match.trim().split(/[۞✽]/).map(function (part) {
                    const core = part.trim();
                    if (!core) return '';
                    return '<span class="rn-arabic-inline" dir="rtl">' + wrapDualLayerArabicHtml(core) + '</span>';
                }).join(ARABIC_SEP_INLINE_HTML);
                return leadAll + joined + trailAll;
            }
            const lead = match.match(/^\s*/)[0];
            const trail = match.match(/\s*$/)[0];
            const core = match.slice(lead.length, match.length - trail.length);
            if (!core) return match;
            return lead + '<span class="rn-arabic-inline" dir="rtl">' + wrapDualLayerArabicHtml(core) + '</span>' + trail;
        });
    }

    /**
     * Satır içi \...> vurgularını temiz HTML veya düz metne dönüştürür.
     * HTML modunda Türkçe paragraf içindeki Arapça ibareleri de
     * tıklanabilir <span class="rn-arabic-inline"> ile sarar.
     */
    function formatInlineText(rawText, asHtml) {
        let out = '';
        let plainBuf = '';
        let i = 0;
        const len = rawText.length;

        function flushPlainBuf() {
            if (!plainBuf) return;
            out += asHtml ? wrapInlineArabicHtml(escapeHtml(plainBuf)) : plainBuf;
            plainBuf = '';
        }

        while (i < len) {
            const ch = rawText[i];
            if (ch === '\\') {
                const closeIdx = rawText.indexOf('>', i + 1);
                if (closeIdx !== -1) {
                    flushPlainBuf();
                    const rawInner = rawText.slice(i + 1, closeIdx).replace(/\\/g, '');
                    const isPureArabicInner = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(rawInner) &&
                        !/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]/.test(rawInner);
                    const inner = isPureArabicInner ? rawInner.trim() : rawInner;
                    // Önceki karakter boşluk veya açılış parantezi değilse tek boşluk ekle
                    if (out.length > 0 && !/\s$/.test(out)) {
                        const prev = rawText[i - 1];
                        if (prev && !/[\s(\[{«"'-]/.test(prev)) {
                            out += ' ';
                        }
                    }
                    out += asHtml
                        ? (isPureArabicInner
                            ? wrapInlineArabicHtml(escapeHtml(inner))
                            : '<span class="rn-em">' + wrapInlineArabicHtml(escapeHtml(inner)) + '</span>')
                        : inner;

                    // Sonraki karakter boşluk veya noktalama değilse tek boşluk ekle
                    const next = rawText[closeIdx + 1];
                    if (next && !/[\s.,;:!?)\]}»"'-]/.test(next)) {
                        out += ' ';
                    }
                    i = closeIdx + 1;
                    continue;
                } else {
                    // Kapanış '>' olmayan '\' işareti: '\' gizlenir, kalan kısım (sonraki '\' veya satır sonuna kadar) kalın işlenir
                    flushPlainBuf();
                    const nextSlash = rawText.indexOf('\\', i + 1);
                    const segEnd = nextSlash !== -1 ? nextSlash : len;
                    const inner = rawText.slice(i + 1, segEnd);
                    if (inner) {
                        const isPureArabicInner = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(inner) &&
                            !/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]/.test(inner);
                        out += asHtml
                            ? (isPureArabicInner
                                ? wrapInlineArabicHtml(escapeHtml(inner))
                                : '<span class="rn-em">' + wrapInlineArabicHtml(escapeHtml(inner)) + '</span>')
                            : inner;
                    }
                    i = segEnd;
                    continue;
                }
            }
            plainBuf += ch;
            i++;
        }

        flushPlainBuf();
        return out;
    }

    const OTTOMAN_MARK_WORD_REGEX = /([\u0621-\u064A\u0671-\u06D3\u0640\u064B-\u065F\u0670\u06D6-\u06DD\u06DF-\u06ED]+)/g;
    const HAS_DIACRITIC_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06DD\u06DF-\u06ED]/;
    const ORNATE_VERSE_REGEX = /(﴿[^﴾]+﴾)/g;

    /**
     * Osmanlıca gövde metninde yalnızca hareke/şedde/tenvin/hemze taşıyan kelimeleri
     * çift katmanlı .rn-os-w ile sarar; parantez/noktalama ve harekesiz kelimeleri
     * düz RTL akışta bırakarak BiDi yönünü ve performansı korur.
     */
    function wrapOttomanMarksHtml(escapedText) {
        if (!escapedText) return '';
        return escapedText.replace(OTTOMAN_MARK_WORD_REGEX, function (word) {
            if (!HAS_DIACRITIC_REGEX.test(word)) return word;
            return '<span class="rn-os-w" data-os-text="' + word + '">' + word + '</span>';
        });
    }

    function wrapArabicBodyMarksHtml(escapedText) {
        if (!escapedText) return '';
        return escapedText.replace(OTTOMAN_MARK_WORD_REGEX, function (word) {
            if (!HAS_DIACRITIC_REGEX.test(word)) return word;
            return '<span class="rn-ar-body-w" data-ar-body="' + word + '">' + word + '</span>';
        });
    }

    function renderOttomanPlainSegment(segText, asHtml, isArabicBody) {
        if (!segText) return '';
        if (!asHtml) return segText;
        const markWrap = isArabicBody ? wrapArabicBodyMarksHtml : wrapOttomanMarksHtml;
        // Paragraf içinde ﴿...﴾ süslü ayet parantezi varsa Arabi Font Ayarı (ayet rengi) ile çiz
        if (segText.indexOf('﴿') !== -1) {
            return segText.split(ORNATE_VERSE_REGEX).map(function (part) {
                if (!part) return '';
                if (part.charAt(0) === '﴿' && part.charAt(part.length - 1) === '﴾') {
                    return '<span class="rn-arabic-inline" dir="rtl">' + wrapDualLayerArabicHtml(escapeHtml(part)) + '</span>';
                }
                return replaceArabicSepHtml(markWrap(escapeHtml(part)));
            }).join('');
        }
        return replaceArabicSepHtml(markWrap(escapeHtml(segText)));
    }

    function formatOttomanTextChunk(chunkText, asHtml, isArabicBody) {
        let out = '';
        let buf = '';
        let i = 0;
        const len = chunkText.length;

        function flushBuf() {
            if (!buf) return;
            out += renderOttomanPlainSegment(buf, asHtml, isArabicBody);
            buf = '';
        }

        while (i < len) {
            if (isArabicBody && chunkText[i] === '{') {
                const closeBrace = chunkText.indexOf('}', i + 1);
                if (closeBrace !== -1) {
                    flushBuf();
                    const innerNote = chunkText.slice(i + 1, closeBrace);
                    out += asHtml
                        ? '<span class="rn-hasiye-inline">' + formatOttomanTextChunk(innerNote, true, true) + '</span>'
                        : formatOttomanTextChunk(innerNote, false, true);
                    i = closeBrace + 1;
                    continue;
                }
            }
            if (chunkText[i] === '\\') {
                const closeIdx = chunkText.indexOf('>', i + 1);
                if (closeIdx !== -1) {
                    flushBuf();
                    const inner = chunkText.slice(i + 1, closeIdx).replace(/\\/g, '');
                    out += asHtml
                        ? '<span class="rn-em">' + renderOttomanPlainSegment(inner, true, isArabicBody) + '</span>'
                        : inner;
                    i = closeIdx + 1;
                    continue;
                } else {
                    flushBuf();
                    const nextSlash = chunkText.indexOf('\\', i + 1);
                    const segEnd = nextSlash !== -1 ? nextSlash : len;
                    const inner = chunkText.slice(i + 1, segEnd);
                    if (inner) {
                        out += asHtml
                            ? '<span class="rn-em">' + renderOttomanPlainSegment(inner, true, isArabicBody) + '</span>'
                            : inner;
                    }
                    i = segEnd;
                    continue;
                }
            }
            buf += chunkText[i];
            i++;
        }
        flushBuf();
        return out;
    }

    /**
     * Osmanlıca / Arapça kitap metinlerindeki §A...§E Arapça/Âyet/Besmele bölümlerini
     * Arabi Font Ayarı (.rn-arabic-inline + çift katmanlı harf/hareke) ile, kalan gövdeyi ise
     * ilgili dilin (Osmanlıca veya Arapça gövde) font ayarıyla biçimlendirir.
     */
    function formatOttomanInlineText(rawText, asHtml, isArabicBody) {
        if (!rawText) return '';
        let out = '';
        let pos = 0;
        const len = rawText.length;

        while (pos < len) {
            const aIdx = rawText.indexOf('§A', pos);
            if (aIdx === -1) {
                const tail = rawText.slice(pos).replace(/§[AE]/g, '');
                out += formatOttomanTextChunk(tail, asHtml, isArabicBody);
                break;
            }
            if (aIdx > pos) {
                const before = rawText.slice(pos, aIdx).replace(/§[AE]/g, '');
                out += formatOttomanTextChunk(before, asHtml, isArabicBody);
            }
            const eIdx = rawText.indexOf('§E', aIdx + 2);
            const arEnd = eIdx === -1 ? len : eIdx;
            const arRaw = rawText.slice(aIdx + 2, arEnd).replace(/§[AE]/g, '').replace(/\\([^>]*)>/g, '$1');
            if (arRaw) {
                if (asHtml) {
                    const lead = arRaw.match(/^\s*/)[0];
                    const trail = arRaw.match(/\s*$/)[0];
                    const core = arRaw.slice(lead.length, arRaw.length - trail.length);
                    if (core) {
                        out += lead + '<span class="rn-arabic-inline" dir="rtl">' + wrapDualLayerArabicHtml(escapeHtml(core)) + '</span>' + trail;
                    } else {
                        out += escapeHtml(arRaw);
                    }
                } else {
                    out += arRaw;
                }
            }
            pos = eIdx === -1 ? len : eIdx + 2;
        }
        return out;
    }

    /**
     * Fihrist (*F.txt) dosyasını sekme (tab) girintisine göre ağaç yapısına ayrıştırır.
     * Satır indeksi, kitap içindeki '%' işaretli başlık satırlarıyla birebir eşleşir.
     */
    function parseFihrist(fihristText) {
        const rawLines = (fihristText || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n');
        const flat = [];
        const roots = [];
        const stack = [];

        for (let i = 0; i < rawLines.length; i++) {
            const line = rawLines[i];
            if (!line.trim()) continue;

            let level = 0;
            while (level < line.length && line[level] === '\t') {
                level++;
            }
            const title = line.slice(level).trim();
            const node = {
                index: flat.length,
                level: level,
                title: title,
                chapterIndex: 0,
                children: []
            };
            flat.push(node);

            while (stack.length > 0 && stack[stack.length - 1].level >= level) {
                stack.pop();
            }
            if (stack.length === 0) {
                roots.push(node);
            } else {
                stack[stack.length - 1].children.push(node);
            }
            stack.push(node);
        }

        return { flat: flat, roots: roots };
    }

    /**
     * UTF-8'e dönüştürülmüş .and metnini bölümlere (chapters) ve bloklara ayrıştırır.
     * Her bölüm (chapter), fihristin 0 veya 1. seviye başlıklarına karşılık gelir;
     * böylece çok büyük kitaplar mobilde akıcı ve gecikmesiz render edilir.
     */
    function parseBookContent(bookMeta, rawText, fihristData) {
        const normalizedRaw = rawText.replace(/\r/g, '');
        const lines = normalizedRaw.split('\n');
        const fihristFlat = fihristData.flat;

        // Orijinal tek-bayt .and ofsetlerini UTF-16 karakter ofsetine çevirmek için § konumları
        const sectionMarkerOffsets = [];
        for (let si = 0; si < normalizedRaw.length; si++) {
            if (normalizedRaw.charCodeAt(si) === 0x00A7) {
                sectionMarkerOffsets.push(si - sectionMarkerOffsets.length);
            }
        }

        const chapters = [];
        const allBlocks = []; // Arama motoru için düz blok dizisi
        let currentChapter = null;
        let currentPage = '';
        let fihristCursor = 0;
        let currentSectionTitle = bookMeta.title;
        let lineRawOffset = 0;
        let inQuranNoteBlock = false;
        let lastContentBlock = null;
        let lastNonArabicBlock = null;
        let sawPageSinceLastBlock = false;
        let inOttomanArabic = false;
        const isKulliyatBook = bookMeta.id !== 'ayet_hadis' && (
            !bookMeta.category ||
            bookMeta.category === 'kulliyat' ||
            bookMeta.category === 'diger' ||
            bookMeta.category === 'ezkar' ||
            bookMeta.category === 'islam_fikhi'
        );
        const isOttomanBook = !!bookMeta.ottomanBook;
        const isArabicBook = !!bookMeta.arabicBook;
        const isRtlStructuredBook = isOttomanBook || isArabicBook;

        function endsWithSentenceTerminator(text) {
            const t = String(text || '').trim();
            if (!t) return true;
            return /[.!?:…»”"؟۔][)\]]*$/.test(t);
        }

        function startsWithContinuationToken(text) {
            const t = String(text || '').trimStart();
            if (!t) return false;
            return /^[a-zçğıöşüâîû]|^['’‘ʼ][a-zçğıöşüâîû]|^[,;)\]]/.test(t);
        }

        function endsWithArabicRun(text) {
            const t = String(text || '').trim();
            if (!t) return false;
            return ARABIC_REGEX.test(t.charAt(t.length - 1));
        }

        function ensureChapter(title, anchorIndex) {
            if (!currentChapter) {
                currentChapter = {
                    index: chapters.length,
                    title: title || bookMeta.title,
                    startFihristIndex: anchorIndex,
                    blocks: []
                };
                chapters.push(currentChapter);
            }
        }

        function startNewChapter(title, anchorIndex) {
            currentChapter = {
                index: chapters.length,
                title: title || bookMeta.title,
                startFihristIndex: anchorIndex,
                blocks: []
            };
            chapters.push(currentChapter);
        }

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const thisLineOffset = lineRawOffset;
            lineRawOffset += rawLine.length + 1;
            const trimmed = rawLine.trim();
            if (!trimmed) continue;

            // Sayfa numarası: #4, #5 veya #1/13 (cilt/sayfa)
            if (/^#\d+(?:\/\d+)?$/.test(trimmed)) {
                currentPage = trimmed.slice(1);
                ensureChapter(bookMeta.title, 0);
                currentChapter.blocks.push({
                    id: 'b-' + allBlocks.length,
                    type: 'page',
                    page: currentPage,
                    text: 'Sayfa ' + currentPage,
                    rawText: ''
                });
                sawPageSinceLastBlock = true;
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
                if (fNode) {
                    currentSectionTitle = fNode.title;
                    // Seviye 0 veya 1 ise yeni okuma bölümü (chapter) aç
                    if (fNode.level <= 1) {
                        const hasRealContent = currentChapter && currentChapter.blocks.some(function (b) {
                            return b.type !== 'page';
                        });
                        if (!currentChapter) {
                            startNewChapter(fNode.title, anchorIndex);
                        } else if (hasRealContent) {
                            // Önceki bölümün sonunda tek başına kalan sayfa işaretini yeni bölüme taşı
                            let trailingPage = null;
                            const prevBlocks = currentChapter.blocks;
                            if (prevBlocks.length > 0 && prevBlocks[prevBlocks.length - 1].type === 'page') {
                                trailingPage = prevBlocks.pop();
                            }
                            startNewChapter(fNode.title, anchorIndex);
                            if (trailingPage) {
                                currentChapter.blocks.push(trailingPage);
                            }
                        } else {
                            currentChapter.title = fNode.title;
                            currentChapter.startFihristIndex = anchorIndex;
                        }
                    }
                    ensureChapter(fNode.title, anchorIndex);
                    fNode.chapterIndex = currentChapter.index;
                } else {
                    ensureChapter(bookMeta.title, anchorIndex);
                }
            } else {
                ensureChapter(bookMeta.title, 0);
            }

            let blockType = 'p';
            let cleaned = work.trim();
            const isKuranCategory = bookMeta.category === 'kuran';
            const isUniformArabic = !!bookMeta.uniformArabic;
            let isBoldParagraph = false;

            if (isUniformArabic) {
                if (!isAnchor && /^\s*(?:[-\u2013\u2014]\s*[\d\u0660-\u0669]+(?:\s*[-\u2013\u2014])?|[\d\u0660-\u0669]+\s*[-\u2013\u2014])\s*$/.test(cleaned)) {
                    continue;
                }
                inQuranNoteBlock = false;
                blockType = 'tefsir-p';
            } else if (isRtlStructuredBook) {
                // RTL kaynaklı izole "-1", "-2" sayı satırlarını temizle
                if (!isAnchor && /^\s*(?:[-\u2013\u2014]\s*[\d\u0660-\u0669]+(?:\s*[-\u2013\u2014])?|[\d\u0660-\u0669]+\s*[-\u2013\u2014])\s*$/.test(cleaned)) {
                    continue;
                }
                if (cleaned.startsWith('|')) {
                    inOttomanArabic = false;
                    blockType = 'h1';
                    cleaned = cleaned.slice(1).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('<')) {
                    inOttomanArabic = false;
                    blockType = isAnchor ? 'h2' : 'sub';
                    cleaned = cleaned.slice(1).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('§H')) {
                    inOttomanArabic = false;
                    blockType = isAnchor ? 'h3' : 'h4';
                    cleaned = cleaned.slice(2).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('§C')) {
                    inOttomanArabic = false;
                    blockType = 'center';
                    cleaned = cleaned.slice(2).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                    if (/^[\*\-\u066d\s]+$/.test(cleaned)) {
                        blockType = 'divider';
                    }
                } else if (cleaned.startsWith('§R')) {
                    inOttomanArabic = false;
                    blockType = 'right';
                    cleaned = cleaned.slice(2).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('{') && (cleaned.endsWith('}') || cleaned.indexOf('}') === -1)) {
                    inOttomanArabic = false;
                    blockType = 'hasiye';
                    cleaned = cleaned.slice(1).trim();
                    if (cleaned.endsWith('}')) cleaned = cleaned.slice(0, -1).trim();
                } else {
                    const startedInArabic = inOttomanArabic;
                    let workLine = startedInArabic ? ('§A' + cleaned) : cleaned;

                    // Satırdaki §A / §E durumunu güncelle
                    let stateAr = false;
                    let scanPos = 0;
                    let hasNonArabicOutside = false;
                    while (scanPos < workLine.length) {
                        if (workLine.startsWith('§A', scanPos)) {
                            stateAr = true;
                            scanPos += 2;
                            continue;
                        }
                        if (workLine.startsWith('§E', scanPos)) {
                            stateAr = false;
                            scanPos += 2;
                            continue;
                        }
                        if (!stateAr && !/[\s۞✽]/.test(workLine[scanPos])) {
                            hasNonArabicOutside = true;
                        }
                        scanPos++;
                    }
                    inOttomanArabic = stateAr;

                    if (!hasNonArabicOutside && (startedInArabic || workLine.indexOf('§A') !== -1)) {
                        blockType = 'arabic';
                        cleaned = workLine.replace(/§[AE]/g, '').replace(/\\([^>]*)>/g, '$1').trim();
                    } else if (/^﴿[^﴾]+﴾$/.test(cleaned)) {
                        blockType = 'arabic';
                        inOttomanArabic = false;
                    } else {
                        blockType = isArabicBook ? 'ar-p' : 'os-p';
                        cleaned = workLine;
                    }
                }

                if (blockType !== 'arabic' && cleaned.startsWith('\\')) {
                    const firstGt = cleaned.indexOf('>');
                    if (firstGt === -1) {
                        isBoldParagraph = true;
                        cleaned = cleaned.slice(1).trimStart();
                    } else if (firstGt === cleaned.length - 1 && cleaned.indexOf('\\', 1) === -1) {
                        isBoldParagraph = true;
                        cleaned = cleaned.slice(1, -1);
                    }
                }
            } else {
                if (cleaned.startsWith('|')) {
                    inQuranNoteBlock = false;
                    blockType = 'h1';
                    cleaned = cleaned.slice(1).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('<')) {
                    inQuranNoteBlock = false;
                    blockType = isAnchor ? 'h2' : 'sub';
                    cleaned = cleaned.slice(1).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('§H')) {
                    inQuranNoteBlock = false;
                    blockType = isAnchor ? 'h3' : 'h4';
                    cleaned = cleaned.slice(2).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                } else if (cleaned.startsWith('§C')) {
                    inQuranNoteBlock = false;
                    blockType = 'center';
                    cleaned = cleaned.slice(2).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                    if (/^[\*\-\s]+$/.test(cleaned)) {
                        blockType = 'divider';
                    }
                } else if (cleaned.startsWith('§R')) {
                    inQuranNoteBlock = false;
                    blockType = 'right';
                    cleaned = cleaned.slice(2).trim();
                    if (cleaned.endsWith('>')) cleaned = cleaned.slice(0, -1).trim();
                    if (bookMeta.hadisArabicStyle && cleaned && !(cleaned.startsWith('(') && cleaned.endsWith(')'))) {
                        cleaned = '(' + cleaned + ')';
                    }
                } else if (cleaned.startsWith('{') && (isKuranCategory || /haşiye|hâşiye/i.test(cleaned.slice(0, 24)))) {
                    blockType = 'hasiye';
                    cleaned = cleaned.slice(1).trim();
                    if (cleaned.endsWith('}')) {
                        cleaned = cleaned.slice(0, -1).trim();
                        inQuranNoteBlock = false;
                    } else if (isKuranCategory) {
                        inQuranNoteBlock = true;
                    }
                } else if (isKuranCategory && inQuranNoteBlock) {
                    blockType = 'hasiye';
                    if (cleaned.endsWith('}')) {
                        cleaned = cleaned.slice(0, -1).trim();
                        inQuranNoteBlock = false;
                    }
                } else if (ARABIC_REGEX.test(cleaned) && !/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(cleaned)) {
                    inQuranNoteBlock = false;
                    if (bookMeta.hadisArabicStyle && (/^\[.*\]$/.test(cleaned) || /^\(.*\)$/.test(cleaned))) {
                        blockType = 'hadis-ar-source';
                    } else {
                        blockType = 'arabic';
                    }
                } else {
                    inQuranNoteBlock = false;
                }

                if (blockType !== 'arabic' && cleaned.startsWith('\\')) {
                    const firstGt = cleaned.indexOf('>');
                    if (firstGt === -1) {
                        isBoldParagraph = true;
                        cleaned = cleaned.slice(1).trimStart();
                    } else if (firstGt === cleaned.length - 1 && cleaned.indexOf('\\', 1) === -1) {
                        isBoldParagraph = true;
                        cleaned = cleaned.slice(1, -1);
                    }
                }
            }

            const plainText = isUniformArabic
                ? cleaned
                : (isRtlStructuredBook ? formatOttomanInlineText(cleaned, false, isArabicBook) : formatInlineText(cleaned, false));
            const isBodyPara = blockType === 'p' || blockType === 'os-p' || blockType === 'ar-p' || blockType === 'hasiye' || blockType === 'tefsir-p';
            const prevWasBodyPara = !!(lastContentBlock && (lastContentBlock.type === 'p' || lastContentBlock.type === 'os-p' || lastContentBlock.type === 'ar-p' || lastContentBlock.type === 'hasiye' || lastContentBlock.type === 'tefsir-p'));
            const isContinuedAfterPage = !!(
                sawPageSinceLastBlock &&
                isBodyPara &&
                prevWasBodyPara &&
                !isAnchor &&
                !endsWithSentenceTerminator(lastContentBlock.plainText)
            );

            // Külliyat kitaplarında cümle arasına giren Arapça ifadeden sonra cümle bitmeden
            // devam eden Türkçe kısım yeni paragraf başı (text-indent) almamalıdır.
            const prevWasArabicBlock = !!(lastContentBlock && lastContentBlock.type === 'arabic');
            const prevBeforeArabicWasUnfinishedPara = !!(
                lastNonArabicBlock &&
                (lastNonArabicBlock.type === 'p' || lastNonArabicBlock.type === 'hasiye') &&
                !endsWithSentenceTerminator(lastNonArabicBlock.plainText)
            );
            const isContinuedAfterArabic = !!(
                isKulliyatBook &&
                blockType === 'p' &&
                !isAnchor &&
                (
                    (
                        prevWasArabicBlock &&
                        !endsWithSentenceTerminator(lastContentBlock.plainText) &&
                        (prevBeforeArabicWasUnfinishedPara || startsWithContinuationToken(plainText))
                    ) ||
                    (
                        prevWasBodyPara &&
                        endsWithArabicRun(lastContentBlock.plainText) &&
                        !endsWithSentenceTerminator(lastContentBlock.plainText)
                    )
                )
            );

            const hasLeadingHadisSep = !!(
                bookMeta.hadisArabicStyle &&
                blockType === 'arabic' &&
                !sawPageSinceLastBlock &&
                lastContentBlock &&
                lastContentBlock.type === 'right'
            );

            const block = {
                id: 'b-' + allBlocks.length,
                type: blockType,
                isBold: isBoldParagraph,
                isOttoman: isOttomanBook,
                isArabicBook: isArabicBook,
                hadisArabicStyle: !!bookMeta.hadisArabicStyle,
                hasLeadingHadisSep: hasLeadingHadisSep,
                isContinued: isContinuedAfterPage || isContinuedAfterArabic,
                anchorIndex: anchorIndex,
                chapterIndex: currentChapter.index,
                page: currentPage,
                sectionTitle: currentSectionTitle,
                rawOffset: thisLineOffset,
                rawLength: rawLine.length,
                rawText: cleaned,
                plainText: plainText
            };

            currentChapter.blocks.push(block);
            allBlocks.push(block);
            lastContentBlock = block;
            if (block.type !== 'arabic') {
                lastNonArabicBlock = block;
            }
            sawPageSinceLastBlock = false;
        }

        // Eğer fihristte kitap dışı fazladan düğüm varsa son geçerli chapter'a bağla
        for (let j = 0; j < fihristFlat.length; j++) {
            if (typeof fihristFlat[j].chapterIndex !== 'number') {
                fihristFlat[j].chapterIndex = 0;
            }
        }

        return {
            meta: bookMeta,
            fihrist: fihristData,
            chapters: chapters,
            blocks: allBlocks,
            rawLength: normalizedRaw.length,
            sectionMarkerOffsets: sectionMarkerOffsets
        };
    }

    async function fetchText(path) {
        const res = await fetch(path);
        if (!res.ok) {
            throw new Error('Dosya okunamadı: ' + path + ' (' + res.status + ')');
        }
        return await res.text();
    }

    function normalizeSurahKey(str) {
        return String(str || '')
            .replace(/^\d+\s*[-–.]\s*/, '')
            .replace(/İ/g, 'i')
            .replace(/I/g, 'ı')
            .toLowerCase()
            .replace(/[âáà]/g, 'a')
            .replace(/[îíì]/g, 'i')
            .replace(/[ûúù]/g, 'u')
            .replace(/['’‘ʼ`]/g, '')
            .replace(/[^a-zçğıöşü0-9]+/g, '')
            .trim();
    }

    function findChapterAndBlockForPage(book, targetPageNum) {
        const targetStr = String(targetPageNum);
        const chapters = book.chapters || [];
        let nearest = null;
        let nearestDiff = Infinity;

        for (let ci = 0; ci < chapters.length; ci++) {
            const blocks = chapters[ci].blocks || [];
            for (let bi = 0; bi < blocks.length; bi++) {
                const pStr = blocks[bi].page ? String(blocks[bi].page).trim() : '';
                if (!pStr) continue;
                if (pStr === targetStr) {
                    return { chapterIndex: ci, targetPage: targetStr, targetBlockId: blocks[bi].type !== 'page' ? blocks[bi].id : '' };
                }
                const pVal = parseInt(pStr, 10);
                if (!isNaN(pVal)) {
                    const diff = Math.abs(pVal - targetPageNum);
                    if (diff < nearestDiff) {
                        nearestDiff = diff;
                        nearest = { chapterIndex: ci, targetPage: pStr, targetBlockId: blocks[bi].type !== 'page' ? blocks[bi].id : '' };
                    }
                }
            }
        }
        return nearest || { chapterIndex: 0, targetPage: targetStr, targetBlockId: '' };
    }

    function resolveExtraFihristTab(tabMeta, fihristData, book) {
        if (tabMeta.mode === 'alpha') {
            // Harf sıralı fihristi (kuranF2.txt) ana fihristteki sure çapa düğümleriyle eşle
            const primaryFlat = book.fihrist.flat || [];
            const byKey = new Map();
            for (let i = 0; i < primaryFlat.length; i++) {
                const k = normalizeSurahKey(primaryFlat[i].title);
                if (k && !byKey.has(k)) byKey.set(k, primaryFlat[i]);
            }

            for (let i = 0; i < fihristData.flat.length; i++) {
                const node = fihristData.flat[i];
                if (node.level === 0) {
                    node.chapterIndex = 0;
                    node.targetAnchorIndex = 0;
                    continue;
                }
                const k = normalizeSurahKey(node.title);
                let matched = byKey.get(k);
                if (!matched) {
                    for (let j = 0; j < primaryFlat.length; j++) {
                        const pk = normalizeSurahKey(primaryFlat[j].title);
                        if (pk && k && (pk.indexOf(k) !== -1 || k.indexOf(pk) !== -1)) {
                            matched = primaryFlat[j];
                            break;
                        }
                    }
                }
                if (matched) {
                    node.chapterIndex = matched.chapterIndex;
                    node.targetAnchorIndex = matched.index;
                } else {
                    node.chapterIndex = 0;
                    node.targetAnchorIndex = 0;
                }
            }
            return { id: tabMeta.id, label: tabMeta.label, mode: tabMeta.mode, fihrist: fihristData };
        }

        if (tabMeta.mode === 'cuz') {
            // Cüz-1..30 konumlarını doğrudan kitap içindeki "< Cüz-N>" bloklarından tespit et
            const cuzLocMap = new Map();
            const blocks = book.blocks || [];
            for (let i = 0; i < blocks.length; i++) {
                const b = blocks[i];
                const m = (b.plainText || '').trim().match(/^Cüz\s*[-–]\s*(\d+)$/i);
                if (m) {
                    const num = parseInt(m[1], 10);
                    if (!cuzLocMap.has(num)) {
                        cuzLocMap.set(num, {
                            chapterIndex: b.chapterIndex,
                            targetBlockId: b.id,
                            targetPage: b.page ? String(b.page) : String((num - 1) * 20 + 1)
                        });
                    }
                }
            }

            // Hatim Duası düğümünü ana fihristten bul
            const hatimNode = (book.fihrist.flat || []).find(function (n) {
                return normalizeSurahKey(n.title).indexOf('hatim') !== -1;
            });

            let currentCuzNum = 1;
            let currentCuzPage = 1;

            for (let i = 0; i < fihristData.flat.length; i++) {
                const node = fihristData.flat[i];
                const title = (node.title || '').trim();
                const cuzMatch = title.match(/^Cüz\s*[-–]\s*(\d+)/i);
                const hizbMatch = title.match(/^Hizb\s*[-–]\s*(\d+)/i);

                if (node.level === 0) {
                    node.chapterIndex = 0;
                    node.targetAnchorIndex = 0;
                } else if (cuzMatch) {
                    currentCuzNum = parseInt(cuzMatch[1], 10);
                    const loc = cuzLocMap.get(currentCuzNum);
                    if (loc) {
                        currentCuzPage = parseInt(loc.targetPage, 10) || ((currentCuzNum - 1) * 20 + 1);
                        node.chapterIndex = loc.chapterIndex;
                        node.targetBlockId = loc.targetBlockId;
                        node.targetPage = loc.targetPage;
                    } else {
                        currentCuzPage = (currentCuzNum - 1) * 20 + 1;
                        const fb = findChapterAndBlockForPage(book, currentCuzPage);
                        node.chapterIndex = fb.chapterIndex;
                        node.targetPage = fb.targetPage;
                    }
                } else if (hizbMatch) {
                    const hNum = parseInt(hizbMatch[1], 10);
                    const targetPg = currentCuzPage + Math.max(0, (hNum - 1) * 5);
                    const loc = findChapterAndBlockForPage(book, targetPg);
                    node.chapterIndex = loc.chapterIndex;
                    node.targetPage = loc.targetPage;
                } else if (hatimNode && normalizeSurahKey(title).indexOf('hatim') !== -1) {
                    node.chapterIndex = hatimNode.chapterIndex;
                    node.targetAnchorIndex = hatimNode.index;
                } else {
                    node.chapterIndex = 0;
                    node.targetAnchorIndex = 0;
                }
            }
            return { id: tabMeta.id, label: tabMeta.label, mode: tabMeta.mode, fihrist: fihristData };
        }

        return { id: tabMeta.id, label: tabMeta.label, mode: tabMeta.mode, fihrist: fihristData };
    }

    async function loadBook(bookId) {
        if (bookCache.has(bookId)) {
            return bookCache.get(bookId);
        }

        const meta = (global.BOOKS_CATALOG || []).find(function (b) { return b.id === bookId; });
        if (!meta) {
            throw new Error('Kitap bulunamadı: ' + bookId);
        }

        const promise = (async function () {
            const extraTabDefs = Array.isArray(meta.fihristTabs)
                ? meta.fihristTabs.filter(function (t) { return t.path && t.path !== meta.fihristPath; })
                : [];

            const [fihristText, partTexts, extraTexts] = await Promise.all([
                fetchText(meta.fihristPath),
                Promise.all(meta.parts.map(fetchText)),
                Promise.all(extraTabDefs.map(function (t) { return fetchText(t.path); }))
            ]);
            const mergedText = partTexts.join('');
            const fihristData = parseFihrist(fihristText);
            const parsed = parseBookContent(meta, mergedText, fihristData);

            if (Array.isArray(meta.fihristTabs) && meta.fihristTabs.length > 0) {
                const extraMap = new Map();
                for (let i = 0; i < extraTabDefs.length; i++) {
                    extraMap.set(extraTabDefs[i].id, parseFihrist(extraTexts[i]));
                }
                parsed.fihristTabs = meta.fihristTabs.map(function (tabMeta) {
                    if (tabMeta.path === meta.fihristPath) {
                        return { id: tabMeta.id, label: tabMeta.label, mode: tabMeta.mode || 'anchors', fihrist: parsed.fihrist };
                    }
                    const tabFihrist = extraMap.get(tabMeta.id) || parsed.fihrist;
                    return resolveExtraFihristTab(tabMeta, tabFihrist, parsed);
                });
            }

            return parsed;
        })();

        bookCache.set(bookId, promise);
        try {
            const parsed = await promise;
            bookCache.set(bookId, parsed);
            return parsed;
        } catch (err) {
            bookCache.delete(bookId);
            throw err;
        }
    }

    async function loadAllBooks() {
        const catalog = global.BOOKS_CATALOG || [];
        return await Promise.all(catalog.map(function (b) { return loadBook(b.id); }));
    }

    function renderBlockHtml(block, highlightRanges) {
        if (block.type === 'page') {
            return '<div class="rn-page-marker" data-page="' + escapeHtml(block.page) + '">Sayfa ' + escapeHtml(block.page) + '</div>';
        }
        if (block.type === 'divider') {
            return '<div class="rn-divider" aria-hidden="true">❖ ❖ ❖</div>';
        }

        let innerHtml;
        if (highlightRanges && highlightRanges.length > 0) {
            // Arama sonucundan atlanıldığında eşleşen metni tam olarak vurgula
            innerHtml = replaceArabicSepHtml(buildHighlightedHtml(block.plainText, highlightRanges));
        } else if (block.type === 'tefsir-p') {
            innerHtml = replaceArabicSepHtml(wrapArabicBodyMarksHtml(escapeHtml(block.plainText || block.rawText)));
        } else if (block.type === 'arabic' || block.type === 'hadis-ar-source') {
            // Muhtârü'l-Ehâdîs hadis bloklarında Osmanlıca çift katmanlı harf+hareke yapısını kullan (tüm harekeler korunur)
            innerHtml = block.hadisArabicStyle
                ? replaceArabicSepHtml(wrapOttomanMarksHtml(escapeHtml(block.plainText || block.rawText)))
                : wrapArabicBlockSegmentsHtml(escapeHtml(block.plainText || block.rawText));
        } else if (block.isOttoman || block.isArabicBook) {
            innerHtml = formatOttomanInlineText(block.rawText, true, !!block.isArabicBook);
        } else if (block.hadisArabicStyle && block.type === 'p' && /^\\(\d+\s*-)>/.test(block.rawText)) {
            const hm = block.rawText.match(/^\\(\d+\s*-)>([\s\S]*)$/);
            const numPart = hm ? hm[1] : '';
            const restPart = hm ? hm[2] : block.rawText;
            innerHtml = '<span class="rn-hadis-num">' + escapeHtml(numPart) + '</span>' + formatInlineText(restPart, true);
        } else {
            innerHtml = formatInlineText(block.rawText, true);
        }

        const anchorAttr = block.anchorIndex >= 0 ? ' id="f-' + block.anchorIndex + '"' : '';
        const blockIdAttr = ' data-block-id="' + block.id + '"';
        const boldCls = block.isBold ? ' rn-bold' : '';
        const contCls = block.isContinued ? ' continued-paragraph' : '';

        switch (block.type) {
            case 'tefsir-p':
                return '<p class="rn-p rn-tefsir-p' + contCls + '" dir="rtl" lang="ar"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'os-p':
                return '<p class="rn-p rn-os-book-p' + boldCls + contCls + '" dir="rtl" lang="ota"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'ar-p':
                return '<p class="rn-p rn-ar-book-p' + boldCls + contCls + '" dir="rtl" lang="ar"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'h1':
                return '<h1 class="rn-h1"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</h1>';
            case 'h2':
                return '<h2 class="rn-h2"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</h2>';
            case 'h3':
                return '<h3 class="rn-h3"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</h3>';
            case 'h4':
                return '<h4 class="rn-h4"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</h4>';
            case 'sub':
                return '<p class="rn-sub' + boldCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'center':
                return '<p class="rn-center' + boldCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'right':
                if (block.hadisArabicStyle) {
                    return '<p class="rn-right rn-hadis-source' + boldCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
                }
                return '<p class="rn-right' + boldCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'hasiye':
                return '<p class="rn-hasiye' + boldCls + contCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'hadis-ar-source':
                return '<p class="rn-arabic rn-hadis-ar-source" dir="rtl" lang="ar"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
            case 'arabic':
                if (block.hadisArabicStyle) {
                    const sepHtml = block.hasLeadingHadisSep
                        ? '<div class="rn-hadis-sep" aria-hidden="true"><span>✽</span></div>'
                        : '';
                    return sepHtml + '<p class="rn-arabic rn-hadis-ar" dir="rtl" lang="ar"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
                }
                return '<div class="rn-arabic"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</div>';
            default:
                if (block.hadisArabicStyle) {
                    return '<p class="rn-p rn-hadis-tr' + boldCls + contCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
                }
                return '<p class="rn-p' + boldCls + contCls + '"' + anchorAttr + blockIdAttr + '>' + innerHtml + '</p>';
        }
    }

    function buildHighlightedHtml(plainText, ranges) {
        let html = '';
        let pos = 0;
        for (let i = 0; i < ranges.length; i++) {
            const r = ranges[i];
            if (r.start > pos) {
                html += escapeHtml(plainText.slice(pos, r.start));
            }
            html += '<mark class="search-hit">' + escapeHtml(plainText.slice(r.start, r.end)) + '</mark>';
            pos = r.end;
        }
        if (pos < plainText.length) {
            html += escapeHtml(plainText.slice(pos));
        }
        return html;
    }

    global.RisaleParser = {
        loadBook: loadBook,
        loadAllBooks: loadAllBooks,
        renderBlockHtml: renderBlockHtml,
        wrapDualLayerArabicHtml: wrapDualLayerArabicHtml,
        escapeHtml: escapeHtml,
        buildHighlightedHtml: buildHighlightedHtml
    };
})(window);

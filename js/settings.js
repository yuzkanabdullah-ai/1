(function (global) {
    'use strict';

    const SETTINGS_STORAGE_KEY = 'rn_reader_settings_v3';

    const LATIN_FONT_PROFILES = {
        times: {
            label: 'TimesNewRoman',
            family: '"RnTimes", "Times New Roman", Times, "Noto Serif", serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '0px',
            fontStretch: 'normal'
        },
        serif: {
            label: 'Serif',
            family: '"Noto Serif", "Droid Serif", Georgia, serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '0px',
            fontStretch: 'normal'
        },
        arial: {
            label: 'Arial',
            family: '"RnArial", Arial, Helvetica, "Roboto", sans-serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '0px',
            fontStretch: 'normal'
        },
        verdana: {
            label: 'Verdana',
            family: '"RnVerdana", Verdana, Geneva, "DejaVu Sans", sans-serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '0.15px',
            fontStretch: 'normal'
        },
        corsiva: {
            label: 'Corsiva',
            family: '"RnCorsiva", "Monotype Corsiva", Georgia, cursive, serif',
            baseWeight: 400,
            baseStyle: 'italic',
            letterSpacing: '0.2px',
            fontStretch: 'normal'
        },
        souvenir: {
            label: 'Souvenir',
            family: '"RnSouvenir", "ITC Souvenir", "Bookman Old Style", Georgia, serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '0.1px',
            fontStretch: 'normal'
        },
        sanserif: {
            label: 'SanSerif',
            family: 'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", sans-serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '0px',
            fontStretch: 'normal'
        },
        'sanserif-light': {
            label: 'SanSerif-İnceltilmiş',
            family: '"Roboto Light", Roboto, "Noto Sans", -apple-system, sans-serif',
            baseWeight: 300,
            baseStyle: 'normal',
            letterSpacing: '0.15px',
            fontStretch: 'normal'
        },
        'sanserif-condensed': {
            label: 'SanSerif-Sıklaştırılmış',
            family: '"Roboto Condensed", "Arial Narrow", "Noto Sans", sans-serif',
            baseWeight: 400,
            baseStyle: 'normal',
            letterSpacing: '-0.45px',
            fontStretch: 'condensed'
        }
    };

    const OTTOMAN_FONT_PROFILES = {
        'klasik-nesih': {
            label: 'Klasik (Nesih)',
            family: '"KlasikHarfler", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '"KlasikHarekeler"',
            dualLayer: true,
            baseWeight: 400
        },
        'osman-taha': {
            label: 'Osman Taha',
            family: '"OsmanTahaHarfler", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '"OsmanTahaHarekeler"',
            dualLayer: true,
            baseWeight: 400
        },
        'traditional-naskh': {
            label: 'Traditional Naskh',
            family: '"TraditionalNaskh", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '',
            dualLayer: false,
            baseWeight: 400
        },
        mumtaz: {
            label: 'Mümtaz (Nesih)',
            family: '"RnMumtaz", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '',
            dualLayer: false,
            baseWeight: 400
        },
        rika: {
            label: 'Maarif Rika',
            family: '"RnMaarifRika", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '',
            dualLayer: false,
            baseWeight: 400
        }
    };

    const ARABIC_FONT_PROFILES = {
        klasik: {
            label: 'Klasik',
            family: '"KlasikHarfler", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '"KlasikHarekeler"',
            dualLayer: true,
            baseWeight: 400
        },
        'osman-taha': {
            label: 'Osman Taha',
            family: '"OsmanTahaHarfler", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '"OsmanTahaHarekeler"',
            dualLayer: true,
            baseWeight: 400
        },
        'traditional-naskh': {
            label: 'Traditional Naskh',
            family: '"TraditionalNaskh", "Amiri", "Noto Naskh Arabic", serif',
            harakaFamily: '',
            dualLayer: false,
            baseWeight: 400
        }
    };

    const BG_PRESETS = {
        cream: { bodyTheme: 'light', bg: '#f6f1de', defaultText: '#000000', defaultArabic: '#ee0000', defaultHasiye: '#1e6b3a', patternClass: 'bg-pattern-none' },
        white: { bodyTheme: 'light', bg: '#ffffff', defaultText: '#000000', defaultArabic: '#ee0000', defaultHasiye: '#1e6b3a', patternClass: 'bg-pattern-none' },
        sepia: { bodyTheme: 'sepia', bg: '#f3e8d2', defaultText: '#000000', defaultArabic: '#ee0000', defaultHasiye: '#1f6336', patternClass: 'bg-pattern-none' },
        dark: { bodyTheme: 'dark', bg: '#161311', defaultText: '#e5dac9', defaultArabic: '#ff5a52', defaultHasiye: '#6fd194', patternClass: 'bg-pattern-none' },
        pattern1: { bodyTheme: 'sepia', bg: '#f6eedc', defaultText: '#000000', defaultArabic: '#ee0000', defaultHasiye: '#1d6636', patternClass: 'bg-pattern-paper' },
        pattern2: { bodyTheme: 'light', bg: '#f8f2e4', defaultText: '#000000', defaultArabic: '#ee0000', defaultHasiye: '#1c6939', patternClass: 'bg-pattern-ornament' },
        pattern3: { bodyTheme: 'dark', bg: '#191716', defaultText: '#e6dccb', defaultArabic: '#ff5a52', defaultHasiye: '#72d497', patternClass: 'bg-pattern-night' }
    };

    function getDefaults() {
        return {
            brightness: 100,          // 25..100
            warmth: 0,                // 0..100
            latinFont: 'souvenir',
            latinStyle: 'normal',     // 'normal' | 'bold' | 'italic'
            latinColor: '#000000',
            latinColorCustom: false,
            latinSize: 27,            // 8..48
            ottomanFont: 'klasik-nesih',
            ottomanStyle: 'normal',   // 'normal' | 'bold' | 'italic'
            ottomanColor: '#000000',
            ottomanColorCustom: false,
            ottomanSize: 42,          // 12..76 (Arabi font boyutu ile eşit ve senkron)
            arabicFont: 'klasik',
            arabicStyle: 'normal',    // 'normal' | 'bold' | 'italic'
            arabicColor: '#ee0000',
            arabicColorCustom: false,
            harakaSameAsText: false,
            harakaColor: '#0000cc',
            arabicSize: 42,           // 12..76 (referans oran ~1.55x Latin)
            hasiyeStyle: 'italic',    // 'normal' | 'bold' | 'italic'
            hasiyeColor: '#1e6b3a',
            hasiyeColorCustom: false,
            bgPatternEnabled: true,
            bgPreset: 'cream',        // white | cream | sepia | dark | pattern1 | pattern2 | pattern3
            textAlign: 'left',        // left | justify | center
            lineHeight: 1.28,         // 1.15..2.20
            paragraphSpacing: 9,      // 2..30 px
            marginStart: 7,           // 2..40 px
            marginEnd: 7,             // 2..40 px
            marginTop: 12,            // 4..64 px
            layoutPresetV2: true,
            layoutPresetV3: true,
            ottomanPresetV1: true,
            arabicRefPresetV1: true,
            ottomanSyncArabicSizeV1: true,
            keepScreenOn: true        // Ekranı açık tut (FLAG_KEEP_SCREEN_ON)
        };
    }

    let prefs = loadPrefs();
    let hooks = { onToast: null, onClose: null };
    let activeSubPage = null;

    const STYLE_LABELS = {
        normal: 'Normal',
        bold: 'Kalın',
        italic: 'İtalik'
    };

    const BG_PRESET_LABELS = {
        white: 'Düz Beyaz',
        cream: 'Krem',
        sepia: 'Sepya',
        dark: 'Koyu / Gece',
        pattern1: 'Desen 1',
        pattern2: 'Desen 2',
        pattern3: 'Gece Desen'
    };

    const ALIGN_LABELS = {
        left: 'Sola',
        justify: 'Yasla',
        center: 'Ortala'
    };

    function loadPrefs() {
        const def = getDefaults();
        try {
            const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            const merged = Object.assign({}, def, parsed);
            if (!LATIN_FONT_PROFILES[merged.latinFont]) merged.latinFont = def.latinFont;
            if (!OTTOMAN_FONT_PROFILES[merged.ottomanFont]) merged.ottomanFont = def.ottomanFont;
            if (!ARABIC_FONT_PROFILES[merged.arabicFont]) merged.arabicFont = def.arabicFont;
            if (!BG_PRESETS[merged.bgPreset]) merged.bgPreset = def.bgPreset;

            // Eski varsayılan yerleşimi (justify, 1.68, 18px) yeni okuma varsayılanlarına tek seferlik geçir
            let migrated = false;
            if (!parsed.layoutPresetV2) {
                if (merged.textAlign === 'justify') merged.textAlign = def.textAlign;
                if (typeof merged.lineHeight === 'number' && merged.lineHeight >= 1.64) merged.lineHeight = def.lineHeight;
                if (merged.paragraphSpacing === 15) merged.paragraphSpacing = def.paragraphSpacing;
                if (merged.marginStart === 18) merged.marginStart = def.marginStart;
                if (merged.marginEnd === 18) merged.marginEnd = def.marginEnd;
                if (merged.marginTop === 18) merged.marginTop = def.marginTop;
                merged.layoutPresetV2 = true;
                migrated = true;
            }
            if (!parsed.layoutPresetV3) {
                if (typeof merged.lineHeight === 'number' && Math.abs(merged.lineHeight - 1.38) < 0.015) {
                    merged.lineHeight = def.lineHeight;
                }
                merged.layoutPresetV3 = true;
                migrated = true;
            }
            if (!parsed.ottomanPresetV1) {
                merged.ottomanPresetV1 = true;
                migrated = true;
            }
            if (!parsed.arabicRefPresetV1) {
                if (merged.arabicSize === 49) {
                    merged.arabicSize = def.arabicSize;
                }
                if (!merged.arabicColorCustom && merged.arabicColor === '#ff0000') {
                    merged.arabicColor = def.arabicColor;
                }
                if (merged.harakaColor === '#0000ff') {
                    merged.harakaColor = def.harakaColor;
                }
                merged.arabicRefPresetV1 = true;
                migrated = true;
            }
            if (!parsed.ottomanSyncArabicSizeV1) {
                merged.ottomanSize = merged.arabicSize;
                merged.ottomanSyncArabicSizeV1 = true;
                migrated = true;
            }
            if (merged.ottomanSize !== merged.arabicSize) {
                merged.ottomanSize = merged.arabicSize;
                migrated = true;
            }
            if (migrated) {
                try {
                    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
                } catch (e) {}
            }
            return merged;
        } catch (e) {
            return def;
        }
    }

    function savePrefs() {
        try {
            localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(prefs));
        } catch (e) {
            // ignore storage quota errors
        }
    }

    function el(id) {
        return document.getElementById(id);
    }

    /**
     * Tüm okuma ayarlarını CSS değişkenleri ve ekran filtre katmanları
     * üzerinden okuma ekranına canlı olarak uygular.
     */
    function applyAll() {
        const root = document.documentElement;
        const preset = BG_PRESETS[prefs.bgPreset] || BG_PRESETS.cream;
        const latinProfile = LATIN_FONT_PROFILES[prefs.latinFont] || LATIN_FONT_PROFILES.souvenir;
        const arabicProfile = ARABIC_FONT_PROFILES[prefs.arabicFont] || ARABIC_FONT_PROFILES.klasik;

        // 1. Tema sınıfı (Gündüz / Sepya / Gece)
        document.body.classList.remove('theme-light', 'theme-sepia', 'theme-dark');
        document.body.classList.add('theme-' + preset.bodyTheme);

        // Android durum ve navigasyon çubuğu ikon kontrastını aktif temayla senkronize et
        const isLightSystemBars = preset.bodyTheme !== 'dark';
        if (global.AndroidBridge && typeof global.AndroidBridge.setSystemBarTheme === 'function') {
            try {
                global.AndroidBridge.setSystemBarTheme(isLightSystemBars);
            } catch (e) {
                // Köprü çağrısı başarısızsa sessizce yoksay
            }
        }

        // Ekranı açık tut (FLAG_KEEP_SCREEN_ON) köprü senkronizasyonu
        if (global.AndroidBridge && typeof global.AndroidBridge.setKeepScreenOn === 'function') {
            try {
                global.AndroidBridge.setKeepScreenOn(prefs.keepScreenOn !== false);
            } catch (e) {
                // Köprü çağrısı başarısızsa sessizce yoksay
            }
        }

        // Yan menü tema haplarını senkronize et
        document.querySelectorAll('.nav-drawer .theme-pill').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.theme === preset.bodyTheme);
        });

        // 2. Arka alan & desen
        root.style.setProperty('--reader-bg', preset.bg);
        const readerView = el('readerView');
        const splitPane = el('splitAyetPane');
        const patternClasses = ['bg-pattern-none', 'bg-pattern-paper', 'bg-pattern-ornament', 'bg-pattern-night'];
        const activePattern = prefs.bgPatternEnabled ? preset.patternClass : 'bg-pattern-none';

        [readerView, splitPane].forEach(function (target) {
            if (!target) return;
            patternClasses.forEach(function (cls) { target.classList.remove(cls); });
            target.classList.add(activePattern);
        });

        // 3. Işık (parlaklık karartma) & Işık Tonu (mavi ışık / sıcaklık filtresi)
        const dimOverlay = el('screenDimOverlay');
        if (dimOverlay) {
            const dimAlpha = Math.max(0, Math.min(0.75, ((100 - prefs.brightness) / 100) * 0.78));
            dimOverlay.style.backgroundColor = 'rgba(0, 0, 0, ' + dimAlpha.toFixed(3) + ')';
        }
        const warmthOverlay = el('screenWarmthOverlay');
        if (warmthOverlay) {
            const warmAlpha = Math.max(0, Math.min(0.42, (prefs.warmth / 100) * 0.36));
            warmthOverlay.style.backgroundColor = 'rgba(255, 166, 46, ' + warmAlpha.toFixed(3) + ')';
        }

        // 4. Latin Font Ayarları
        const latinColor = prefs.latinColorCustom ? prefs.latinColor : preset.defaultText;
        const effLatinWeight = prefs.latinStyle === 'bold' ? 700 : latinProfile.baseWeight;
        const effLatinStyle = prefs.latinStyle === 'italic' ? 'italic' : latinProfile.baseStyle;
        root.style.setProperty('--reader-font-family', latinProfile.family);
        root.style.setProperty('--reader-font-size', prefs.latinSize + 'px');
        root.style.setProperty('--reader-font-weight', String(effLatinWeight));
        root.style.setProperty('--reader-font-style', effLatinStyle);
        root.style.setProperty('--reader-font-letter-spacing', latinProfile.letterSpacing);
        root.style.setProperty('--reader-font-stretch', latinProfile.fontStretch);
        root.style.setProperty('--reader-text', latinColor);

        // 4b. Osmanlıca Font Ayarları (boyut Arabi font boyutuyla birebir eşit ve senkron)
        prefs.ottomanSize = prefs.arabicSize;
        const ottomanProfile = OTTOMAN_FONT_PROFILES[prefs.ottomanFont] || OTTOMAN_FONT_PROFILES['klasik-nesih'];
        const ottomanColor = prefs.ottomanColorCustom ? prefs.ottomanColor : preset.defaultText;
        const effOttomanWeight = prefs.ottomanStyle === 'bold' ? 700 : ottomanProfile.baseWeight;
        const effOttomanStyle = prefs.ottomanStyle === 'italic' ? 'italic' : 'normal';
        root.style.setProperty('--reader-ottoman-family', ottomanProfile.family);
        root.style.setProperty('--reader-ottoman-haraka-family', ottomanProfile.harakaFamily || '"KlasikHarekeler"');
        root.style.setProperty('--reader-ottoman-size', prefs.arabicSize + 'px');
        root.style.setProperty('--reader-ottoman-weight', String(effOttomanWeight));
        root.style.setProperty('--reader-ottoman-style', effOttomanStyle);
        root.style.setProperty('--reader-ottoman-color', ottomanColor);
        root.setAttribute('data-ottoman-dual', ottomanProfile.dualLayer ? 'true' : 'false');

        // 5. Arabi Font & Hareke Ayarları (Çift katmanlı harf + hareke font eşleştirmesi)
        const arabicColor = prefs.arabicColorCustom ? prefs.arabicColor : preset.defaultArabic;
        const harakaColor = prefs.harakaSameAsText ? arabicColor : prefs.harakaColor;
        const effArabicWeight = prefs.arabicStyle === 'bold' ? 700 : arabicProfile.baseWeight;
        const effArabicStyle = prefs.arabicStyle === 'italic' ? 'italic' : 'normal';
        root.style.setProperty('--reader-arabic-family', arabicProfile.family);
        root.style.setProperty('--reader-arabic-haraka-family', arabicProfile.harakaFamily || '"KlasikHarekeler"');
        root.style.setProperty('--reader-arabic-size', prefs.arabicSize + 'px');
        root.style.setProperty('--reader-arabic-weight', String(effArabicWeight));
        root.style.setProperty('--reader-arabic-style', effArabicStyle);
        root.style.setProperty('--reader-arabic-color', arabicColor);
        root.style.setProperty('--reader-haraka-color', harakaColor);
        root.setAttribute('data-arabic-dual', arabicProfile.dualLayer !== false ? 'true' : 'false');

        // 6. Haşiye Font Ayarları
        const hasiyeColor = prefs.hasiyeColorCustom ? prefs.hasiyeColor : preset.defaultHasiye;
        root.style.setProperty('--reader-hasiye-color', hasiyeColor);
        root.style.setProperty('--reader-hasiye-weight', prefs.hasiyeStyle === 'bold' ? '700' : '400');
        root.style.setProperty('--reader-hasiye-style', prefs.hasiyeStyle === 'italic' ? 'italic' : 'normal');

        // 7. Görünüm Ayarları (hizalama, satır/paragraf arası, kenar boşlukları)
        root.style.setProperty('--reader-text-align', prefs.textAlign);
        root.style.setProperty('--reader-line-height', String(prefs.lineHeight));
        root.style.setProperty('--reader-para-gap', prefs.paragraphSpacing + 'px');
        root.style.setProperty('--reader-pad-left', prefs.marginStart + 'px');
        root.style.setProperty('--reader-pad-right', prefs.marginEnd + 'px');
        root.style.setProperty('--reader-pad-top', prefs.marginTop + 'px');

        syncControlsFromPrefs();
    }

    function syncControlsFromPrefs() {
        const preset = BG_PRESETS[prefs.bgPreset] || BG_PRESETS.cream;
        const latinProfile = LATIN_FONT_PROFILES[prefs.latinFont] || LATIN_FONT_PROFILES.souvenir;
        const arabicProfile = ARABIC_FONT_PROFILES[prefs.arabicFont] || ARABIC_FONT_PROFILES.klasik;
        const effLatinColor = prefs.latinColorCustom ? prefs.latinColor : preset.defaultText;
        const effArabicColor = prefs.arabicColorCustom ? prefs.arabicColor : preset.defaultArabic;
        const effHasiyeColor = prefs.hasiyeColorCustom ? prefs.hasiyeColor : preset.defaultHasiye;

        const brightnessPct = Math.max(0, Math.min(100, Math.round(Number(prefs.brightness) || 0)));
        const warmthPct = Math.max(0, Math.min(100, Math.round(Number(prefs.warmth) || 0)));

        setText('setBrightnessVal', brightnessPct + '%');
        const autoBtn = el('btnAutoBrightness');
        if (autoBtn) autoBtn.classList.toggle('active', brightnessPct === 100);
        const btnBMinus = el('btnBrightnessMinus');
        const btnBPlus = el('btnBrightnessPlus');
        if (btnBMinus) btnBMinus.disabled = brightnessPct <= 0;
        if (btnBPlus) btnBPlus.disabled = brightnessPct >= 100;

        setText('setWarmthVal', warmthPct + '%');
        const btnWMinus = el('btnWarmthMinus');
        const btnWPlus = el('btnWarmthPlus');
        if (btnWMinus) btnWMinus.disabled = warmthPct <= 0;
        if (btnWPlus) btnWPlus.disabled = warmthPct >= 100;

        // Latin
        setVal('setLatinFont', prefs.latinFont);
        setVal('setLatinColor', effLatinColor);
        setVal('setLatinSize', prefs.latinSize);
        setText('setLatinSizeVal', 'Büyüklük = ' + prefs.latinSize);
        setText('accSummaryLatin', latinProfile.label + ' • ' + prefs.latinSize);
        markActiveButtons('[data-latin-style]', 'latinStyle', prefs.latinStyle);
        markActiveSwatches('[data-latin-swatch]', 'latinSwatch', effLatinColor);

        // Osmanlıca
        const ottomanProfile = OTTOMAN_FONT_PROFILES[prefs.ottomanFont] || OTTOMAN_FONT_PROFILES['klasik-nesih'];
        const effOttomanColor = prefs.ottomanColorCustom ? prefs.ottomanColor : preset.defaultText;
        setVal('setOttomanFont', prefs.ottomanFont);
        setVal('setOttomanColor', effOttomanColor);
        setVal('setOttomanSize', prefs.ottomanSize);
        setText('setOttomanSizeVal', 'Büyüklük = ' + prefs.ottomanSize);
        setText('accSummaryOttoman', ottomanProfile.label + ' • ' + prefs.ottomanSize);
        markActiveButtons('[data-ottoman-style]', 'ottomanStyle', prefs.ottomanStyle);
        markActiveSwatches('[data-ottoman-swatch]', 'ottomanSwatch', effOttomanColor);

        // Arabi
        setVal('setArabicFont', prefs.arabicFont);
        setVal('setArabicColor', effArabicColor);
        setVal('setHarakaColor', prefs.harakaColor);
        setVal('setArabicSize', prefs.arabicSize);
        setText('setArabicSizeVal', 'Büyüklük = ' + prefs.arabicSize);
        setText('accSummaryArabic', arabicProfile.label + ' • ' + prefs.arabicSize);
        markActiveButtons('[data-arabic-style]', 'arabicStyle', prefs.arabicStyle);
        markActiveSwatches('[data-arabic-swatch]', 'arabicSwatch', effArabicColor);
        const sameChk = el('setHarakaSame');
        if (sameChk) sameChk.checked = !!prefs.harakaSameAsText;
        const harakaColorInput = el('setHarakaColor');
        if (harakaColorInput) harakaColorInput.disabled = !!prefs.harakaSameAsText;
        markActiveSwatches('[data-haraka-swatch]', 'harakaSwatch', prefs.harakaSameAsText ? '' : prefs.harakaColor);

        // Haşiye
        setVal('setHasiyeColor', effHasiyeColor);
        setText('accSummaryHasiye', (STYLE_LABELS[prefs.hasiyeStyle] || 'İtalik') + ' • ' + effHasiyeColor.toUpperCase());
        markActiveButtons('[data-hasiye-style]', 'hasiyeStyle', prefs.hasiyeStyle);
        markActiveSwatches('[data-hasiye-swatch]', 'hasiyeSwatch', effHasiyeColor);

        // Arka Alan
        const patChk = el('setBgPatternToggle');
        if (patChk) patChk.checked = !!prefs.bgPatternEnabled;
        setText(
            'accSummaryBg',
            (BG_PRESET_LABELS[prefs.bgPreset] || 'Krem') + ' • ' + (prefs.bgPatternEnabled ? 'Desen Açık' : 'Düz')
        );
        document.querySelectorAll('[data-bg-preset]').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.bgPreset === prefs.bgPreset);
        });

        // Görünüm
        markActiveButtons('[data-align-val]', 'alignVal', prefs.textAlign);
        setVal('setLineHeight', prefs.lineHeight);
        setText('setLineHeightVal', Number(prefs.lineHeight).toFixed(2));
        setText(
            'accSummaryLayout',
            (ALIGN_LABELS[prefs.textAlign] || 'Yasla') + ' • Satır ' + Number(prefs.lineHeight).toFixed(2)
        );
        setVal('setParaGap', prefs.paragraphSpacing);
        setText('setParaGapVal', prefs.paragraphSpacing + ' px');
        setVal('setMarginStart', prefs.marginStart);
        setText('setMarginStartVal', prefs.marginStart + ' px');
        setVal('setMarginEnd', prefs.marginEnd);
        setText('setMarginEndVal', prefs.marginEnd + ' px');
        setVal('setMarginTop', prefs.marginTop);
        setText('setMarginTopVal', prefs.marginTop + ' px');

        // Ekranı Açık Tut
        const keepChk = el('setKeepScreenOn');
        if (keepChk) keepChk.checked = prefs.keepScreenOn !== false;
    }

    function setVal(id, value) {
        const node = el(id);
        if (node) node.value = String(value);
    }

    function setText(id, text) {
        const node = el(id);
        if (node) node.textContent = text;
    }

    function markActiveButtons(selector, dataKey, currentVal) {
        document.querySelectorAll(selector).forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset[dataKey] === currentVal);
        });
    }

    function markActiveSwatches(selector, dataKey, hexColor) {
        const lower = (hexColor || '').toLowerCase();
        document.querySelectorAll(selector).forEach(function (btn) {
            btn.classList.toggle('active', (btn.dataset[dataKey] || '').toLowerCase() === lower);
        });
    }

    const FONT_SIZE_BOUNDS = {
        latinMin: 8,
        latinMax: 48,
        ottomanMin: 12,
        ottomanMax: 76,
        arabicMin: 12,
        arabicMax: 76
    };

    function clampInt(val, min, max) {
        return Math.max(min, Math.min(max, Math.round(val)));
    }

    function updatePref(patch) {
        Object.assign(prefs, patch);
        savePrefs();
        applyAll();
    }

    /**
     * İki parmakla yakınlaştırma (pinch-to-zoom) sırasında Latin ve Arabi
     * puntolarını canlı olarak günceller; yalnızca persist=true olduğunda
     * (parmaklar çekildiğinde) localStorage'a yazar.
     */
    function setFontSizesLive(latinSize, arabicSize, persist) {
        const nextLatin = clampInt(latinSize, FONT_SIZE_BOUNDS.latinMin, FONT_SIZE_BOUNDS.latinMax);
        const nextArabic = clampInt(arabicSize, FONT_SIZE_BOUNDS.arabicMin, FONT_SIZE_BOUNDS.arabicMax);
        const changed = (prefs.latinSize !== nextLatin || prefs.arabicSize !== nextArabic || prefs.ottomanSize !== nextArabic);

        prefs.latinSize = nextLatin;
        prefs.arabicSize = nextArabic;
        prefs.ottomanSize = nextArabic;

        if (changed) {
            const root = document.documentElement;
            const latinProfile = LATIN_FONT_PROFILES[prefs.latinFont] || LATIN_FONT_PROFILES.souvenir;
            const ottomanProfile = OTTOMAN_FONT_PROFILES[prefs.ottomanFont] || OTTOMAN_FONT_PROFILES['klasik-nesih'];
            const arabicProfile = ARABIC_FONT_PROFILES[prefs.arabicFont] || ARABIC_FONT_PROFILES.klasik;

            root.style.setProperty('--reader-font-size', nextLatin + 'px');
            root.style.setProperty('--reader-ottoman-size', nextArabic + 'px');
            root.style.setProperty('--reader-arabic-size', nextArabic + 'px');

            setVal('setLatinSize', nextLatin);
            setText('setLatinSizeVal', 'Büyüklük = ' + nextLatin);
            setText('accSummaryLatin', latinProfile.label + ' • ' + nextLatin);

            setVal('setOttomanSize', nextArabic);
            setText('setOttomanSizeVal', 'Büyüklük = ' + nextArabic);
            setText('accSummaryOttoman', ottomanProfile.label + ' • ' + nextArabic);

            setVal('setArabicSize', nextArabic);
            setText('setArabicSizeVal', 'Büyüklük = ' + nextArabic);
            setText('accSummaryArabic', arabicProfile.label + ' • ' + nextArabic);
        }

        if (persist) {
            savePrefs();
        }

        return { latinSize: nextLatin, ottomanSize: nextArabic, arabicSize: nextArabic, changed: changed };
    }

    function setOttomanSizeLive(ottomanSize, persist) {
        const nextSize = clampInt(ottomanSize, FONT_SIZE_BOUNDS.ottomanMin, FONT_SIZE_BOUNDS.ottomanMax);
        const changed = (prefs.ottomanSize !== nextSize || prefs.arabicSize !== nextSize);
        prefs.ottomanSize = nextSize;
        prefs.arabicSize = nextSize;

        if (changed) {
            const root = document.documentElement;
            const ottomanProfile = OTTOMAN_FONT_PROFILES[prefs.ottomanFont] || OTTOMAN_FONT_PROFILES['klasik-nesih'];
            const arabicProfile = ARABIC_FONT_PROFILES[prefs.arabicFont] || ARABIC_FONT_PROFILES.klasik;

            root.style.setProperty('--reader-ottoman-size', nextSize + 'px');
            root.style.setProperty('--reader-arabic-size', nextSize + 'px');

            setVal('setOttomanSize', nextSize);
            setText('setOttomanSizeVal', 'Büyüklük = ' + nextSize);
            setText('accSummaryOttoman', ottomanProfile.label + ' • ' + nextSize);

            setVal('setArabicSize', nextSize);
            setText('setArabicSizeVal', 'Büyüklük = ' + nextSize);
            setText('accSummaryArabic', arabicProfile.label + ' • ' + nextSize);
        }

        if (persist) {
            savePrefs();
        }

        return { ottomanSize: nextSize, arabicSize: nextSize, changed: changed };
    }

    function setOttomanAndArabicSizesLive(ottomanSize, arabicSize, persist) {
        const nextSize = clampInt(
            typeof ottomanSize === 'number' && !isNaN(ottomanSize) ? ottomanSize : arabicSize,
            FONT_SIZE_BOUNDS.ottomanMin,
            FONT_SIZE_BOUNDS.ottomanMax
        );
        const changed = (prefs.ottomanSize !== nextSize || prefs.arabicSize !== nextSize);

        prefs.ottomanSize = nextSize;
        prefs.arabicSize = nextSize;

        if (changed) {
            const root = document.documentElement;
            const ottomanProfile = OTTOMAN_FONT_PROFILES[prefs.ottomanFont] || OTTOMAN_FONT_PROFILES['klasik-nesih'];
            const arabicProfile = ARABIC_FONT_PROFILES[prefs.arabicFont] || ARABIC_FONT_PROFILES.klasik;

            root.style.setProperty('--reader-ottoman-size', nextSize + 'px');
            root.style.setProperty('--reader-arabic-size', nextSize + 'px');

            setVal('setOttomanSize', nextSize);
            setText('setOttomanSizeVal', 'Büyüklük = ' + nextSize);
            setText('accSummaryOttoman', ottomanProfile.label + ' • ' + nextSize);

            setVal('setArabicSize', nextSize);
            setText('setArabicSizeVal', 'Büyüklük = ' + nextSize);
            setText('accSummaryArabic', arabicProfile.label + ' • ' + nextSize);
        }

        if (persist) {
            savePrefs();
        }

        return { ottomanSize: nextSize, arabicSize: nextSize, changed: changed };
    }

    function setQuickTheme(themeName) {
        if (themeName === 'dark') {
            updatePref({ bgPreset: 'dark', latinColorCustom: false, ottomanColorCustom: false, arabicColorCustom: false, hasiyeColorCustom: false });
        } else if (themeName === 'sepia') {
            updatePref({ bgPreset: 'sepia', latinColorCustom: false, ottomanColorCustom: false, arabicColorCustom: false, hasiyeColorCustom: false });
        } else {
            updatePref({ bgPreset: 'cream', latinColorCustom: false, ottomanColorCustom: false, arabicColorCustom: false, hasiyeColorCustom: false });
        }
    }

    function resetDefaults() {
        prefs = getDefaults();
        savePrefs();
        applyAll();
        if (hooks.onToast) hooks.onToast('Tema ayarları varsayılana sıfırlandı');
    }

    function openSubPage(pageId) {
        const sheet = el('settingsSheet');
        if (!sheet) return;
        const target = sheet.querySelector('.settings-subpage[data-settings-page="' + pageId + '"]');
        if (!target) return;

        activeSubPage = pageId;
        const rootPage = el('settingsPageRoot');
        if (rootPage) rootPage.classList.add('pushed');

        sheet.querySelectorAll('.settings-subpage').forEach(function (page) {
            const isTarget = page === target;
            page.classList.toggle('active', isTarget);
            if (isTarget) page.scrollTop = 0;
        });

        const backBtn = el('btnSettingsBack');
        if (backBtn) backBtn.classList.remove('hidden');
        setText('settingsHeaderTitle', target.dataset.pageTitle || 'Okuma Ayarları');
    }

    function resetNavigation() {
        const sheet = el('settingsSheet');
        activeSubPage = null;
        const rootPage = el('settingsPageRoot');
        if (rootPage) {
            rootPage.classList.remove('pushed');
            rootPage.scrollTop = 0;
        }
        if (sheet) {
            sheet.querySelectorAll('.settings-subpage').forEach(function (page) {
                page.classList.remove('active');
            });
        }
        const backBtn = el('btnSettingsBack');
        if (backBtn) backBtn.classList.add('hidden');
        setText('settingsHeaderTitle', 'Okuma Ayarları');
    }

    function goBack() {
        if (!activeSubPage) return false;
        resetNavigation();
        return true;
    }

    function bindDrawerSwipe(sheet) {
        let touch = null;
        sheet.addEventListener('touchstart', function (ev) {
            if (!ev.touches || ev.touches.length !== 1) {
                touch = null;
                return;
            }
            const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
            if (tag === 'input' || tag === 'select') {
                touch = null;
                return;
            }
            const t = ev.touches[0];
            touch = { x: t.clientX, y: t.clientY, maxY: 0, time: Date.now() };
        }, { passive: true });

        sheet.addEventListener('touchmove', function (ev) {
            if (!touch || !ev.touches || ev.touches.length !== 1) return;
            const dy = Math.abs(ev.touches[0].clientY - touch.y);
            if (dy > touch.maxY) touch.maxY = dy;
        }, { passive: true });

        sheet.addEventListener('touchend', function (ev) {
            if (!touch || !ev.changedTouches || ev.changedTouches.length !== 1) {
                touch = null;
                return;
            }
            const t = ev.changedTouches[0];
            const dx = t.clientX - touch.x;
            const dy = Math.abs(t.clientY - touch.y);
            const elapsed = Date.now() - touch.time;
            const maxY = touch.maxY;
            touch = null;

            // Soldan sağa belirgin kaydırma: alt sayfadaysa geri dön, ana menüdeyse paneli kapat
            if (dx > 68 && maxY < 60 && dx > dy * 1.8 && elapsed < 600) {
                if (!goBack() && hooks.onClose) {
                    hooks.onClose();
                }
            }
        }, { passive: true });
    }

    function bindControlEvents() {
        const sheet = el('settingsSheet');
        if (!sheet) return;

        // Kapatma & Alt Sayfa Geri Butonu
        const closeBtn = el('btnCloseSettings');
        if (closeBtn) {
            closeBtn.addEventListener('click', function () {
                if (hooks.onClose) hooks.onClose();
            });
        }

        const backBtn = el('btnSettingsBack');
        if (backBtn) {
            backBtn.addEventListener('click', function () {
                goBack();
            });
        }

        // Ana menüden alt sayfalara geçiş (drill-down)
        sheet.querySelectorAll('[data-settings-open]').forEach(function (item) {
            item.addEventListener('click', function () {
                openSubPage(item.dataset.settingsOpen);
            });
        });

        bindDrawerSwipe(sheet);

        // Işık & Işık Tonu (+/- Butonlu Adımlı Kontrol, %10 adım, 0..100)
        const LIGHT_STEP = 10;
        const btnAuto = el('btnAutoBrightness');
        if (btnAuto) {
            btnAuto.addEventListener('click', function () {
                updatePref({ brightness: 100 });
                if (hooks.onToast) hooks.onToast('Işık otomatik (100%) olarak sıfırlandı');
            });
        }

        const btnBrightnessMinus = el('btnBrightnessMinus');
        if (btnBrightnessMinus) {
            btnBrightnessMinus.addEventListener('click', function () {
                const cur = Math.round(Number(prefs.brightness) || 0);
                const next = Math.max(0, cur - LIGHT_STEP);
                updatePref({ brightness: next });
            });
        }

        const btnBrightnessPlus = el('btnBrightnessPlus');
        if (btnBrightnessPlus) {
            btnBrightnessPlus.addEventListener('click', function () {
                const cur = Math.round(Number(prefs.brightness) || 0);
                const next = Math.min(100, cur + LIGHT_STEP);
                updatePref({ brightness: next });
            });
        }

        const btnWarmthMinus = el('btnWarmthMinus');
        if (btnWarmthMinus) {
            btnWarmthMinus.addEventListener('click', function () {
                const cur = Math.round(Number(prefs.warmth) || 0);
                const next = Math.max(0, cur - LIGHT_STEP);
                updatePref({ warmth: next });
            });
        }

        const btnWarmthPlus = el('btnWarmthPlus');
        if (btnWarmthPlus) {
            btnWarmthPlus.addEventListener('click', function () {
                const cur = Math.round(Number(prefs.warmth) || 0);
                const next = Math.min(100, cur + LIGHT_STEP);
                updatePref({ warmth: next });
            });
        }

        // Latin Font (büyüklük kaydırıcısı rAF + gecikmeli kayıt ile akıcı reflow)
        bindSelect('setLatinFont', function (v) { updatePref({ latinFont: v }); });
        bindRange('setLatinSize', function (v, commit) {
            setFontSizesLive(Number(v), prefs.arabicSize, !!commit);
        });
        bindInput('setLatinColor', function (v) { updatePref({ latinColor: v, latinColorCustom: true }); });
        sheet.querySelectorAll('[data-latin-style]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ latinStyle: btn.dataset.latinStyle }); });
        });
        sheet.querySelectorAll('[data-latin-swatch]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ latinColor: btn.dataset.latinSwatch, latinColorCustom: true }); });
        });

        // Osmanlıca Font (Arabi/Ayet segmentlerinden bağımsız)
        bindSelect('setOttomanFont', function (v) { updatePref({ ottomanFont: v }); });
        bindRange('setOttomanSize', function (v, commit) {
            setOttomanSizeLive(Number(v), !!commit);
        });
        bindInput('setOttomanColor', function (v) { updatePref({ ottomanColor: v, ottomanColorCustom: true }); });
        sheet.querySelectorAll('[data-ottoman-style]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ ottomanStyle: btn.dataset.ottomanStyle }); });
        });
        sheet.querySelectorAll('[data-ottoman-swatch]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ ottomanColor: btn.dataset.ottomanSwatch, ottomanColorCustom: true }); });
        });

        // Arabi Font (büyüklük kaydırıcısı rAF + gecikmeli kayıt ile akıcı reflow)
        bindSelect('setArabicFont', function (v) { updatePref({ arabicFont: v }); });
        bindRange('setArabicSize', function (v, commit) {
            setFontSizesLive(prefs.latinSize, Number(v), !!commit);
        });
        bindInput('setArabicColor', function (v) { updatePref({ arabicColor: v, arabicColorCustom: true }); });
        sheet.querySelectorAll('[data-arabic-style]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ arabicStyle: btn.dataset.arabicStyle }); });
        });
        sheet.querySelectorAll('[data-arabic-swatch]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ arabicColor: btn.dataset.arabicSwatch, arabicColorCustom: true }); });
        });

        // Hareke rengi
        const harakaSame = el('setHarakaSame');
        if (harakaSame) {
            harakaSame.addEventListener('change', function () {
                updatePref({ harakaSameAsText: harakaSame.checked });
            });
        }
        bindInput('setHarakaColor', function (v) { updatePref({ harakaColor: v, harakaSameAsText: false }); });
        sheet.querySelectorAll('[data-haraka-swatch]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const c = btn.dataset.harakaSwatch;
                if (c === 'inherit') {
                    updatePref({ harakaSameAsText: true });
                } else {
                    updatePref({ harakaColor: c, harakaSameAsText: false });
                }
            });
        });

        // Haşiye Font
        bindInput('setHasiyeColor', function (v) { updatePref({ hasiyeColor: v, hasiyeColorCustom: true }); });
        sheet.querySelectorAll('[data-hasiye-style]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ hasiyeStyle: btn.dataset.hasiyeStyle }); });
        });
        sheet.querySelectorAll('[data-hasiye-swatch]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ hasiyeColor: btn.dataset.hasiyeSwatch, hasiyeColorCustom: true }); });
        });

        // Arka Alan
        const patToggle = el('setBgPatternToggle');
        if (patToggle) {
            patToggle.addEventListener('change', function () {
                updatePref({ bgPatternEnabled: patToggle.checked });
            });
        }
        sheet.querySelectorAll('[data-bg-preset]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const key = btn.dataset.bgPreset;
                const isPatternPreset = key.startsWith('pattern');
                updatePref({
                    bgPreset: key,
                    bgPatternEnabled: isPatternPreset ? true : prefs.bgPatternEnabled,
                    latinColorCustom: false,
                    ottomanColorCustom: false,
                    arabicColorCustom: false,
                    hasiyeColorCustom: false
                });
            });
        });

        // Görünüm Ayarları
        sheet.querySelectorAll('[data-align-val]').forEach(function (btn) {
            btn.addEventListener('click', function () { updatePref({ textAlign: btn.dataset.alignVal }); });
        });
        bindRange('setLineHeight', function (v) { updatePref({ lineHeight: Number(v) }); });
        bindRange('setParaGap', function (v) { updatePref({ paragraphSpacing: Number(v) }); });
        bindRange('setMarginStart', function (v) { updatePref({ marginStart: Number(v) }); });
        bindRange('setMarginEnd', function (v) { updatePref({ marginEnd: Number(v) }); });
        bindRange('setMarginTop', function (v) { updatePref({ marginTop: Number(v) }); });

        // Ekranı Açık Tut anahtarı
        const keepScreenToggle = el('setKeepScreenOn');
        if (keepScreenToggle) {
            keepScreenToggle.addEventListener('change', function () {
                updatePref({ keepScreenOn: keepScreenToggle.checked });
                if (hooks.onToast) {
                    hooks.onToast(keepScreenToggle.checked ? 'Ekran sürekli açık tutulacak' : 'Normal ekran zaman aşımı etkin');
                }
            });
        }

        // Tema Ayarlarını Sıfırla
        const resetBtn = el('btnResetThemeSettings');
        if (resetBtn) {
            resetBtn.addEventListener('click', resetDefaults);
        }
    }

    function reloadFromStorage() {
        prefs = loadPrefs();
        applyAll();
    }

    function bindRange(id, fn) {
        const node = el(id);
        if (!node) return;
        let rafId = 0;
        let pendingVal = node.value;
        let saveTimer = null;

        node.addEventListener('input', function () {
            pendingVal = node.value;
            if (!rafId) {
                rafId = requestAnimationFrame(function () {
                    rafId = 0;
                    fn(pendingVal, false);
                });
            }
            if (saveTimer) clearTimeout(saveTimer);
            saveTimer = setTimeout(function () {
                saveTimer = null;
                fn(pendingVal, true);
            }, 180);
        });

        node.addEventListener('change', function () {
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            }
            if (saveTimer) {
                clearTimeout(saveTimer);
                saveTimer = null;
            }
            fn(node.value, true);
        });
    }

    function bindSelect(id, fn) {
        const node = el(id);
        if (node) node.addEventListener('change', function () { fn(node.value); });
    }

    function bindInput(id, fn) {
        const node = el(id);
        if (node) node.addEventListener('input', function () { fn(node.value); });
    }

    function init(options) {
        hooks = Object.assign(hooks, options || {});
        bindControlEvents();
        applyAll();
    }

    global.RisaleSettings = {
        init: init,
        applyAll: applyAll,
        reloadFromStorage: reloadFromStorage,
        setQuickTheme: setQuickTheme,
        setFontSizesLive: setFontSizesLive,
        setOttomanSizeLive: setOttomanSizeLive,
        setOttomanAndArabicSizesLive: setOttomanAndArabicSizesLive,
        resetDefaults: resetDefaults,
        openSubPage: openSubPage,
        goBack: goBack,
        resetNavigation: resetNavigation,
        FONT_SIZE_BOUNDS: FONT_SIZE_BOUNDS,
        getPrefs: function () { return Object.assign({}, prefs); }
    };
})(window);

/* ============================================================================
 * Risale-i Nur; Ayet Hadis — Web, Android WebView & iOS WKWebView Köprüsü
 * - Gerçek Android WebView ortamında (window.AndroidBridge mevcutsa) yerel
 *   köprüye dokunmaz; yalnızca iOS WKWebView / Web ortamında devreye girer.
 * - iOS WKWebView (loadFileURL / WKURLSchemeHandler) için file:// XHR yedeği,
 *   safe-area, gesturestart/pinch çakışma koruması, audio/mp4 kayıt desteği
 *   ve IndexedDB/localStorage kalıcılık isteği içerir.
 * ============================================================================ */
(function (global) {
    'use strict';

    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

    /* ==================== iOS WKWebView file:// FETCH YEDEĞİ ==================== */
    if (global.location && global.location.protocol === 'file:' && typeof global.fetch === 'function') {
        const nativeFetch = global.fetch.bind(global);
        global.fetch = function (input, init) {
            return nativeFetch(input, init).catch(function (origErr) {
                const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
                if (!url || /^https?:/i.test(url)) {
                    throw origErr;
                }
                return new Promise(function (resolve, reject) {
                    try {
                        const xhr = new XMLHttpRequest();
                        xhr.open((init && init.method) || 'GET', url, true);
                        xhr.responseType = 'arraybuffer';
                        xhr.onload = function () {
                            if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
                                const buf = xhr.response || new ArrayBuffer(0);
                                resolve({
                                    ok: true,
                                    status: xhr.status || 200,
                                    url: url,
                                    arrayBuffer: function () { return Promise.resolve(buf); },
                                    text: function () {
                                        try {
                                            return Promise.resolve(new TextDecoder('utf-8').decode(new Uint8Array(buf)));
                                        } catch (e) {
                                            return Promise.reject(e);
                                        }
                                    },
                                    json: function () {
                                        try {
                                            const txt = new TextDecoder('utf-8').decode(new Uint8Array(buf));
                                            return Promise.resolve(JSON.parse(txt));
                                        } catch (e) {
                                            return Promise.reject(e);
                                        }
                                    }
                                });
                            } else {
                                reject(new Error('HTTP ' + xhr.status + ': ' + url));
                            }
                        };
                        xhr.onerror = function () { reject(origErr); };
                        xhr.send();
                    } catch (e) {
                        reject(origErr);
                    }
                });
            });
        };
    }

    /* ==================== iOS PINCH / DOUBLE-TAP ÇAKIŞMA KORUMASI ==================== */
    if (isIOS) {
        // Okuyucu ekranında Safari'nin yerel sayfa yakınlaştırmasını engelleyip
        // uygulamanın iki parmak punto ölçeklemesini koru
        document.addEventListener('gesturestart', function (ev) {
            if (ev.target && ev.target.closest && ev.target.closest('#readerView')) {
                ev.preventDefault();
            }
        }, { passive: false });
        document.addEventListener('gesturechange', function (ev) {
            if (ev.target && ev.target.closest && ev.target.closest('#readerView')) {
                ev.preventDefault();
            }
        }, { passive: false });
    }

    // Kalıcı depolama (iOS Safari / WKWebView / Chromium) için izin iste
    try {
        if (navigator.storage && typeof navigator.storage.persist === 'function') {
            navigator.storage.persist().catch(function () {});
        }
    } catch (e) {}

    // Gerçek Android WebView ortamında çalışıyorsa yerel AndroidBridge'e dokunma
    if (global.AndroidBridge) return;

    function postToIosHandler(action, payload) {
        try {
            const h = global.webkit && global.webkit.messageHandlers && global.webkit.messageHandlers.iosBridge;
            if (h && typeof h.postMessage === 'function') {
                h.postMessage(Object.assign({ action: action }, payload || {}));
                return true;
            }
        } catch (e) {}
        return false;
    }

    const AUDIO_DB_NAME = 'rn_web_note_audio_v1';
    const AUDIO_STORE_NAME = 'note_audios';
    const audioIdCache = new Set();
    let dbPromise = null;

    let mediaRecorder = null;
    let mediaStream = null;
    let recordedChunks = [];
    let recordingNoteId = null;
    let recordingStartedAt = 0;

    let activeAudioEl = null;
    let activeAudioUrl = null;
    let playingNoteId = null;

    let keepScreenOnWanted = false;
    let wakeLockSentinel = null;

    function showFallbackToast(msg) {
        if (!msg) return;
        const el = document.getElementById('appToast');
        if (!el) return;
        el.textContent = String(msg);
        el.classList.remove('hidden');
        clearTimeout(showFallbackToast._t);
        showFallbackToast._t = setTimeout(function () {
            el.classList.add('hidden');
        }, 2800);
    }

    function emitNoteAudioEvent(eventType, noteId, payload) {
        if (typeof global.onNoteAudioEvent === 'function') {
            try {
                global.onNoteAudioEvent(eventType, noteId || '', payload || '');
            } catch (e) {}
        }
    }

    /* ==================== INDEXEDDB (KALICI SES KAYITLARI) ==================== */
    function openAudioDb() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve, reject) {
            if (!('indexedDB' in global)) {
                reject(new Error('IndexedDB desteklenmiyor'));
                return;
            }
            const req = global.indexedDB.open(AUDIO_DB_NAME, 1);
            req.onupgradeneeded = function (ev) {
                const db = ev.target.result;
                if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
                    db.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'noteId' });
                }
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { reject(req.error || new Error('IndexedDB açılamadı')); };
        });
        return dbPromise;
    }

    function hydrateAudioIdCache() {
        openAudioDb().then(function (db) {
            const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
            const store = tx.objectStore(AUDIO_STORE_NAME);
            const req = store.getAllKeys();
            req.onsuccess = function () {
                const keys = req.result || [];
                keys.forEach(function (k) { audioIdCache.add(String(k)); });
            };
        }).catch(function () {});
    }

    function saveAudioRecord(noteId, blob, mimeType, durationSec) {
        return openAudioDb().then(function (db) {
            return new Promise(function (resolve, reject) {
                const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
                tx.objectStore(AUDIO_STORE_NAME).put({
                    noteId: String(noteId),
                    blob: blob,
                    mimeType: mimeType || blob.type || (isIOS ? 'audio/mp4' : 'audio/webm'),
                    durationSec: durationSec,
                    updatedAt: Date.now()
                });
                tx.oncomplete = function () {
                    audioIdCache.add(String(noteId));
                    resolve();
                };
                tx.onerror = function () { reject(tx.error || new Error('Kayıt yazılamadı')); };
            });
        });
    }

    function loadAudioRecord(noteId) {
        return openAudioDb().then(function (db) {
            return new Promise(function (resolve, reject) {
                const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
                const req = tx.objectStore(AUDIO_STORE_NAME).get(String(noteId));
                req.onsuccess = function () { resolve(req.result || null); };
                req.onerror = function () { reject(req.error || new Error('Kayıt okunamadı')); };
            });
        });
    }

    function removeAudioRecord(noteId) {
        audioIdCache.delete(String(noteId));
        return openAudioDb().then(function (db) {
            return new Promise(function (resolve) {
                const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
                tx.objectStore(AUDIO_STORE_NAME).delete(String(noteId));
                tx.oncomplete = function () { resolve(true); };
                tx.onerror = function () { resolve(false); };
            });
        }).catch(function () { return false; });
    }

    /* ==================== SES OYNATMA & KAYIT ==================== */
    function stopPlaybackInternal(notifyJs) {
        const prevId = playingNoteId;
        playingNoteId = null;
        if (activeAudioEl) {
            try {
                activeAudioEl.onended = null;
                activeAudioEl.onerror = null;
                activeAudioEl.pause();
                activeAudioEl.src = '';
            } catch (e) {}
            activeAudioEl = null;
        }
        if (activeAudioUrl) {
            try { URL.revokeObjectURL(activeAudioUrl); } catch (e) {}
            activeAudioUrl = null;
        }
        if (notifyJs && prevId) {
            emitNoteAudioEvent('play_stopped', prevId, '');
        }
    }

    function releaseMediaStream() {
        if (mediaStream) {
            try {
                mediaStream.getTracks().forEach(function (t) { t.stop(); });
            } catch (e) {}
            mediaStream = null;
        }
    }

    function pickSupportedAudioMimeType() {
        if (typeof global.MediaRecorder === 'undefined' || typeof global.MediaRecorder.isTypeSupported !== 'function') {
            return '';
        }
        const candidates = isIOS
            ? ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm']
            : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
        for (let i = 0; i < candidates.length; i++) {
            if (global.MediaRecorder.isTypeSupported(candidates[i])) {
                return candidates[i];
            }
        }
        return '';
    }

    function startNoteAudioRecordWeb(noteId) {
        const id = String(noteId || '').trim();
        if (!id) return;

        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof global.MediaRecorder === 'undefined') {
            emitNoteAudioEvent('record_error', id, 'Bu ortamda mikrofonla ses kaydı desteklenmiyor.');
            return;
        }

        stopPlaybackInternal(true);

        if (mediaRecorder && mediaRecorder.state === 'recording') {
            stopNoteAudioRecordWeb();
        }

        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
            mediaStream = stream;
            recordedChunks = [];
            const mimeType = pickSupportedAudioMimeType();
            try {
                mediaRecorder = mimeType ? new global.MediaRecorder(stream, { mimeType: mimeType }) : new global.MediaRecorder(stream);
            } catch (err) {
                mediaRecorder = new global.MediaRecorder(stream);
            }

            recordingNoteId = id;
            recordingStartedAt = Date.now();

            mediaRecorder.ondataavailable = function (ev) {
                if (ev.data && ev.data.size > 0) {
                    recordedChunks.push(ev.data);
                }
            };

            mediaRecorder.onerror = function () {
                const failedId = recordingNoteId || id;
                recordingNoteId = null;
                recordingStartedAt = 0;
                mediaRecorder = null;
                releaseMediaStream();
                emitNoteAudioEvent('record_error', failedId, 'Ses kaydı sırasında hata oluştu');
            };

            mediaRecorder.onstop = function () {
                const savedId = recordingNoteId || id;
                const durSec = Math.max(1, Math.round((Date.now() - recordingStartedAt) / 1000));
                const actualMime = (mediaRecorder && mediaRecorder.mimeType) || mimeType || (isIOS ? 'audio/mp4' : 'audio/webm');
                const chunks = recordedChunks.slice();

                recordingNoteId = null;
                recordingStartedAt = 0;
                recordedChunks = [];
                mediaRecorder = null;
                releaseMediaStream();

                if (!chunks.length) {
                    emitNoteAudioEvent('record_error', savedId, 'Ses verisi kaydedilemedi');
                    return;
                }

                const blob = new Blob(chunks, { type: actualMime });
                saveAudioRecord(savedId, blob, actualMime, durSec).then(function () {
                    emitNoteAudioEvent('record_saved', savedId, String(durSec));
                }).catch(function () {
                    emitNoteAudioEvent('record_error', savedId, 'Ses kaydı cihaza yazılamadı');
                });
            };

            mediaRecorder.start(250);
            emitNoteAudioEvent('record_started', id, '');
        }).catch(function (err) {
            releaseMediaStream();
            const name = err && err.name ? err.name : '';
            if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
                emitNoteAudioEvent('permission_denied', id, '');
            } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
                emitNoteAudioEvent('record_error', id, 'Cihazda kullanılabilir mikrofon bulunamadı');
            } else {
                emitNoteAudioEvent('record_error', id, 'Mikrofon erişimi başlatılamadı');
            }
        });
    }

    function stopNoteAudioRecordWeb() {
        if (mediaRecorder && mediaRecorder.state === 'recording') {
            try {
                mediaRecorder.stop();
            } catch (e) {
                const failedId = recordingNoteId;
                recordingNoteId = null;
                recordingStartedAt = 0;
                mediaRecorder = null;
                releaseMediaStream();
                emitNoteAudioEvent('record_error', failedId, 'Kayıt durdurulamadı');
            }
        }
    }

    function togglePlayNoteAudioWeb(noteId) {
        const id = String(noteId || '').trim();
        if (!id) return;

        if (playingNoteId === id) {
            stopPlaybackInternal(true);
            return;
        }

        stopPlaybackInternal(true);

        loadAudioRecord(id).then(function (rec) {
            if (!rec || !rec.blob) {
                audioIdCache.delete(id);
                emitNoteAudioEvent('missing', id, '');
                return;
            }
            const url = URL.createObjectURL(rec.blob);
            const audio = new Audio(url);
            audio.setAttribute('playsinline', '');
            activeAudioEl = audio;
            activeAudioUrl = url;
            playingNoteId = id;

            audio.onended = function () {
                const endedId = playingNoteId;
                stopPlaybackInternal(false);
                emitNoteAudioEvent('play_ended', endedId || id, '');
            };
            audio.onerror = function () {
                const errId = playingNoteId;
                stopPlaybackInternal(false);
                emitNoteAudioEvent('record_error', errId || id, 'Ses kaydı oynatılamadı');
            };

            const playPromise = audio.play();
            emitNoteAudioEvent('play_started', id, '');
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(function () {
                    stopPlaybackInternal(true);
                    showFallbackToast('Ses oynatma engellendi; tekrar dokunun');
                });
            }
        }).catch(function () {
            emitNoteAudioEvent('missing', id, '');
        });
    }

    /* ==================== PANO, PAYLAŞIM, YEDEKLEME ==================== */
    function copyTextFallback(text) {
        const value = String(text || '');
        if (!value) return;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(value).catch(function () {
                legacyCopy(value);
            });
            return;
        }
        legacyCopy(value);
    }

    function legacyCopy(value) {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { ta.setSelectionRange(0, value.length); } catch (e) {}
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
    }

    function dataUrlToBlob(dataUrl) {
        const parts = String(dataUrl || '').split(',');
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/png';
        const binStr = atob(parts[1] || '');
        const len = binStr.length;
        const arr = new Uint8Array(len);
        for (let i = 0; i < len; i++) arr[i] = binStr.charCodeAt(i);
        return new Blob([arr], { type: mime });
    }

    function encodeUtf8ToBase64(str) {
        const bytes = new TextEncoder().encode(str);
        let binary = '';
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        return btoa(binary);
    }

    /* ==================== EKRAN AÇIK TUTMA (WAKE LOCK) ==================== */
    function acquireWakeLock() {
        if (!keepScreenOnWanted) return;
        if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
        if (document.visibilityState !== 'visible') return;
        navigator.wakeLock.request('screen').then(function (sentinel) {
            wakeLockSentinel = sentinel;
            sentinel.addEventListener('release', function () {
                if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
            });
        }).catch(function () {});
    }

    function releaseWakeLock() {
        if (wakeLockSentinel) {
            try { wakeLockSentinel.release(); } catch (e) {}
            wakeLockSentinel = null;
        }
    }

    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && keepScreenOnWanted && !wakeLockSentinel) {
            acquireWakeLock();
        }
    });

    /* ==================== ANDROIDBRIDGE WEB & iOS KARŞILIĞI ==================== */
    global.AndroidBridge = {
        __isWebBridge: true,

        shareText: function (title, text) {
            const payloadText = String(text || '');
            const payloadTitle = String(title || 'Risale-i Nur; Ayet Hadis');
            if (postToIosHandler('shareText', { title: payloadTitle, text: payloadText })) return;
            if (navigator.share) {
                navigator.share({ title: payloadTitle, text: payloadText }).catch(function (err) {
                    if (err && err.name === 'AbortError') return;
                    copyTextFallback(payloadText);
                    showFallbackToast('Paylaşım metni panoya kopyalandı');
                });
            } else {
                copyTextFallback(payloadText);
                showFallbackToast('Paylaşım metni panoya kopyalandı');
            }
        },

        shareImageBase64: function (base64Png, title, caption) {
            if (postToIosHandler('shareImageBase64', { base64Png: base64Png, title: String(title || ''), caption: String(caption || '') })) return;
            const fallbackDownload = function () {
                try {
                    const a = document.createElement('a');
                    a.href = base64Png;
                    a.download = 'risale-alinti-karti.png';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    showFallbackToast('Alıntı kartı PNG olarak indirildi');
                } catch (e) {
                    showFallbackToast('Alıntı kartı indirilemedi');
                }
            };

            try {
                const blob = dataUrlToBlob(base64Png);
                const file = new File([blob], 'risale-alinti-karti.png', { type: 'image/png' });
                if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                    navigator.share({
                        files: [file],
                        title: String(title || 'Alıntı Kartı'),
                        text: String(caption || '')
                    }).catch(function (err) {
                        if (err && err.name === 'AbortError') return;
                        fallbackDownload();
                    });
                    return;
                }
            } catch (e) {}
            fallbackDownload();
        },

        copyToClipboard: function (text) {
            copyTextFallback(text);
        },

        setSystemBarTheme: function (isLight) {
            postToIosHandler('setSystemBarTheme', { isLight: !!isLight });
            let meta = document.querySelector('meta[name="theme-color"]');
            if (!meta) {
                meta = document.createElement('meta');
                meta.name = 'theme-color';
                document.head.appendChild(meta);
            }
            meta.setAttribute('content', isLight ? '#f4efe6' : '#12100e');
            const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
            if (appleMeta) {
                appleMeta.setAttribute('content', isLight ? 'default' : 'black-translucent');
            }
        },

        setSuppressNativeSelectionMenu: function () {},

        setKeepScreenOn: function (enabled) {
            keepScreenOnWanted = !!enabled;
            postToIosHandler('setKeepScreenOn', { enabled: keepScreenOnWanted });
            if (keepScreenOnWanted) {
                acquireWakeLock();
            } else {
                releaseWakeLock();
            }
        },

        setFullscreenMode: function (enabled) {
            const want = !!enabled;
            if (postToIosHandler('setFullscreenMode', { enabled: want })) return;
            try {
                const docEl = document.documentElement;
                if (want) {
                    const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.msRequestFullscreen;
                    if (req && !document.fullscreenElement && !document.webkitFullscreenElement) {
                        const p = req.call(docEl);
                        if (p && typeof p.catch === 'function') p.catch(function () {});
                    }
                } else {
                    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
                    if (exit && (document.fullscreenElement || document.webkitFullscreenElement)) {
                        const p = exit.call(document);
                        if (p && typeof p.catch === 'function') p.catch(function () {});
                    }
                }
            } catch (e) {}
        },

        setHomeZoomEnabled: function () {},

        openExternalUrl: function (url) {
            const target = String(url || '').trim();
            if (!target) return false;
            if (postToIosHandler('openExternalUrl', { url: target })) return true;
            try {
                const w = global.open(target, '_blank', 'noopener,noreferrer');
                if (!w) {
                    const a = document.createElement('a');
                    a.href = target;
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                }
                return true;
            } catch (e) {
                return false;
            }
        },

        requestExportBackupJson: function (jsonText, filename) {
            if (postToIosHandler('exportBackupJson', { jsonText: String(jsonText || '{}'), filename: filename || 'risale-yedek.json' })) return;
            try {
                const blob = new Blob([String(jsonText || '{}')], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename || 'risale-yedek.json';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
                if (typeof global.onBackupExportResult === 'function') {
                    global.onBackupExportResult(true, 'Yedek dosyası indirildi');
                }
            } catch (e) {
                if (typeof global.onBackupExportResult === 'function') {
                    global.onBackupExportResult(false, 'Yedek dosyası oluşturulamadı');
                }
            }
        },

        requestImportBackupJson: function () {
            const existingInput = document.getElementById('backupFileInput');
            if (existingInput) {
                existingInput.click();
                return;
            }
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json,text/plain';
            input.onchange = function () {
                const file = input.files && input.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = function () {
                    const text = String(reader.result || '');
                    if (typeof global.onBackupImportBase64 === 'function') {
                        global.onBackupImportBase64(encodeUtf8ToBase64(text));
                    }
                };
                reader.readAsText(file, 'utf-8');
            };
            input.click();
        },

        hasNoteAudio: function (noteId) {
            if (!noteId) return false;
            return audioIdCache.has(String(noteId));
        },

        startNoteAudioRecord: startNoteAudioRecordWeb,
        stopNoteAudioRecord: stopNoteAudioRecordWeb,
        togglePlayNoteAudio: togglePlayNoteAudioWeb,

        stopNoteAudioPlayback: function () {
            stopPlaybackInternal(true);
        },

        getRecordingNoteAudioId: function () {
            return recordingNoteId || '';
        },

        getRecordingNoteElapsedSec: function () {
            if (!recordingNoteId || !recordingStartedAt) return 0;
            return Math.max(0, Math.floor((Date.now() - recordingStartedAt) / 1000));
        },

        getPlayingNoteAudioId: function () {
            return playingNoteId || '';
        },

        deleteNoteAudio: function (noteId) {
            if (!noteId) return false;
            const id = String(noteId);
            if (playingNoteId === id) {
                stopPlaybackInternal(true);
            }
            removeAudioRecord(id);
            return true;
        }
    };

    /* ==================== WEB & iOS YAŞAM DÖNGÜSÜ ==================== */
    hydrateAudioIdCache();

    global.addEventListener('pagehide', function () {
        if (typeof global.flushReadingPosition === 'function') {
            try { global.flushReadingPosition(); } catch (e) {}
        }
    });

    document.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        const active = document.activeElement;
        const tag = active && active.tagName ? active.tagName.toLowerCase() : '';
        if ((tag === 'input' || tag === 'textarea') && typeof global.handleAndroidBack === 'function') {
            active.blur();
        }
        if (typeof global.handleAndroidBack === 'function') {
            if (global.handleAndroidBack()) {
                ev.preventDefault();
            }
        }
    });
})(window);

(function (global) {
    'use strict';

    const FOLDERS_STORAGE_KEY = 'rn_bookmark_folders_v1';
    let ctx = null;

    function getDefaultFolders() {
        return [
            { id: 'folder_sahsi', name: 'Şahsi okumam', items: [] },
            { id: 'folder_halka', name: 'Ders halkam', items: [] },
            { id: 'folder_cevrimici', name: 'Çevrimiçi dersim', items: [] }
        ];
    }

    function loadFolders() {
        try {
            const raw = localStorage.getItem(FOLDERS_STORAGE_KEY);
            if (!raw) {
                const defs = getDefaultFolders();
                saveFolders(defs);
                return defs;
            }
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return getDefaultFolders();
            return parsed.map(function (f) {
                return {
                    id: f.id || ('folder_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
                    name: String(f.name || 'Klasör'),
                    items: Array.isArray(f.items) ? f.items : []
                };
            });
        } catch (e) {
            return getDefaultFolders();
        }
    }

    function saveFolders(folders) {
        try {
            localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(folders));
        } catch (e) {
            // ignore storage errors
        }
    }

    /**
     * Bir klasör içindeki en son güncellenen kaydın kısa özetini (örn. "Sözler • s.32") üretir.
     */
    function getFolderLatestSummary(folder) {
        if (!folder || !Array.isArray(folder.items) || folder.items.length === 0) {
            return '';
        }
        let latest = folder.items[0];
        let latestTs = Number(latest.updatedAt) || 0;
        for (let i = 1; i < folder.items.length; i++) {
            const ts = Number(folder.items[i].updatedAt) || 0;
            if (ts >= latestTs) {
                latestTs = ts;
                latest = folder.items[i];
            }
        }
        const meta = ctx && ctx.getBookById ? ctx.getBookById(latest.bookId) : null;
        const bookName = latest.bookTitle || (meta ? meta.title : latest.bookId) || '';
        const pageStr = latest.page ? ('s.' + latest.page) : '';
        if (bookName && pageStr) return bookName + ' • ' + pageStr;
        if (bookName) return bookName;
        return pageStr;
    }

    function renderNavFoldersList() {
        if (!ctx || !ctx.els.navFolderList) return;
        const els = ctx.els;
        const state = ctx.state;
        const folders = loadFolders();
        const esc = global.RisaleParser.escapeHtml;

        if (els.btnNavBookmarkCurrent) {
            els.btnNavBookmarkCurrent.classList.toggle('hidden', state.view !== 'reader' || !state.activeBook);
        }

        if (folders.length === 0) {
            els.navFolderList.innerHTML = '<div style="padding:8px 12px;font-size:12.5px;color:var(--text-secondary);">Henüz klasör yok.</div>';
            return;
        }

        const folderSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />' +
            '</svg>';

        els.navFolderList.innerHTML = folders.map(function (f) {
            const count = f.items.length;
            const summary = getFolderLatestSummary(f);
            return '<button class="nav-folder-item" type="button" data-open-folder="' + esc(f.id) + '">' +
                '<span class="nav-folder-left">' +
                '<span class="nav-folder-icon" aria-hidden="true">' + folderSvg + '</span>' +
                '<span class="nav-folder-text">' +
                '<span class="nav-folder-name">' + esc(f.name) + '</span>' +
                (summary ? '<span class="nav-folder-summary">' + esc(summary) + '</span>' : '') +
                '</span>' +
                '</span>' +
                '<span class="nav-folder-badge' + (count > 0 ? ' has-items' : '') + '">' + count + '</span>' +
                '</button>';
        }).join('');
    }

    function openFolderViewModal(folderId) {
        if (!ctx) return;
        const els = ctx.els;
        const state = ctx.state;
        const folders = loadFolders();
        const folder = folders.find(function (f) { return f.id === folderId; });
        if (!folder || !els.folderViewModal) return;

        ctx.closeNavDrawer();
        state.activeFolderId = folder.id;
        state.folderViewOpen = true;
        els.folderViewTitle.textContent = folder.name;
        renderFolderBookmarksList(folder);
        els.folderViewBackdrop.classList.remove('hidden');
        els.folderViewModal.classList.remove('hidden');
    }

    function closeFolderViewModal() {
        if (!ctx) return;
        ctx.state.folderViewOpen = false;
        ctx.state.activeFolderId = null;
        if (ctx.els.folderViewBackdrop) ctx.els.folderViewBackdrop.classList.add('hidden');
        if (ctx.els.folderViewModal) ctx.els.folderViewModal.classList.add('hidden');
    }

    function renderFolderBookmarksList(folder) {
        if (!ctx || !ctx.els.folderBookmarksList) return;
        const esc = global.RisaleParser.escapeHtml;
        if (!folder.items || folder.items.length === 0) {
            ctx.els.folderBookmarksList.innerHTML =
                '<div class="folder-empty-state">Bu klasörde henüz yer işareti yok.<br/>Bir kitap okurken metne uzun basıp <strong>İşaret</strong> ile veya menüden <strong>Bulunduğum Yeri Kaydet</strong> seçeneğiyle ekleyebilirsiniz.</div>';
            return;
        }

        const sorted = folder.items.slice().sort(function (a, b) {
            return (b.updatedAt || 0) - (a.updatedAt || 0);
        });

        ctx.els.folderBookmarksList.innerHTML = sorted.map(function (bm) {
            return '<div class="folder-bm-card">' +
                '<button class="folder-bm-main" type="button" data-jump-bm="' + esc(bm.id) + '">' +
                '<div class="folder-bm-top">' +
                '<span class="folder-bm-book">' + esc(bm.bookTitle || bm.bookId) + '</span>' +
                (bm.page ? '<span class="folder-bm-page">Sayfa ' + esc(bm.page) + '</span>' : '') +
                '</div>' +
                '<div class="folder-bm-chapter">' + esc(bm.chapterTitle || 'Bölüm ' + ((bm.chapterIndex || 0) + 1)) + '</div>' +
                (bm.note ? '<div class="folder-bm-note">' + esc(bm.note) + '</div>' : '') +
                '</button>' +
                '<button class="folder-bm-delete" type="button" data-del-bm="' + esc(bm.id) + '" aria-label="Yer işaretini sil" title="Sil">🗑</button>' +
                '</div>';
        }).join('');
    }

    function openFolderFormModal(mode, editFolderId, returnToBookmarkSave) {
        if (!ctx) return;
        const els = ctx.els;
        const state = ctx.state;
        if (!els.folderFormModal || !els.folderNameInput) return;
        state.folderFormMode = mode === 'rename' ? 'rename' : 'create';
        state.folderFormEditId = editFolderId || null;
        state.folderFormReturnToBm = !!returnToBookmarkSave;
        state.folderFormOpen = true;

        if (state.folderFormMode === 'rename') {
            const existing = loadFolders().find(function (f) { return f.id === editFolderId; });
            els.folderFormTitle.textContent = 'Klasörü Yeniden Adlandır';
            els.folderNameInput.value = existing ? existing.name : '';
        } else {
            els.folderFormTitle.textContent = 'Yeni Klasör';
            els.folderNameInput.value = '';
        }

        els.folderFormBackdrop.classList.remove('hidden');
        els.folderFormModal.classList.remove('hidden');
        setTimeout(function () { els.folderNameInput.focus(); }, 40);
    }

    function closeFolderFormModal() {
        if (!ctx) return;
        const state = ctx.state;
        const els = ctx.els;
        state.folderFormOpen = false;
        state.folderFormEditId = null;
        state.folderFormReturnToBm = false;
        if (els.folderNameInput) els.folderNameInput.blur();
        if (els.folderFormBackdrop) els.folderFormBackdrop.classList.add('hidden');
        if (els.folderFormModal) els.folderFormModal.classList.add('hidden');
    }

    function submitFolderForm() {
        if (!ctx) return;
        const state = ctx.state;
        const els = ctx.els;
        const name = (els.folderNameInput ? els.folderNameInput.value : '').trim();
        if (!name) {
            ctx.showToast('Lütfen bir klasör adı yazın');
            return;
        }
        const folders = loadFolders();

        if (state.folderFormMode === 'rename' && state.folderFormEditId) {
            const target = folders.find(function (f) { return f.id === state.folderFormEditId; });
            if (target) {
                target.name = name;
                saveFolders(folders);
                renderNavFoldersList();
                if (state.folderViewOpen && state.activeFolderId === target.id && els.folderViewTitle) {
                    els.folderViewTitle.textContent = name;
                }
                ctx.showToast('Klasör adı güncellendi');
            }
            closeFolderFormModal();
            return;
        }

        const newFolder = {
            id: 'folder_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            name: name,
            items: []
        };
        folders.push(newFolder);
        saveFolders(folders);
        renderNavFoldersList();

        const shouldSelectInBm = state.folderFormReturnToBm && state.bookmarkSaveOpen;
        closeFolderFormModal();

        if (shouldSelectInBm) {
            state.bmSelectedFolderId = newFolder.id;
            renderBookmarkSavePicker();
        }
        ctx.showToast('"' + name + '" klasörü oluşturuldu');
    }

    function cleanupOrphanBlockBookmark(bookId, blockId, foldersSnapshot) {
        if (!ctx || !bookId || !blockId) return;
        const state = ctx.state;
        const folders = Array.isArray(foldersSnapshot) ? foldersSnapshot : loadFolders();
        const stillReferenced = folders.some(function (f) {
            return Array.isArray(f.items) && f.items.some(function (it) {
                return it.bookId === bookId && it.blockId === blockId;
            });
        });
        if (!stillReferenced) {
            const key = bookId + ':' + blockId;
            if (state.persisted.bookmarks && state.persisted.bookmarks[key]) {
                delete state.persisted.bookmarks[key];
                ctx.savePersistedState();
            }
            if (state.activeBook && state.activeBook.meta.id === bookId) {
                ctx.applyBookmarkIndicators(bookId);
            }
        }
    }

    function deleteActiveFolder() {
        if (!ctx || !ctx.state.activeFolderId) return;
        const folders = loadFolders();
        const target = folders.find(function (f) { return f.id === ctx.state.activeFolderId; });
        if (!target) return;
        const removedItems = Array.isArray(target.items) ? target.items.slice() : [];
        const remaining = folders.filter(function (f) { return f.id !== ctx.state.activeFolderId; });
        saveFolders(remaining);

        for (let i = 0; i < removedItems.length; i++) {
            const it = removedItems[i];
            if (it && it.bookId && it.blockId) {
                cleanupOrphanBlockBookmark(it.bookId, it.blockId, remaining);
            }
        }

        closeFolderViewModal();
        renderNavFoldersList();
        ctx.showToast('"' + target.name + '" klasörü silindi');
    }

    function renderBookmarkSavePicker() {
        if (!ctx) return;
        const els = ctx.els;
        const state = ctx.state;
        if (!els.bmFolderPickerList || !state.bmPendingSnapshot) return;
        const folders = loadFolders();
        const esc = global.RisaleParser.escapeHtml;

        if (folders.length === 0) {
            els.bmFolderPickerList.innerHTML = '<div style="font-size:12.5px;color:#a1a1aa;padding:8px 4px;">Henüz klasör yok. Yukarıdan yeni klasör oluşturun.</div>';
            if (els.bmDuplicateModeRow) els.bmDuplicateModeRow.classList.add('hidden');
            return;
        }

        if (!state.bmSelectedFolderId || !folders.some(function (f) { return f.id === state.bmSelectedFolderId; })) {
            state.bmSelectedFolderId = folders[0].id;
        }

        els.bmFolderPickerList.innerHTML = folders.map(function (f) {
            const isSel = f.id === state.bmSelectedFolderId;
            return '<button class="bm-folder-option' + (isSel ? ' selected' : '') + '" type="button" data-pick-folder="' + esc(f.id) + '">' +
                '<span>📁 ' + esc(f.name) + '</span>' +
                '<span class="bm-folder-option-count">' + f.items.length + ' kayıt</span>' +
                '</button>';
        }).join('');

        const chosen = folders.find(function (f) { return f.id === state.bmSelectedFolderId; });
        const hasSameBook = !!(chosen && chosen.items.some(function (it) {
            return it.bookId === state.bmPendingSnapshot.bookId;
        }));
        if (els.bmDuplicateModeRow) {
            els.bmDuplicateModeRow.classList.toggle('hidden', !hasSameBook);
            els.bmDuplicateModeRow.querySelectorAll('[data-bm-mode]').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.bmMode === state.bmSaveMode);
            });
        }
    }

    function openBookmarkSaveModal(selectionObj) {
        if (!ctx) return;
        const state = ctx.state;
        const els = ctx.els;
        if (!state.activeBook || !els.bookmarkSaveModal) return;

        const bookMeta = state.activeBook.meta;
        const chapter = state.activeBook.chapters[state.activeChapterIndex];
        const page = (selectionObj && selectionObj.page) || ctx.detectCurrentVisiblePage() || '';
        const scrollTop = Math.max(0, Math.round(els.readerScrollContainer ? els.readerScrollContainer.scrollTop : 0));
        const chapterTitle = chapter ? chapter.title : bookMeta.title;
        const visibleAnchor = ctx.detectVisibleAnchorBlock();
        const blockId = (selectionObj && selectionObj.blockId) || visibleAnchor.anchorBlockId || '';
        const anchorRatio = (selectionObj && selectionObj.blockId) ? 0 : visibleAnchor.anchorRatio;

        state.bmPendingSnapshot = {
            bookId: bookMeta.id,
            bookTitle: bookMeta.title,
            chapterIndex: state.activeChapterIndex,
            chapterTitle: chapterTitle,
            page: page,
            scrollTop: scrollTop,
            blockId: blockId,
            anchorBlockId: blockId,
            anchorRatio: anchorRatio
        };
        state.bmSaveMode = 'update';
        state.bookmarkSaveOpen = true;

        els.bmLocationSummary.textContent = bookMeta.title + ' • ' + chapterTitle + (page ? ' • Sayfa ' + page : '');
        if (els.bmNoteInput) {
            const suggested = selectionObj && selectionObj.matchedText
                ? selectionObj.matchedText.slice(0, 60)
                : '';
            els.bmNoteInput.value = suggested;
        }

        renderBookmarkSavePicker();
        els.bookmarkSaveBackdrop.classList.remove('hidden');
        els.bookmarkSaveModal.classList.remove('hidden');
    }

    function closeBookmarkSaveModal() {
        if (!ctx) return;
        ctx.state.bookmarkSaveOpen = false;
        ctx.state.bmPendingSnapshot = null;
        if (ctx.els.bmNoteInput) ctx.els.bmNoteInput.blur();
        if (ctx.els.bookmarkSaveBackdrop) ctx.els.bookmarkSaveBackdrop.classList.add('hidden');
        if (ctx.els.bookmarkSaveModal) ctx.els.bookmarkSaveModal.classList.add('hidden');
    }

    function confirmSaveBookmarkToFolder() {
        if (!ctx) return;
        const state = ctx.state;
        const els = ctx.els;
        const snap = state.bmPendingSnapshot;
        if (!snap) return;

        const folders = loadFolders();
        const folder = folders.find(function (f) { return f.id === state.bmSelectedFolderId; });
        if (!folder) {
            ctx.showToast('Lütfen önce bir klasör seçin veya oluşturun');
            return;
        }

        const note = (els.bmNoteInput ? els.bmNoteInput.value : '').trim();
        const existingIdx = folder.items.findIndex(function (it) { return it.bookId === snap.bookId; });
        let previousBlockId = '';

        if (existingIdx !== -1 && state.bmSaveMode === 'update') {
            previousBlockId = folder.items[existingIdx].blockId || '';
            folder.items[existingIdx] = Object.assign({}, folder.items[existingIdx], {
                chapterIndex: snap.chapterIndex,
                chapterTitle: snap.chapterTitle,
                page: snap.page,
                scrollTop: snap.scrollTop,
                blockId: snap.blockId,
                anchorBlockId: snap.anchorBlockId,
                anchorRatio: snap.anchorRatio,
                note: note,
                updatedAt: Date.now()
            });
            ctx.showToast('"' + folder.name + '" içindeki yer işareti güncellendi');
        } else {
            folder.items.push({
                id: 'bm_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
                bookId: snap.bookId,
                bookTitle: snap.bookTitle,
                chapterIndex: snap.chapterIndex,
                chapterTitle: snap.chapterTitle,
                page: snap.page,
                scrollTop: snap.scrollTop,
                blockId: snap.blockId,
                anchorBlockId: snap.anchorBlockId,
                anchorRatio: snap.anchorRatio,
                note: note,
                updatedAt: Date.now()
            });
            ctx.showToast('"' + folder.name + '" klasörüne kaydedildi');
        }

        saveFolders(folders);

        if (previousBlockId && previousBlockId !== snap.blockId) {
            cleanupOrphanBlockBookmark(snap.bookId, previousBlockId, folders);
        }

        if (snap.blockId) {
            const key = snap.bookId + ':' + snap.blockId;
            state.persisted.bookmarks[key] = {
                bookId: snap.bookId,
                blockId: snap.blockId,
                text: note || snap.chapterTitle,
                page: snap.page,
                createdAt: Date.now()
            };
            ctx.savePersistedState();
            ctx.applyBookmarkIndicators(snap.bookId);
        }

        renderNavFoldersList();
        closeBookmarkSaveModal();
        ctx.closeLugatPopup();
    }

    /* ==================== VERİ YEDEKLEME VE GERİ YÜKLEME (.JSON) ==================== */
    function buildBackupPayload() {
        if (!ctx) return null;
        ctx.flushBookPositionNow();
        const lastPositions = {};
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(ctx.LAST_POS_PREFIX)) {
                    const raw = localStorage.getItem(k);
                    if (raw) {
                        try { lastPositions[k] = JSON.parse(raw); } catch (e) {}
                    }
                }
            }
        } catch (e) {}

        let readerSettings = null;
        try {
            const rsRaw = localStorage.getItem('rn_reader_settings_v3');
            if (rsRaw) readerSettings = JSON.parse(rsRaw);
        } catch (e) {}

        return {
            schemaVersion: 1,
            app: 'tr.com.risaleinurayethadis.app',
            exportedAt: new Date().toISOString(),
            libraryState: ctx.state.persisted,
            folders: loadFolders(),
            readerSettings: readerSettings,
            searchCountSpaces: ctx.loadCountSpacesPref(),
            lastPositions: lastPositions
        };
    }

    function triggerExportBackup() {
        if (!ctx) return;
        const payload = buildBackupPayload();
        const json = JSON.stringify(payload, null, 2);
        const d = new Date();
        const stamp = d.getFullYear() + '-' +
            String(d.getMonth() + 1).padStart(2, '0') + '-' +
            String(d.getDate()).padStart(2, '0');
        const filename = 'risale-yedek-' + stamp + '.json';

        if (global.AndroidBridge && typeof global.AndroidBridge.exportBackupJson === 'function') {
            try {
                global.AndroidBridge.exportBackupJson(filename, json);
                return;
            } catch (e) {
                ctx.showToast('Yedekleme başlatılamadı');
                return;
            }
        }

        try {
            const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            ctx.showToast('Yedek dosyası indirildi');
        } catch (e) {
            ctx.showToast('Yedek oluşturulamadı');
        }
    }

    function triggerImportBackup() {
        if (!ctx) return;
        if (global.AndroidBridge && typeof global.AndroidBridge.requestImportBackupJson === 'function') {
            try {
                global.AndroidBridge.requestImportBackupJson();
                return;
            } catch (e) {
                ctx.showToast('Dosya seçici açılamadı');
                return;
            }
        }
        if (ctx.els.backupFileInput) {
            ctx.els.backupFileInput.click();
        }
    }

    function restoreBackupFromJsonString(jsonStr) {
        if (!ctx) return false;
        let data;
        try {
            data = JSON.parse(jsonStr);
        } catch (e) {
            ctx.showToast('Geçersiz JSON yedek dosyası');
            return false;
        }
        if (!data || typeof data !== 'object' || (!data.libraryState && !data.folders && !data.readerSettings && !data.lastPositions)) {
            ctx.showToast('Bu dosya geçerli bir Risale-i Nur yedeği değil');
            return false;
        }

        try {
            if (data.libraryState && typeof data.libraryState === 'object') {
                localStorage.setItem(ctx.STORAGE_KEY, JSON.stringify(data.libraryState));
            }
            if (Array.isArray(data.folders)) {
                localStorage.setItem(FOLDERS_STORAGE_KEY, JSON.stringify(data.folders));
            }
            if (data.readerSettings && typeof data.readerSettings === 'object') {
                localStorage.setItem('rn_reader_settings_v3', JSON.stringify(data.readerSettings));
            }
            if (typeof data.searchCountSpaces === 'boolean') {
                ctx.saveAndSyncCountSpacesPref(data.searchCountSpaces);
            }
            if (data.lastPositions && typeof data.lastPositions === 'object') {
                Object.keys(data.lastPositions).forEach(function (k) {
                    if (k.startsWith(ctx.LAST_POS_PREFIX) && data.lastPositions[k] && typeof data.lastPositions[k] === 'object') {
                        localStorage.setItem(k, JSON.stringify(data.lastPositions[k]));
                    }
                });
            }
        } catch (e) {
            ctx.showToast('Yedek geri yüklenirken depolama hatası oluştu');
            return false;
        }

        ctx.state.persisted = ctx.loadPersistedState();
        if (global.RisaleSettings && typeof global.RisaleSettings.reloadFromStorage === 'function') {
            global.RisaleSettings.reloadFromStorage();
        }
        ctx.renderLibraryShelves();
        if (ctx.state.notesHlOpen && global.RisaleHighlights) {
            global.RisaleHighlights.renderNotesHighlightsList();
        }
        if (ctx.state.view === 'reader' && ctx.state.activeBook) {
            ctx.renderChapter(ctx.state.activeChapterIndex);
        }

        const nCount = Object.keys(ctx.state.persisted.notes || {}).length;
        const fCount = loadFolders().length;
        ctx.showToast('Yedek geri yüklendi (' + fCount + ' klasör, ' + nCount + ' not)');
        return true;
    }

    function decodeBase64Utf8(b64) {
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        if (typeof TextDecoder !== 'undefined') {
            return new TextDecoder('utf-8').decode(bytes);
        }
        let pct = '';
        for (let i = 0; i < bytes.length; i++) {
            pct += '%' + ('00' + bytes[i].toString(16)).slice(-2);
        }
        return decodeURIComponent(pct);
    }

    function bindEvents() {
        if (!ctx) return;
        const els = ctx.els;
        const state = ctx.state;

        if (els.btnAddFolder) {
            els.btnAddFolder.addEventListener('click', function () {
                openFolderFormModal('create', null, false);
            });
        }
        if (els.navFolderList) {
            els.navFolderList.addEventListener('click', function (ev) {
                const btn = ev.target.closest('[data-open-folder]');
                if (btn) openFolderViewModal(btn.dataset.openFolder);
            });
        }
        if (els.folderViewBackdrop) els.folderViewBackdrop.addEventListener('click', closeFolderViewModal);
        if (els.btnCloseFolderView) els.btnCloseFolderView.addEventListener('click', closeFolderViewModal);
        if (els.btnRenameFolder) {
            els.btnRenameFolder.addEventListener('click', function () {
                if (state.activeFolderId) openFolderFormModal('rename', state.activeFolderId, false);
            });
        }
        if (els.btnDeleteFolder) {
            els.btnDeleteFolder.addEventListener('click', deleteActiveFolder);
        }
        if (els.folderBookmarksList) {
            els.folderBookmarksList.addEventListener('click', function (ev) {
                const delBtn = ev.target.closest('[data-del-bm]');
                if (delBtn && state.activeFolderId) {
                    const bmId = delBtn.dataset.delBm;
                    const folders = loadFolders();
                    const folder = folders.find(function (f) { return f.id === state.activeFolderId; });
                    if (folder) {
                        const removed = folder.items.find(function (it) { return it.id === bmId; });
                        folder.items = folder.items.filter(function (it) { return it.id !== bmId; });
                        saveFolders(folders);
                        if (removed && removed.bookId && removed.blockId) {
                            cleanupOrphanBlockBookmark(removed.bookId, removed.blockId, folders);
                        }
                        renderFolderBookmarksList(folder);
                        renderNavFoldersList();
                        ctx.showToast('Yer işareti silindi');
                    }
                    return;
                }
                const jumpBtn = ev.target.closest('[data-jump-bm]');
                if (jumpBtn && state.activeFolderId) {
                    const bmId = jumpBtn.dataset.jumpBm;
                    const folder = loadFolders().find(function (f) { return f.id === state.activeFolderId; });
                    const bm = folder ? folder.items.find(function (it) { return it.id === bmId; }) : null;
                    if (bm) {
                        closeFolderViewModal();
                        ctx.openBook(bm.bookId, {
                            chapterIndex: bm.chapterIndex,
                            scrollTop: typeof bm.scrollTop === 'number' ? bm.scrollTop : 0,
                            anchorBlockId: bm.anchorBlockId || bm.blockId || '',
                            anchorRatio: typeof bm.anchorRatio === 'number' ? bm.anchorRatio : 0,
                            openFihrist: false
                        });
                    }
                }
            });
        }

        if (els.bookmarkSaveBackdrop) els.bookmarkSaveBackdrop.addEventListener('click', closeBookmarkSaveModal);
        if (els.btnCloseBookmarkSave) els.btnCloseBookmarkSave.addEventListener('click', closeBookmarkSaveModal);
        if (els.btnCancelBookmarkSave) els.btnCancelBookmarkSave.addEventListener('click', closeBookmarkSaveModal);
        if (els.btnConfirmBookmarkSave) els.btnConfirmBookmarkSave.addEventListener('click', confirmSaveBookmarkToFolder);
        if (els.btnBmNewFolderInline) {
            els.btnBmNewFolderInline.addEventListener('click', function () {
                openFolderFormModal('create', null, true);
            });
        }
        if (els.bmFolderPickerList) {
            els.bmFolderPickerList.addEventListener('click', function (ev) {
                const pick = ev.target.closest('[data-pick-folder]');
                if (!pick) return;
                state.bmSelectedFolderId = pick.dataset.pickFolder;
                renderBookmarkSavePicker();
            });
        }
        if (els.bmDuplicateModeRow) {
            els.bmDuplicateModeRow.addEventListener('click', function (ev) {
                const modeBtn = ev.target.closest('[data-bm-mode]');
                if (!modeBtn) return;
                state.bmSaveMode = modeBtn.dataset.bmMode;
                renderBookmarkSavePicker();
            });
        }

        if (els.folderFormBackdrop) els.folderFormBackdrop.addEventListener('click', closeFolderFormModal);
        if (els.btnCloseFolderForm) els.btnCloseFolderForm.addEventListener('click', closeFolderFormModal);
        if (els.btnCancelFolderForm) els.btnCancelFolderForm.addEventListener('click', closeFolderFormModal);
        if (els.btnSaveFolderForm) els.btnSaveFolderForm.addEventListener('click', submitFolderForm);
        if (els.folderNameInput) {
            els.folderNameInput.addEventListener('keydown', function (ev) {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    submitFolderForm();
                }
            });
        }

        // Yedekleme & Geri Yükleme
        if (els.btnExportBackup) {
            els.btnExportBackup.addEventListener('click', function () {
                ctx.closeNavDrawer();
                triggerExportBackup();
            });
        }
        if (els.btnImportBackup) {
            els.btnImportBackup.addEventListener('click', function () {
                ctx.closeNavDrawer();
                triggerImportBackup();
            });
        }
        if (els.backupFileInput) {
            els.backupFileInput.addEventListener('change', function () {
                const file = els.backupFileInput.files && els.backupFileInput.files[0];
                els.backupFileInput.value = '';
                if (!file) return;
                const reader = new FileReader();
                reader.onload = function () {
                    restoreBackupFromJsonString(String(reader.result || ''));
                };
                reader.onerror = function () {
                    ctx.showToast('Yedek dosyası okunamadı');
                };
                reader.readAsText(file, 'UTF-8');
            });
        }
    }

    function init(context) {
        ctx = context;
    }

    global.RisaleFolders = {
        init: init,
        bindEvents: bindEvents,
        loadFolders: loadFolders,
        saveFolders: saveFolders,
        renderNavFoldersList: renderNavFoldersList,
        openFolderViewModal: openFolderViewModal,
        closeFolderViewModal: closeFolderViewModal,
        openFolderFormModal: openFolderFormModal,
        closeFolderFormModal: closeFolderFormModal,
        openBookmarkSaveModal: openBookmarkSaveModal,
        closeBookmarkSaveModal: closeBookmarkSaveModal,
        cleanupOrphanBlockBookmark: cleanupOrphanBlockBookmark,
        buildBackupPayload: buildBackupPayload,
        triggerExportBackup: triggerExportBackup,
        triggerImportBackup: triggerImportBackup,
        restoreBackupFromJsonString: restoreBackupFromJsonString,
        decodeBase64Utf8: decodeBase64Utf8
    };
})(window);

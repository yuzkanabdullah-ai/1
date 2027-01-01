(function (global) {
    'use strict';

    /**
     * Moderasyon Onaylı Soru & Cevap Modülü
     * Koleksiyonlar:
     *  - pending_questions   (status: 'pending')   -> Onay: published_questions + pending_questions'dan sil
     *  - published_questions
     *  - pending_answers     (questionId, status: 'pending') -> Onay: published_answers + pending_answers'dan sil
     *  - published_answers   (questionId)
     */
    const DEFAULT_FIREBASE_CONFIG = {
        apiKey: 'AIzaSyDK7ub_-Pf2NoB5vInR4IRJccd4BSFRcfE',
        authDomain: 'risaleinur-ayethadis.firebaseapp.com',
        projectId: 'risaleinur-ayethadis',
        appId: '1:986084890352:web:86c9d870c02aed8f121435',
        moderatorEmailDomain: ''
    };

    const LOCAL_DB_KEY = 'rn_qa_local_db_v1';
    const USER_NAME_KEY = 'rn_qa_author_name_v1';
    const AUTH_SESSION_KEY = 'rn_qa_auth_session_v1';
    const MOD_SESSION_KEY = 'rn_qa_mod_session_v1';

    const DEFAULT_CATEGORY = 'Genel';

    const QA_CATEGORIES = [
        'Fıkıh',
        'Arapça',
        'Tarih',
        "Tefsir & Kur'an",
        'Hadis',
        'Akaid & Kelam',
        'Risale-i Nur',
        'Tasavvuf & Ahlak',
        'Genel'
    ];

    const LEGACY_TOPIC_TO_CATEGORY = {
        tefsir: "Tefsir & Kur'an",
        hadis: 'Hadis',
        risale: 'Risale-i Nur',
        kavram: 'Genel'
    };

    function normalizeCategory(raw) {
        const val = String(raw || '').trim();
        if (QA_CATEGORIES.indexOf(val) !== -1) return val;
        const mapped = LEGACY_TOPIC_TO_CATEGORY[val.toLowerCase()];
        return mapped || DEFAULT_CATEGORY;
    }

    function resolveQuestionCategory(item) {
        if (!item || typeof item !== 'object') return DEFAULT_CATEGORY;
        if (item.category) return normalizeCategory(item.category);
        if (item.topic) return normalizeCategory(item.topic);
        return DEFAULT_CATEGORY;
    }

    let ctx = null;
    let els = {};

    const qaState = {
        open: false,
        activeCategory: 'all',
        searchQuery: '',
        composeOpen: false,
        modModalOpen: false,
        modPanelOpen: false,
        modSession: null, // { uid, email, idToken, refreshToken, expiresAt, isLocalPreview }
        questions: [],
        answersByQuestion: {},
        pendingQuestions: [],
        pendingAnswers: [],
        openAnswerFormIds: {},
        busy: false,
        initialized: false
    };

    function getFirebaseConfig() {
        const ext = global.FORUM_FIREBASE_CONFIG && typeof global.FORUM_FIREBASE_CONFIG === 'object'
            ? global.FORUM_FIREBASE_CONFIG
            : {};
        return {
            apiKey: String(ext.apiKey || DEFAULT_FIREBASE_CONFIG.apiKey || '').trim(),
            authDomain: String(ext.authDomain || DEFAULT_FIREBASE_CONFIG.authDomain || '').trim(),
            projectId: String(ext.projectId || DEFAULT_FIREBASE_CONFIG.projectId || '').trim(),
            appId: String(ext.appId || DEFAULT_FIREBASE_CONFIG.appId || '').trim(),
            moderatorEmailDomain: String(ext.moderatorEmailDomain || DEFAULT_FIREBASE_CONFIG.moderatorEmailDomain || '').trim()
        };
    }

    function isFirebaseLive() {
        const cfg = getFirebaseConfig();
        return !!(cfg.apiKey && cfg.projectId);
    }

    function esc(str) {
        if (global.RisaleParser && typeof global.RisaleParser.escapeHtml === 'function') {
            return global.RisaleParser.escapeHtml(str);
        }
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function showToast(msg) {
        if (ctx && typeof ctx.showToast === 'function') {
            ctx.showToast(msg);
        }
    }

    function formatDate(ts) {
        const num = Number(ts) || 0;
        if (!num) return '';
        try {
            const d = new Date(num);
            return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }) +
                ' • ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
            return '';
        }
    }

    function loadSavedAuthorName() {
        try {
            return String(localStorage.getItem(USER_NAME_KEY) || '').trim();
        } catch (e) {
            return '';
        }
    }

    function saveAuthorName(name) {
        const clean = String(name || '').trim();
        if (!clean) return;
        try { localStorage.setItem(USER_NAME_KEY, clean); } catch (e) {}
    }

    function cleanAuthorName(rawName) {
        const clean = String(rawName || '').trim().replace(/\s+/g, ' ');
        return clean || 'Misafir';
    }

    function generateId(prefix) {
        return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    }

    const PERMISSION_DENIED_MESSAGE_TR = 'Bu işlem için yetki verilmedi. Oturum veya onay kurallarını kontrol edin.';

    function createUserError(message, code) {
        const err = new Error(message);
        err.isUserFriendly = true;
        if (code) err.code = code;
        return err;
    }

    function isPermissionDeniedError(errOrStatus, code, message) {
        let status = 0;
        let errCode = '';
        let errMsg = '';
        if (errOrStatus && typeof errOrStatus === 'object') {
            if (errOrStatus.isPermissionDenied) return true;
            status = Number(errOrStatus.status) || 0;
            errCode = String(errOrStatus.code || '');
            errMsg = String(errOrStatus.rawMessage || errOrStatus.message || '');
        } else {
            status = Number(errOrStatus) || 0;
            errCode = String(code || '');
            errMsg = String(message || '');
        }
        const combined = (errCode + ' ' + errMsg).toLowerCase();
        return status === 403 ||
            combined.indexOf('permission_denied') !== -1 ||
            combined.indexOf('permission-denied') !== -1 ||
            combined.indexOf('missing or insufficient permission') !== -1;
    }

    function toTurkishErrorMessage(err, fallbackMsg) {
        const fallback = fallbackMsg || 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
        if (!err) return fallback;
        if (err.isUserFriendly && err.message) return err.message;
        if (isPermissionDeniedError(err)) return PERMISSION_DENIED_MESSAGE_TR;

        const status = Number(err.status) || 0;
        const code = String(err.code || '').toLowerCase();
        const raw = String(err.rawMessage || err.message || '').toLowerCase();
        const combined = code + ' ' + raw;

        if (combined.indexOf('failed to fetch') !== -1 ||
            combined.indexOf('network_error') !== -1 ||
            combined.indexOf('networkerror') !== -1 ||
            combined.indexOf('load failed') !== -1 ||
            combined.indexOf('network request failed') !== -1 ||
            combined.indexOf('internet_disconnected') !== -1 ||
            combined.indexOf('name_not_resolved') !== -1) {
            return 'İnternet bağlantısı kurulamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.';
        }
        if (combined.indexOf('admin_restricted_operation') !== -1 ||
            combined.indexOf('operation_not_allowed') !== -1) {
            return 'Anonim oturum sunucu ayarlarında etkin değil. Lütfen oturum kurallarını kontrol edin.';
        }
        if (combined.indexOf('invalid_login_credentials') !== -1 ||
            combined.indexOf('invalid_password') !== -1 ||
            combined.indexOf('email_not_found') !== -1 ||
            combined.indexOf('user_not_found') !== -1 ||
            combined.indexOf('invalid_email') !== -1) {
            return 'Moderatör e-posta adresi veya şifresi hatalı.';
        }
        if (combined.indexOf('user_disabled') !== -1) {
            return 'Bu hesap devre dışı bırakılmış.';
        }
        if (combined.indexOf('too_many_attempts') !== -1 ||
            combined.indexOf('resource_exhausted') !== -1 ||
            status === 429) {
            return 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.';
        }
        if (combined.indexOf('unauthenticated') !== -1 ||
            combined.indexOf('token_expired') !== -1 ||
            combined.indexOf('invalid_id_token') !== -1 ||
            combined.indexOf('invalid_refresh_token') !== -1 ||
            status === 401) {
            return 'Oturum doğrulanamadı veya süresi doldu. Lütfen tekrar deneyin.';
        }
        if (combined.indexOf('api_key_invalid') !== -1 ||
            combined.indexOf('invalid_api_key') !== -1) {
            return 'Sunucu yapılandırması doğrulanamadı. Lütfen daha sonra tekrar deneyin.';
        }
        if (combined.indexOf('not_found') !== -1 || status === 404) {
            return 'İstenen kayıt bulunamadı.';
        }
        if (combined.indexOf('unavailable') !== -1 ||
            combined.indexOf('deadline_exceeded') !== -1 ||
            status >= 500) {
            return 'Sunucuya şu an ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.';
        }
        return fallback;
    }

    function inferCollectionFromPath(path) {
        const clean = String(path || '').split('?')[0].replace(/^\/+/, '');
        const seg = clean.split('/')[0];
        return seg || 'unknown';
    }

    function inferOperationFromMethod(method) {
        const m = String(method || 'GET').toUpperCase();
        if (m === 'GET') return 'read';
        if (m === 'POST') return 'create';
        if (m === 'PATCH' || m === 'PUT') return 'update';
        if (m === 'DELETE') return 'delete';
        return m.toLowerCase();
    }

    let anonSessionPromise = null;

    /* ==================== FIRESTORE REST YARDIMCILARI ==================== */
    function toFsValue(val) {
        if (val === null || val === undefined) return { nullValue: null };
        if (typeof val === 'boolean') return { booleanValue: val };
        if (typeof val === 'number') {
            return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
        }
        if (Array.isArray(val)) {
            return { arrayValue: { values: val.map(toFsValue) } };
        }
        if (typeof val === 'object') {
            const fields = {};
            Object.keys(val).forEach(function (k) { fields[k] = toFsValue(val[k]); });
            return { mapValue: { fields: fields } };
        }
        return { stringValue: String(val) };
    }

    function fromFsValue(v) {
        if (!v || typeof v !== 'object') return null;
        if ('stringValue' in v) return v.stringValue;
        if ('integerValue' in v) return Number(v.integerValue);
        if ('doubleValue' in v) return Number(v.doubleValue);
        if ('booleanValue' in v) return !!v.booleanValue;
        if ('nullValue' in v) return null;
        if ('timestampValue' in v) return Date.parse(v.timestampValue) || 0;
        if ('arrayValue' in v) {
            return Array.isArray(v.arrayValue.values) ? v.arrayValue.values.map(fromFsValue) : [];
        }
        if ('mapValue' in v) {
            const out = {};
            const f = v.mapValue.fields || {};
            Object.keys(f).forEach(function (k) { out[k] = fromFsValue(f[k]); });
            return out;
        }
        return null;
    }

    function fromFsDoc(doc) {
        if (!doc || !doc.name) return null;
        const parts = doc.name.split('/');
        const id = parts[parts.length - 1];
        const out = { id: id };
        const fields = doc.fields || {};
        Object.keys(fields).forEach(function (k) { out[k] = fromFsValue(fields[k]); });
        return out;
    }

    function buildFsFields(obj) {
        const fields = {};
        Object.keys(obj).forEach(function (k) {
            if (obj[k] !== undefined) fields[k] = toFsValue(obj[k]);
        });
        return { fields: fields };
    }

    /* ==================== CANLI FIREBASE REST KATMANI ==================== */
    const FirebaseBackend = {
        baseUrl: function () {
            const cfg = getFirebaseConfig();
            return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(cfg.projectId) + '/databases/(default)/documents';
        },

        refreshToken: async function (refreshToken) {
            const cfg = getFirebaseConfig();
            const fullUrl = 'https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(cfg.apiKey);
            let res;
            try {
                res = await fetch(fullUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(refreshToken)
                });
            } catch (netErr) {
                console.error('[Forum/FirebaseAuth:refreshToken] Network error ' + JSON.stringify({
                    url: fullUrl,
                    code: (netErr && netErr.code) || 'NETWORK_ERROR',
                    message: netErr && netErr.message ? netErr.message : String(netErr)
                }));
                throw netErr;
            }
            const data = await res.json().catch(function () { return {}; });
            if (!res.ok || !data.id_token) {
                const errCode = (data && data.error && (data.error.message || data.error.status || data.error.code)) || ('HTTP_' + res.status);
                console.error('[Forum/FirebaseAuth:refreshToken] Error ' + JSON.stringify({
                    url: fullUrl,
                    status: res.status,
                    code: errCode,
                    response: data
                }));
                const err = new Error('Oturum yenilenemedi. Lütfen tekrar deneyin.');
                err.code = errCode;
                err.status = res.status;
                err.url = fullUrl;
                throw err;
            }
            return {
                uid: data.user_id,
                idToken: data.id_token,
                refreshToken: data.refresh_token || refreshToken,
                expiresAt: Date.now() + Math.max(60, Number(data.expires_in) - 120) * 1000
            };
        },

        ensureAnonSession: async function () {
            let cached = null;
            try {
                const raw = localStorage.getItem(AUTH_SESSION_KEY);
                if (raw) cached = JSON.parse(raw);
            } catch (e) {}

            if (cached && cached.uid && cached.idToken && cached.expiresAt > Date.now()) {
                return cached;
            }
            if (anonSessionPromise) {
                return anonSessionPromise;
            }

            const self = this;
            const cfg = getFirebaseConfig();
            anonSessionPromise = (async function () {
                if (cached && cached.refreshToken) {
                    try {
                        const refreshed = await self.refreshToken(cached.refreshToken);
                        try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(refreshed)); } catch (e) {}
                        return refreshed;
                    } catch (e) {
                        console.error('[Forum/FirebaseAuth:ensureAnonSession] Token refresh failed, falling back to signUp ' + JSON.stringify({
                            url: e && e.url,
                            code: (e && e.code) || 'REFRESH_FAILED',
                            message: e && e.message
                        }));
                    }
                }

                const fullUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + encodeURIComponent(cfg.apiKey);
                let res;
                try {
                    res = await fetch(fullUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ returnSecureToken: true })
                    });
                } catch (netErr) {
                    console.error('[Forum/FirebaseAuth:signUp] Network error ' + JSON.stringify({
                        url: fullUrl,
                        code: (netErr && netErr.code) || 'NETWORK_ERROR',
                        message: netErr && netErr.message ? netErr.message : String(netErr)
                    }));
                    throw netErr;
                }
                const data = await res.json().catch(function () { return {}; });
                if (!res.ok || !data.localId || !data.idToken) {
                    const errCode = (data && data.error && (data.error.message || data.error.status || data.error.code)) || ('HTTP_' + res.status);
                    console.error('[Forum/FirebaseAuth:signUp] Error ' + JSON.stringify({
                        url: fullUrl,
                        status: res.status,
                        code: errCode,
                        response: data
                    }));
                    const err = new Error('Anonim oturum başlatılamadı. Lütfen bağlantınızı ve oturum ayarlarını kontrol edin.');
                    err.code = errCode;
                    err.status = res.status;
                    err.url = fullUrl;
                    throw err;
                }
                const session = {
                    uid: data.localId,
                    idToken: data.idToken,
                    refreshToken: data.refreshToken || '',
                    expiresAt: Date.now() + Math.max(60, Number(data.expiresIn) - 120) * 1000
                };
                try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session)); } catch (e) {}
                return session;
            })();

            try {
                return await anonSessionPromise;
            } finally {
                anonSessionPromise = null;
            }
        },

        ensureModToken: async function () {
            const mod = qaState.modSession;
            if (!mod || !mod.idToken) throw createUserError('Moderatör oturumu bulunamadı.', 'MOD_NO_SESSION');
            if (mod.expiresAt > Date.now()) return mod;
            if (mod.refreshToken) {
                const refreshed = await this.refreshToken(mod.refreshToken);
                qaState.modSession = Object.assign({}, mod, refreshed);
                try { sessionStorage.setItem(MOD_SESSION_KEY, JSON.stringify(qaState.modSession)); } catch (e) {}
                return qaState.modSession;
            }
            throw createUserError('Moderatör oturumu süresi doldu. Lütfen tekrar giriş yapın.', 'MOD_SESSION_EXPIRED');
        },

        fsRequest: async function (path, method, body, token, meta) {
            const fullUrl = this.baseUrl() + path;
            const reqMethod = method || 'GET';
            const collection = (meta && meta.collection) || inferCollectionFromPath(path);
            const operation = (meta && meta.operation) || inferOperationFromMethod(reqMethod);
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['Authorization'] = 'Bearer ' + token;
            let res;
            try {
                res = await fetch(fullUrl, {
                    method: reqMethod,
                    headers: headers,
                    body: body ? JSON.stringify(body) : undefined
                });
            } catch (netErr) {
                console.error('[Forum/Firestore] Network error ' + JSON.stringify({
                    collection: collection,
                    operation: operation,
                    method: reqMethod,
                    url: fullUrl,
                    code: (netErr && netErr.code) || 'NETWORK_ERROR',
                    message: netErr && netErr.message ? netErr.message : String(netErr)
                }));
                throw netErr;
            }
            if (res.status === 404) return null;
            const text = await res.text();
            let json = {};
            try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { raw: text }; }
            if (!res.ok) {
                const errCode = (json && json.error && (json.error.status || json.error.code)) || ('HTTP_' + res.status);
                const msg = (json && json.error && json.error.message) ? json.error.message : ('HTTP ' + res.status);
                const permDenied = isPermissionDeniedError(res.status, errCode, msg);
                if (permDenied) {
                    console.error('[Forum/Firestore:PERMISSION_DENIED] ' + JSON.stringify({
                        collection: collection,
                        operation: operation,
                        method: reqMethod,
                        url: fullUrl,
                        status: res.status,
                        code: errCode,
                        hasAuthToken: !!token,
                        message: msg
                    }));
                } else {
                    console.error('[Forum/Firestore] Request error ' + JSON.stringify({
                        collection: collection,
                        operation: operation,
                        method: reqMethod,
                        url: fullUrl,
                        status: res.status,
                        code: errCode,
                        message: msg,
                        response: json
                    }));
                }
                const err = new Error(permDenied ? PERMISSION_DENIED_MESSAGE_TR : msg);
                err.rawMessage = msg;
                err.code = errCode;
                err.status = res.status;
                err.url = fullUrl;
                err.collection = collection;
                err.operation = operation;
                if (permDenied) {
                    err.isPermissionDenied = true;
                    err.isUserFriendly = true;
                }
                throw err;
            }
            return json;
        },

        listCollection: async function (colName, token) {
            const json = await this.fsRequest('/' + colName + '?pageSize=200', 'GET', null, token, {
                collection: colName,
                operation: 'read'
            });
            if (!json || !Array.isArray(json.documents)) return [];
            return json.documents.map(fromFsDoc).filter(Boolean);
        },

        fetchPublishedFeed: async function () {
            let token = null;
            if (qaState.modSession && qaState.modSession.idToken) {
                const mod = await this.ensureModToken();
                token = mod.idToken;
            } else {
                const sess = await this.ensureAnonSession();
                if (!sess || !sess.idToken) {
                    throw createUserError('Anonim oturum tamamlanamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.', 'AUTH_INCOMPLETE');
                }
                token = sess.idToken;
            }

            const questions = (await this.listCollection('published_questions', token))
                .sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); });
            const answers = (await this.listCollection('published_answers', token))
                .sort(function (a, b) { return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0); });
            return { questions: questions, answers: answers };
        },

        submitPendingQuestion: async function (payload) {
            const sess = await this.ensureAnonSession();
            if (!sess || !sess.idToken) {
                throw createUserError('Anonim oturum tamamlanamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.', 'AUTH_INCOMPLETE');
            }
            const uid = sess.uid || '';
            const token = sess.idToken;

            const id = generateId('pq');
            const rawRumuz = String(payload.authorName || '').trim();
            if (rawRumuz) saveAuthorName(rawRumuz);
            const authorName = cleanAuthorName(rawRumuz);
            const record = {
                authorName: authorName,
                category: normalizeCategory(payload.category),
                body: payload.body || '',
                uid: uid,
                status: 'pending',
                createdAt: Date.now()
            };
            await this.fsRequest('/pending_questions/' + encodeURIComponent(id), 'PATCH', buildFsFields(record), token, {
                collection: 'pending_questions',
                operation: 'create'
            });
            return Object.assign({ id: id }, record);
        },

        submitPendingAnswer: async function (payload) {
            const sess = await this.ensureAnonSession();
            if (!sess || !sess.idToken) {
                throw createUserError('Anonim oturum tamamlanamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.', 'AUTH_INCOMPLETE');
            }
            const uid = sess.uid || '';
            const token = sess.idToken;

            const id = generateId('pa');
            const authorName = cleanAuthorName(payload.authorName);
            saveAuthorName(authorName);
            const record = {
                questionId: payload.questionId || '',
                questionPreview: payload.questionPreview || '',
                authorName: authorName,
                sourceRef: payload.sourceRef || '',
                body: payload.body || '',
                uid: uid,
                status: 'pending',
                createdAt: Date.now()
            };
            await this.fsRequest('/pending_answers/' + encodeURIComponent(id), 'PATCH', buildFsFields(record), token, {
                collection: 'pending_answers',
                operation: 'create'
            });
            return Object.assign({ id: id }, record);
        },

        signInModerator: async function (identifier, password) {
            const cfg = getFirebaseConfig();
            let email = String(identifier || '').trim();
            if (!email || !password) {
                throw createUserError('E-posta ve şifre gereklidir.', 'EMPTY_CREDENTIALS');
            }
            if (email.indexOf('@') === -1 && cfg.moderatorEmailDomain) {
                email = email + '@' + cfg.moderatorEmailDomain;
            }
            const fullUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(cfg.apiKey);
            let res;
            try {
                res = await fetch(fullUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: email, password: password, returnSecureToken: true })
                });
            } catch (netErr) {
                console.error('[Forum/FirebaseAuth:signInWithPassword] Network error ' + JSON.stringify({
                    url: fullUrl,
                    code: (netErr && netErr.code) || 'NETWORK_ERROR',
                    message: netErr && netErr.message ? netErr.message : String(netErr)
                }));
                throw netErr;
            }
            const data = await res.json().catch(function () { return {}; });
            if (!res.ok || !data.localId || !data.idToken) {
                const errCode = (data && data.error && (data.error.message || data.error.status || data.error.code)) || ('HTTP_' + res.status);
                console.error('[Forum/FirebaseAuth:signInWithPassword] Error ' + JSON.stringify({
                    url: fullUrl,
                    status: res.status,
                    code: errCode,
                    response: data
                }));
                const err = new Error('Moderatör girişi doğrulanamadı. Bilgilerinizi kontrol edip tekrar deneyin.');
                err.code = errCode;
                err.status = res.status;
                err.url = fullUrl;
                throw err;
            }
            const session = {
                uid: data.localId,
                email: data.email || email,
                idToken: data.idToken,
                refreshToken: data.refreshToken || '',
                expiresAt: Date.now() + Math.max(60, Number(data.expiresIn) - 120) * 1000,
                isLocalPreview: false
            };
            // Yetkiyi Firestore bekleyen kuyruk okuma izniyle doğrula
            try {
                await this.listCollection('pending_questions', session.idToken);
            } catch (permErr) {
                console.error('[Forum/signInModerator] pending_questions permission check failed ' + JSON.stringify({
                    collection: (permErr && permErr.collection) || 'pending_questions',
                    operation: (permErr && permErr.operation) || 'read',
                    url: permErr && permErr.url,
                    status: permErr && permErr.status,
                    code: (permErr && permErr.code) || 'PERMISSION_ERROR',
                    message: permErr && (permErr.rawMessage || permErr.message)
                }));
                if (isPermissionDeniedError(permErr)) {
                    throw createUserError('Bu hesabın moderatör yetkisi bulunmuyor.', 'MOD_FORBIDDEN');
                }
                throw permErr;
            }
            qaState.modSession = session;
            try { sessionStorage.setItem(MOD_SESSION_KEY, JSON.stringify(session)); } catch (e) {}
            return session;
        },

        fetchPendingQueues: async function () {
            const mod = await this.ensureModToken();
            const pendingQuestions = (await this.listCollection('pending_questions', mod.idToken))
                .filter(function (q) { return q && (!q.status || q.status === 'pending'); })
                .sort(function (a, b) { return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0); });
            const pendingAnswers = (await this.listCollection('pending_answers', mod.idToken))
                .filter(function (a) { return a && (!a.status || a.status === 'pending'); })
                .sort(function (a, b) { return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0); });
            return { pendingQuestions: pendingQuestions, pendingAnswers: pendingAnswers };
        },

        approveQuestion: async function (item) {
            const mod = await this.ensureModToken();
            const now = Date.now();
            const pubId = generateId('q');
            await this.fsRequest('/published_questions/' + encodeURIComponent(pubId), 'PATCH', buildFsFields({
                authorName: item.authorName || 'Misafir',
                category: resolveQuestionCategory(item),
                sourceRef: item.sourceRef || '',
                body: item.body || '',
                uid: item.uid || '',
                status: 'published',
                createdAt: Number(item.createdAt) || now,
                approvedAt: now,
                approvedBy: mod.uid
            }), mod.idToken, {
                collection: 'published_questions',
                operation: 'create'
            });
            await this.fsRequest('/pending_questions/' + encodeURIComponent(item.id), 'DELETE', null, mod.idToken, {
                collection: 'pending_questions',
                operation: 'delete'
            });
        },

        rejectQuestion: async function (pendingId) {
            const mod = await this.ensureModToken();
            await this.fsRequest('/pending_questions/' + encodeURIComponent(pendingId), 'DELETE', null, mod.idToken, {
                collection: 'pending_questions',
                operation: 'delete'
            });
        },

        approveAnswer: async function (item) {
            const mod = await this.ensureModToken();
            const now = Date.now();
            const pubId = generateId('a');
            await this.fsRequest('/published_answers/' + encodeURIComponent(pubId), 'PATCH', buildFsFields({
                questionId: item.questionId || '',
                authorName: item.authorName || 'Misafir Okuyucu',
                sourceRef: item.sourceRef || '',
                body: item.body || '',
                uid: item.uid || '',
                status: 'published',
                createdAt: Number(item.createdAt) || now,
                approvedAt: now,
                approvedBy: mod.uid
            }), mod.idToken, {
                collection: 'published_answers',
                operation: 'create'
            });
            await this.fsRequest('/pending_answers/' + encodeURIComponent(item.id), 'DELETE', null, mod.idToken, {
                collection: 'pending_answers',
                operation: 'delete'
            });
        },

        rejectAnswer: async function (pendingId) {
            const mod = await this.ensureModToken();
            await this.fsRequest('/pending_answers/' + encodeURIComponent(pendingId), 'DELETE', null, mod.idToken, {
                collection: 'pending_answers',
                operation: 'delete'
            });
        }
    };

    /* ==================== YEREL YEDEK KATMANI (Config Boşsa) ==================== */
    function loadLocalDb() {
        const empty = {
            pending_questions: [],
            published_questions: [],
            pending_answers: [],
            published_answers: []
        };
        try {
            const raw = localStorage.getItem(LOCAL_DB_KEY);
            if (!raw) return empty;
            const parsed = JSON.parse(raw);
            return {
                pending_questions: Array.isArray(parsed && parsed.pending_questions) ? parsed.pending_questions : [],
                published_questions: Array.isArray(parsed && parsed.published_questions) ? parsed.published_questions : [],
                pending_answers: Array.isArray(parsed && parsed.pending_answers) ? parsed.pending_answers : [],
                published_answers: Array.isArray(parsed && parsed.published_answers) ? parsed.published_answers : []
            };
        } catch (e) {
            return empty;
        }
    }

    function saveLocalDb(db) {
        try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db)); } catch (e) {}
    }

    const LocalBackend = {
        fetchPublishedFeed: async function () {
            const db = loadLocalDb();
            return {
                questions: db.published_questions.slice().sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); }),
                answers: db.published_answers.slice().sort(function (a, b) { return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0); })
            };
        },
        submitPendingQuestion: async function (payload) {
            const db = loadLocalDb();
            const rawRumuz = String(payload.authorName || '').trim();
            if (rawRumuz) saveAuthorName(rawRumuz);
            const authorName = cleanAuthorName(rawRumuz);
            const item = {
                id: generateId('pq'),
                authorName: authorName,
                category: normalizeCategory(payload.category),
                body: payload.body || '',
                status: 'pending',
                createdAt: Date.now()
            };
            db.pending_questions.push(item);
            saveLocalDb(db);
            return item;
        },
        submitPendingAnswer: async function (payload) {
            const db = loadLocalDb();
            const authorName = cleanAuthorName(payload.authorName);
            saveAuthorName(authorName);
            const item = {
                id: generateId('pa'),
                questionId: payload.questionId || '',
                questionPreview: payload.questionPreview || '',
                authorName: authorName,
                sourceRef: payload.sourceRef || '',
                body: payload.body || '',
                status: 'pending',
                createdAt: Date.now()
            };
            db.pending_answers.push(item);
            saveLocalDb(db);
            return item;
        },
        signInModerator: async function (identifier, password) {
            if (!String(identifier || '').trim() || !String(password || '').trim()) {
                throw createUserError('E-posta ve şifre gereklidir.', 'EMPTY_CREDENTIALS');
            }
            const session = {
                uid: 'local_mod',
                email: String(identifier).trim(),
                idToken: 'local_preview',
                refreshToken: '',
                expiresAt: Date.now() + 86400000,
                isLocalPreview: true
            };
            qaState.modSession = session;
            try { sessionStorage.setItem(MOD_SESSION_KEY, JSON.stringify(session)); } catch (e) {}
            return session;
        },
        fetchPendingQueues: async function () {
            const db = loadLocalDb();
            return {
                pendingQuestions: db.pending_questions.slice(),
                pendingAnswers: db.pending_answers.slice()
            };
        },
        approveQuestion: async function (item) {
            const db = loadLocalDb();
            const now = Date.now();
            db.published_questions.push({
                id: generateId('q'),
                authorName: item.authorName || 'Misafir',
                category: resolveQuestionCategory(item),
                sourceRef: item.sourceRef || '',
                body: item.body || '',
                status: 'published',
                createdAt: Number(item.createdAt) || now,
                approvedAt: now,
                approvedBy: 'local_mod'
            });
            db.pending_questions = db.pending_questions.filter(function (q) { return q.id !== item.id; });
            saveLocalDb(db);
        },
        rejectQuestion: async function (pendingId) {
            const db = loadLocalDb();
            db.pending_questions = db.pending_questions.filter(function (q) { return q.id !== pendingId; });
            saveLocalDb(db);
        },
        approveAnswer: async function (item) {
            const db = loadLocalDb();
            const now = Date.now();
            db.published_answers.push({
                id: generateId('a'),
                questionId: item.questionId || '',
                authorName: item.authorName || 'Misafir Okuyucu',
                sourceRef: item.sourceRef || '',
                body: item.body || '',
                status: 'published',
                createdAt: Number(item.createdAt) || now,
                approvedAt: now,
                approvedBy: 'local_mod'
            });
            db.pending_answers = db.pending_answers.filter(function (a) { return a.id !== item.id; });
            saveLocalDb(db);
        },
        rejectAnswer: async function (pendingId) {
            const db = loadLocalDb();
            db.pending_answers = db.pending_answers.filter(function (a) { return a.id !== pendingId; });
            saveLocalDb(db);
        }
    };

    function getBackend() {
        return isFirebaseLive() ? FirebaseBackend : LocalBackend;
    }

    /* ==================== ARAYÜZ & ÇİZİM ==================== */
    function cacheDom() {
        const ids = [
            'forumOverlay', 'btnCloseForum', 'btnForumModEntry', 'forumModBadge',
            'forumSearchInput', 'forumFilterRow', 'forumStatusBanner', 'forumModBar', 'btnForumToggleModPanel',
            'btnForumModLogout', 'forumComposePanel', 'forumUsernameInput',
            'forumCategorySelect', 'forumQuestionInput', 'btnForumSubmitQuestion',
            'forumModPanel', 'forumPendingQuestionsList', 'forumPendingAnswersList',
            'forumPublishedHeading', 'forumPostsList',
            'forumModBackdrop', 'forumModModal', 'btnCloseForumModModal', 'forumModHint',
            'forumModIdentifierInput', 'forumModPasswordInput', 'btnCancelForumMod', 'btnConfirmForumMod'
        ];
        els = {};
        for (let i = 0; i < ids.length; i++) {
            els[ids[i]] = document.getElementById(ids[i]);
        }
    }

    function restoreModSessionFromStorage() {
        try {
            const raw = sessionStorage.getItem(MOD_SESSION_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.uid) return;
            if (isFirebaseLive() && parsed.isLocalPreview) return;
            if (!isFirebaseLive() && !parsed.isLocalPreview) return;
            qaState.modSession = parsed;
        } catch (e) {}
    }

    function renderFilterRow() {
        if (!els.forumFilterRow) return;
        const items = [{ value: 'all', label: 'Tümü' }].concat(QA_CATEGORIES.map(function (cat) {
            return { value: cat, label: cat };
        }));
        els.forumFilterRow.innerHTML = items.map(function (item) {
            const isActive = qaState.activeCategory === item.value;
            const activeCls = isActive ? ' active' : '';
            return '<button class="forum-filter-pill' + activeCls + '" type="button" data-forum-category="' + esc(item.value) + '" aria-pressed="' + (isActive ? 'true' : 'false') + '">' + esc(item.label) + '</button>';
        }).join('');
    }

    function syncHeaderAndModUi() {
        const isMod = !!qaState.modSession;
        const totalPending = qaState.pendingQuestions.length + qaState.pendingAnswers.length;

        if (els.btnForumModEntry) {
            els.btnForumModEntry.classList.toggle('is-mod-active', isMod);
            els.btnForumModEntry.setAttribute('title', isMod ? 'Moderatör Paneli' : 'Moderatör Girişi');
        }
        if (els.forumModBadge) {
            els.forumModBadge.textContent = String(totalPending);
            els.forumModBadge.classList.toggle('hidden', !isMod || totalPending <= 0);
        }
        if (els.forumModBar) {
            els.forumModBar.classList.toggle('hidden', !isMod);
        }
        if (els.btnForumToggleModPanel) {
            els.btnForumToggleModPanel.textContent = qaState.modPanelOpen
                ? 'Yayınlanan Sorulara Dön'
                : ('Bekleyenler (' + totalPending + ')');
        }
        const showMod = !!(isMod && qaState.modPanelOpen);
        if (els.forumModPanel) {
            els.forumModPanel.classList.toggle('hidden', !showMod);
        }
        if (els.forumComposePanel) {
            els.forumComposePanel.classList.toggle('hidden', showMod);
        }
        if (els.forumPublishedHeading) {
            els.forumPublishedHeading.classList.toggle('hidden', showMod);
        }
        if (els.forumPostsList) {
            els.forumPostsList.classList.toggle('hidden', showMod);
        }
        if (els.forumStatusBanner) {
            els.forumStatusBanner.classList.toggle('hidden', isFirebaseLive());
            if (!isFirebaseLive()) {
                els.forumStatusBanner.textContent = 'Yerel önizleme modu aktif.';
            }
        }
    }

    function renderPublishedQuestions() {
        if (!els.forumPostsList) return;
        const q = String(qaState.searchQuery || '').trim().toLocaleLowerCase('tr-TR');
        const activeCat = qaState.activeCategory;
        const savedName = loadSavedAuthorName();

        const filtered = qaState.questions.filter(function (item) {
            const cat = resolveQuestionCategory(item);
            if (activeCat !== 'all' && cat !== activeCat) return false;
            if (!q) return true;
            const answers = qaState.answersByQuestion[item.id] || [];
            const hay = [
                item.authorName || '',
                cat,
                item.sourceRef || '',
                item.body || ''
            ].concat(answers.map(function (a) {
                return (a.authorName || '') + ' ' + (a.sourceRef || '') + ' ' + (a.body || '');
            })).join(' ').toLocaleLowerCase('tr-TR');
            return hay.indexOf(q) !== -1;
        });

        if (filtered.length === 0) {
            els.forumPostsList.innerHTML =
                '<div class="forum-empty-card">' +
                '<div class="forum-empty-title">Henüz onaylanmış soru bulunmuyor</div>' +
                '<div class="forum-empty-sub">Yukarıdaki formdan yeni sorunuzu moderatör onayına gönderebilirsiniz.</div>' +
                '</div>';
            return;
        }

        let html = '';
        for (let i = 0; i < filtered.length; i++) {
            const p = filtered[i];
            const answers = qaState.answersByQuestion[p.id] || [];
            const topicBadgeHtml = '<span class="forum-topic-badge">' + esc(resolveQuestionCategory(p)) + '</span>';
            const isFormOpen = !!qaState.openAnswerFormIds[p.id];

            let answersHtml = '<div class="forum-answers-section">' +
                '<div class="forum-answers-heading">Onaylı Cevaplar (' + answers.length + ')</div>';
            if (answers.length > 0) {
                answersHtml += '<div class="forum-comments-chain">';
                for (let aIdx = 0; aIdx < answers.length; aIdx++) {
                    const a = answers[aIdx];
                    const aSrc = a.sourceRef
                        ? '<div class="forum-source-chip forum-source-chip-sm">Kaynak: ' + esc(a.sourceRef) + '</div>'
                        : '';
                    answersHtml +=
                        '<div class="forum-comment-item">' +
                        '<div class="forum-comment-head">' +
                        '<span class="forum-author-name">' + esc(a.authorName || 'Misafir') + '</span>' +
                        '<span class="forum-date-text">' + esc(formatDate(a.createdAt)) + '</span>' +
                        '</div>' +
                        aSrc +
                        '<div class="forum-comment-body">' + esc(a.body || '') + '</div>' +
                        '</div>';
                }
                answersHtml += '</div>';
            } else {
                answersHtml += '<div class="forum-answers-empty">Henüz onaylı cevap bulunmuyor.</div>';
            }
            answersHtml += '</div>';

            const answerFormHtml = isFormOpen
                ? '<form class="forum-reply-form" data-qa-answer-form="' + esc(p.id) + '">' +
                  '<div class="forum-reply-grid">' +
                  '<input class="forum-input" type="text" name="authorName" maxlength="32" placeholder="Rumuz (boşsa Misafir)" value="' + esc(savedName) + '" />' +
                  '<input class="forum-input" type="text" name="sourceRef" maxlength="120" placeholder="Kaynak / atıf (opsiyonel)" />' +
                  '</div>' +
                  '<textarea class="forum-textarea forum-textarea-sm" name="body" rows="3" maxlength="2000" placeholder="Yanıtınızı yazın..." required></textarea>' +
                  '<div class="forum-reply-actions">' +
                  '<button class="forum-btn-ghost" type="button" data-qa-toggle-answer="' + esc(p.id) + '">Vazgeç</button>' +
                  '<button class="forum-btn-primary" type="submit">Onaya Gönder</button>' +
                  '</div>' +
                  '</form>'
                : '';

            html +=
                '<article class="nh-card forum-post-card">' +
                '<div class="nh-card-accent"></div>' +
                '<div class="forum-post-inner">' +
                '<div class="forum-post-meta">' +
                topicBadgeHtml +
                '<span class="forum-author-name">' + esc(p.authorName || 'Misafir') + '</span>' +
                '<span class="forum-date-text">' + esc(formatDate(p.createdAt)) + '</span>' +
                '</div>' +
                (p.sourceRef ? '<div class="forum-source-chip">Kaynak: ' + esc(p.sourceRef) + '</div>' : '') +
                '<div class="forum-post-body">' + esc(p.body || '') + '</div>' +
                answersHtml +
                '<div class="forum-post-footer">' +
                '<span class="forum-reply-count"></span>' +
                '<button class="forum-reply-trigger" type="button" data-qa-toggle-answer="' + esc(p.id) + '">' + (isFormOpen ? 'Formu Gizle' : 'Yanıt ver') + '</button>' +
                '</div>' +
                answerFormHtml +
                '</div>' +
                '</article>';
        }
        els.forumPostsList.innerHTML = html;
    }

    function renderModerationPanel() {
        if (els.forumPendingQuestionsList) {
            const pqs = qaState.pendingQuestions || [];
            if (pqs.length === 0) {
                els.forumPendingQuestionsList.innerHTML = '<div class="forum-empty-card"><div class="forum-empty-title">Onay bekleyen soru yok</div></div>';
            } else {
                let qHtml = '';
                for (let i = 0; i < pqs.length; i++) {
                    const it = pqs[i];
                    qHtml +=
                        '<div class="nh-card forum-pending-card">' +
                        '<div class="nh-card-accent"></div>' +
                        '<div class="forum-post-inner">' +
                        '<div class="forum-post-meta">' +
                        '<span class="forum-topic-badge">' + esc(resolveQuestionCategory(it)) + '</span>' +
                        '<span class="forum-author-name">' + esc(it.authorName || 'Okuyucu') + '</span>' +
                        '<span class="forum-date-text">' + esc(formatDate(it.createdAt)) + '</span>' +
                        '</div>' +
                        (it.sourceRef ? '<div class="forum-source-chip forum-source-chip-sm">Kaynak: ' + esc(it.sourceRef) + '</div>' : '') +
                        '<div class="forum-post-body">' + esc(it.body || '') + '</div>' +
                        '<div class="forum-mod-item-actions">' +
                        '<button class="forum-btn-approve" type="button" data-mod-approve-q="' + esc(it.id) + '">Onayla ve Yayınla</button>' +
                        '<button class="forum-btn-reject" type="button" data-mod-reject-q="' + esc(it.id) + '">Reddet</button>' +
                        '</div>' +
                        '</div>' +
                        '</div>';
                }
                els.forumPendingQuestionsList.innerHTML = qHtml;
            }
        }

        if (els.forumPendingAnswersList) {
            const pas = qaState.pendingAnswers || [];
            if (pas.length === 0) {
                els.forumPendingAnswersList.innerHTML = '<div class="forum-empty-card"><div class="forum-empty-title">Onay bekleyen cevap yok</div></div>';
            } else {
                let aHtml = '';
                for (let i = 0; i < pas.length; i++) {
                    const it = pas[i];
                    const qRef = it.questionPreview
                        ? '<div class="forum-source-chip forum-source-chip-sm">Soru: ' + esc(it.questionPreview) + '</div>'
                        : '';
                    aHtml +=
                        '<div class="nh-card forum-pending-card">' +
                        '<div class="nh-card-accent"></div>' +
                        '<div class="forum-post-inner">' +
                        '<div class="forum-post-meta">' +
                        '<span class="forum-topic-badge">Bekleyen Cevap</span>' +
                        '<span class="forum-author-name">' + esc(it.authorName || 'Okuyucu') + '</span>' +
                        '<span class="forum-date-text">' + esc(formatDate(it.createdAt)) + '</span>' +
                        '</div>' +
                        qRef +
                        (it.sourceRef ? '<div class="forum-source-chip forum-source-chip-sm">Kaynak: ' + esc(it.sourceRef) + '</div>' : '') +
                        '<div class="forum-post-body">' + esc(it.body || '') + '</div>' +
                        '<div class="forum-mod-item-actions">' +
                        '<button class="forum-btn-approve" type="button" data-mod-approve-a="' + esc(it.id) + '">Onayla ve Yayınla</button>' +
                        '<button class="forum-btn-reject" type="button" data-mod-reject-a="' + esc(it.id) + '">Reddet</button>' +
                        '</div>' +
                        '</div>' +
                        '</div>';
                }
                els.forumPendingAnswersList.innerHTML = aHtml;
            }
        }
    }

    async function refreshData() {
        const backend = getBackend();
        try {
            const feed = await backend.fetchPublishedFeed();
            qaState.questions = feed.questions || [];
            const byQ = {};
            (feed.answers || []).forEach(function (a) {
                if (!a || !a.questionId) return;
                if (!byQ[a.questionId]) byQ[a.questionId] = [];
                byQ[a.questionId].push(a);
            });
            qaState.answersByQuestion = byQ;

            if (qaState.modSession) {
                try {
                    const queues = await backend.fetchPendingQueues();
                    qaState.pendingQuestions = queues.pendingQuestions || [];
                    qaState.pendingAnswers = queues.pendingAnswers || [];
                } catch (modErr) {
                    console.error('[Forum/refreshData] Pending queues error ' + JSON.stringify({
                        collection: modErr && modErr.collection,
                        operation: modErr && modErr.operation,
                        url: modErr && modErr.url,
                        code: (modErr && modErr.code) || 'QUEUE_ERROR',
                        message: modErr && (modErr.rawMessage || modErr.message)
                    }));
                    qaState.pendingQuestions = [];
                    qaState.pendingAnswers = [];
                }
            }
            syncHeaderAndModUi();
            renderPublishedQuestions();
            if (qaState.modSession) renderModerationPanel();
        } catch (err) {
            console.error('[Forum/refreshData] Feed error ' + JSON.stringify({
                collection: err && err.collection,
                operation: err && err.operation,
                url: err && err.url,
                code: (err && err.code) || 'FEED_ERROR',
                message: err && (err.rawMessage || err.message)
            }));
            showToast(toTurkishErrorMessage(err, 'Soru ve cevaplar yüklenemedi. Lütfen bağlantınızı kontrol edip tekrar deneyin.'));
        }
    }

    /* ==================== KULLANICI & MODERATÖR AKSİYONLARI ==================== */
    function toggleComposePanel() {
        qaState.modPanelOpen = false;
        qaState.composeOpen = !qaState.composeOpen;
        if (qaState.composeOpen && els.forumUsernameInput && !els.forumUsernameInput.value) {
            const saved = loadSavedAuthorName();
            if (saved) els.forumUsernameInput.value = saved;
        }
        syncHeaderAndModUi();
    }

    async function handleSubmitQuestion(ev) {
        if (ev) ev.preventDefault();
        if (qaState.busy) return;
        const authorName = els.forumUsernameInput ? els.forumUsernameInput.value : '';
        const category = normalizeCategory(els.forumCategorySelect ? els.forumCategorySelect.value : DEFAULT_CATEGORY);
        const body = els.forumQuestionInput ? els.forumQuestionInput.value.trim() : '';
        if (!body) {
            showToast('Lütfen soru metnini yazın.');
            return;
        }

        qaState.busy = true;
        if (els.btnForumSubmitQuestion) els.btnForumSubmitQuestion.disabled = true;
        try {
            await getBackend().submitPendingQuestion({
                authorName: authorName,
                category: category,
                body: body
            });
            if (els.forumQuestionInput) els.forumQuestionInput.value = '';
            if (els.forumCategorySelect) els.forumCategorySelect.value = DEFAULT_CATEGORY;
            showToast('Sorunuz moderatör onayına gönderildi.');
            await refreshData();
        } catch (err) {
            console.error('[Forum/handleSubmitQuestion] Error ' + JSON.stringify({
                collection: (err && err.collection) || 'pending_questions',
                operation: (err && err.operation) || 'create',
                url: err && err.url,
                code: (err && err.code) || 'SUBMIT_QUESTION_ERROR',
                message: err && (err.rawMessage || err.message)
            }));
            showToast(toTurkishErrorMessage(err, 'Soru gönderilemedi. Lütfen tekrar deneyin.'));
        } finally {
            qaState.busy = false;
            if (els.btnForumSubmitQuestion) els.btnForumSubmitQuestion.disabled = false;
        }
    }

    async function handleSubmitAnswer(formEl) {
        if (!formEl || qaState.busy) return;
        const questionId = formEl.dataset.qaAnswerForm || '';
        const question = qaState.questions.find(function (q) { return q.id === questionId; });
        const authorInput = formEl.querySelector('[name="authorName"]');
        const sourceInput = formEl.querySelector('[name="sourceRef"]');
        const bodyInput = formEl.querySelector('[name="body"]');
        const authorName = authorInput ? authorInput.value : '';
        const sourceRef = sourceInput ? sourceInput.value.trim() : '';
        const body = bodyInput ? bodyInput.value.trim() : '';
        if (body.length < 4) {
            showToast('Lütfen cevabınızı yazın.');
            return;
        }

        qaState.busy = true;
        const submitBtn = formEl.querySelector('[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            await getBackend().submitPendingAnswer({
                questionId: questionId,
                questionPreview: question ? String(question.body || '').slice(0, 80) : '',
                authorName: authorName,
                sourceRef: sourceRef,
                body: body
            });
            delete qaState.openAnswerFormIds[questionId];
            showToast('Cevabınız moderatör onayına gönderildi.');
            await refreshData();
        } catch (err) {
            console.error('[Forum/handleSubmitAnswer] Error ' + JSON.stringify({
                collection: (err && err.collection) || 'pending_answers',
                operation: (err && err.operation) || 'create',
                url: err && err.url,
                code: (err && err.code) || 'SUBMIT_ANSWER_ERROR',
                message: err && (err.rawMessage || err.message)
            }));
            showToast(toTurkishErrorMessage(err, 'Cevap gönderilemedi. Lütfen tekrar deneyin.'));
        } finally {
            qaState.busy = false;
            if (submitBtn) submitBtn.disabled = false;
        }
    }

    function openModLoginModal() {
        if (qaState.modSession) {
            qaState.modPanelOpen = !qaState.modPanelOpen;
            syncHeaderAndModUi();
            if (qaState.modPanelOpen) refreshData();
            return;
        }
        qaState.modModalOpen = true;
        if (els.forumModHint) {
            els.forumModHint.textContent = 'Yetkili moderatör e-posta ve şifrenizle giriş yapın.';
        }
        if (els.forumModBackdrop) els.forumModBackdrop.classList.remove('hidden');
        if (els.forumModModal) els.forumModModal.classList.remove('hidden');
    }

    function closeModLoginModal() {
        qaState.modModalOpen = false;
        if (els.forumModBackdrop) els.forumModBackdrop.classList.add('hidden');
        if (els.forumModModal) els.forumModModal.classList.add('hidden');
        if (els.forumModPasswordInput) els.forumModPasswordInput.value = '';
    }

    async function handleModLoginConfirm() {
        if (qaState.busy) return;
        const identifier = els.forumModIdentifierInput ? els.forumModIdentifierInput.value : '';
        const password = els.forumModPasswordInput ? els.forumModPasswordInput.value : '';
        qaState.busy = true;
        if (els.btnConfirmForumMod) els.btnConfirmForumMod.disabled = true;
        try {
            await getBackend().signInModerator(identifier, password);
            closeModLoginModal();
            qaState.modPanelOpen = true;
            showToast('Moderatör girişi yapıldı.');
            await refreshData();
        } catch (err) {
            console.error('[Forum/handleModLoginConfirm] Error ' + JSON.stringify({
                collection: err && err.collection,
                operation: err && err.operation,
                url: err && err.url,
                code: (err && err.code) || 'MOD_LOGIN_ERROR',
                message: err && (err.rawMessage || err.message)
            }));
            showToast(toTurkishErrorMessage(err, 'Moderatör girişi başarısız. Bilgilerinizi kontrol edip tekrar deneyin.'));
        } finally {
            qaState.busy = false;
            if (els.btnConfirmForumMod) els.btnConfirmForumMod.disabled = false;
        }
    }

    function handleModLogout() {
        qaState.modSession = null;
        qaState.modPanelOpen = false;
        qaState.pendingQuestions = [];
        qaState.pendingAnswers = [];
        try { sessionStorage.removeItem(MOD_SESSION_KEY); } catch (e) {}
        syncHeaderAndModUi();
        renderPublishedQuestions();
        showToast('Moderatör oturumu kapatıldı.');
    }

    async function handleModAction(action, id) {
        if (!qaState.modSession || qaState.busy) return;
        qaState.busy = true;
        try {
            const backend = getBackend();
            if (action === 'approve-q') {
                const item = qaState.pendingQuestions.find(function (q) { return q.id === id; });
                if (item) {
                    await backend.approveQuestion(item);
                    showToast('Soru onaylandı ve yayınlandı.');
                }
            } else if (action === 'reject-q') {
                await backend.rejectQuestion(id);
                showToast('Soru reddedildi ve silindi.');
            } else if (action === 'approve-a') {
                const item = qaState.pendingAnswers.find(function (a) { return a.id === id; });
                if (item) {
                    await backend.approveAnswer(item);
                    showToast('Cevap onaylandı ve yayınlandı.');
                }
            } else if (action === 'reject-a') {
                await backend.rejectAnswer(id);
                showToast('Cevap reddedildi ve silindi.');
            }
            await refreshData();
        } catch (err) {
            console.error('[Forum/handleModAction] Error ' + JSON.stringify({
                action: action,
                collection: err && err.collection,
                operation: err && err.operation,
                url: err && err.url,
                code: (err && err.code) || 'MOD_ACTION_ERROR',
                message: err && (err.rawMessage || err.message)
            }));
            showToast(toTurkishErrorMessage(err, 'Moderasyon işlemi tamamlanamadı. Lütfen tekrar deneyin.'));
        } finally {
            qaState.busy = false;
        }
    }

    /* ==================== AÇMA / KAPAMA / OLAY BAĞLAMA ==================== */
    function open() {
        if (!qaState.initialized) bindEvents();
        restoreModSessionFromStorage();
        qaState.open = true;
        if (ctx && ctx.state) ctx.state.forumOpen = true;
        if (ctx && typeof ctx.syncHomeZoomAvailability === 'function') {
            ctx.syncHomeZoomAvailability();
        }
        if (els.forumUsernameInput && !els.forumUsernameInput.value) {
            const saved = loadSavedAuthorName();
            if (saved) els.forumUsernameInput.value = saved;
        }
        renderFilterRow();
        syncHeaderAndModUi();
        if (els.forumOverlay) els.forumOverlay.classList.remove('hidden');
        refreshData();
    }

    function close() {
        closeModLoginModal();
        qaState.open = false;
        if (ctx && ctx.state) ctx.state.forumOpen = false;
        if (els.forumOverlay) els.forumOverlay.classList.add('hidden');
        if (ctx && typeof ctx.syncHomeZoomAvailability === 'function') {
            ctx.syncHomeZoomAvailability();
        }
    }

    function handleBack() {
        if (qaState.modModalOpen) {
            closeModLoginModal();
            return true;
        }
        if (qaState.modPanelOpen) {
            qaState.modPanelOpen = false;
            syncHeaderAndModUi();
            return true;
        }
        if (qaState.open) {
            close();
            return true;
        }
        return false;
    }

    function bindEvents() {
        if (qaState.initialized) return;
        qaState.initialized = true;
        cacheDom();

        if (els.btnCloseForum) els.btnCloseForum.addEventListener('click', close);
        if (els.forumComposePanel) {
            els.forumComposePanel.addEventListener('submit', handleSubmitQuestion);
        }
        if (els.btnForumModEntry) els.btnForumModEntry.addEventListener('click', openModLoginModal);
        if (els.btnForumToggleModPanel) {
            els.btnForumToggleModPanel.addEventListener('click', function () {
                qaState.modPanelOpen = !qaState.modPanelOpen;
                syncHeaderAndModUi();
                if (qaState.modPanelOpen) refreshData();
            });
        }
        if (els.btnForumModLogout) els.btnForumModLogout.addEventListener('click', handleModLogout);
        if (els.btnCloseForumModModal) els.btnCloseForumModModal.addEventListener('click', closeModLoginModal);
        if (els.btnCancelForumMod) els.btnCancelForumMod.addEventListener('click', closeModLoginModal);
        if (els.forumModBackdrop) els.forumModBackdrop.addEventListener('click', closeModLoginModal);
        if (els.btnConfirmForumMod) els.btnConfirmForumMod.addEventListener('click', handleModLoginConfirm);

        if (els.forumSearchInput) {
            els.forumSearchInput.addEventListener('input', function () {
                qaState.searchQuery = els.forumSearchInput.value || '';
                renderPublishedQuestions();
            });
        }

        if (els.forumFilterRow) {
            els.forumFilterRow.addEventListener('click', function (ev) {
                const pill = ev.target.closest('[data-forum-category]');
                if (!pill) return;
                qaState.activeCategory = pill.dataset.forumCategory || 'all';
                renderFilterRow();
                renderPublishedQuestions();
            });
        }

        if (els.forumPostsList) {
            els.forumPostsList.addEventListener('click', function (ev) {
                const toggleBtn = ev.target.closest('[data-qa-toggle-answer]');
                if (toggleBtn) {
                    const qid = toggleBtn.dataset.qaToggleAnswer;
                    if (qid) {
                        qaState.openAnswerFormIds[qid] = !qaState.openAnswerFormIds[qid];
                        renderPublishedQuestions();
                    }
                }
            });
            els.forumPostsList.addEventListener('submit', function (ev) {
                const form = ev.target.closest('[data-qa-answer-form]');
                if (!form) return;
                ev.preventDefault();
                handleSubmitAnswer(form);
            });
        }

        if (els.forumModPanel) {
            els.forumModPanel.addEventListener('click', function (ev) {
                const aq = ev.target.closest('[data-mod-approve-q]');
                if (aq) { handleModAction('approve-q', aq.dataset.modApproveQ); return; }
                const rq = ev.target.closest('[data-mod-reject-q]');
                if (rq) { handleModAction('reject-q', rq.dataset.modRejectQ); return; }
                const aa = ev.target.closest('[data-mod-approve-a]');
                if (aa) { handleModAction('approve-a', aa.dataset.modApproveA); return; }
                const ra = ev.target.closest('[data-mod-reject-a]');
                if (ra) { handleModAction('reject-a', ra.dataset.modRejectA); }
            });
        }
    }

    function init(context) {
        ctx = context;
    }

    global.RisaleForum = {
        init: init,
        bindEvents: bindEvents,
        open: open,
        close: close,
        handleBack: handleBack
    };
})(window);

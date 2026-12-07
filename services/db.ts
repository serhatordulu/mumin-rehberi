
import { Surah, Verse } from "../types";
import { JUZ_BOUNDARIES, SURAH_META } from "../data/quran_data";

const DB_NAME = 'NurAppDB';
const DB_VERSION = 3; // Namaz vakti önbellek store'u eklendi
const STORE_NAME = 'quran_full';
const HADITH_STORE_NAME = 'hadith_bukhari';
const PRAYER_CACHE_STORE_NAME = 'prayer_cache';

const PRAYER_CACHE_MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000; // 60 gün
const LEGACY_PRAYER_PREFIXES = [
    'diyanet_vakitler_v1_',
    'diyanet_cal_',
    'diyanet_districts_v1_',
];

export interface PrayerCacheEntry<T = unknown> {
    key: string;
    data: T;
    updatedAt: number;
    expiresAt?: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
let migrationDone = false;

// Tarayıcı veritabanını tekil bağlantı üzerinden açar
const openDB = (): Promise<IDBDatabase> => {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            dbPromise = null;
            reject("Veritabanı açılamadı.");
        };

        request.onblocked = () => {
            dbPromise = null;
            reject("Veritabanı başka bir sekme tarafından engellendi.");
        };

        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => {
                db.close();
                dbPromise = null;
            };
            db.onclose = () => {
                dbPromise = null;
            };
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;

            // Kuran Store
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }

            // Hadis Store
            if (!db.objectStoreNames.contains(HADITH_STORE_NAME)) {
                const hadithStore = db.createObjectStore(HADITH_STORE_NAME, { keyPath: 'hadithNumber' });
                hadithStore.createIndex('pageIndex', 'pageIndex', { unique: false });
            }

            // Namaz Vakitleri & İlçe Önbellek Store'u (v3)
            if (!db.objectStoreNames.contains(PRAYER_CACHE_STORE_NAME)) {
                const prayerStore = db.createObjectStore(PRAYER_CACHE_STORE_NAME, { keyPath: 'key' });
                prayerStore.createIndex('updatedAt', 'updatedAt', { unique: false });
            }
        };
    });

    return dbPromise;
};

// --- NAMAZ VAKTİ ÖNBELLEK (INDEXEDDB) FONKSİYONLARI ---

export const getPrayerCache = async <T = unknown>(key: string): Promise<PrayerCacheEntry<T> | null> => {
    if (typeof indexedDB === 'undefined') return null;
    try {
        const db = await openDB();
        return await new Promise<PrayerCacheEntry<T> | null>((resolve) => {
            const tx = db.transaction([PRAYER_CACHE_STORE_NAME], 'readonly');
            const store = tx.objectStore(PRAYER_CACHE_STORE_NAME);
            const req = store.get(key);
            req.onsuccess = () => {
                const entry = req.result as PrayerCacheEntry<T> | undefined;
                if (!entry || typeof entry !== 'object') {
                    resolve(null);
                    return;
                }
                const now = Date.now();
                if (
                    typeof entry.updatedAt === 'number' &&
                    (now - entry.updatedAt > PRAYER_CACHE_MAX_AGE_MS ||
                        (typeof entry.expiresAt === 'number' && now > entry.expiresAt))
                ) {
                    resolve(null);
                    return;
                }
                resolve(entry);
            };
            req.onerror = () => resolve(null);
        });
    } catch {
        return null;
    }
};

export const setPrayerCache = async <T = unknown>(
    key: string,
    data: T,
    ttlMs?: number
): Promise<void> => {
    if (typeof indexedDB === 'undefined') return;
    try {
        const db = await openDB();
        await new Promise<void>((resolve) => {
            const tx = db.transaction([PRAYER_CACHE_STORE_NAME], 'readwrite');
            const store = tx.objectStore(PRAYER_CACHE_STORE_NAME);
            const now = Date.now();
            const entry: PrayerCacheEntry<T> = {
                key,
                data,
                updatedAt: now,
                expiresAt: typeof ttlMs === 'number' ? now + ttlMs : undefined,
            };
            store.put(entry);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        });
    } catch {
        // IndexedDB write skipped cleanly
    }
};

export const migrateAndEvictPrayerCaches = async (): Promise<void> => {
    if (migrationDone) return;
    migrationDone = true;

    const now = Date.now();

    // 1. Eski localStorage vakit/ilçe önbellek anahtarlarını IndexedDB'ye taşı ve localStorage'dan temizle
    // Kullanıcı verisi anahtarlarına (kaza_counts, zikir_*, user_stats, completed_prayers_*, daily_tasks, vb.) kesinlikle dokunulmaz.
    if (typeof localStorage !== 'undefined') {
        const keysToMigrate: string[] = [];
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && LEGACY_PRAYER_PREFIXES.some((prefix) => k.startsWith(prefix))) {
                    keysToMigrate.push(k);
                }
            }
        } catch {
            // Storage enumeration error
        }

        for (const k of keysToMigrate) {
            try {
                const raw = localStorage.getItem(k);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (k.startsWith('diyanet_districts_v1_') && parsed && Array.isArray(parsed.data)) {
                        const ts = typeof parsed.ts === 'number' ? parsed.ts : now;
                        if (now - ts < PRAYER_CACHE_MAX_AGE_MS) {
                            await setPrayerCache(k, parsed.data, 1000 * 60 * 60 * 24 * 14);
                        }
                    } else if (Array.isArray(parsed) && parsed.length > 0) {
                        await setPrayerCache(k, parsed, PRAYER_CACHE_MAX_AGE_MS);
                    }
                }
            } catch {
                // Corrupt cache entry skipped
            } finally {
                try {
                    localStorage.removeItem(k);
                } catch {
                    // Ignore remove error
                }
            }
        }
    }

    // 2. IndexedDB içindeki 60 günden eski veya süresi dolmuş vakit önbelleklerini temizle
    if (typeof indexedDB !== 'undefined') {
        try {
            const db = await openDB();
            await new Promise<void>((resolve) => {
                const tx = db.transaction([PRAYER_CACHE_STORE_NAME], 'readwrite');
                const store = tx.objectStore(PRAYER_CACHE_STORE_NAME);
                const req = store.openCursor();
                req.onsuccess = (event) => {
                    const cursor = (event.target as IDBRequest).result as IDBCursorWithValue | null;
                    if (!cursor) return;
                    const entry = cursor.value as PrayerCacheEntry;
                    const age = typeof entry?.updatedAt === 'number' ? now - entry.updatedAt : PRAYER_CACHE_MAX_AGE_MS + 1;
                    const expired = typeof entry?.expiresAt === 'number' && now > entry.expiresAt;
                    if (age > PRAYER_CACHE_MAX_AGE_MS || expired) {
                        cursor.delete();
                    }
                    cursor.continue();
                };
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            });
        } catch {
            // Eviction skipped cleanly
        }
    }
};

// --- KURAN FONKSİYONLARI ---

export const checkQuranDataExists = async (): Promise<boolean> => {
    try {
        const db = await openDB();
        return new Promise((resolve) => {
            const transaction = db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const countRequest = store.count();

            countRequest.onsuccess = () => {
                resolve(countRequest.result >= 114);
            };
            countRequest.onerror = () => resolve(false);
        });
    } catch (e) {
        return false;
    }
};

export const saveQuranToDB = async (data: Surah[]): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);

        data.forEach(surah => {
            store.put(surah);
        });

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(new Error("Kaydetme hatası."));
        transaction.onabort = () => reject(new Error("Kaydetme işlemi iptal edildi."));
    });
};

export const getSurahFromDB = async (id: number): Promise<Surah | undefined> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(id);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject("Veri okuma hatası.");
    });
};

export const getJuzFromDB = async (juzId: number): Promise<{verses: Verse[], meta: string} | null> => {
    const boundary = JUZ_BOUNDARIES.find(j => j.id === juzId);
    if (!boundary) return null;

    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            
            const startSurahId = boundary.start.s;
            const endSurahId = boundary.end.s;
            
            const range = IDBKeyRange.bound(startSurahId, endSurahId);
            const request = store.openCursor(range);
            
            let accumulatedVerses: Verse[] = [];

            request.onsuccess = (event) => {
                const cursor = (event.target as IDBRequest).result as IDBCursorWithValue;
                if (cursor) {
                    const surah = cursor.value as Surah;
                    let versesToAdd = surah.verses;

                    if (surah.id === startSurahId) {
                        versesToAdd = versesToAdd.filter(v => v.verse_number >= boundary.start.v);
                    }
                    
                    if (surah.id === endSurahId) {
                        versesToAdd = versesToAdd.filter(v => v.verse_number <= boundary.end.v);
                    }

                    const versesWithSurahName = versesToAdd.map(v => ({...v, surahName: surah.name}));
                    accumulatedVerses = [...accumulatedVerses, ...versesWithSurahName];
                    cursor.continue();
                } else {
                    resolve({
                        verses: accumulatedVerses,
                        meta: `${SURAH_META.find(s=>s.id === startSurahId)?.name} ${boundary.start.v} - ${SURAH_META.find(s=>s.id === endSurahId)?.name} ${boundary.end.v}`
                    });
                }
            };
            
            request.onerror = () => reject("Veri okuma hatası.");
        });
    } catch (e) {
        return null;
    }
};

export const clearQuranDB = async (): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.clear();
        
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
    });
};

// --- HADİS FONKSİYONLARI ---

export const checkHadithDataExists = async (): Promise<boolean> => {
    try {
        const db = await openDB();
        return new Promise((resolve) => {
            const transaction = db.transaction([HADITH_STORE_NAME], 'readonly');
            const store = transaction.objectStore(HADITH_STORE_NAME);
            const countRequest = store.count();
            countRequest.onsuccess = () => resolve(countRequest.result > 0);
            countRequest.onerror = () => resolve(false);
        });
    } catch (e) {
        return false;
    }
};

export const saveHadithsToDB = async (hadiths: any[]): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([HADITH_STORE_NAME], 'readwrite');
        const store = transaction.objectStore(HADITH_STORE_NAME);

        hadiths.forEach((h, index) => {
            store.put({
                hadithNumber: h.hadithnumber, // Unique ID from API
                text: h.text,
                reference: h.reference, // Varsa
                grades: h.grades, // Varsa
                pageIndex: Math.floor(index / 50) + 1 // 1. Sayfa, 2. Sayfa...
            });
        });

        transaction.oncomplete = () => resolve();
        transaction.onerror = (e) => {
            console.error(e);
            reject(new Error("Hadis kaydetme hatası."));
        };
        transaction.onabort = () => reject(new Error("Hadis kaydetme işlemi iptal edildi."));
    });
};

export const getHadithsByPage = async (page: number): Promise<any[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([HADITH_STORE_NAME], 'readonly');
        const store = transaction.objectStore(HADITH_STORE_NAME);
        const index = store.index('pageIndex');
        const request = index.getAll(page);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject("Hadis okuma hatası.");
    });
};

export const searchHadiths = async (query: string): Promise<any[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([HADITH_STORE_NAME], 'readonly');
        const store = transaction.objectStore(HADITH_STORE_NAME);
        const request = store.openCursor();
        
        const results: any[] = [];
        
        // Türkçe karakter ve şapkalı harf normalizasyonu
        const normalizeSearchText = (text: string) => {
            return text
                .toLocaleLowerCase('tr')
                .replace(/â/g, 'a')
                .replace(/î/g, 'i')
                .replace(/û/g, 'u')
                .replace(/ş/g, 's')
                .replace(/ğ/g, 'g')
                .replace(/ç/g, 'c')
                .replace(/ü/g, 'u')
                .replace(/ö/g, 'o')
                .replace(/ı/g, 'i');
        };

        const normalizedQuery = normalizeSearchText(query);

        request.onsuccess = (event) => {
            const cursor = (event.target as IDBRequest).result as IDBCursorWithValue;
            if (cursor) {
                const hadith = cursor.value;
                
                // Normalizasyon ile karşılaştırma
                if (hadith.text && normalizeSearchText(hadith.text).includes(normalizedQuery)) {
                    results.push(hadith);
                }
                
                // Limit search results to avoid freezing UI
                if (results.length >= 100) {
                    resolve(results);
                    return;
                }
                
                cursor.continue();
            } else {
                resolve(results);
            }
        };
        
        request.onerror = () => reject("Arama hatası.");
    });
};

export const clearHadithDB = async (): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([HADITH_STORE_NAME], 'readwrite');
        const store = transaction.objectStore(HADITH_STORE_NAME);
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject();
    });
};

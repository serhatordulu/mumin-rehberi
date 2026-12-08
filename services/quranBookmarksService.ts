import { getMushafPageForAyah } from '../data/mushaf_pages';

export interface QuranBookmark {
  key: string; // `${surahId}:${verseNumber}`
  surahId: number;
  verseNumber: number;
  surahName: string;
  arabic?: string;
  turkish: string;
  note?: string;
  page: number;
  updatedAt: number;
}

export interface QuranLastPosition {
  surahId: number;
  verseNumber: number;
  surahName: string;
  page: number;
  updatedAt: number;
}

export type QuranDisplayMode = 'both' | 'arabic' | 'meal';
export type QuranMealEdition = 'tr.diyanet' | 'tr.yazir' | 'tr.ates';

export interface QuranReaderPrefs {
  arabicSize: number; // 1..5
  turkishSize: number; // 1..5
  displayMode: QuranDisplayMode;
  showTransliteration: boolean;
  showTajweed: boolean;
  mealEdition: QuranMealEdition;
}

const BOOKMARKS_KEY = 'quran_bookmarks_v1';
const LAST_POS_KEY = 'quran_last_position_v1';
const READER_PREFS_KEY = 'quran_reader_prefs_v1';

export const DEFAULT_READER_PREFS: QuranReaderPrefs = {
  arabicSize: 3,
  turkishSize: 3,
  displayMode: 'both',
  showTransliteration: false,
  showTajweed: false,
  mealEdition: 'tr.diyanet',
};

export const loadQuranBookmarks = (): QuranBookmark[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveQuranBookmarks = (list: QuranBookmark[]): QuranBookmark[] => {
  const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 300);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(sorted));
    } catch {
      // Ignore storage error
    }
  }
  return sorted;
};

export const toggleQuranBookmark = (
  entry: Omit<QuranBookmark, 'key' | 'page' | 'updatedAt'>
): QuranBookmark[] => {
  const key = `${entry.surahId}:${entry.verseNumber}`;
  const current = loadQuranBookmarks();
  const exists = current.find((b) => b.key === key);
  if (exists) {
    return saveQuranBookmarks(current.filter((b) => b.key !== key));
  }
  const page = getMushafPageForAyah(entry.surahId, entry.verseNumber);
  return saveQuranBookmarks([
    {
      ...entry,
      key,
      page,
      updatedAt: Date.now(),
    },
    ...current,
  ]);
};

export const upsertQuranBookmarkNote = (
  entry: Omit<QuranBookmark, 'key' | 'page' | 'updatedAt'>,
  note: string
): QuranBookmark[] => {
  const key = `${entry.surahId}:${entry.verseNumber}`;
  const current = loadQuranBookmarks();
  const page = getMushafPageForAyah(entry.surahId, entry.verseNumber);
  const existing = current.find((b) => b.key === key);
  const cleanNote = note.trim();
  if (existing) {
    return saveQuranBookmarks(
      current.map((b) =>
        b.key === key ? { ...b, note: cleanNote, updatedAt: Date.now() } : b
      )
    );
  }
  return saveQuranBookmarks([
    {
      ...entry,
      key,
      note: cleanNote,
      page,
      updatedAt: Date.now(),
    },
    ...current,
  ]);
};

export const loadLastQuranPosition = (): QuranLastPosition | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.surahId === 'number' && typeof parsed.verseNumber === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
};

export const saveLastQuranPosition = (
  surahId: number,
  verseNumber: number,
  surahName: string
): QuranLastPosition => {
  const pos: QuranLastPosition = {
    surahId,
    verseNumber,
    surahName,
    page: getMushafPageForAyah(surahId, verseNumber),
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LAST_POS_KEY, JSON.stringify(pos));
    } catch {
      // Ignore storage error
    }
  }
  return pos;
};

export const loadReaderPrefs = (): QuranReaderPrefs => {
  if (typeof window === 'undefined') return DEFAULT_READER_PREFS;
  try {
    const raw = localStorage.getItem(READER_PREFS_KEY);
    if (!raw) return DEFAULT_READER_PREFS;
    return { ...DEFAULT_READER_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_READER_PREFS;
  }
};

export const saveReaderPrefs = (prefs: QuranReaderPrefs): QuranReaderPrefs => {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage error
    }
  }
  return prefs;
};

// Offline verse audio caching using standard Cache Storage API
export const AYAH_AUDIO_CACHE_NAME = 'mumin-ayah-audio-v1';

export const cacheAyahAudioBatch = async (
  globalAyahIds: number[],
  onProgress?: (done: number, total: number) => void
): Promise<number> => {
  if (typeof caches === 'undefined' || globalAyahIds.length === 0) return 0;
  const cache = await caches.open(AYAH_AUDIO_CACHE_NAME);
  let cachedCount = 0;
  for (let i = 0; i < globalAyahIds.length; i++) {
    const id = globalAyahIds[i];
    const url = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${id}.mp3`;
    try {
      const existing = await cache.match(url);
      if (!existing) {
        const res = await fetch(url);
        if (res.ok) {
          await cache.put(url, res);
        }
      }
      cachedCount += 1;
    } catch {
      // Skip failing individual ayah
    }
    onProgress?.(i + 1, globalAyahIds.length);
  }
  return cachedCount;
};

export const resolveAyahAudioPlayableUrl = async (globalAyahId: number): Promise<string> => {
  const remoteUrl = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalAyahId}.mp3`;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AYAH_AUDIO_CACHE_NAME);
      const cached = await cache.match(remoteUrl);
      if (cached) {
        const blob = await cached.blob();
        return URL.createObjectURL(blob);
      }
    } catch {
      // Fall back to remote URL
    }
  }
  return remoteUrl;
};

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { SURAH_META } from '../data/quran_data';
import { getSurahFromDB } from '../services/db';

const fetchSurahTurkishVerses = async (
    surahId: number
): Promise<Array<{ verseNumber: number; text: string }>> => {
    try {
        const localSurah = await getSurahFromDB(surahId);
        if (localSurah?.verses && localSurah.verses.length > 0) {
            return localSurah.verses
                .filter((v) => Boolean(v.turkish))
                .map((v) => ({
                    verseNumber: v.verse_number,
                    text: v.turkish,
                }));
        }
    } catch {
        // Fallback to online Diyanet translation below
    }

    try {
        const resp = await fetch(`https://api.alquran.cloud/v1/surah/${surahId}/tr.diyanet`);
        if (resp.ok) {
            const json = (await resp.json()) as {
                data?: { ayahs?: Array<{ numberInSurah: number; text: string }> };
            };
            const ayahs = json?.data?.ayahs;
            if (Array.isArray(ayahs) && ayahs.length > 0) {
                return ayahs.map((a) => ({
                    verseNumber: a.numberInSurah,
                    text: a.text,
                }));
            }
        }
    } catch {
        // Offline or network error
    }
    return [];
};

export type AudioRepeatMode = 'continuous' | 'single' | 'off';

export interface QuranReciter {
    id: string;
    name: string;
    style: string;
    baseUrl: string;
    isTts?: boolean;
}

export const QURAN_RECITERS: QuranReciter[] = [
    {
        id: 'alafasy',
        name: 'Mishary Rashid Alafasy',
        style: 'Murattel · Akıcı Tilavet',
        baseUrl: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/'
    },
    {
        id: 'basit',
        name: 'Abdülbasit Abdüssamed',
        style: 'Mücevved · Klasik Makam',
        baseUrl: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/'
    },
    {
        id: 'husary',
        name: 'Mahmud Halil el-Husari',
        style: 'Tâlim & Tecvid',
        baseUrl: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/'
    },
    {
        id: 'maher',
        name: 'Mahir el-Muakli',
        style: 'Mekke Harem İmamı',
        baseUrl: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r1/'
    },
    {
        id: 'sudais',
        name: 'Abdurrahman es-Sudeys',
        style: 'Mescid-i Haram',
        baseUrl: 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/'
    },
    {
        id: 'minshawi',
        name: 'Muhammed Sıddık el-Minşavi',
        style: 'Huzurlu · Klasik',
        baseUrl: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/'
    },
    {
        id: 'dosari',
        name: 'Yasser ed-Dosari',
        style: 'Mescid-i Haram · Duygulu',
        baseUrl: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/'
    },
    {
        id: 'tr_meal',
        name: 'Türkçe Sesli Meal',
        style: 'Diyanet İşleri · Çevrimdışı Sentez',
        baseUrl: '',
        isTts: true
    }
];

const AUDIO_PREFS_KEY = 'audio_prefs_v1';
const SURAH_AUDIO_CACHE_NAME = 'mumin-surah-audio-v1';

interface StoredAudioPrefs {
    reciterId: string;
    playbackRate: number;
    repeatMode: AudioRepeatMode;
    favoriteSurahs: number[];
    lastSurahIndex: number;
}

const loadAudioPrefs = (): StoredAudioPrefs => {
    try {
        const raw = localStorage.getItem(AUDIO_PREFS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                reciterId: QURAN_RECITERS.some(r => r.id === parsed.reciterId) ? parsed.reciterId : 'alafasy',
                playbackRate: [0.75, 1, 1.25, 1.5].includes(parsed.playbackRate) ? parsed.playbackRate : 1,
                repeatMode: ['continuous', 'single', 'off'].includes(parsed.repeatMode) ? parsed.repeatMode : 'continuous',
                favoriteSurahs: Array.isArray(parsed.favoriteSurahs) ? parsed.favoriteSurahs.filter((n: unknown) => typeof n === 'number') : [],
                lastSurahIndex: typeof parsed.lastSurahIndex === 'number' && parsed.lastSurahIndex >= 0 && parsed.lastSurahIndex < SURAH_META.length ? parsed.lastSurahIndex : 0
            };
        }
    } catch {}
    return {
        reciterId: 'alafasy',
        playbackRate: 1,
        repeatMode: 'continuous',
        favoriteSurahs: [],
        lastSurahIndex: 0
    };
};

interface AudioContextType {
    currentSurahIndex: number;
    isPlaying: boolean;
    hasActiveSession: boolean;
    duration: number;
    currentTime: number;
    volume: number;
    isBuffering: boolean;
    audioError: string | null;
    reciter: QuranReciter;
    playbackRate: number;
    repeatMode: AudioRepeatMode;
    favoriteSurahs: number[];
    sleepTimerMinutes: number | null;
    sleepSecondsRemaining: number | null;
    cachedSurahKeys: Set<string>;
    downloadingKey: string | null;
    cacheSizeBytes: number;
    togglePlay: () => void;
    pauseAudio: () => void;
    stopAndCloseAudio: () => void;
    selectSurah: (index: number) => void;
    skipNext: () => void;
    skipPrev: () => void;
    seek: (time: number) => void;
    setVolume: (vol: number) => void;
    setReciterId: (id: string) => void;
    setPlaybackRate: (rate: number) => void;
    cycleRepeatMode: () => void;
    toggleFavoriteSurah: (surahId: number) => void;
    setSleepTimer: (minutes: number | null) => void;
    downloadSurahAudio: (surahId: number, reciterIdOverride?: string) => Promise<boolean>;
    removeCachedSurahAudio: (surahId: number, reciterIdOverride?: string) => Promise<void>;
    clearAllAudioCache: () => Promise<void>;
    isSurahCached: (surahId: number, reciterIdOverride?: string) => boolean;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const initialPrefs = useRef<StoredAudioPrefs>(loadAudioPrefs()).current;

    const [currentSurahIndex, setCurrentSurahIndex] = useState<number>(initialPrefs.lastSurahIndex);
    const [reciterId, setReciterIdState] = useState<string>(initialPrefs.reciterId);
    const [playbackRate, setPlaybackRateState] = useState<number>(initialPrefs.playbackRate);
    const [repeatMode, setRepeatMode] = useState<AudioRepeatMode>(initialPrefs.repeatMode);
    const [favoriteSurahs, setFavoriteSurahs] = useState<number[]>(initialPrefs.favoriteSurahs);

    const [isPlaying, setIsPlaying] = useState(false);
    const [hasActiveSession, setHasActiveSession] = useState(false);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [volume, setVolumeState] = useState(1);
    const [isBuffering, setIsBuffering] = useState(false);
    const [audioError, setAudioError] = useState<string | null>(null);

    const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
    const [sleepSecondsRemaining, setSleepSecondsRemaining] = useState<number | null>(null);

    const [cachedSurahKeys, setCachedSurahKeys] = useState<Set<string>>(new Set());
    const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
    const [cacheSizeBytes, setCacheSizeBytes] = useState(0);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const activeBlobUrlRef = useRef<string | null>(null);
    const playAttemptRef = useRef(0);
    const loadingSourceRef = useRef(false);
    const isPlayingRef = useRef(isPlaying);
    isPlayingRef.current = isPlaying;
    const ttsCancelRef = useRef(0);
    const ttsVersesRef = useRef<{ verseNumber: number; text: string }[]>([]);
    const ttsIndexRef = useRef(0);
    const ttsLoadedSurahRef = useRef<number | null>(null);
    const ttsLoadingSurahRef = useRef<number | null>(null);

    const reciter = QURAN_RECITERS.find(r => r.id === reciterId) || QURAN_RECITERS[0];
    const currentSurah = SURAH_META[currentSurahIndex] || SURAH_META[0];
    const getFormattedId = (id: number) => id.toString().padStart(3, '0');
    const getSurahRemoteUrl = useCallback((surahId: number, rId: string) => {
        const rec = QURAN_RECITERS.find(r => r.id === rId) || QURAN_RECITERS[0];
        if (rec.isTts) return '';
        return `${rec.baseUrl}${getFormattedId(surahId)}.mp3`;
    }, []);

    // Persist preferences
    useEffect(() => {
        try {
            const prefs: StoredAudioPrefs = {
                reciterId,
                playbackRate,
                repeatMode,
                favoriteSurahs,
                lastSurahIndex: currentSurahIndex
            };
            localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
        } catch {}
    }, [reciterId, playbackRate, repeatMode, favoriteSurahs, currentSurahIndex]);

    // Scan CacheStorage for downloaded Surahs
    const refreshCacheStats = useCallback(async () => {
        if (typeof caches === 'undefined') return;
        try {
            const cache = await caches.open(SURAH_AUDIO_CACHE_NAME);
            const keys = await cache.keys();
            const foundSet = new Set<string>();
            let totalBytes = 0;

            for (const req of keys) {
                const url = req.url;
                for (const rec of QURAN_RECITERS) {
                    if (!rec.isTts && url.startsWith(rec.baseUrl)) {
                        const filePart = url.slice(rec.baseUrl.length).replace('.mp3', '');
                        const sId = parseInt(filePart, 10);
                        if (!isNaN(sId)) {
                            foundSet.add(`${rec.id}:${sId}`);
                        }
                    }
                }
                try {
                    const resp = await cache.match(req);
                    const lenHeader = resp?.headers.get('content-length');
                    if (lenHeader) {
                        totalBytes += parseInt(lenHeader, 10) || 0;
                    } else if (resp) {
                        const blob = await resp.clone().blob();
                        totalBytes += blob.size;
                    }
                } catch {}
            }
            setCachedSurahKeys(foundSet);
            setCacheSizeBytes(totalBytes);
        } catch {}
    }, []);

    useEffect(() => {
        refreshCacheStats();
    }, [refreshCacheStats]);

    const revokeActiveBlob = () => {
        if (activeBlobUrlRef.current) {
            try {
                URL.revokeObjectURL(activeBlobUrlRef.current);
            } catch {}
            activeBlobUrlRef.current = null;
        }
    };

    const stopTtsPlayback = useCallback(() => {
        ttsCancelRef.current++;
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
            } catch {}
        }
    }, []);

    // Unmount cleanup
    useEffect(() => {
        return () => {
            stopTtsPlayback();
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.removeAttribute('src');
            }
            revokeActiveBlob();
        };
    }, [stopTtsPlayback]);

    const safePlayAudioElement = useCallback(() => {
        const el = audioRef.current;
        if (!el) return;
        if (el.error) {
            el.load();
        }
        el.playbackRate = playbackRate;
        el.volume = volume;
        const attemptId = ++playAttemptRef.current;
        el.play().catch((e) => {
            if (attemptId !== playAttemptRef.current) return;
            if (e?.name === 'AbortError') return;
            setAudioError('Ses dosyası yüklenemedi. İnternet bağlantınızı kontrol edin.');
            setIsPlaying(false);
            setIsBuffering(false);
        });
    }, [playbackRate, volume]);

    const speakVerseAtIndex = useCallback((idx: number, token: number) => {
        if (token !== ttsCancelRef.current) return;
        const verses = ttsVersesRef.current;
        if (idx >= verses.length) {
            if (repeatMode === 'single') {
                ttsIndexRef.current = 0;
                setCurrentTime(0);
                speakVerseAtIndex(0, token);
            } else if (repeatMode === 'continuous' && currentSurahIndex < SURAH_META.length - 1) {
                setCurrentSurahIndex(prev => prev + 1);
            } else {
                setIsPlaying(false);
            }
            return;
        }
        ttsIndexRef.current = idx;
        setCurrentTime(idx + 1);
        setDuration(verses.length);

        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            setAudioError('Cihazınız sesli meal sentezini desteklemiyor.');
            setIsPlaying(false);
            return;
        }

        const item = verses[idx];
        const utter = new SpeechSynthesisUtterance(`${item.verseNumber}. ayet. ${item.text}`);
        utter.lang = 'tr-TR';
        utter.rate = playbackRate;
        utter.volume = volume;
        utter.onend = () => {
            if (token === ttsCancelRef.current) {
                speakVerseAtIndex(idx + 1, token);
            }
        };
        utter.onerror = () => {
            if (token === ttsCancelRef.current) {
                setIsPlaying(false);
            }
        };
        window.speechSynthesis.speak(utter);
    }, [currentSurahIndex, playbackRate, repeatMode, volume]);

    // Load Surah Audio Source (MP3 / Cached Blob OR TTS Meal)
    useEffect(() => {
        let cancelled = false;
        setAudioError(null);

        if (reciter.isTts) {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.removeAttribute('src');
            }
            revokeActiveBlob();
            stopTtsPlayback();
            ttsVersesRef.current = [];
            ttsIndexRef.current = 0;
            ttsLoadedSurahRef.current = null;
            ttsLoadingSurahRef.current = null;
            setCurrentTime(0);
            setDuration(currentSurah.verse_count);

            if (isPlayingRef.current) {
                const targetSurahId = currentSurah.id;
                ttsLoadingSurahRef.current = targetSurahId;
                setIsBuffering(true);
                fetchSurahTurkishVerses(targetSurahId).then((verses) => {
                    if (cancelled) return;
                    if (ttsLoadingSurahRef.current === targetSurahId) {
                        ttsLoadingSurahRef.current = null;
                    }
                    setIsBuffering(false);
                    if (verses.length === 0) {
                        setAudioError('Türkçe meal metni bulunamadı. Kur’an okuyucudan indirip tekrar deneyin.');
                        setIsPlaying(false);
                        return;
                    }
                    ttsVersesRef.current = verses;
                    ttsLoadedSurahRef.current = targetSurahId;
                    setDuration(verses.length);
                    if (isPlayingRef.current) {
                        const token = ++ttsCancelRef.current;
                        speakVerseAtIndex(0, token);
                    }
                }).catch(() => {
                    if (!cancelled) {
                        if (ttsLoadingSurahRef.current === targetSurahId) {
                            ttsLoadingSurahRef.current = null;
                        }
                        setIsBuffering(false);
                        setAudioError('Türkçe meal yüklenirken hata oluştu.');
                        setIsPlaying(false);
                    }
                });
            }
            return () => {
                cancelled = true;
                ttsLoadingSurahRef.current = null;
            };
        }

        // Standard MP3 Reciter
        stopTtsPlayback();
        const remoteUrl = getSurahRemoteUrl(currentSurah.id, reciter.id);
        setCurrentTime(0);
        setDuration(0);

        const loadSource = async () => {
            loadingSourceRef.current = true;
            let finalSrc = remoteUrl;
            let createdBlobUrl: string | null = null;
            revokeActiveBlob();

            if (typeof caches !== 'undefined') {
                try {
                    const cache = await caches.open(SURAH_AUDIO_CACHE_NAME);
                    const cachedResp = await cache.match(remoteUrl);
                    if (cachedResp) {
                        const blob = await cachedResp.blob();
                        createdBlobUrl = URL.createObjectURL(blob);
                        finalSrc = createdBlobUrl;
                    }
                } catch {}
            }

            if (cancelled || !audioRef.current) {
                if (createdBlobUrl) {
                    try {
                        URL.revokeObjectURL(createdBlobUrl);
                    } catch {}
                }
                loadingSourceRef.current = false;
                return;
            }
            if (createdBlobUrl) {
                activeBlobUrlRef.current = createdBlobUrl;
            }
            if (audioRef.current.src !== finalSrc) {
                audioRef.current.src = finalSrc;
                audioRef.current.playbackRate = playbackRate;
                audioRef.current.load();
            }
            loadingSourceRef.current = false;
            if (isPlayingRef.current) {
                safePlayAudioElement();
            }
        };

        loadSource();
        return () => {
            cancelled = true;
            loadingSourceRef.current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentSurah.id, reciter.id]);

    // Sync Playback Rate & Volume
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = playbackRate;
            audioRef.current.volume = volume;
        }
    }, [playbackRate, volume]);

    // Play/Pause state transitions
    useEffect(() => {
        if (reciter.isTts) {
            if (isPlaying) {
                let cancelled = false;
                setAudioError(null);
                setHasActiveSession(true);
                const targetSurahId = currentSurah.id;
                if (ttsLoadingSurahRef.current === targetSurahId) {
                    return () => {
                        cancelled = true;
                    };
                }
                if (ttsLoadedSurahRef.current === targetSurahId && ttsVersesRef.current.length > 0) {
                    const token = ++ttsCancelRef.current;
                    window.speechSynthesis?.cancel();
                    speakVerseAtIndex(ttsIndexRef.current, token);
                } else {
                    const startCancelToken = ttsCancelRef.current;
                    ttsLoadingSurahRef.current = targetSurahId;
                    setIsBuffering(true);
                    fetchSurahTurkishVerses(targetSurahId).then((verses) => {
                        if (ttsLoadingSurahRef.current === targetSurahId) {
                            ttsLoadingSurahRef.current = null;
                        }
                        if (
                            cancelled ||
                            !isPlayingRef.current ||
                            currentSurah.id !== targetSurahId ||
                            ttsCancelRef.current !== startCancelToken
                        ) {
                            return;
                        }
                        setIsBuffering(false);
                        if (verses.length === 0) {
                            setAudioError('Türkçe meal metni bulunamadı. Kur’an okuyucudan indirip tekrar deneyin.');
                            setIsPlaying(false);
                            return;
                        }
                        ttsVersesRef.current = verses;
                        ttsLoadedSurahRef.current = targetSurahId;
                        setDuration(ttsVersesRef.current.length);
                        const token = ++ttsCancelRef.current;
                        speakVerseAtIndex(Math.min(ttsIndexRef.current, Math.max(0, ttsVersesRef.current.length - 1)), token);
                    }).catch(() => {
                        if (ttsLoadingSurahRef.current === targetSurahId) {
                            ttsLoadingSurahRef.current = null;
                        }
                        if (cancelled || ttsCancelRef.current !== startCancelToken) return;
                        setIsBuffering(false);
                        setAudioError('Türkçe meal yüklenirken hata oluştu.');
                        setIsPlaying(false);
                    });
                }
                return () => {
                    cancelled = true;
                };
            } else {
                setIsBuffering(false);
                stopTtsPlayback();
            }
            return;
        }

        if (audioRef.current) {
            if (isPlaying) {
                setAudioError(null);
                setHasActiveSession(true);
                if (!loadingSourceRef.current && audioRef.current.getAttribute('src')) {
                    safePlayAudioElement();
                }
            } else {
                playAttemptRef.current++;
                setIsBuffering(false);
                audioRef.current.pause();
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPlaying]);

    // Sleep Timer Countdown
    useEffect(() => {
        if (sleepSecondsRemaining === null) return;
        if (sleepSecondsRemaining <= 0) {
            setIsPlaying(false);
            setSleepTimerMinutes(null);
            setSleepSecondsRemaining(null);
            return;
        }
        const timer = setInterval(() => {
            setSleepSecondsRemaining(prev => {
                if (prev === null) return null;
                if (prev <= 1) {
                    setIsPlaying(false);
                    setSleepTimerMinutes(null);
                    return null;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [sleepSecondsRemaining]);

    const togglePlay = useCallback(() => {
        setHasActiveSession(true);
        setIsPlaying((prev) => !prev);
    }, []);

    const pauseAudio = useCallback(() => setIsPlaying(false), []);

    const stopAndCloseAudio = useCallback(() => {
        setIsPlaying(false);
        setHasActiveSession(false);
        setSleepTimerMinutes(null);
        setSleepSecondsRemaining(null);
        stopTtsPlayback();
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
    }, [stopTtsPlayback]);

    const selectSurah = useCallback((index: number) => {
        ttsIndexRef.current = 0;
        ttsVersesRef.current = [];
        setHasActiveSession(true);
        setCurrentSurahIndex(index);
        setIsPlaying(true);
    }, []);

    const skipNext = useCallback(() => {
        ttsIndexRef.current = 0;
        ttsVersesRef.current = [];
        setHasActiveSession(true);
        setCurrentSurahIndex((prev) => (prev < SURAH_META.length - 1 ? prev + 1 : 0));
        setIsPlaying(true);
    }, []);

    const skipPrev = useCallback(() => {
        ttsIndexRef.current = 0;
        ttsVersesRef.current = [];
        setHasActiveSession(true);
        setCurrentSurahIndex((prev) => (prev > 0 ? prev - 1 : prev));
        setIsPlaying(true);
    }, []);

    const seek = useCallback((time: number) => {
        if (reciter.isTts) {
            const idx = Math.max(0, Math.min(ttsVersesRef.current.length - 1, Math.floor(time) - 1));
            ttsIndexRef.current = Math.max(0, idx);
            setCurrentTime(Math.max(1, idx + 1));
            if (isPlaying) {
                stopTtsPlayback();
                const token = ++ttsCancelRef.current;
                speakVerseAtIndex(ttsIndexRef.current, token);
            }
            return;
        }
        if (audioRef.current && isFinite(time)) {
            audioRef.current.currentTime = time;
            setCurrentTime(time);
        }
    }, [isPlaying, reciter.isTts, speakVerseAtIndex, stopTtsPlayback]);

    const setVolume = useCallback((val: number) => {
        setVolumeState(val);
        if (audioRef.current) audioRef.current.volume = val;
    }, []);

    const setReciterId = useCallback((id: string) => {
        ttsIndexRef.current = 0;
        ttsVersesRef.current = [];
        setReciterIdState(id);
    }, []);

    const setPlaybackRate = useCallback((rate: number) => {
        setPlaybackRateState(rate);
        if (audioRef.current) audioRef.current.playbackRate = rate;
    }, []);

    const cycleRepeatMode = useCallback(() => {
        setRepeatMode(prev => (prev === 'continuous' ? 'single' : prev === 'single' ? 'off' : 'continuous'));
    }, []);

    const toggleFavoriteSurah = useCallback((surahId: number) => {
        setFavoriteSurahs(prev =>
            prev.includes(surahId) ? prev.filter(id => id !== surahId) : [...prev, surahId]
        );
    }, []);

    const setSleepTimer = useCallback((minutes: number | null) => {
        setSleepTimerMinutes(minutes);
        setSleepSecondsRemaining(minutes ? minutes * 60 : null);
    }, []);

    const downloadSurahAudio = useCallback(async (surahId: number, reciterIdOverride?: string): Promise<boolean> => {
        const targetRecId = reciterIdOverride || reciter.id;
        const targetRec = QURAN_RECITERS.find(r => r.id === targetRecId);
        if (!targetRec || targetRec.isTts || typeof caches === 'undefined') return false;

        const key = `${targetRecId}:${surahId}`;
        const url = getSurahRemoteUrl(surahId, targetRecId);
        setDownloadingKey(key);
        try {
            const resp = await fetch(url, { mode: 'cors' });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const cache = await caches.open(SURAH_AUDIO_CACHE_NAME);
            await cache.put(url, resp);
            await refreshCacheStats();
            return true;
        } catch {
            return false;
        } finally {
            setDownloadingKey((prev) => (prev === key ? null : prev));
        }
    }, [getSurahRemoteUrl, reciter.id, refreshCacheStats]);

    const removeCachedSurahAudio = useCallback(async (surahId: number, reciterIdOverride?: string) => {
        const targetRecId = reciterIdOverride || reciter.id;
        if (typeof caches === 'undefined') return;
        const url = getSurahRemoteUrl(surahId, targetRecId);
        try {
            const cache = await caches.open(SURAH_AUDIO_CACHE_NAME);
            await cache.delete(url);
            await refreshCacheStats();
        } catch {}
    }, [getSurahRemoteUrl, reciter.id, refreshCacheStats]);

    const clearAllAudioCache = useCallback(async () => {
        if (typeof caches === 'undefined') return;
        try {
            await caches.delete(SURAH_AUDIO_CACHE_NAME);
            setCachedSurahKeys(new Set());
            setCacheSizeBytes(0);
        } catch {}
    }, []);

    const isSurahCached = useCallback((surahId: number, reciterIdOverride?: string) => {
        const targetRecId = reciterIdOverride || reciter.id;
        return cachedSurahKeys.has(`${targetRecId}:${surahId}`);
    }, [cachedSurahKeys, reciter.id]);

    const skipNextRef = useRef(skipNext);
    const skipPrevRef = useRef(skipPrev);
    const seekRef = useRef(seek);
    const stopRef = useRef(stopAndCloseAudio);
    skipNextRef.current = skipNext;
    skipPrevRef.current = skipPrev;
    seekRef.current = seek;
    stopRef.current = stopAndCloseAudio;

    // Rich Media Session API (Lock Screen & Notification Controls)
    useEffect(() => {
        if ('mediaSession' in navigator) {
            let artworkSrc = '/pwa-512x512.png';
            try {
                if (typeof document !== 'undefined') {
                    artworkSrc = new URL('./pwa-512x512.png', document.baseURI).href;
                }
            } catch {
                artworkSrc = '/pwa-512x512.png';
            }
            navigator.mediaSession.metadata = new MediaMetadata({
                title: `${currentSurah.name} Suresi`,
                artist: reciter.name,
                album: "Mümin Rehberi · Sesli Kur'an",
                artwork: [
                    { src: artworkSrc, sizes: '512x512', type: 'image/png' }
                ]
            });
            navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

            navigator.mediaSession.setActionHandler('play', () => {
                setHasActiveSession(true);
                setIsPlaying(true);
            });
            navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
            navigator.mediaSession.setActionHandler('stop', () => stopRef.current());
            navigator.mediaSession.setActionHandler('previoustrack', () => skipPrevRef.current());
            navigator.mediaSession.setActionHandler('nexttrack', () => skipNextRef.current());
            navigator.mediaSession.setActionHandler('seekbackward', (details) => {
                const offset = details.seekOffset || 10;
                const cur = audioRef.current?.currentTime || 0;
                seekRef.current(Math.max(0, cur - offset));
            });
            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                const offset = details.seekOffset || 10;
                const cur = audioRef.current?.currentTime || 0;
                const dur = audioRef.current?.duration || cur + offset;
                seekRef.current(Math.min(dur, cur + offset));
            });
            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (typeof details.seekTime === 'number') {
                    seekRef.current(details.seekTime);
                }
            });
        }
        return () => {
            if ('mediaSession' in navigator) {
                const actions: MediaSessionAction[] = ['play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'seekbackward', 'seekforward', 'seekto'];
                actions.forEach(action => {
                    try {
                        navigator.mediaSession.setActionHandler(action, null);
                    } catch {}
                });
            }
        };
    }, [currentSurah.name, reciter.name, isPlaying]);

    const onTimeUpdate = () => {
        if (audioRef.current) {
            const ct = audioRef.current.currentTime;
            setCurrentTime(ct);
            if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession && isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
                try {
                    navigator.mediaSession.setPositionState({
                        duration: audioRef.current.duration,
                        playbackRate,
                        position: Math.min(ct, audioRef.current.duration)
                    });
                } catch {}
            }
        }
    };
    const onLoadedMetadata = () => {
        if (audioRef.current) {
            setDuration(audioRef.current.duration);
            setIsBuffering(false);
        }
    };
    const onEnded = () => {
        if (repeatMode === 'single' && audioRef.current) {
            audioRef.current.currentTime = 0;
            safePlayAudioElement();
            return;
        }
        if (repeatMode === 'continuous' && currentSurahIndex < SURAH_META.length - 1) {
            skipNext();
        } else {
            setIsPlaying(false);
        }
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => {
        setIsBuffering(false);
        setAudioError(null);
    };
    const onError = () => {
        setAudioError('Ses akışı başlatılamadı.');
        setIsPlaying(false);
        setIsBuffering(false);
    };

    return (
        <AudioContext.Provider value={{
            currentSurahIndex,
            isPlaying,
            hasActiveSession,
            duration,
            currentTime,
            volume,
            isBuffering,
            audioError,
            reciter,
            playbackRate,
            repeatMode,
            favoriteSurahs,
            sleepTimerMinutes,
            sleepSecondsRemaining,
            cachedSurahKeys,
            downloadingKey,
            cacheSizeBytes,
            togglePlay,
            pauseAudio,
            stopAndCloseAudio,
            selectSurah,
            skipNext,
            skipPrev,
            seek,
            setVolume,
            setReciterId,
            setPlaybackRate,
            cycleRepeatMode,
            toggleFavoriteSurah,
            setSleepTimer,
            downloadSurahAudio,
            removeCachedSurahAudio,
            clearAllAudioCache,
            isSurahCached
        }}>
            <audio
                ref={audioRef}
                onTimeUpdate={onTimeUpdate}
                onLoadedMetadata={onLoadedMetadata}
                onEnded={onEnded}
                onWaiting={onWaiting}
                onPlaying={onPlaying}
                onError={onError}
                preload="auto"
                crossOrigin="anonymous"
            />
            {children}
        </AudioContext.Provider>
    );
};

export const useAudio = () => {
    const context = useContext(AudioContext);
    if (context === undefined) {
        throw new Error('useAudio must be used within an AudioProvider');
    }
    return context;
};

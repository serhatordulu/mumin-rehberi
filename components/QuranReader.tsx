import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
    BookOpen, Search, ChevronRight, ChevronLeft, Copy, AlertTriangle,
    Loader2, RefreshCcw, Download, WifiOff, Brain, Eye, EyeOff,
    PlayCircle, StopCircle, Repeat, X, Check, AppIcon,
    Target, Sliders, Plus, Minus, Award, Share2, Sun, Moon, Feather
} from './Icons';
import { Share } from '@capacitor/share';
import { JUZ_BOUNDARIES, SURAH_META } from '../data/quran_data';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { Surah, Verse } from '../types';
import { checkQuranDataExists, saveQuranToDB, getSurahFromDB, clearQuranDB } from '../services/db';
import { useApp } from '../contexts/AppContext';
import { useAudio } from '../contexts/AudioContext';
import { PortalSheet, PortalDialog } from './PortalOverlay';
import { recordReadingActivity } from '../services/statsService';
import { notifyAdTransitionOpportunity } from '../services/adService';
import {
    HatimGoalUnit,
    HatimProgressState,
    TOTAL_QURAN_PAGES,
    PAGES_PER_JUZ,
    loadHatimProgress,
    saveHatimProgress,
    getDailyGoalPages,
    getCurrentJuzNumber,
    formatGoalSummary,
    getEstimatedSurahPages,
} from '../services/hatimService';
import mushafPaperHeaderImg from '../src/assets/images/mushaf_paper_header_1795957682135.jpg';

type TafsirSource = 'elmalili' | 'diyanet';
type QuranReadingMode = 'daylight' | 'sepia' | 'night';

const READING_MODE_STORAGE_KEY = 'quran_reading_mode_v1';

interface ReadingThemeTokens {
    label: string;
    swatch: string;
    canvas: string;
    header: string;
    title: string;
    muted: string;
    arabic: string;
    meal: string;
    divider: string;
    card: string;
    cardBorder: string;
    accentText: string;
    iconBtn: string;
    activeHighlight: string;
    badgeBorder: string;
    bannerImgOpacity: string;
    toolbarTrack: string;
    toolbarActive: string;
    toolbarInactive: string;
    sheetBg: string;
    sheetInset: string;
}

const READING_MODES: Record<QuranReadingMode, ReadingThemeTokens> = {
    daylight: {
        label: 'Günışığı',
        swatch: 'bg-[#FAF7F0] border-[#D6CEC0]',
        canvas: 'bg-[#FAF7F0]',
        header: 'bg-[#FAF7F0]/95 border-[#E5DDD0]',
        title: 'text-[#18221D]',
        muted: 'text-[#64748B]',
        arabic: 'text-[#18221B]',
        meal: 'text-[#334155]',
        divider: 'divide-[#E6DFD3]',
        card: 'bg-white',
        cardBorder: 'border-[#E6DFD3]',
        accentText: 'text-[#047857]',
        iconBtn: 'text-[#334155] hover:bg-[#EFE9DC]',
        activeHighlight: 'bg-emerald-50/75',
        badgeBorder: 'text-[#B48A3E]',
        bannerImgOpacity: 'opacity-30',
        toolbarTrack: 'bg-[#EFE8DA] border-[#E0D7C5]',
        toolbarActive: 'bg-white text-[#18221D] shadow-sm border border-[#D9D0C0]',
        toolbarInactive: 'text-[#5C5447] hover:text-[#18221D]',
        sheetBg: 'bg-[#FAF7F0] border-[#E5DDD0]',
        sheetInset: 'bg-[#F1ECE0] border-[#E2DACB]',
    },
    sepia: {
        label: 'Sepia',
        swatch: 'bg-[#F3E9D2] border-[#C9B38C]',
        canvas: 'bg-[#F3E9D2]',
        header: 'bg-[#F3E9D2]/95 border-[#DDD0B3]',
        title: 'text-[#3B2918]',
        muted: 'text-[#7A6148]',
        arabic: 'text-[#342212]',
        meal: 'text-[#4F3824]',
        divider: 'divide-[#DFD1B4]',
        card: 'bg-[#ECE0C4]',
        cardBorder: 'border-[#D7C6A2]',
        accentText: 'text-[#1F6A4A]',
        iconBtn: 'text-[#4F3824] hover:bg-[#E5D7B8]',
        activeHighlight: 'bg-[#E5D6B5]/85',
        badgeBorder: 'text-[#9A6F2B]',
        bannerImgOpacity: 'opacity-25',
        toolbarTrack: 'bg-[#E6D7B8] border-[#D6C5A2]',
        toolbarActive: 'bg-[#FAF2E1] text-[#3B2918] shadow-sm border border-[#CBB68E]',
        toolbarInactive: 'text-[#6E553C] hover:text-[#3B2918]',
        sheetBg: 'bg-[#F3E9D2] border-[#D7C6A2]',
        sheetInset: 'bg-[#E8DBBC] border-[#D6C5A2]',
    },
    night: {
        label: 'Gece',
        swatch: 'bg-[#121714] border-[#33413A]',
        canvas: 'bg-[#121714]',
        header: 'bg-[#121714]/95 border-[#252E29]',
        title: 'text-[#ECEAE4]',
        muted: 'text-[#909A94]',
        arabic: 'text-[#F0EDE6]',
        meal: 'text-[#C8CCC6]',
        divider: 'divide-[#232B26]',
        card: 'bg-[#1A201D]',
        cardBorder: 'border-[#2A342F]',
        accentText: 'text-[#34D399]',
        iconBtn: 'text-[#CBD5E1] hover:bg-[#222A26]',
        activeHighlight: 'bg-emerald-950/45',
        badgeBorder: 'text-[#D4AF37]',
        bannerImgOpacity: 'opacity-15',
        toolbarTrack: 'bg-[#1B221E] border-[#29332E]',
        toolbarActive: 'bg-[#26302B] text-[#F0EDE6] shadow-sm border border-[#38473F]',
        toolbarInactive: 'text-[#909A94] hover:text-[#ECEAE4]',
        sheetBg: 'bg-[#161C19] border-[#2A342F]',
        sheetInset: 'bg-[#1E2622] border-[#2D3832]',
    },
};

const getInitialReadingMode = (): QuranReadingMode => {
    try {
        const stored = localStorage.getItem(READING_MODE_STORAGE_KEY);
        if (stored === 'daylight' || stored === 'sepia' || stored === 'night') {
            return stored;
        }
    } catch {
        // Ignore storage read errors
    }
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
        return 'night';
    }
    return 'daylight';
};

const getJuzNumberForAyah = (surahId: number, verseNumber: number): number => {
    const pos = surahId * 1000 + verseNumber;
    const match = JUZ_BOUNDARIES.find(
        (j) => pos >= j.start.s * 1000 + j.start.v && pos <= j.end.s * 1000 + j.end.v
    );
    return match ? match.id : 1;
};

const getSurahJuzRangeLabel = (surahData: Surah): string => {
    const firstVerse = surahData.verses?.[0]?.verse_number ?? 1;
    const lastVerse = surahData.verses?.[surahData.verses.length - 1]?.verse_number ?? surahData.verse_count;
    const startJuz = getJuzNumberForAyah(surahData.id, firstVerse);
    const endJuz = getJuzNumberForAyah(surahData.id, lastVerse);
    return startJuz === endJuz ? `${startJuz}. Cüz` : `${startJuz}.–${endJuz}. Cüz`;
};

export const QuranReader: React.FC<{ onBack: () => void; initialMemoMode?: boolean }> = ({ onBack, initialMemoMode = false }) => {
    const { vibrationEnabled, registerBackHandler } = useApp();
    const { pauseAudio } = useAudio();
    const [view, setView] = useState<'loading' | 'download' | 'list' | 'reader'>('loading');
    const [downloadProgress, setDownloadProgress] = useState(0);
    const [downloadStep, setDownloadStep] = useState("");
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);

    const [selectedSurahId, setSelectedSurahId] = useState<number | null>(null);
    const [selectedSurahData, setSelectedSurahData] = useState<Surah | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [copiedVerseId, setCopiedVerseId] = useState<number | null>(null);
    const [showResetConfirm, setShowResetConfirm] = useState(false);

    // Tafsir Modal State
    const [tafsirVerse, setTafsirVerse] = useState<Verse | null>(null);
    const [tafsirLoading, setTafsirLoading] = useState(false);
    const [tafsirContent, setTafsirContent] = useState<string | null>(null);
    const [tafsirSource, setTafsirSource] = useState<TafsirSource>('elmalili');

    // Memorization Mode State
    const [isMemoMode, setIsMemoMode] = useState(initialMemoMode);
    const [blurArabic, setBlurArabic] = useState(false);
    const [blurTurkish, setBlurTurkish] = useState(false);
    const [loopCount, setLoopCount] = useState(3);
    const [playingVerse, setPlayingVerse] = useState<{id: number, currentLoop: number, maxLoop: number} | null>(null);
    const [autoStartMemo] = useState(initialMemoMode);

    // Hatim Progress State
    const [hatim, setHatim] = useState<HatimProgressState>(() => loadHatimProgress());
    const [showHatimSheet, setShowHatimSheet] = useState(false);
    const [goalUnitDraft, setGoalUnitDraft] = useState<HatimGoalUnit>('page');
    const [goalAmountDraft, setGoalAmountDraft] = useState('10');
    const [currentPageDraft, setCurrentPageDraft] = useState('0');
    const [surahLoggedId, setSurahLoggedId] = useState<number | null>(null);

    // Reading Mode & Share Feedback State
    const [readingMode, setReadingMode] = useState<QuranReadingMode>(() => getInitialReadingMode());
    const [shareFeedback, setShareFeedback] = useState<string | null>(null);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const tafsirAbortRef = useRef<AbortController | null>(null);
    const downloadAbortRef = useRef<AbortController | null>(null);
    const downloadCompleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isMountedRef = useRef(true);

    const handleAudioEnded = useRef(() => {
        setPlayingVerse(prev => {
            if (!prev) return null;
            const nextLoop = prev.currentLoop + 1;
            if (prev.maxLoop === 0 || nextLoop <= prev.maxLoop) {
                if (audioRef.current) {
                    audioRef.current.currentTime = 0;
                    audioRef.current.play().catch(() => setPlayingVerse(null));
                }
                return { ...prev, currentLoop: nextLoop };
            }
            return null;
        });
    });

    // Unmount sırasında sesi tamamen durdur ve event listener'ı temizle
    useEffect(() => {
        isMountedRef.current = true;
        const listener = () => handleAudioEnded.current();
        const audio = new Audio();
        audio.addEventListener('ended', listener);
        audioRef.current = audio;

        return () => {
            isMountedRef.current = false;
            if (downloadCompleteTimerRef.current) {
                clearTimeout(downloadCompleteTimerRef.current);
                downloadCompleteTimerRef.current = null;
            }
            tafsirAbortRef.current?.abort();
            downloadAbortRef.current?.abort();
            audio.pause();
            audio.removeEventListener('ended', listener);
            audio.removeAttribute('src');
            audioRef.current = null;
        };
    }, []);

    const closeTafsirModal = () => {
        tafsirAbortRef.current?.abort();
        tafsirAbortRef.current = null;
        setTafsirLoading(false);
        setTafsirVerse(null);
    };

    useEffect(() => {
        return registerBackHandler('quran-reader', () => {
            if (tafsirVerse) {
                closeTafsirModal();
                return true;
            }
            if (showHatimSheet) {
                setShowHatimSheet(false);
                return true;
            }
            if (showResetConfirm) {
                setShowResetConfirm(false);
                return true;
            }
            if (view === 'reader') {
                setSelectedSurahId(null);
                setView('list');
                setPlayingVerse(null);
                notifyAdTransitionOpportunity();
                return true;
            }
            return false;
        });
    }, [registerBackHandler, tafsirVerse, showHatimSheet, showResetConfirm, view]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        if (playingVerse) {
            const src = `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${playingVerse.id}.mp3`;
            if (audio.src !== src) {
                audio.src = src;
                audio.load();
            } else {
                audio.currentTime = 0;
            }
            audio.play().catch(e => {
                if (e?.name !== 'AbortError') {
                    console.error("Audio play error", e);
                    setPlayingVerse(null);
                }
            });
        } else {
            audio.pause();
            audio.currentTime = 0;
        }
    }, [playingVerse]);

    const togglePlayVerse = (globalVerseId: number) => {
        if (playingVerse && playingVerse.id === globalVerseId) {
            setPlayingVerse(null);
        } else {
            pauseAudio();
            setPlayingVerse({ id: globalVerseId, currentLoop: 1, maxLoop: loopCount });
        }
    };

    useEffect(() => {
        checkStatus();
    }, []);

    useEffect(() => {
        if (selectedSurahId) {
            loadSurahContent(selectedSurahId);
        }
    }, [selectedSurahId]);

    useEffect(() => {
        if (tafsirVerse && selectedSurahData) {
            fetchTafsir(tafsirVerse, selectedSurahData.id);
        }
    }, [tafsirSource]);

    const checkStatus = async () => {
        const exists = await checkQuranDataExists();
        if (!isMountedRef.current) return;
        setView(exists ? 'list' : 'download');
    };

    const loadSurahContent = async (id: number) => {
        try {
            const surah = await getSurahFromDB(id);
            if (surah) {
                setSelectedSurahData(surah);
                setView('reader');
                recordReadingActivity('quran');
                if (autoStartMemo) setIsMemoMode(true);
            } else {
                setView('download');
            }
        } catch (e) {
            console.error("Sure yüklenemedi", e);
        }
    };

    const fetchTafsir = async (verse: Verse, surahId: number) => {
        tafsirAbortRef.current?.abort();
        const controller = new AbortController();
        tafsirAbortRef.current = controller;
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        setTafsirLoading(true);
        setTafsirContent(null);
        try {
            const edition = tafsirSource === 'elmalili' ? 'tr.yazir' : 'tr.diyanet';
            const url = `https://api.alquran.cloud/v1/ayah/${surahId}:${verse.verse_number}/${edition}`;
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error("Veri alınamadı");
            const json = await response.json();
            if (!isMountedRef.current || controller.signal.aborted) return;

            if (
                json &&
                typeof json === 'object' &&
                !Array.isArray(json) &&
                json.data &&
                typeof json.data === 'object' &&
                !Array.isArray(json.data) &&
                typeof json.data.text === 'string' &&
                json.data.text.trim()
            ) {
                setTafsirContent(json.data.text);
            } else {
                setTafsirContent("Bu kaynak için metin bulunamadı.");
            }
        } catch (error) {
            if (!isMountedRef.current || (error instanceof Error && error.name === 'AbortError' && tafsirAbortRef.current !== controller)) {
                return;
            }
            setTafsirContent("Veriye ulaşılamadı. İnternet bağlantınızı kontrol edin.");
        } finally {
            clearTimeout(timeoutId);
            if (isMountedRef.current && tafsirAbortRef.current === controller) {
                tafsirAbortRef.current = null;
                setTafsirLoading(false);
            }
        }
    };

    const openTafsirModal = (verse: Verse) => {
        setTafsirVerse(verse);
        if (selectedSurahData) {
            fetchTafsir(verse, selectedSurahData.id);
        }
    };

    const fetchQuranJsonWithRetry = async (
        url: string,
        errorLabel: string,
        parentSignal: AbortSignal,
        timeoutMs = 90000,
        maxRetries = 1
    ): Promise<any> => {
        let lastError: unknown = null;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            if (parentSignal.aborted) {
                throw new DOMException('Aborted', 'AbortError');
            }

            const attemptController = new AbortController();
            const onParentAbort = () => attemptController.abort();
            parentSignal.addEventListener('abort', onParentAbort, { once: true });
            const attemptTimeoutId = setTimeout(() => attemptController.abort(), timeoutMs);

            try {
                const res = await fetch(url, { signal: attemptController.signal });
                if (!res.ok) {
                    throw new Error(`${errorLabel} (HTTP ${res.status})`);
                }
                const json = await res.json();
                if (!json || typeof json !== 'object' || Array.isArray(json)) {
                    throw new Error(`${errorLabel} veri biçimi geçersiz.`);
                }
                return json;
            } catch (err) {
                lastError = err;
                if (parentSignal.aborted) {
                    throw err;
                }
                if (attempt < maxRetries) {
                    await new Promise((r) => setTimeout(r, 800));
                }
            } finally {
                clearTimeout(attemptTimeoutId);
                parentSignal.removeEventListener('abort', onParentAbort);
            }
        }

        throw lastError instanceof Error ? lastError : new Error(errorLabel);
    };

    const waitMinStepAnimation = (ms: number, signal: AbortSignal) =>
        new Promise<void>((resolve, reject) => {
            if (signal.aborted) {
                reject(new DOMException('Aborted', 'AbortError'));
                return;
            }
            const timer = setTimeout(() => {
                signal.removeEventListener('abort', onAbort);
                resolve();
            }, ms);
            const onAbort = () => {
                clearTimeout(timer);
                reject(new DOMException('Aborted', 'AbortError'));
            };
            signal.addEventListener('abort', onAbort, { once: true });
        });

    const handleDownload = async () => {
        if (downloadCompleteTimerRef.current) {
            clearTimeout(downloadCompleteTimerRef.current);
            downloadCompleteTimerRef.current = null;
        }
        downloadAbortRef.current?.abort();
        const controller = new AbortController();
        downloadAbortRef.current = controller;

        setIsDownloading(true);
        setDownloadError(null);
        setDownloadProgress(0);

        try {
            setDownloadStep("Veri sunucusuna bağlanılıyor...");
            setDownloadProgress(10);

            const [arabicJson] = await Promise.all([
                fetchQuranJsonWithRetry(
                    'https://api.alquran.cloud/v1/quran/quran-uthmani',
                    'Arapça veri sunucudan alınamadı.',
                    controller.signal,
                    90000,
                    1
                ),
                waitMinStepAnimation(280, controller.signal),
            ]);
            if (!isMountedRef.current) return;

            setDownloadStep("Diyanet meali indiriliyor...");
            setDownloadProgress(40);

            const [turkishJson] = await Promise.all([
                fetchQuranJsonWithRetry(
                    'https://api.alquran.cloud/v1/quran/tr.diyanet',
                    'Türkçe veri sunucudan alınamadı.',
                    controller.signal,
                    90000,
                    1
                ),
                waitMinStepAnimation(280, controller.signal),
            ]);
            if (!isMountedRef.current) return;

            const arabicSurahs = arabicJson?.data?.surahs;
            const turkishSurahs = turkishJson?.data?.surahs;
            if (
                !Array.isArray(arabicSurahs) ||
                !Array.isArray(turkishSurahs) ||
                arabicSurahs.length !== 114 ||
                turkishSurahs.length !== 114
            ) {
                throw new Error("İndirilen Kur'an verisi eksik (114 sure doğrulaması başarısız). Kaydedilmedi.");
            }

            let totalAyahCount = 0;
            const processedData: Surah[] = arabicSurahs.map((surah: any, index: number) => {
                const trSurah = turkishSurahs[index];
                if (
                    !surah ||
                    !trSurah ||
                    typeof surah.number !== 'number' ||
                    surah.number !== trSurah.number
                ) {
                    throw new Error("Sure sırası veya numarası eşleşmiyor.");
                }

                const rawAyahs = Array.isArray(surah.ayahs) ? surah.ayahs : null;
                const trAyahs = Array.isArray(trSurah.ayahs) ? trSurah.ayahs : null;
                if (!rawAyahs || !trAyahs || rawAyahs.length === 0 || rawAyahs.length !== trAyahs.length) {
                    throw new Error(`${surah.number}. sure ayet sayıları eşleşmiyor.`);
                }

                const verses: Verse[] = rawAyahs.map((ayah: any, vIndex: number) => {
                    const trAyah = trAyahs[vIndex];
                    if (
                        !ayah ||
                        !trAyah ||
                        typeof ayah.number !== 'number' ||
                        typeof ayah.numberInSurah !== 'number' ||
                        typeof ayah.text !== 'string' ||
                        !ayah.text.trim() ||
                        typeof trAyah.text !== 'string' ||
                        !trAyah.text.trim()
                    ) {
                        throw new Error(`${surah.number}. sure ${vIndex + 1}. ayet verisi geçersiz.`);
                    }
                    totalAyahCount += 1;
                    return {
                        id: ayah.number,
                        surah_id: surah.number,
                        verse_number: ayah.numberInSurah,
                        arabic: ayah.text,
                        turkish: trAyah.text
                    };
                });

                const meta = SURAH_META.find(m => m.id === surah.number);
                return {
                    id: surah.number,
                    name: meta ? meta.name : surah.englishName,
                    slug: meta ? meta.name.toLowerCase() : String(surah.englishName || '').toLowerCase(),
                    verse_count: verses.length,
                    verses
                };
            });

            if (processedData.length !== 114 || totalAyahCount !== 6236) {
                throw new Error(
                    `Kur'an bütünlük kontrolü başarısız (${processedData.length} sure, ${totalAyahCount} ayet). Lütfen tekrar deneyin.`
                );
            }

            setDownloadStep(`Veritabanına işleniyor (${processedData.length} sure)...`);
            setDownloadProgress(70);

            await Promise.all([
                saveQuranToDB(processedData),
                waitMinStepAnimation(320, controller.signal),
            ]);
            if (!isMountedRef.current) return;

            setDownloadProgress(100);
            setDownloadStep("Tamamlandı");

            if (vibrationEnabled && navigator.vibrate) navigator.vibrate([100, 50, 100]);

            downloadCompleteTimerRef.current = setTimeout(() => {
                downloadCompleteTimerRef.current = null;
                if (!isMountedRef.current) return;
                setIsDownloading(false);
                setView('list');
            }, 800);
        } catch (err) {
            if (!isMountedRef.current) return;
            if (err instanceof Error && err.name === 'AbortError') {
                setDownloadError("İndirme zaman aşımına uğradı veya iptal edildi. Lütfen tekrar deneyin.");
            } else if (err instanceof Error && err.message && !err.message.includes('Failed to fetch')) {
                setDownloadError(err.message);
            } else {
                setDownloadError("İndirme başarısız oldu. İnternet bağlantınızı kontrol edin.");
            }
            setIsDownloading(false);
        } finally {
            if (downloadAbortRef.current === controller) {
                downloadAbortRef.current = null;
            }
        }
    };

    const confirmResetData = async () => {
        setShowResetConfirm(false);
        await clearQuranDB();
        setView('download');
    };

    const handleCopyVerse = async (verse: Verse, surahName: string) => {
        const juzNo = getJuzNumberForAyah(verse.surah_id, verse.verse_number);
        const text = `"${verse.turkish}"\n\n${surahName} Suresi, ${verse.verse_number}. Ayet (${juzNo}. Cüz)`;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedVerseId(verse.id);
            setTimeout(() => setCopiedVerseId(null), 1600);
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
        } catch {
            // Clipboard permission denied or unavailable
        }
    };

    const handleChangeReadingMode = (nextMode: QuranReadingMode) => {
        setReadingMode(nextMode);
        try {
            localStorage.setItem(READING_MODE_STORAGE_KEY, nextMode);
        } catch {
            // Ignore storage write errors
        }
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(15);
    };

    const triggerShare = async (title: string, text: string) => {
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
        try {
            await Share.share({
                title,
                text,
                dialogTitle: title,
            });
            return;
        } catch (err: any) {
            const msg = String(err?.message || err || '').toLowerCase();
            if (msg.includes('cancel') || msg.includes('abort')) {
                return;
            }
        }
        try {
            await navigator.clipboard.writeText(text);
            setShareFeedback('Paylaşım metni panoya kopyalandı');
            setTimeout(() => setShareFeedback(null), 2200);
        } catch {
            setShareFeedback('Paylaşım başlatılamadı');
            setTimeout(() => setShareFeedback(null), 2200);
        }
    };

    const handleShareVerse = (verse: Verse, surahData: Surah) => {
        const juzNo = getJuzNumberForAyah(surahData.id, verse.verse_number);
        const title = `${surahData.name} Suresi, ${verse.verse_number}. Ayet`;
        const parts = [
            verse.arabic ? verse.arabic : null,
            `"${verse.turkish}"`,
            `${surahData.name} Suresi · ${verse.verse_number}. Ayet · ${juzNo}. Cüz`,
            '— Mümin Rehberi',
        ].filter(Boolean);
        triggerShare(title, parts.join('\n\n'));
    };

    const handleShareReadingInfo = (surahData: Surah) => {
        const juzLabel = getSurahJuzRangeLabel(surahData);
        const overallPct = Math.min(100, Math.round((hatim.totalPagesRead / TOTAL_QURAN_PAGES) * 100));
        const openingVerse = surahData.verses?.[0];
        const title = `${surahData.name} Suresi (${juzLabel})`;
        const lines = [
            `Şu an Kur'an-ı Kerim okuyorum: ${surahData.name} Suresi (${surahData.id}. Sure · ${juzLabel} · ${surahData.verse_count} Ayet)`,
            openingVerse ? `"${openingVerse.turkish}"` : null,
            `Hatim İlerlemem: ${hatim.totalPagesRead}/${TOTAL_QURAN_PAGES} Sayfa (%${overallPct})`,
            '— Mümin Rehberi',
        ].filter(Boolean);
        triggerShare(title, lines.join('\n\n'));
    };

    const adjustHatimPages = (delta: number, surahId?: number) => {
        const nextTotal = Math.max(0, Math.min(TOTAL_QURAN_PAGES, hatim.totalPagesRead + delta));
        const actualDelta = nextTotal - hatim.totalPagesRead;
        const nextToday = Math.max(0, hatim.todayPagesRead + actualDelta);
        const updated = saveHatimProgress({
            ...hatim,
            totalPagesRead: nextTotal,
            todayPagesRead: nextToday,
            lastSurahId: surahId ?? hatim.lastSurahId,
        });
        setHatim(updated);
        if (actualDelta > 0) {
            recordReadingActivity('quran');
        }
        if (vibrationEnabled && navigator.vibrate) {
            navigator.vibrate(actualDelta > 0 ? 25 : 15);
        }
    };

    const handleStartNewHatim = () => {
        const updated = saveHatimProgress({
            ...hatim,
            totalPagesRead: 0,
            completedHatims: (hatim.completedHatims || 0) + 1,
        });
        setHatim(updated);
        if (vibrationEnabled && navigator.vibrate) {
            navigator.vibrate([30, 30, 50]);
        }
    };

    const openHatimGoalSheet = () => {
        setGoalUnitDraft(hatim.dailyGoalUnit);
        setGoalAmountDraft(String(hatim.dailyGoalAmount));
        setCurrentPageDraft(String(hatim.totalPagesRead));
        setShowHatimSheet(true);
    };

    const handleSaveHatimGoal = (e: React.FormEvent) => {
        e.preventDefault();
        const normalizedAmountRaw = Number(goalAmountDraft.replace(',', '.'));
        const safeGoalAmount = goalUnitDraft === 'juz'
            ? Math.max(0.5, Math.min(30, Number.isFinite(normalizedAmountRaw) ? normalizedAmountRaw : 1))
            : Math.max(1, Math.min(TOTAL_QURAN_PAGES, Math.round(Number.isFinite(normalizedAmountRaw) ? normalizedAmountRaw : 10)));

        const parsedPage = Math.round(Number(currentPageDraft));
        const safeTotalPage = Math.max(0, Math.min(TOTAL_QURAN_PAGES, Number.isFinite(parsedPage) ? parsedPage : hatim.totalPagesRead));

        const updated = saveHatimProgress({
            ...hatim,
            dailyGoalUnit: goalUnitDraft,
            dailyGoalAmount: safeGoalAmount,
            totalPagesRead: safeTotalPage,
        });
        setHatim(updated);
        setShowHatimSheet(false);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
    };

    if (view === 'loading') {
        return (
            <div className="h-full flex items-center justify-center bg-warm-200 dark:bg-slate-950 text-emerald-600 dark:text-emerald-400">
                <Loader2 className="animate-spin" size={28} />
            </div>
        );
    }

    if (view === 'download') {
        return (
            <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
                <div className="flex items-center justify-between px-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0" style={{ paddingTop: "calc(max(var(--sat, 0px), 10px))", paddingBottom: "10px" }}>
                    <button
                        onClick={onBack}
                        aria-label="Geri"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                    >
                        <AppIcon icon={ChevronLeft} sizeName="md" />
                    </button>
                    <span className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                        Kur'an-ı Kerim
                    </span>
                    <div className="w-11" />
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col items-center p-6 text-center">
                    <div className="w-full max-w-xs space-y-6 my-auto">
                        <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-warm-100 dark:bg-slate-900">
                            <img
                                src={mushafPaperHeaderImg}
                                alt="Mushaf Kağıdı"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                            <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                                <AppIcon icon={downloadError ? WifiOff : Download} sizeName="sm" />
                                <span className="text-xs font-medium">Çevrimdışı Kur'an Paketi</span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <h2 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50">
                                Kur'an Veri Paketi
                            </h2>
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                Arapça hat ve Diyanet meali çevrimdışı hızlı okuma için cihazınıza tek seferlik indirilir.
                            </p>
                        </div>

                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] px-4 py-3 flex justify-between items-center text-sm">
                            <span className="text-slate-600 dark:text-slate-400">Paket boyutu</span>
                            <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">~4 MB</span>
                        </div>

                        {!isDownloading ? (
                            <button
                                onClick={handleDownload}
                                className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                            >
                                <AppIcon icon={Download} sizeName="sm" />
                                <span>Verileri İndir</span>
                            </button>
                        ) : (
                            <div className="w-full limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow">
                                <div className="flex justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2 tabular-nums">
                                    <span className="truncate pr-2">{downloadStep}</span>
                                    <span>%{downloadProgress}</span>
                                </div>
                                <div className="w-full h-2.5 bg-warm-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300 ease-out"
                                        style={{ width: `${downloadProgress}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {downloadError && (
                            <div className="text-rose-700 dark:text-rose-300 text-xs font-medium bg-rose-50 dark:bg-rose-950/30 p-3 rounded-xl border border-rose-200 dark:border-rose-900/40 flex items-center gap-2 text-left">
                                <AppIcon icon={AlertTriangle} sizeName="sm" className="shrink-0" />
                                <span>{downloadError}</span>
                            </div>
                        )}

                        <p className="text-xs text-slate-500 dark:text-slate-500">
                            Kaynak: Diyanet İşleri Başkanlığı Meali · alquran.cloud
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (view === 'reader' && selectedSurahData) {
        const modeStyles = READING_MODES[readingMode];
        const juzRangeLabel = getSurahJuzRangeLabel(selectedSurahData);

        return (
            <div className={`h-full flex flex-col overflow-hidden transition-colors duration-200 ${modeStyles.canvas}`}>
                {/* Reader Top Bar */}
                <div
                    className={`flex items-center justify-between px-3 backdrop-blur-md border-b shrink-0 z-50 sticky top-0 transition-colors duration-200 ${modeStyles.header}`}
                    style={{ paddingTop: "calc(max(var(--sat, 0px), 10px))", paddingBottom: "10px" }}
                >
                    <div className="w-[92px] flex items-center justify-start shrink-0">
                        <button
                            onClick={() => {
                                setSelectedSurahId(null);
                                setView('list');
                                setPlayingVerse(null);
                                notifyAdTransitionOpportunity();
                            }}
                            aria-label="Sure listesine dön"
                            className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all shrink-0 ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={ChevronLeft} sizeName="md" />
                        </button>
                    </div>

                    <div className="flex flex-col justify-center text-center truncate flex-1 px-2">
                        <h2 className={`font-display text-lg font-medium leading-tight truncate ${modeStyles.title}`}>
                            {selectedSurahData.name} Suresi
                        </h2>
                        <span className={`text-xs font-mono tabular-nums truncate ${modeStyles.muted}`}>
                            {selectedSurahData.id}. Sure · {juzRangeLabel} · {selectedSurahData.verse_count} Ayet
                        </span>
                    </div>

                    <div className="w-[92px] flex items-center justify-end gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={() => handleShareReadingInfo(selectedSurahData)}
                            aria-label="Sure ve cüz bilgisini paylaş"
                            className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all shrink-0 ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={Share2} size={19} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsMemoMode(!isMemoMode)}
                            aria-label="Ezber modu"
                            className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all shrink-0 ${
                                isMemoMode
                                    ? 'bg-emerald-600 text-white'
                                    : modeStyles.iconBtn
                            }`}
                        >
                            <AppIcon icon={Brain} sizeName="md" />
                        </button>
                    </div>
                </div>

                {/* Inline Share Feedback Banner */}
                <AnimatePresence>
                    {shareFeedback && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            className="fixed left-1/2 -translate-x-1/2 z-[160] max-w-[calc(100vw-32px)] truncate px-4 py-2 rounded-[10px] bg-emerald-700 text-white text-xs font-semibold shadow-lg whitespace-nowrap"
                            style={{ top: "calc(max(var(--sat, 0px), 10px) + 58px)" }}
                        >
                            {shareFeedback}
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Mushaf Scrollable Reading Surface */}
                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-28">
                    {/* Okuma Modu (Günışığı / Sepia / Gece) & Paylaşım Çubuğu */}
                    <div className="px-5 pt-3.5 pb-1">
                        <div className="flex items-center justify-between gap-2">
                            <div
                                role="group"
                                aria-label="Okuma modu"
                                className={`flex-1 p-1 rounded-[10px] border grid grid-cols-3 gap-1 transition-colors ${modeStyles.toolbarTrack}`}
                            >
                                {([
                                    { key: 'daylight', label: 'Günışığı', Icon: Sun },
                                    { key: 'sepia', label: 'Sepia', Icon: Feather },
                                    { key: 'night', label: 'Gece', Icon: Moon },
                                ] as const).map(({ key, label, Icon }) => {
                                    const active = readingMode === key;
                                    const swatchClass = READING_MODES[key].swatch;
                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => handleChangeReadingMode(key)}
                                            aria-pressed={active}
                                            className={`min-h-[38px] px-2 rounded-[8px] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                                                active ? modeStyles.toolbarActive : modeStyles.toolbarInactive
                                            }`}
                                        >
                                            <span className={`w-3 h-3 rounded-full border shrink-0 ${swatchClass}`} />
                                            <AppIcon icon={Icon} size={13} className="shrink-0 hidden min-[370px]:inline-flex" />
                                            <span>{label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Architectural Surah Header Banner */}
                    <div className="px-5 pt-3 pb-2">
                        <div className={`relative rounded-[10px] overflow-hidden border arch-soft-shadow px-5 py-5 text-center transition-colors ${modeStyles.card} ${modeStyles.cardBorder}`}>
                            <img
                                src={mushafPaperHeaderImg}
                                alt="Sure Başlığı"
                                referrerPolicy="no-referrer"
                                className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${modeStyles.bannerImgOpacity}`}
                            />
                            <div className="relative z-10">
                                {selectedSurahData.id === 9 ? (
                                    <>
                                        <p className={`font-arabic text-2xl mb-1 ${modeStyles.arabic}`}>
                                            أَعُوذُ بِاللّٰهِ مِنَ الشَّيْطَانِ الرَّجِيمِ
                                        </p>
                                        <p className={`text-xs ${modeStyles.muted}`}>
                                            Tevbe Suresi besmelesiz başlar
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <p className={`font-arabic text-2xl mb-1 ${modeStyles.arabic}`}>
                                            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ
                                        </p>
                                        <p className={`text-xs ${modeStyles.muted}`}>
                                            Rahmân ve Rahîm olan Allah&apos;ın adıyla
                                        </p>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className={`divide-y px-5 ${modeStyles.divider}`}>
                        {selectedSurahData.verses && selectedSurahData.verses.length > 0 ? (
                            selectedSurahData.verses.map((verse) => {
                                const isPlayingThis = playingVerse?.id === verse.id;
                                const isCopied = copiedVerseId === verse.id;
                                const juzNo = getJuzNumberForAyah(selectedSurahData.id, verse.verse_number);

                                return (
                                    <article
                                        key={verse.id}
                                        className={`py-6 transition-colors ${
                                            isPlayingThis ? `${modeStyles.activeHighlight} -mx-5 px-5` : ''
                                        }`}
                                    >
                                        {/* Verse Action Bar */}
                                        <div className="flex items-center justify-between gap-2 mb-5">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${modeStyles.accentText}`}>
                                                    {selectedSurahData.id}:{verse.verse_number} · {juzNo}. Cüz
                                                </span>

                                                {isMemoMode && (
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePlayVerse(verse.id)}
                                                        className={`min-h-[36px] px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                                            isPlayingThis
                                                                ? 'bg-rose-500/15 text-rose-500'
                                                                : `${modeStyles.card} border ${modeStyles.cardBorder} ${modeStyles.title}`
                                                        }`}
                                                    >
                                                        <AppIcon icon={isPlayingThis ? StopCircle : PlayCircle} size={15} />
                                                        <span>
                                                            {isPlayingThis
                                                                ? (playingVerse.maxLoop === 0 ? '∞' : `${playingVerse.currentLoop}/${playingVerse.maxLoop}`)
                                                                : 'Dinle'}
                                                        </span>
                                                    </button>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => openTafsirModal(verse)}
                                                    className={`min-h-[40px] px-2.5 rounded-[8px] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${modeStyles.iconBtn}`}
                                                >
                                                    <AppIcon icon={BookOpen} size={14} />
                                                    <span>Tefsir</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleShareVerse(verse, selectedSurahData)}
                                                    aria-label="Ayeti paylaş"
                                                    className={`min-h-[40px] px-2.5 rounded-[8px] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${modeStyles.iconBtn}`}
                                                >
                                                    <AppIcon icon={Share2} size={14} />
                                                    <span>Paylaş</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopyVerse(verse, selectedSurahData.name)}
                                                    aria-label="Ayeti kopyala"
                                                    className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center transition-colors ${modeStyles.iconBtn}`}
                                                >
                                                    <AppIcon icon={isCopied ? Check : Copy} size={15} className={isCopied ? modeStyles.accentText : ''} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Arabic Calligraphy */}
                                        {verse.arabic && (
                                            <p
                                                dir="rtl"
                                                className={`text-right font-arabic text-[clamp(1.7rem,5vw,2.35rem)] leading-[2.55] mb-5 transition-all duration-200 ${modeStyles.arabic} ${
                                                    isMemoMode && blurArabic ? 'blur-md opacity-25 hover:blur-0 hover:opacity-100 select-none' : ''
                                                }`}
                                            >
                                                {verse.arabic}
                                                <span className={`inline-flex items-center justify-center mx-1.5 align-middle text-2xl ${modeStyles.badgeBorder}`}>
                                                    ﴿<span className={`text-xs font-mono mx-0.5 tabular-nums ${modeStyles.title}`}>{verse.verse_number}</span>﴾
                                                </span>
                                            </p>
                                        )}

                                        {/* Turkish Meal */}
                                        <p
                                            className={`text-[15px] leading-[1.75] transition-all duration-200 ${modeStyles.meal} ${
                                                isMemoMode && blurTurkish ? 'blur-md opacity-25 hover:blur-0 hover:opacity-100 select-none' : ''
                                            }`}
                                        >
                                            {verse.turkish}
                                        </p>
                                    </article>
                                );
                            })
                        ) : (
                            <div className="flex flex-col items-center justify-center py-16 text-center">
                                <AppIcon icon={AlertTriangle} sizeName="xl" className="text-gold-500 mb-3" />
                                <h3 className={`font-display text-lg font-medium mb-1 ${modeStyles.title}`}>Veri Bulunamadı</h3>
                                <p className={`text-sm ${modeStyles.muted}`}>Sure içeriği yüklenemedi. Listeden verileri sıfırlayıp yeniden indirebilirsiniz.</p>
                            </div>
                        )}
                    </div>

                    <div className="px-5 pt-5">
                        {(() => {
                            const estPages = getEstimatedSurahPages(selectedSurahData.id);
                            const isLogged = surahLoggedId === selectedSurahData.id;
                            const overallPct = Math.round((hatim.totalPagesRead / TOTAL_QURAN_PAGES) * 100);
                            return (
                                <div className={`rounded-[12px] border arch-soft-shadow p-4 space-y-3 transition-colors ${modeStyles.card} ${modeStyles.cardBorder}`}>
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h4 className={`font-display text-sm font-medium ${modeStyles.title}`}>
                                                Hatmi İlerlemeye İşle
                                            </h4>
                                            <p className={`text-xs ${modeStyles.muted}`}>
                                                {selectedSurahData.name} Suresi · ~{estPages} Sayfa · Hatim %{overallPct}
                                            </p>
                                        </div>
                                        <span className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${modeStyles.accentText}`}>
                                            {hatim.totalPagesRead}/{TOTAL_QURAN_PAGES}
                                        </span>
                                    </div>
                                    <div className={`w-full h-1.5 rounded-full overflow-hidden ${modeStyles.sheetInset}`}>
                                        <div
                                            className="h-full bg-emerald-600 transition-all duration-300"
                                            style={{ width: `${overallPct}%` }}
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                adjustHatimPages(estPages, selectedSurahData.id);
                                                setSurahLoggedId(selectedSurahData.id);
                                                setTimeout(() => setSurahLoggedId(null), 2500);
                                            }}
                                            className={`flex-1 min-h-[44px] rounded-[9px] text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.99] ${
                                                isLogged
                                                    ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-600'
                                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                            }`}
                                        >
                                            <AppIcon icon={isLogged ? Check : Plus} size={15} />
                                            <span>
                                                {isLogged
                                                    ? `Hatme Eklendi (+${estPages} Sayfa)`
                                                    : `Okundu İşaretle (+${estPages} Sayfa)`}
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleShareReadingInfo(selectedSurahData)}
                                            aria-label="Sure bilgisini paylaş"
                                            className={`min-h-[44px] px-3.5 rounded-[9px] border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all ${modeStyles.sheetInset} ${modeStyles.title}`}
                                        >
                                            <AppIcon icon={Share2} size={15} />
                                            <span>Paylaş</span>
                                        </button>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>

                    <div className={`text-center py-6 text-xs ${modeStyles.muted}`}>
                        Diyanet İşleri Başkanlığı Meali
                    </div>
                </div>

                {/* Memorization Floating Sheet */}
                <AnimatePresence>
                    {isMemoMode && (
                        <motion.div
                            initial={{ y: 24, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 24, opacity: 0 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            className={`absolute bottom-3 left-3 right-3 rounded-[10px] border p-4 arch-soft-shadow z-30 ${modeStyles.sheetBg}`}
                        >
                            <div className={`flex justify-between items-center pb-3 mb-3 border-b ${modeStyles.cardBorder}`}>
                                <div className={`flex items-center gap-2 font-medium text-sm ${modeStyles.title}`}>
                                    <AppIcon icon={Brain} sizeName="sm" className={modeStyles.accentText} />
                                    <span>Ezber Çalışma Paneli</span>
                                </div>
                                <button
                                    onClick={() => setIsMemoMode(false)}
                                    className={`min-w-[36px] min-h-[36px] rounded-[7px] flex items-center justify-center ${modeStyles.iconBtn}`}
                                >
                                    <AppIcon icon={X} sizeName="sm" />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2 mb-3">
                                <button
                                    onClick={() => setBlurArabic(!blurArabic)}
                                    className={`min-h-[44px] flex items-center justify-center gap-2 rounded-[8px] text-xs font-medium border transition-colors ${
                                        blurArabic
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : `${modeStyles.sheetInset} ${modeStyles.title}`
                                    }`}
                                >
                                    <AppIcon icon={blurArabic ? EyeOff : Eye} size={15} />
                                    <span>Arapça Gizle</span>
                                </button>
                                <button
                                    onClick={() => setBlurTurkish(!blurTurkish)}
                                    className={`min-h-[44px] flex items-center justify-center gap-2 rounded-[8px] text-xs font-medium border transition-colors ${
                                        blurTurkish
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : `${modeStyles.sheetInset} ${modeStyles.title}`
                                    }`}
                                >
                                    <AppIcon icon={blurTurkish ? EyeOff : Eye} size={15} />
                                    <span>Meali Gizle</span>
                                </button>
                            </div>

                            <div className={`flex items-center gap-3 p-2 rounded-[8px] border ${modeStyles.sheetInset}`}>
                                <div className={`flex items-center gap-1.5 pl-2 ${modeStyles.muted}`}>
                                    <AppIcon icon={Repeat} size={15} />
                                    <span className="text-xs font-medium">Tekrar</span>
                                </div>
                                <div className="flex-1 flex gap-1.5">
                                    {[1, 3, 10, 0].map(c => (
                                        <button
                                            key={c}
                                            onClick={() => setLoopCount(c)}
                                            className={`flex-1 min-h-[36px] rounded-[7px] text-xs font-mono font-medium transition-colors ${
                                                loopCount === c
                                                    ? 'bg-emerald-600 text-white'
                                                    : `${modeStyles.card} ${modeStyles.title} border ${modeStyles.cardBorder}`
                                            }`}
                                        >
                                            {c === 0 ? '∞' : `${c}x`}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Tafsir / Meal Bottom Sheet */}
                <PortalSheet
                    isOpen={Boolean(tafsirVerse)}
                    onClose={closeTafsirModal}
                    maxWidthClass="max-w-[480px] sm:max-w-[600px]"
                    heightClass="h-[min(84dvh,calc(var(--vvh,100dvh)-16px))]"
                    sheetClassName={`px-5 pt-3 pb-4 border-t arch-soft-shadow ${modeStyles.sheetBg}`}
                    ariaLabel="Tefsir ve Meal"
                >
                    {tafsirVerse && (
                        <>
                            <div className="w-10 h-1 bg-slate-400/50 rounded-full mx-auto mb-3 shrink-0" />

                            <div className="flex justify-between items-start mb-4 shrink-0 gap-2">
                                <div className="min-w-0">
                                    <h3 className={`font-display text-xl font-medium ${modeStyles.title}`}>
                                        Tefsir ve Meal
                                    </h3>
                                    <p className={`text-xs mt-0.5 truncate ${modeStyles.muted}`}>
                                        {selectedSurahData?.name} Suresi · {tafsirVerse.verse_number}. Ayet
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={closeTafsirModal}
                                    aria-label="Kapat"
                                    className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center border shrink-0 ${modeStyles.sheetInset} ${modeStyles.title}`}
                                >
                                    <AppIcon icon={X} sizeName="md" />
                                </button>
                            </div>

                            {/* Segmented Source Switcher */}
                            <div className={`p-1 rounded-[8px] border flex gap-1 mb-4 shrink-0 ${modeStyles.toolbarTrack}`}>
                                <button
                                    type="button"
                                    onClick={() => setTafsirSource('elmalili')}
                                    className={`flex-1 min-h-[40px] rounded-[7px] text-xs font-medium transition-colors ${
                                        tafsirSource === 'elmalili'
                                            ? modeStyles.toolbarActive
                                            : modeStyles.toolbarInactive
                                    }`}
                                >
                                    Elmalılı Hamdi Yazır
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setTafsirSource('diyanet')}
                                    className={`flex-1 min-h-[40px] rounded-[7px] text-xs font-medium transition-colors ${
                                        tafsirSource === 'diyanet'
                                            ? modeStyles.toolbarActive
                                            : modeStyles.toolbarInactive
                                    }`}
                                >
                                    Diyanet İşleri
                                </button>
                            </div>

                            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-6">
                                {tafsirLoading ? (
                                    <div className={`flex flex-col items-center justify-center py-16 ${modeStyles.muted}`}>
                                        <AppIcon icon={Loader2} className="animate-spin mb-2.5 text-emerald-600" sizeName="lg" />
                                        <p className="text-xs font-medium">Kaynak yükleniyor</p>
                                    </div>
                                ) : (
                                    <div className={`p-5 rounded-[10px] border ${modeStyles.sheetInset}`}>
                                        <p className={`whitespace-pre-wrap leading-[1.85] text-[15px] ${modeStyles.meal}`}>
                                            {tafsirContent}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </PortalSheet>
            </div>
        );
    }

    const filteredSurahList = SURAH_META.filter(s =>
        normalizeTurkishSearch(s.name).includes(normalizeTurkishSearch(searchTerm))
    );

    const dailyGoalPages = getDailyGoalPages(hatim);
    const hatimOverallPct = Math.min(100, Math.round((hatim.totalPagesRead / TOTAL_QURAN_PAGES) * 100));
    const dailyGoalPct = Math.min(100, Math.round((hatim.todayPagesRead / dailyGoalPages) * 100));
    const isDailyGoalComplete = hatim.todayPagesRead >= dailyGoalPages;
    const isHatimComplete = hatim.totalPagesRead >= TOTAL_QURAN_PAGES;
    const currentJuz = getCurrentJuzNumber(hatim.totalPagesRead);
    const remainingPages = Math.max(0, TOTAL_QURAN_PAGES - hatim.totalPagesRead);
    const estimatedDaysLeft = remainingPages === 0 ? 0 : Math.ceil(remainingPages / dailyGoalPages);
    const customStepLabel = hatim.dailyGoalUnit === 'juz' ? '+1 Cüz' : `+${dailyGoalPages} Syf`;
    const customStepPages = hatim.dailyGoalUnit === 'juz' ? PAGES_PER_JUZ : dailyGoalPages;

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
            {/* Compact Top Bar */}
            <div
                className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-50 sticky top-0"
                style={{ paddingTop: "calc(max(var(--sat, 0px), 10px))", paddingBottom: "10px" }}
            >
                <button
                    onClick={onBack}
                    aria-label="Geri"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <AppIcon icon={ChevronLeft} sizeName="md" />
                </button>
                <div className="text-center truncate flex-1 px-2">
                    <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        Kur'an-ı Kerim
                    </h2>
                    {autoStartMemo && (
                        <span className="text-xs text-emerald-700 dark:text-emerald-400">Hıfz ve Talim Modu</span>
                    )}
                </div>
                <button
                    onClick={() => setShowResetConfirm(true)}
                    aria-label="Veriyi sıfırla"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <AppIcon icon={RefreshCcw} size={18} />
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pt-4 pb-8 space-y-4">
                {/* Hatmi İlerleme Card */}
                <section className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 arch-soft-shadow rounded-[12px] p-4 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                <AppIcon icon={isHatimComplete ? Award : Target} size={18} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-50 leading-tight">
                                    Hatmi İlerleme
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                    {formatGoalSummary(hatim)}
                                    {!isHatimComplete && ` · ~${estimatedDaysLeft} gün kaldı`}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={openHatimGoalSheet}
                            className="min-h-[42px] px-3 rounded-[8px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                        >
                            <AppIcon icon={Sliders} size={13} />
                            <span>Hedef</span>
                        </button>
                    </div>

                    {/* Overall Hatim Progress Bar */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                                Genel Hatim · {currentJuz}. Cüz
                                {hatim.completedHatims > 0 && ` (${hatim.completedHatims} Hatim)`}
                            </span>
                            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                {hatim.totalPagesRead}/{TOTAL_QURAN_PAGES} Syf (%{hatimOverallPct})
                            </span>
                        </div>
                        <div className="w-full h-2.5 bg-warm-200 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full transition-all duration-300"
                                style={{ width: `${hatimOverallPct}%` }}
                            />
                        </div>
                    </div>

                    {/* Daily Goal Progress Bar */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                                Bugünkü Hedef
                            </span>
                            <span className={`font-mono font-semibold tabular-nums flex items-center gap-1 ${
                                isDailyGoalComplete
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-700 dark:text-slate-300'
                            }`}>
                                {isDailyGoalComplete && <AppIcon icon={Check} size={13} />}
                                <span>
                                    {hatim.dailyGoalUnit === 'juz'
                                        ? `${(hatim.todayPagesRead / PAGES_PER_JUZ).toFixed(1).replace('.', ',')} / ${String(hatim.dailyGoalAmount).replace('.', ',')} Cüz`
                                        : `${hatim.todayPagesRead} / ${dailyGoalPages} Sayfa`}
                                </span>
                            </span>
                        </div>
                        <div className="w-full h-2 bg-warm-200 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                    isDailyGoalComplete
                                        ? 'bg-emerald-600 dark:bg-emerald-400'
                                        : 'bg-amber-500 dark:bg-amber-400'
                                }`}
                                style={{ width: `${dailyGoalPct}%` }}
                            />
                        </div>
                    </div>

                    {/* Quick Logging Controls */}
                    {isHatimComplete ? (
                        <button
                            type="button"
                            onClick={handleStartNewHatim}
                            className="w-full min-h-[44px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                        >
                            <AppIcon icon={Award} size={15} />
                            <span>Hatim Tamamlandı — Yeni Hatim Başlat</span>
                        </button>
                    ) : (
                        <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                                type="button"
                                onClick={() => adjustHatimPages(hatim.dailyGoalUnit === 'juz' ? -10 : -1)}
                                disabled={hatim.totalPagesRead <= 0}
                                aria-label="Sayfa azalt"
                                className="w-[44px] min-h-[44px] rounded-[8px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                            >
                                <AppIcon icon={Minus} size={15} />
                            </button>

                            {hatim.dailyGoalUnit === 'juz' ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => adjustHatimPages(10)}
                                        className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-[8px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
                                    >
                                        <span>+½ Cüz</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => adjustHatimPages(PAGES_PER_JUZ)}
                                        className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform"
                                    >
                                        <AppIcon icon={Target} size={13} className="shrink-0" />
                                        <span className="truncate">+1 Cüz</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    {dailyGoalPages !== 1 && (
                                        <button
                                            type="button"
                                            onClick={() => adjustHatimPages(1)}
                                            className="flex-1 min-w-0 min-h-[44px] px-2 rounded-[8px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap active:scale-95 transition-transform"
                                        >
                                            +1 Syf
                                        </button>
                                    )}
                                    {dailyGoalPages !== 5 && (
                                        <button
                                            type="button"
                                            onClick={() => adjustHatimPages(5)}
                                            className="flex-1 min-w-0 min-h-[44px] px-2 rounded-[8px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap active:scale-95 transition-transform"
                                        >
                                            +5 Syf
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => adjustHatimPages(customStepPages)}
                                        className="flex-[1.25] min-w-0 min-h-[44px] px-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap active:scale-95 transition-transform"
                                    >
                                        <AppIcon icon={Target} size={13} className="shrink-0" />
                                        <span className="truncate">{customStepLabel}</span>
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </section>

                {/* Search Input */}
                <div className="relative">
                    <AppIcon icon={Search} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" sizeName="sm" />
                    <input
                        type="text"
                        enterKeyHint="search"
                        autoComplete="off"
                        autoCorrect="off"
                        placeholder="Sure ara (ör. Yasin, Mülk)..."
                        value={searchTerm}
                        onFocus={(e) => {
                            const t = e.currentTarget;
                            setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                        }}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-10 min-h-[46px] limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] text-slate-900 dark:text-slate-100 focus:border-emerald-600 outline-none transition-colors placeholder:text-slate-400 text-sm"
                    />
                    {searchTerm && (
                        <button
                            type="button"
                            data-keep-keyboard="true"
                            onClick={() => setSearchTerm("")}
                            aria-label="Aramayı temizle"
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        >
                            <AppIcon icon={X} sizeName="sm" />
                        </button>
                    )}
                </div>

                {/* Editorial Surah Index */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {filteredSurahList.map((surah) => (
                        <button
                            key={surah.id}
                            onClick={() => setSelectedSurahId(surah.id)}
                            className="w-full flex items-center justify-between px-4 min-h-[60px] limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] hover:bg-warm-100/70 dark:hover:bg-slate-800/60 active:bg-warm-100 dark:active:bg-slate-800 transition-colors text-left"
                        >
                            <div className="flex items-center gap-3.5 min-w-0">
                                <span className="w-7 text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                                    {String(surah.id).padStart(3, '0')}
                                </span>
                                <div className="min-w-0">
                                    <span className="font-display text-base font-medium text-slate-900 dark:text-slate-100 block truncate">
                                        {surah.name}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                    {surah.verse_count} Ayet
                                </span>
                                <AppIcon icon={ChevronRight} sizeName="sm" className="text-slate-400" />
                            </div>
                        </button>
                    ))}

                    {filteredSurahList.length === 0 && (
                        <div className="md:col-span-2 text-center py-12 text-slate-500 text-sm limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 rounded-[10px]">
                            Aramanızla eşleşen sure bulunamadı.
                        </div>
                    )}
                </div>
            </div>

            {/* Hatim Goal & Position Settings Bottom Sheet */}
            <PortalSheet
                isOpen={showHatimSheet}
                onClose={() => setShowHatimSheet(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[560px]"
                heightClass="max-h-[min(88dvh,calc(var(--vvh,100dvh)-16px))]"
                ariaLabel="Hatmi İlerleme Hedefi"
            >
                <form
                    onSubmit={handleSaveHatimGoal}
                    className="flex flex-col flex-1 min-h-0 overflow-hidden"
                >
                    <div className="px-5 pt-3 pb-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight">
                                    Hatmi İlerleme Hedefi
                                </h3>
                                <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                                    Günlük cüz veya sayfa hedefinizi belirleyin
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowHatimSheet(false)}
                                aria-label="Kapat"
                                className="min-w-[44px] min-h-[44px] bg-warm-100 dark:bg-slate-800 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
                            >
                                <AppIcon icon={X} sizeName="md" />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
                        {/* Goal Unit Segmented Toggle */}
                        <div className="bg-warm-200 dark:bg-slate-800 p-1 rounded-[10px] grid grid-cols-2 gap-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setGoalUnitDraft('page');
                                    if (Number(goalAmountDraft) <= 3 && goalUnitDraft === 'juz') {
                                        setGoalAmountDraft(String(Math.max(1, Math.round(Number(goalAmountDraft) * PAGES_PER_JUZ))));
                                    }
                                }}
                                className={`min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors ${
                                    goalUnitDraft === 'page'
                                        ? 'bg-warm-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                                        : 'text-slate-600 dark:text-slate-400'
                                }`}
                            >
                                Sayfa Hedefi
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setGoalUnitDraft('juz');
                                    if (Number(goalAmountDraft) > 5 && goalUnitDraft === 'page') {
                                        setGoalAmountDraft('1');
                                    }
                                }}
                                className={`min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors ${
                                    goalUnitDraft === 'juz'
                                        ? 'bg-warm-50 dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-sm'
                                        : 'text-slate-600 dark:text-slate-400'
                                }`}
                            >
                                Cüz Hedefi
                            </button>
                        </div>

                        {/* Presets */}
                        <div className="space-y-2">
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                                {goalUnitDraft === 'juz' ? 'Günlük Cüz Seçimi' : 'Günlük Sayfa Seçimi'}
                            </span>
                            <div className="grid grid-cols-4 gap-2">
                                {(goalUnitDraft === 'juz' ? ['0.5', '1', '2', '3'] : ['2', '5', '10', '20']).map((val) => {
                                    const active = goalAmountDraft === val;
                                    return (
                                        <button
                                            key={val}
                                            type="button"
                                            onClick={() => setGoalAmountDraft(val)}
                                            className={`min-h-[44px] rounded-[9px] text-xs font-semibold border transition-colors ${
                                                active
                                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                                    : 'bg-warm-200/70 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                                            }`}
                                        >
                                            {goalUnitDraft === 'juz'
                                                ? `${val === '0.5' ? '½' : val} Cüz`
                                                : `${val} Syf`}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Custom Goal Amount */}
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                                {goalUnitDraft === 'juz' ? 'Özel Cüz Miktarı (0.5 – 30)' : 'Özel Sayfa Hedefi (1 – 604)'}
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                enterKeyHint="next"
                                value={goalAmountDraft}
                                onFocus={(e) => {
                                    const t = e.currentTarget;
                                    setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                                }}
                                onChange={(e) => setGoalAmountDraft(e.target.value)}
                                className="w-full px-3.5 min-h-[46px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[10px] outline-none text-slate-900 dark:text-slate-100 font-mono text-base focus:border-emerald-600"
                            />
                        </div>

                        {/* Current Page Adjuster */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                    Mevcut Hatim Konumu (0 – 604 Syf)
                                </label>
                                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                    {getCurrentJuzNumber(Number(currentPageDraft) || 0)}. Cüz
                                </span>
                            </div>
                            <input
                                type="text"
                                inputMode="numeric"
                                enterKeyHint="done"
                                value={currentPageDraft}
                                onFocus={(e) => {
                                    const t = e.currentTarget;
                                    setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                                }}
                                onChange={(e) => setCurrentPageDraft(e.target.value.replace(/[^0-9]/g, ''))}
                                className="w-full px-3.5 min-h-[46px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[10px] outline-none text-slate-900 dark:text-slate-100 font-mono text-base focus:border-emerald-600"
                            />
                        </div>
                    </div>

                    <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 shrink-0 bg-warm-50/95 dark:bg-slate-900/95">
                        <button
                            type="submit"
                            className="w-full min-h-[48px] rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                        >
                            <AppIcon icon={Check} size={17} />
                            <span>Hedefi Kaydet</span>
                        </button>
                    </div>
                </form>
            </PortalSheet>

            {/* Clean Confirmation Sheet (replaces window.confirm) */}
            <PortalDialog
                isOpen={showResetConfirm}
                onClose={() => setShowResetConfirm(false)}
                maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-6 border border-limestone-200/10 arch-soft-shadow"
                ariaLabel="Veriyi Sıfırla"
            >
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-2">
                    Veriyi Sıfırla
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                    İndirilen Kur&apos;an verileri silinecektir. Yeniden okumak için paketi tekrar indirmeniz gerekir.
                </p>
                <div className="flex gap-2.5">
                    <button
                        type="button"
                        onClick={() => setShowResetConfirm(false)}
                        className="flex-1 min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium"
                    >
                        Vazgeç
                    </button>
                    <button
                        type="button"
                        onClick={confirmResetData}
                        className="flex-1 min-h-[44px] rounded-[8px] bg-rose-600 text-white text-sm font-medium"
                    >
                        Sil
                    </button>
                </div>
            </PortalDialog>
        </div>
    );
};

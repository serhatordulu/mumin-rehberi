import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
    BookOpen, Search, ChevronRight, ChevronLeft, Copy, AlertTriangle,
    Loader2, RefreshCcw, Download, WifiOff, Brain, Eye, EyeOff,
    PlayCircle, StopCircle, Repeat, X, Check, AppIcon,
    Target, Sliders, Plus, Minus, Award, Share2, Sun, Moon, Feather,
    Bookmark, PenLine, ImageIcon, Type
} from './Icons';
import { JUZ_BOUNDARIES, SURAH_META } from '../data/quran_data';
import { getMushafPageForAyah, isSajdaVerse, MUSHAF_PAGE_STARTS } from '../data/mushaf_pages';
import { normalizeTurkishSearch, copyTextToClipboard, shareOrCopyText } from '../utils/appHelpers';
import { AppTab, Surah, Verse } from '../types';
import {
    checkQuranDataExists,
    saveQuranToDB,
    getSurahFromDB,
    clearQuranDB,
    searchQuranVersesInDB,
    getMushafPageFromDB,
    getTafsirCache,
    setTafsirCache,
    QuranVerseSearchHit,
} from '../services/db';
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
import {
    QuranBookmark,
    QuranLastPosition,
    QuranReaderPrefs,
    QuranMealEdition,
    loadQuranBookmarks,
    toggleQuranBookmark,
    upsertQuranBookmarkNote,
    loadLastQuranPosition,
    saveLastQuranPosition,
    loadReaderPrefs,
    saveReaderPrefs,
    cacheAyahAudioBatch,
    resolveAyahAudioPlayableUrl,
} from '../services/quranBookmarksService';
import mushafPaperHeaderImg from '../src/assets/images/mushaf_paper_header_1795957682135.jpg';

type TafsirSource = 'elmalili' | 'diyanet';
type QuranReadingMode = 'daylight' | 'sepia' | 'night';
type ListSubTab = 'surahs' | 'pages' | 'bookmarks';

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

const ARABIC_FONT_SCALE: Record<number, string> = {
    1: 'text-[1.4rem] leading-[2.3]',
    2: 'text-[1.65rem] leading-[2.45]',
    3: 'text-[clamp(1.7rem,5vw,2.25rem)] leading-[2.55]',
    4: 'text-[2.25rem] leading-[2.6]',
    5: 'text-[2.6rem] leading-[2.7]',
};

const TURKISH_FONT_SCALE: Record<number, string> = {
    1: 'text-[13px] leading-[1.65]',
    2: 'text-[14px] leading-[1.7]',
    3: 'text-[15px] leading-[1.75]',
    4: 'text-[17px] leading-[1.8]',
    5: 'text-[19px] leading-[1.85]',
};

const MEAL_EDITION_LABELS: Record<QuranMealEdition, string> = {
    'tr.diyanet': 'Diyanet İşleri',
    'tr.yazir': 'Elmalılı Hamdi Yazır',
    'tr.ates': 'Süleyman Ateş',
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

// Safe React-only Tajweed color token rendering (Madd, Shaddah/Ghunnah, Qalqalah words)
const renderArabicWithTajweed = (text: string, isNight: boolean): React.ReactNode => {
    const words = text.split(/(\s+)/);
    return words.map((token, idx) => {
        if (/^\s+$/.test(token)) return token;
        if (token.includes('\u0653') || token.includes('\u06E4')) {
            return (
                <span key={idx} className={isNight ? 'text-rose-300' : 'text-rose-700'}>
                    {token}
                </span>
            );
        }
        if ((token.includes('\u0651') && (token.includes('ن') || token.includes('م'))) || token.includes('\u064B') || token.includes('\u064C') || token.includes('\u064D')) {
            return (
                <span key={idx} className={isNight ? 'text-emerald-300' : 'text-emerald-700'}>
                    {token}
                </span>
            );
        }
        if (/[قطبجد]\u0652/.test(token)) {
            return (
                <span key={idx} className={isNight ? 'text-sky-300' : 'text-sky-700'}>
                    {token}
                </span>
            );
        }
        return token;
    });
};

export const QuranReader: React.FC<{ onBack: () => void; initialMemoMode?: boolean }> = ({ onBack, initialMemoMode = false }) => {
    const { vibrationEnabled, registerBackHandler, setActiveTab } = useApp();
    const { pauseAudio } = useAudio();
    const [view, setView] = useState<'loading' | 'download' | 'list' | 'reader' | 'page_reader'>('loading');
    const [listTab, setListTab] = useState<ListSubTab>('surahs');
    const [downloadProgress, setDownloadProgress] = useState(0);
    const [downloadStep, setDownloadStep] = useState("");
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);

    const [selectedSurahId, setSelectedSurahId] = useState<number | null>(null);
    const [selectedSurahData, setSelectedSurahData] = useState<Surah | null>(null);
    const [scrollToVerseNum, setScrollToVerseNum] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [verseSearchHits, setVerseSearchHits] = useState<QuranVerseSearchHit[]>([]);
    const [searchingVerses, setSearchingVerses] = useState(false);

    // 604-page Mushaf state
    const [activeMushafPage, setActiveMushafPage] = useState<number>(1);
    const [mushafPageVerses, setMushafPageVerses] = useState<Array<Verse & { surahName: string }>>([]);
    const [pageJumpDraft, setPageJumpDraft] = useState('1');

    // Bookmarks, notes & prefs
    const [bookmarks, setBookmarks] = useState<QuranBookmark[]>(() => loadQuranBookmarks());
    const [lastPosition, setLastPosition] = useState<QuranLastPosition | null>(() => loadLastQuranPosition());
    const [prefs, setPrefs] = useState<QuranReaderPrefs>(() => loadReaderPrefs());
    const [showReaderControls, setShowReaderControls] = useState(false);
    const [noteTarget, setNoteTarget] = useState<{ surahId: number; verse: Verse; surahName: string } | null>(null);
    const [noteDraft, setNoteDraft] = useState('');

    // Alternate meal & transliteration caches keyed by `${surahId}:${verseNumber}`
    const [altMealMap, setAltMealMap] = useState<Record<string, string>>({});
    const [translitMap, setTranslitMap] = useState<Record<string, string>>({});
    const [extraEditionLoading, setExtraEditionLoading] = useState(false);

    const [copiedVerseId, setCopiedVerseId] = useState<number | null>(null);
    const [showResetConfirm, setShowResetConfirm] = useState(false);

    // Tafsir Modal State
    const [tafsirVerse, setTafsirVerse] = useState<Verse | null>(null);
    const [tafsirSurahName, setTafsirSurahName] = useState<string>('');
    const [tafsirLoading, setTafsirLoading] = useState(false);
    const [tafsirContent, setTafsirContent] = useState<string | null>(null);
    const [tafsirSource, setTafsirSource] = useState<TafsirSource>('elmalili');

    // Memorization Mode State (Single + A-B Range Loop + Playback Speed + Offline Cache)
    const [isMemoMode, setIsMemoMode] = useState(initialMemoMode);
    const [blurArabic, setBlurArabic] = useState(false);
    const [blurTurkish, setBlurTurkish] = useState(false);
    const [loopCount, setLoopCount] = useState(3);
    const [memoSpeed, setMemoSpeed] = useState<0.75 | 1 | 1.25>(1);
    const [rangeStart, setRangeStart] = useState('1');
    const [rangeEnd, setRangeEnd] = useState('5');
    const [activeRangeQueue, setActiveRangeQueue] = useState<number[] | null>(null);
    const [playingVerse, setPlayingVerse] = useState<{ id: number; currentLoop: number; maxLoop: number } | null>(null);
    const [autoStartMemo] = useState(initialMemoMode);
    const [offlineAudioProgress, setOfflineAudioProgress] = useState<string | null>(null);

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
    const objectAudioUrlRef = useRef<string | null>(null);
    const tafsirAbortRef = useRef<AbortController | null>(null);
    const downloadAbortRef = useRef<AbortController | null>(null);
    const downloadCompleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isMountedRef = useRef(true);
    const mushafScrollRef = useRef<HTMLDivElement | null>(null);
    const activeRangeQueueRef = useRef<number[] | null>(null);
    activeRangeQueueRef.current = activeRangeQueue;
    const memoSpeedRef = useRef(memoSpeed);
    memoSpeedRef.current = memoSpeed;

    const handleAudioEndedRef = useRef(() => {
        setPlayingVerse((prev) => {
            if (!prev) return null;
            const nextLoop = prev.currentLoop + 1;
            if (prev.maxLoop === 0 || nextLoop <= prev.maxLoop) {
                if (audioRef.current) {
                    audioRef.current.currentTime = 0;
                    audioRef.current.playbackRate = memoSpeedRef.current;
                    audioRef.current.play().catch(() => setPlayingVerse(null));
                }
                return { ...prev, currentLoop: nextLoop };
            }
            const queue = activeRangeQueueRef.current;
            if (queue && queue.length > 0) {
                const idx = queue.indexOf(prev.id);
                if (idx >= 0 && idx + 1 < queue.length) {
                    return { id: queue[idx + 1], currentLoop: 1, maxLoop: prev.maxLoop };
                }
            }
            return null;
        });
    });

    useEffect(() => {
        if (!playingVerse && activeRangeQueue !== null) {
            setActiveRangeQueue(null);
        }
    }, [playingVerse, activeRangeQueue]);

    useEffect(() => {
        isMountedRef.current = true;
        const listener = () => handleAudioEndedRef.current();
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
            if (objectAudioUrlRef.current) {
                URL.revokeObjectURL(objectAudioUrlRef.current);
                objectAudioUrlRef.current = null;
            }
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
            if (noteTarget) {
                setNoteTarget(null);
                return true;
            }
            if (tafsirVerse) {
                closeTafsirModal();
                return true;
            }
            if (showReaderControls) {
                setShowReaderControls(false);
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
            if (view === 'reader' || view === 'page_reader') {
                setSelectedSurahId(null);
                setView('list');
                setPlayingVerse(null);
                setActiveRangeQueue(null);
                notifyAdTransitionOpportunity();
                return true;
            }
            return false;
        });
    }, [registerBackHandler, noteTarget, tafsirVerse, showReaderControls, showHatimSheet, showResetConfirm, view]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        let cancelled = false;
        if (playingVerse) {
            resolveAyahAudioPlayableUrl(playingVerse.id).then((playableUrl) => {
                if (cancelled || !audioRef.current) {
                    if (playableUrl.startsWith('blob:')) {
                        try {
                            URL.revokeObjectURL(playableUrl);
                        } catch {}
                    }
                    return;
                }
                if (objectAudioUrlRef.current && objectAudioUrlRef.current !== playableUrl) {
                    URL.revokeObjectURL(objectAudioUrlRef.current);
                    objectAudioUrlRef.current = null;
                }
                if (playableUrl.startsWith('blob:')) {
                    objectAudioUrlRef.current = playableUrl;
                }
                audioRef.current.playbackRate = memoSpeed;
                if (audioRef.current.src !== playableUrl) {
                    audioRef.current.src = playableUrl;
                    audioRef.current.load();
                } else {
                    audioRef.current.currentTime = 0;
                }
                audioRef.current.play().catch((e) => {
                    if (e?.name !== 'AbortError') {
                        setPlayingVerse(null);
                    }
                });
            });
        } else {
            audio.pause();
            audio.currentTime = 0;
        }
        return () => {
            cancelled = true;
        };
    }, [playingVerse, memoSpeed]);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.playbackRate = memoSpeed;
        }
    }, [memoSpeed]);

    const togglePlayVerse = (globalVerseId: number) => {
        if (playingVerse && playingVerse.id === globalVerseId) {
            setPlayingVerse(null);
            setActiveRangeQueue(null);
        } else {
            pauseAudio();
            setActiveRangeQueue(null);
            setPlayingVerse({ id: globalVerseId, currentLoop: 1, maxLoop: loopCount });
        }
    };

    const startRangeMemorization = () => {
        if (!selectedSurahData) return;
        const maxV = selectedSurahData.verse_count;
        const sV = Math.max(1, Math.min(maxV, Number(rangeStart) || 1));
        const eV = Math.max(sV, Math.min(maxV, Number(rangeEnd) || sV));
        const queue = selectedSurahData.verses
            .filter((v) => v.verse_number >= sV && v.verse_number <= eV)
            .map((v) => v.id);
        if (queue.length === 0) return;
        pauseAudio();
        setActiveRangeQueue(queue);
        setPlayingVerse({ id: queue[0], currentLoop: 1, maxLoop: loopCount === 0 ? 1 : loopCount });
    };

    const handleDownloadOfflineAyahRange = async () => {
        if (!selectedSurahData) return;
        const maxV = selectedSurahData.verse_count;
        const sV = Math.max(1, Math.min(maxV, Number(rangeStart) || 1));
        const eV = Math.max(sV, Math.min(maxV, Number(rangeEnd) || maxV));
        const ids = selectedSurahData.verses
            .filter((v) => v.verse_number >= sV && v.verse_number <= eV)
            .map((v) => v.id);
        if (ids.length === 0) return;

        setOfflineAudioProgress(`0/${ids.length}`);
        const count = await cacheAyahAudioBatch(ids, (done, total) => {
            if (isMountedRef.current) setOfflineAudioProgress(`${done}/${total}`);
        });
        if (isMountedRef.current) {
            setOfflineAudioProgress(null);
            setShareFeedback(`${count} ayet sesi çevrimdışı kaydedildi`);
            setTimeout(() => setShareFeedback(null), 2400);
        }
    };

    useEffect(() => {
        checkStatus();
    }, []);

    useEffect(() => {
        if (selectedSurahId) {
            loadSurahContent(selectedSurahId, scrollToVerseNum);
        }
    }, [selectedSurahId]);

    // Global 6.236 Ayet Araması (Debounce 280ms)
    useEffect(() => {
        if (view !== 'list') return;
        const trimmed = searchTerm.trim();
        if (trimmed.length < 2) {
            setVerseSearchHits([]);
            setSearchingVerses(false);
            return;
        }
        let cancelled = false;
        setSearchingVerses(true);
        const timer = setTimeout(async () => {
            const hits = await searchQuranVersesInDB(trimmed, 40);
            if (!cancelled && isMountedRef.current) {
                setVerseSearchHits(hits);
                setSearchingVerses(false);
            }
        }, 280);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [searchTerm, view]);

    // Scroll to requested verse after surah opens
    useEffect(() => {
        if (view === 'reader' && selectedSurahData && scrollToVerseNum) {
            const timer = setTimeout(() => {
                const el = document.getElementById(`verse-item-${selectedSurahData.id}-${scrollToVerseNum}`);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                setScrollToVerseNum(null);
            }, 220);
            return () => clearTimeout(timer);
        }
    }, [view, selectedSurahData, scrollToVerseNum]);

    // Load alternate meal or transliteration if active for selected surah or 604-page Mushaf view
    useEffect(() => {
        const targetSurahIds: number[] =
            view === 'reader' && selectedSurahData
                ? [selectedSurahData.id]
                : view === 'page_reader' && mushafPageVerses.length > 0
                    ? Array.from(new Set(mushafPageVerses.map((v) => v.surah_id)))
                    : [];

        if (targetSurahIds.length === 0) return;
        let cancelled = false;

        const loadEditionForSurahs = async (
            edition: string,
            setter: React.Dispatch<React.SetStateAction<Record<string, string>>>
        ) => {
            const combined: Record<string, string> = {};
            const missingSurahIds: number[] = [];

            for (const sId of targetSurahIds) {
                const cacheKey = `surah:${edition}:${sId}`;
                const cached = await getTafsirCache<Record<number, string>>(cacheKey);
                if (cached) {
                    for (const [vNum, text] of Object.entries(cached)) {
                        if (typeof text === 'string') {
                            combined[`${sId}:${vNum}`] = text;
                        }
                    }
                } else {
                    missingSurahIds.push(sId);
                }
            }

            if (cancelled) return;
            setter({ ...combined });

            if (missingSurahIds.length === 0 || !navigator.onLine) return;
            setExtraEditionLoading(true);
            try {
                for (const sId of missingSurahIds) {
                    if (cancelled) break;
                    const res = await fetch(`https://api.alquran.cloud/v1/surah/${sId}/${edition}`);
                    if (!res.ok) continue;
                    const json = await res.json();
                    const ayahs = json?.data?.ayahs;
                    if (Array.isArray(ayahs) && !cancelled) {
                        const surahMap: Record<number, string> = {};
                        for (const a of ayahs) {
                            if (typeof a.numberInSurah === 'number' && typeof a.text === 'string') {
                                surahMap[a.numberInSurah] = a.text;
                                combined[`${sId}:${a.numberInSurah}`] = a.text;
                            }
                        }
                        await setTafsirCache(`surah:${edition}:${sId}`, surahMap);
                        if (!cancelled) setter({ ...combined });
                    }
                }
            } catch {
                // Keep default meal gracefully
            } finally {
                if (!cancelled) setExtraEditionLoading(false);
            }
        };

        if (prefs.mealEdition !== 'tr.diyanet') {
            setAltMealMap({});
            loadEditionForSurahs(prefs.mealEdition, setAltMealMap);
        } else {
            setAltMealMap({});
        }

        if (prefs.showTransliteration) {
            setTranslitMap({});
            loadEditionForSurahs('tr.transliteration', setTranslitMap);
        } else {
            setTranslitMap({});
        }

        return () => {
            cancelled = true;
        };
    }, [view, selectedSurahData?.id, activeMushafPage, mushafPageVerses.length, prefs.mealEdition, prefs.showTransliteration]);

    useEffect(() => {
        if (tafsirVerse) {
            fetchTafsir(tafsirVerse, tafsirVerse.surah_id);
        }
    }, [tafsirSource]);

    const checkStatus = async () => {
        const exists = await checkQuranDataExists();
        if (!isMountedRef.current) return;
        setView(exists ? 'list' : 'download');
    };

    const loadSurahContent = async (id: number, targetVerse: number | null = null) => {
        try {
            const surah = await getSurahFromDB(id);
            if (surah) {
                setSelectedSurahData(surah);
                setRangeStart('1');
                setRangeEnd(String(Math.min(5, surah.verse_count)));
                setView('reader');
                recordReadingActivity('quran');
                if (targetVerse !== null || !lastPosition) {
                    const savedPos = saveLastQuranPosition(surah.id, targetVerse || 1, surah.name);
                    setLastPosition(savedPos);
                }
                if (autoStartMemo) setIsMemoMode(true);
            } else {
                setView('download');
            }
        } catch (e) {
            console.error("Sure yüklenemedi", e);
        }
    };

    const openMushafPage = async (pageNumber: number) => {
        const safePage = Math.max(1, Math.min(604, Math.floor(pageNumber)));
        const data = await getMushafPageFromDB(safePage);
        if (data && isMountedRef.current) {
            setPlayingVerse(null);
            setActiveRangeQueue(null);
            setActiveMushafPage(data.page);
            setMushafPageVerses(data.verses);
            setPageJumpDraft(String(data.page));
            setView('page_reader');
            recordReadingActivity('quran');
            if (data.verses[0]) {
                const first = data.verses[0];
                const savedPos = saveLastQuranPosition(first.surah_id, first.verse_number, first.surahName);
                setLastPosition(savedPos);
            }
            requestAnimationFrame(() => {
                mushafScrollRef.current?.scrollTo({ top: 0 });
            });
        }
    };

    const updatePrefs = (patch: Partial<QuranReaderPrefs>) => {
        const next = saveReaderPrefs({ ...prefs, ...patch });
        setPrefs(next);
    };

    const fetchTafsir = async (verse: Verse, surahId: number) => {
        tafsirAbortRef.current?.abort();
        const edition = tafsirSource === 'elmalili' ? 'tr.yazir' : 'tr.diyanet';
        const cacheKey = `tafsir:${edition}:${surahId}:${verse.verse_number}`;

        setTafsirLoading(true);
        setTafsirContent(null);

        const cachedText = await getTafsirCache<string>(cacheKey);
        if (cachedText && isMountedRef.current) {
            setTafsirContent(cachedText);
            setTafsirLoading(false);
            return;
        }

        const controller = new AbortController();
        tafsirAbortRef.current = controller;
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        try {
            const url = `https://api.alquran.cloud/v1/ayah/${surahId}:${verse.verse_number}/${edition}`;
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error("Veri alınamadı");
            const json = await response.json();
            if (!isMountedRef.current || controller.signal.aborted) return;

            const fetchedText = json?.data?.text;
            if (typeof fetchedText === 'string' && fetchedText.trim()) {
                setTafsirContent(fetchedText);
                await setTafsirCache(cacheKey, fetchedText);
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

    const openTafsirModal = (verse: Verse, surahId: number, surahName: string) => {
        setTafsirVerse(verse);
        setTafsirSurahName(surahName);
        fetchTafsir(verse, surahId);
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
                if (!surah || !trSurah || typeof surah.number !== 'number' || surah.number !== trSurah.number) {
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
        const mealText = altMealMap[`${verse.surah_id}:${verse.verse_number}`] || verse.turkish;
        const text = `"${mealText}"\n\n${surahName} Suresi, ${verse.verse_number}. Ayet (${juzNo}. Cüz)`;
        const ok = await copyTextToClipboard(text);
        if (ok) {
            setCopiedVerseId(verse.id);
            setTimeout(() => setCopiedVerseId(null), 1600);
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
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

    const triggerShare = async (
        title: string,
        text: string,
        opts?: { arabic?: string; subtitle?: string }
    ) => {
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
        const res = await shareOrCopyText({
            title,
            text,
            arabic: opts?.arabic,
            subtitle: opts?.subtitle,
        });
        if (res === 'copied') {
            setShareFeedback('Paylaşım metni panoya kopyalandı');
            setTimeout(() => setShareFeedback(null), 2200);
        } else if (res === 'failed') {
            setShareFeedback('Paylaşım başlatılamadı');
            setTimeout(() => setShareFeedback(null), 2200);
        }
    };

    const handleShareVerse = (verse: Verse, surahName: string) => {
        const juzNo = getJuzNumberForAyah(verse.surah_id, verse.verse_number);
        const mealText = altMealMap[`${verse.surah_id}:${verse.verse_number}`] || verse.turkish;
        const title = `${surahName} Suresi, ${verse.verse_number}. Ayet`;
        const parts = [
            verse.arabic ? verse.arabic : null,
            `"${mealText}"`,
            `${surahName} Suresi · ${verse.verse_number}. Ayet · ${juzNo}. Cüz`,
            '— Mümin Rehberi',
        ].filter(Boolean);
        triggerShare(title, parts.join('\n\n'), {
            arabic: verse.arabic,
            subtitle: `${surahName} Suresi · ${juzNo}. Cüz`,
        });
    };

    const handleSendVerseToCard = (verse: Verse, surahName: string) => {
        const mealText = altMealMap[`${verse.surah_id}:${verse.verse_number}`] || verse.turkish;
        try {
            localStorage.setItem(
                'greeting_card_draft_v1',
                JSON.stringify({
                    title: `${surahName} Suresi · ${verse.verse_number}. Ayet`,
                    message: `"${mealText}"`,
                    arabic: verse.arabic || '',
                    theme: 'cuma',
                })
            );
        } catch {
            // Ignore storage errors
        }
        setActiveTab(AppTab.GREETING_CARDS);
    };

    const handleToggleBookmark = (verse: Verse, surahName: string) => {
        const next = toggleQuranBookmark({
            surahId: verse.surah_id,
            verseNumber: verse.verse_number,
            surahName,
            arabic: verse.arabic,
            turkish: verse.turkish,
        });
        setBookmarks(next);
        const pos = saveLastQuranPosition(verse.surah_id, verse.verse_number, surahName);
        setLastPosition(pos);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
    };

    const handleOpenNoteModal = (verse: Verse, surahName: string) => {
        const existing = bookmarks.find((b) => b.key === `${verse.surah_id}:${verse.verse_number}`);
        setNoteDraft(existing?.note || '');
        setNoteTarget({ surahId: verse.surah_id, verse, surahName });
    };

    const handleSaveNote = (e: React.FormEvent) => {
        e.preventDefault();
        if (!noteTarget) return;
        const next = upsertQuranBookmarkNote(
            {
                surahId: noteTarget.surahId,
                verseNumber: noteTarget.verse.verse_number,
                surahName: noteTarget.surahName,
                arabic: noteTarget.verse.arabic,
                turkish: noteTarget.verse.turkish,
            },
            noteDraft
        );
        setBookmarks(next);
        setNoteTarget(null);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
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
        triggerShare(title, lines.join('\n\n'), {
            arabic: openingVerse?.arabic,
            subtitle: `${surahData.name} Suresi · ${juzLabel}`,
        });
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
            recordReadingActivity('quran', actualDelta);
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

    const bookmarkKeysSet = useMemo(() => new Set(bookmarks.map((b) => b.key)), [bookmarks]);
    const bookmarkByKey = useMemo(() => {
        const m = new Map<string, QuranBookmark>();
        for (const b of bookmarks) m.set(b.key, b);
        return m;
    }, [bookmarks]);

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

    // Shared Verse Card Renderer for Surah Reader & 604-Page Mushaf Reader
    const renderVerseArticle = (
        verse: Verse,
        surahId: number,
        surahName: string,
        modeStyles: ReadingThemeTokens,
        useSurahAltMeal: boolean
    ) => {
        const isPlayingThis = playingVerse?.id === verse.id;
        const isCopied = copiedVerseId === verse.id;
        const juzNo = getJuzNumberForAyah(surahId, verse.verse_number);
        const pageNo = getMushafPageForAyah(surahId, verse.verse_number);
        const sajdaInfo = isSajdaVerse(surahId, verse.verse_number);
        const bKey = `${surahId}:${verse.verse_number}`;
        const isBookmarked = bookmarkKeysSet.has(bKey);
        const savedNote = bookmarkByKey.get(bKey)?.note;
        const displayedMeal = (useSurahAltMeal && altMealMap[bKey]) || verse.turkish;
        const translitText = useSurahAltMeal ? translitMap[bKey] : undefined;

        return (
            <article
                key={`${surahId}-${verse.verse_number}-${verse.id}`}
                id={`verse-item-${surahId}-${verse.verse_number}`}
                className={`py-6 transition-colors ${isPlayingThis ? `${modeStyles.activeHighlight} -mx-5 px-5` : ''}`}
            >
                <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${modeStyles.accentText}`}>
                            {view === 'page_reader' ? `${surahName} ${verse.verse_number}` : `${surahId}:${verse.verse_number}`} · {juzNo}. Cüz · Syf {pageNo}
                        </span>

                        {sajdaInfo && (
                            <span className="px-2 py-0.5 rounded-[6px] bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                Secde ({sajdaInfo.obligatory ? 'Vacip' : 'Müstehab'})
                            </span>
                        )}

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

                    <div className="flex items-center gap-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => handleToggleBookmark(verse, surahName)}
                            aria-label={isBookmarked ? 'Yer imini kaldır' : 'Yer imine ekle'}
                            className={`min-w-[38px] min-h-[38px] rounded-[8px] flex items-center justify-center transition-colors ${
                                isBookmarked ? modeStyles.accentText : modeStyles.iconBtn
                            }`}
                        >
                            <AppIcon icon={Bookmark} size={15} className={isBookmarked ? 'fill-current' : ''} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleOpenNoteModal(verse, surahName)}
                            aria-label="Not ekle"
                            className={`min-w-[38px] min-h-[38px] rounded-[8px] flex items-center justify-center transition-colors ${
                                savedNote ? modeStyles.accentText : modeStyles.iconBtn
                            }`}
                        >
                            <AppIcon icon={PenLine} size={15} />
                        </button>
                        <button
                            type="button"
                            onClick={() => openTafsirModal(verse, surahId, surahName)}
                            className={`min-h-[38px] px-2 rounded-[8px] text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={BookOpen} size={14} />
                            <span>Mealler</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleSendVerseToCard(verse, surahName)}
                            aria-label="Kart olarak tasarla"
                            className={`min-w-[38px] min-h-[38px] rounded-[8px] flex items-center justify-center transition-colors ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={ImageIcon} size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleShareVerse(verse, surahName)}
                            aria-label="Ayeti paylaş"
                            className={`min-w-[38px] min-h-[38px] rounded-[8px] flex items-center justify-center transition-colors ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={Share2} size={14} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleCopyVerse(verse, surahName)}
                            aria-label="Ayeti kopyala"
                            className={`min-w-[38px] min-h-[38px] rounded-[8px] flex items-center justify-center transition-colors ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={isCopied ? Check : Copy} size={14} className={isCopied ? modeStyles.accentText : ''} />
                        </button>
                    </div>
                </div>

                {/* Arabic Calligraphy */}
                {verse.arabic && prefs.displayMode !== 'meal' && (
                    <p
                        dir="rtl"
                        className={`text-right font-arabic ${ARABIC_FONT_SCALE[prefs.arabicSize] || ARABIC_FONT_SCALE[3]} mb-4 transition-all duration-200 ${modeStyles.arabic} ${
                            isMemoMode && blurArabic ? 'blur-md opacity-25 hover:blur-0 hover:opacity-100 select-none' : ''
                        }`}
                    >
                        {prefs.showTajweed
                            ? renderArabicWithTajweed(verse.arabic, readingMode === 'night')
                            : verse.arabic}
                        <span className={`inline-flex items-center justify-center mx-1.5 align-middle text-2xl ${modeStyles.badgeBorder}`}>
                            ﴿<span className={`text-xs font-mono mx-0.5 tabular-nums ${modeStyles.title}`}>{verse.verse_number}</span>﴾
                        </span>
                    </p>
                )}

                {/* Transliteration */}
                {prefs.showTransliteration && translitText && prefs.displayMode !== 'arabic' && (
                    <p className={`text-xs italic leading-relaxed mb-3 ${modeStyles.muted}`}>
                        {translitText}
                    </p>
                )}

                {/* Turkish Meal */}
                {prefs.displayMode !== 'arabic' && (
                    <p
                        className={`${TURKISH_FONT_SCALE[prefs.turkishSize] || TURKISH_FONT_SCALE[3]} transition-all duration-200 ${modeStyles.meal} ${
                            isMemoMode && blurTurkish ? 'blur-md opacity-25 hover:blur-0 hover:opacity-100 select-none' : ''
                        }`}
                    >
                        {displayedMeal}
                    </p>
                )}

                {/* Personal Note Preview */}
                {savedNote && (
                    <div className={`mt-3 p-3 rounded-[8px] border text-xs leading-relaxed ${modeStyles.sheetInset} ${modeStyles.title}`}>
                        <span className={`font-semibold block mb-0.5 ${modeStyles.accentText}`}>Kişisel Notum</span>
                        {savedNote}
                    </div>
                )}
            </article>
        );
    };

    const renderReaderControlsSheet = (modeStyles: ReadingThemeTokens) => (
        <PortalSheet
            isOpen={showReaderControls}
            onClose={() => setShowReaderControls(false)}
            maxWidthClass="max-w-[480px] sm:max-w-[540px]"
            heightClass="max-h-[min(86dvh,calc(var(--vvh,100dvh)-16px))]"
            sheetClassName={`px-5 pt-3 pb-5 border-t arch-soft-shadow ${modeStyles.sheetBg}`}
            ariaLabel="Okuma ve Görünüm Ayarları"
        >
            <div className="w-10 h-1 bg-slate-400/50 rounded-full mx-auto mb-3 shrink-0" />
            <div className="flex items-center justify-between mb-4 shrink-0">
                <h3 className={`font-display text-lg font-medium ${modeStyles.title}`}>Görünüm ve Tipografi</h3>
                <button
                    type="button"
                    onClick={() => setShowReaderControls(false)}
                    aria-label="Kapat"
                    className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center border ${modeStyles.sheetInset} ${modeStyles.title}`}
                >
                    <AppIcon icon={X} sizeName="md" />
                </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-4 pb-4">
                {/* Görünüm Modu */}
                <div className="space-y-1.5">
                    <span className={`text-xs font-semibold block ${modeStyles.muted}`}>Görünüm Biçimi</span>
                    <div className={`p-1 rounded-[10px] border grid grid-cols-3 gap-1 ${modeStyles.toolbarTrack}`}>
                        {([
                            { id: 'both', label: 'Arapça + Meal' },
                            { id: 'arabic', label: 'Sadece Mushaf' },
                            { id: 'meal', label: 'Sadece Meal' },
                        ] as const).map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => updatePrefs({ displayMode: item.id })}
                                className={`min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors ${
                                    prefs.displayMode === item.id ? modeStyles.toolbarActive : modeStyles.toolbarInactive
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Font Size Controls */}
                <div className="grid grid-cols-2 gap-3">
                    <div className={`p-3 rounded-[10px] border ${modeStyles.sheetInset} space-y-2`}>
                        <span className={`text-xs font-semibold block ${modeStyles.muted}`}>Arapça Boyutu</span>
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => updatePrefs({ arabicSize: Math.max(1, prefs.arabicSize - 1) })}
                                className={`min-w-[40px] min-h-[40px] rounded-[8px] border flex items-center justify-center ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                            >
                                <Minus size={14} />
                            </button>
                            <span className={`font-mono text-sm font-semibold ${modeStyles.title}`}>{prefs.arabicSize}/5</span>
                            <button
                                type="button"
                                onClick={() => updatePrefs({ arabicSize: Math.min(5, prefs.arabicSize + 1) })}
                                className={`min-w-[40px] min-h-[40px] rounded-[8px] border flex items-center justify-center ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                            >
                                <Plus size={14} />
                            </button>
                        </div>
                    </div>

                    <div className={`p-3 rounded-[10px] border ${modeStyles.sheetInset} space-y-2`}>
                        <span className={`text-xs font-semibold block ${modeStyles.muted}`}>Meal Boyutu</span>
                        <div className="flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => updatePrefs({ turkishSize: Math.max(1, prefs.turkishSize - 1) })}
                                className={`min-w-[40px] min-h-[40px] rounded-[8px] border flex items-center justify-center ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                            >
                                <Minus size={14} />
                            </button>
                            <span className={`font-mono text-sm font-semibold ${modeStyles.title}`}>{prefs.turkishSize}/5</span>
                            <button
                                type="button"
                                onClick={() => updatePrefs({ turkishSize: Math.min(5, prefs.turkishSize + 1) })}
                                className={`min-w-[40px] min-h-[40px] rounded-[8px] border flex items-center justify-center ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                            >
                                <Plus size={14} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Meal Edition */}
                <div className="space-y-1.5">
                    <span className={`text-xs font-semibold block ${modeStyles.muted}`}>Meal Kaynağı</span>
                    <div className="grid grid-cols-3 gap-1.5">
                        {(['tr.diyanet', 'tr.yazir', 'tr.ates'] as QuranMealEdition[]).map((ed) => (
                            <button
                                key={ed}
                                type="button"
                                onClick={() => updatePrefs({ mealEdition: ed })}
                                className={`min-h-[44px] px-2 rounded-[8px] text-[11px] font-semibold border transition-colors ${
                                    prefs.mealEdition === ed
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : `${modeStyles.sheetInset} ${modeStyles.title}`
                                }`}
                            >
                                {MEAL_EDITION_LABELS[ed]}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Extra Toggles */}
                <div className="grid grid-cols-2 gap-2.5">
                    <button
                        type="button"
                        onClick={() => updatePrefs({ showTransliteration: !prefs.showTransliteration })}
                        className={`min-h-[46px] px-3 rounded-[9px] border text-xs font-semibold transition-colors ${
                            prefs.showTransliteration
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : `${modeStyles.sheetInset} ${modeStyles.title}`
                        }`}
                    >
                        Türkçe Okunuş {prefs.showTransliteration ? '(Açık)' : '(Kapalı)'}
                    </button>
                    <button
                        type="button"
                        onClick={() => updatePrefs({ showTajweed: !prefs.showTajweed })}
                        className={`min-h-[46px] px-3 rounded-[9px] border text-xs font-semibold transition-colors ${
                            prefs.showTajweed
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : `${modeStyles.sheetInset} ${modeStyles.title}`
                        }`}
                    >
                        Tecvid Vurgusu {prefs.showTajweed ? '(Açık)' : '(Kapalı)'}
                    </button>
                </div>
            </div>
        </PortalSheet>
    );

    const renderNoteDialog = (modeStyles: ReadingThemeTokens) => (
        <PortalDialog
            isOpen={Boolean(noteTarget)}
            onClose={() => setNoteTarget(null)}
            maxWidthClass="max-w-[360px] sm:max-w-[420px]"
            panelClassName={`rounded-[14px] p-5 border arch-soft-shadow ${modeStyles.sheetBg}`}
            ariaLabel="Ayet Notu"
        >
            {noteTarget && (
                <form onSubmit={handleSaveNote} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <h3 className={`font-display text-lg font-medium ${modeStyles.title}`}>Ayet Notu</h3>
                            <p className={`text-xs ${modeStyles.muted}`}>
                                {noteTarget.surahName} Suresi · {noteTarget.verse.verse_number}. Ayet
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setNoteTarget(null)}
                            className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={X} size={18} />
                        </button>
                    </div>
                    <textarea
                        rows={4}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Bu ayetle ilgili tefekkür veya ders notunuzu yazın..."
                        className={`w-full p-3 rounded-[10px] border text-sm outline-none focus:border-emerald-600 ${modeStyles.sheetInset} ${modeStyles.title}`}
                    />
                    <button
                        type="submit"
                        className="w-full min-h-[44px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                        Notu Kaydet
                    </button>
                </form>
            )}
        </PortalDialog>
    );

    const renderTafsirSheet = (modeStyles: ReadingThemeTokens) => (
        <PortalSheet
            isOpen={Boolean(tafsirVerse)}
            onClose={closeTafsirModal}
            maxWidthClass="max-w-[480px] sm:max-w-[600px]"
            heightClass="h-[min(84dvh,calc(var(--vvh,100dvh)-16px))]"
            sheetClassName={`px-5 pt-3 pb-4 border-t arch-soft-shadow ${modeStyles.sheetBg}`}
            ariaLabel="Karşılaştırmalı Meal"
        >
            {tafsirVerse && (
                <>
                    <div className="w-10 h-1 bg-slate-400/50 rounded-full mx-auto mb-3 shrink-0" />

                    <div className="flex justify-between items-start mb-4 shrink-0 gap-2">
                        <div className="min-w-0">
                            <h3 className={`font-display text-xl font-medium ${modeStyles.title}`}>
                                Karşılaştırmalı Meal
                            </h3>
                            <p className={`text-xs mt-0.5 truncate ${modeStyles.muted}`}>
                                {tafsirSurahName} Suresi · {tafsirVerse.verse_number}. Ayet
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

                    <div className={`p-1 rounded-[8px] border flex gap-1 mb-4 shrink-0 ${modeStyles.toolbarTrack}`}>
                        <button
                            type="button"
                            onClick={() => setTafsirSource('elmalili')}
                            className={`flex-1 min-h-[40px] rounded-[7px] text-xs font-medium transition-colors ${
                                tafsirSource === 'elmalili' ? modeStyles.toolbarActive : modeStyles.toolbarInactive
                            }`}
                        >
                            Elmalılı Hamdi Yazır Meali
                        </button>
                        <button
                            type="button"
                            onClick={() => setTafsirSource('diyanet')}
                            className={`flex-1 min-h-[40px] rounded-[7px] text-xs font-medium transition-colors ${
                                tafsirSource === 'diyanet' ? modeStyles.toolbarActive : modeStyles.toolbarInactive
                            }`}
                        >
                            Diyanet İşleri Meali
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
    );

    if (view === 'page_reader') {
        const modeStyles = READING_MODES[readingMode];
        return (
            <div className={`h-full flex flex-col overflow-hidden transition-colors duration-200 ${modeStyles.canvas}`}>
                <div
                    className={`flex items-center justify-between px-3 backdrop-blur-md border-b shrink-0 z-50 sticky top-0 ${modeStyles.header}`}
                    style={{ paddingTop: "calc(max(var(--sat, 0px), 10px))", paddingBottom: "10px" }}
                >
                    <button
                        onClick={() => {
                            setView('list');
                            setPlayingVerse(null);
                            setActiveRangeQueue(null);
                            notifyAdTransitionOpportunity();
                        }}
                        aria-label="Listeye dön"
                        className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center ${modeStyles.iconBtn}`}
                    >
                        <AppIcon icon={ChevronLeft} sizeName="md" />
                    </button>
                    <div className="text-center flex-1 px-2">
                        <h2 className={`font-display text-lg font-medium leading-tight ${modeStyles.title}`}>
                            Mushaf · Sayfa {activeMushafPage}
                        </h2>
                        <span className={`text-xs font-mono tabular-nums ${modeStyles.muted}`}>
                            604 Sayfa · {getCurrentJuzNumber(activeMushafPage)}. Cüz
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowReaderControls(true)}
                        aria-label="Görünüm ve yazı boyutu"
                        className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center ${modeStyles.iconBtn}`}
                    >
                        <AppIcon icon={Type} size={18} />
                    </button>
                </div>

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

                <div ref={mushafScrollRef} className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-24 px-5">
                    <div className="pt-3 pb-1">
                        <div className={`p-1 rounded-[10px] border grid grid-cols-3 gap-1 ${modeStyles.toolbarTrack}`}>
                            {([
                                { key: 'daylight', label: 'Günışığı', Icon: Sun },
                                { key: 'sepia', label: 'Sepia', Icon: Feather },
                                { key: 'night', label: 'Gece', Icon: Moon },
                            ] as const).map(({ key, label, Icon }) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => handleChangeReadingMode(key)}
                                    className={`min-h-[36px] px-2 rounded-[8px] text-xs font-semibold flex items-center justify-center gap-1.5 ${
                                        readingMode === key ? modeStyles.toolbarActive : modeStyles.toolbarInactive
                                    }`}
                                >
                                    <AppIcon icon={Icon} size={13} />
                                    <span>{label}</span>
                                </button>
                            ))}
                        </div>
                        {extraEditionLoading && (
                            <p className={`text-[11px] mt-1.5 text-center ${modeStyles.muted}`}>
                                Seçili meal / okunuş verisi hazırlanıyor...
                            </p>
                        )}
                    </div>

                    <div className={`divide-y ${modeStyles.divider}`}>
                        {mushafPageVerses.map((v) => renderVerseArticle(v, v.surah_id, v.surahName, modeStyles, true))}
                    </div>

                    <div className="flex items-center gap-2 pt-4 pb-6">
                        <button
                            type="button"
                            disabled={activeMushafPage <= 1}
                            onClick={() => openMushafPage(activeMushafPage - 1)}
                            className={`flex-1 min-h-[44px] rounded-[9px] border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                        >
                            <ChevronLeft size={15} />
                            <span>Önceki Sayfa</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                adjustHatimPages(1);
                                setShareFeedback('1 sayfa hatme eklendi');
                                setTimeout(() => setShareFeedback(null), 1800);
                            }}
                            className="min-h-[44px] px-3.5 rounded-[9px] bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                        >
                            <Check size={14} />
                            <span>Okudum (+1)</span>
                        </button>
                        <button
                            type="button"
                            disabled={activeMushafPage >= 604}
                            onClick={() => openMushafPage(activeMushafPage + 1)}
                            className={`flex-1 min-h-[44px] rounded-[9px] border text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                        >
                            <span>Sonraki Sayfa</span>
                            <ChevronRight size={15} />
                        </button>
                    </div>
                </div>

                {renderReaderControlsSheet(modeStyles)}
                {renderNoteDialog(modeStyles)}
                {renderTafsirSheet(modeStyles)}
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
                    <div className="w-[124px] flex items-center justify-start shrink-0">
                        <button
                            onClick={() => {
                                setSelectedSurahId(null);
                                setView('list');
                                setPlayingVerse(null);
                                setActiveRangeQueue(null);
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

                    <div className="w-[124px] flex items-center justify-end gap-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setShowReaderControls(true)}
                            aria-label="Görünüm ve yazı boyutu"
                            className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all shrink-0 ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={Type} size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleShareReadingInfo(selectedSurahData)}
                            aria-label="Sure ve cüz bilgisini paylaş"
                            className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all shrink-0 ${modeStyles.iconBtn}`}
                        >
                            <AppIcon icon={Share2} size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsMemoMode(!isMemoMode)}
                            aria-label="Ezber modu"
                            className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center active:scale-95 transition-all shrink-0 ${
                                isMemoMode ? 'bg-emerald-600 text-white' : modeStyles.iconBtn
                            }`}
                        >
                            <AppIcon icon={Brain} size={18} />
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
                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-32">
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
                        {extraEditionLoading && (
                            <p className={`text-[11px] mt-1.5 text-center ${modeStyles.muted}`}>
                                Seçili meal / okunuş verisi hazırlanıyor...
                            </p>
                        )}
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
                            selectedSurahData.verses.map((verse) =>
                                renderVerseArticle(verse, selectedSurahData.id, selectedSurahData.name, modeStyles, true)
                            )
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
                        {MEAL_EDITION_LABELS[prefs.mealEdition]}
                    </div>
                </div>

                {/* Memorization Floating Sheet with A-B Range Loop, Speed, & Offline Caching */}
                <AnimatePresence>
                    {isMemoMode && (
                        <motion.div
                            initial={{ y: 24, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 24, opacity: 0 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            className={`absolute bottom-3 left-3 right-3 rounded-[12px] border p-3.5 arch-soft-shadow z-30 space-y-2.5 ${modeStyles.sheetBg}`}
                        >
                            <div className={`flex justify-between items-center pb-2 border-b ${modeStyles.cardBorder}`}>
                                <div className={`flex items-center gap-2 font-medium text-sm ${modeStyles.title}`}>
                                    <AppIcon icon={Brain} sizeName="sm" className={modeStyles.accentText} />
                                    <span>Ezber Çalışma Paneli</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    {([0.75, 1, 1.25] as const).map((spd) => (
                                        <button
                                            key={spd}
                                            type="button"
                                            onClick={() => setMemoSpeed(spd)}
                                            className={`min-h-[30px] px-2 rounded-[6px] text-[11px] font-mono font-semibold ${
                                                memoSpeed === spd
                                                    ? 'bg-emerald-600 text-white'
                                                    : `${modeStyles.card} ${modeStyles.title} border ${modeStyles.cardBorder}`
                                            }`}
                                        >
                                            {spd}x
                                        </button>
                                    ))}
                                    <button
                                        onClick={() => setIsMemoMode(false)}
                                        className={`min-w-[32px] min-h-[32px] rounded-[7px] flex items-center justify-center ${modeStyles.iconBtn}`}
                                    >
                                        <AppIcon icon={X} sizeName="sm" />
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={() => setBlurArabic(!blurArabic)}
                                    className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                                        blurArabic ? 'bg-emerald-600 text-white border-emerald-600' : `${modeStyles.sheetInset} ${modeStyles.title}`
                                    }`}
                                >
                                    <AppIcon icon={blurArabic ? EyeOff : Eye} size={14} />
                                    <span>Arapça Gizle</span>
                                </button>
                                <button
                                    onClick={() => setBlurTurkish(!blurTurkish)}
                                    className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                                        blurTurkish ? 'bg-emerald-600 text-white border-emerald-600' : `${modeStyles.sheetInset} ${modeStyles.title}`
                                    }`}
                                >
                                    <AppIcon icon={blurTurkish ? EyeOff : Eye} size={14} />
                                    <span>Meali Gizle</span>
                                </button>
                            </div>

                            <div className={`flex items-center gap-2 p-1.5 rounded-[8px] border ${modeStyles.sheetInset}`}>
                                <div className={`flex items-center gap-1 pl-1.5 ${modeStyles.muted}`}>
                                    <AppIcon icon={Repeat} size={14} />
                                    <span className="text-[11px] font-medium">Tekrar</span>
                                </div>
                                <div className="flex-1 flex gap-1">
                                    {[1, 3, 10, 0].map(c => (
                                        <button
                                            key={c}
                                            onClick={() => setLoopCount(c)}
                                            className={`flex-1 min-h-[34px] rounded-[7px] text-xs font-mono font-medium transition-colors ${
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

                            {/* A-B Range Loop + Offline Audio Cache */}
                            <div className="flex items-center gap-1.5">
                                <input
                                    type="number"
                                    min={1}
                                    max={selectedSurahData.verse_count}
                                    value={rangeStart}
                                    onChange={(e) => setRangeStart(e.target.value)}
                                    aria-label="Başlangıç ayeti"
                                    className={`w-14 min-h-[38px] px-2 rounded-[8px] border text-center font-mono text-xs ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                                />
                                <span className={`text-xs ${modeStyles.muted}`}>–</span>
                                <input
                                    type="number"
                                    min={1}
                                    max={selectedSurahData.verse_count}
                                    value={rangeEnd}
                                    onChange={(e) => setRangeEnd(e.target.value)}
                                    aria-label="Bitiş ayeti"
                                    className={`w-14 min-h-[38px] px-2 rounded-[8px] border text-center font-mono text-xs ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                                />
                                <button
                                    type="button"
                                    onClick={activeRangeQueue ? () => { setPlayingVerse(null); setActiveRangeQueue(null); } : startRangeMemorization}
                                    className="flex-1 min-h-[38px] px-2.5 rounded-[8px] bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1"
                                >
                                    <AppIcon icon={activeRangeQueue ? StopCircle : PlayCircle} size={14} />
                                    <span>{activeRangeQueue ? 'Aralığı Durdur' : 'Aralığı Çal'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadOfflineAyahRange}
                                    disabled={Boolean(offlineAudioProgress)}
                                    title="Seçili aralığı çevrimdışı indir"
                                    className={`min-h-[38px] px-2.5 rounded-[8px] border text-xs font-medium flex items-center gap-1 ${modeStyles.card} ${modeStyles.cardBorder} ${modeStyles.title}`}
                                >
                                    <AppIcon icon={Download} size={13} />
                                    <span>{offlineAudioProgress || 'İndir'}</span>
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {renderReaderControlsSheet(modeStyles)}
                {renderNoteDialog(modeStyles)}
                {renderTafsirSheet(modeStyles)}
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
                {/* Resume Reading Exact Position Card */}
                {lastPosition && (
                    <button
                        type="button"
                        onClick={() => {
                            setScrollToVerseNum(lastPosition.verseNumber);
                            setSelectedSurahId(lastPosition.surahId);
                        }}
                        className="w-full flex items-center justify-between gap-3 p-3.5 rounded-[11px] bg-emerald-600 text-white arch-soft-shadow active:scale-[0.99] transition-transform text-left"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[8px] bg-white/15 flex items-center justify-center shrink-0">
                                <AppIcon icon={Bookmark} size={17} />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[11px] text-white/85 block">Kaldığın Yerden Devam Et</span>
                                <span className="font-display text-sm font-medium block truncate">
                                    {lastPosition.surahName} · {lastPosition.verseNumber}. Ayet (Syf {lastPosition.page})
                                </span>
                            </div>
                        </div>
                        <AppIcon icon={ChevronRight} size={18} className="text-white/85 shrink-0" />
                    </button>
                )}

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

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-300">Bugünkü Hedef</span>
                            <span className={`font-mono font-semibold tabular-nums flex items-center gap-1 ${
                                isDailyGoalComplete ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'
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
                                    isDailyGoalComplete ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-500 dark:bg-amber-400'
                                }`}
                                style={{ width: `${dailyGoalPct}%` }}
                            />
                        </div>
                    </div>

                    {isHatimComplete ? (
                        <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                                type="button"
                                onClick={() => adjustHatimPages(hatim.dailyGoalUnit === 'juz' ? -10 : -1)}
                                aria-label="Sayfa azalt"
                                className="w-[44px] min-h-[44px] rounded-[8px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                            >
                                <AppIcon icon={Minus} size={15} />
                            </button>
                            <button
                                type="button"
                                onClick={handleStartNewHatim}
                                className="flex-1 min-h-[44px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                            >
                                <AppIcon icon={Award} size={15} />
                                <span>Hatim Tamamlandı — Yeni Hatim Başlat</span>
                            </button>
                        </div>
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

                {/* View Sub-Tabs: Sureler / 604 Sayfa / Yer İmlerim */}
                <div className="p-1 rounded-[10px] bg-warm-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 grid grid-cols-3 gap-1">
                    {([
                        { id: 'surahs', label: 'Sureler' },
                        { id: 'pages', label: '604 Sayfa' },
                        { id: 'bookmarks', label: `Yer İmi (${bookmarks.length})` },
                    ] as const).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setListTab(t.id)}
                            className={`min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors ${
                                listTab === t.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {listTab === 'pages' ? (
                    <div className="space-y-3">
                        <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 rounded-[12px] p-4 space-y-3">
                            <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-50">
                                604 Sayfa Medine Mushafı
                            </h3>
                            <div className="flex items-center gap-2">
                                <input
                                    type="number"
                                    min={1}
                                    max={604}
                                    value={pageJumpDraft}
                                    onChange={(e) => setPageJumpDraft(e.target.value)}
                                    placeholder="Sayfa (1-604)"
                                    className="flex-1 min-h-[44px] px-3.5 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                                />
                                <button
                                    type="button"
                                    onClick={() => openMushafPage(Number(pageJumpDraft) || 1)}
                                    className="min-h-[44px] px-4 rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                >
                                    Sayfayı Aç
                                </button>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Veya Cüz başlangıç sayfalarından birini seçin:
                            </p>
                            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2">
                                {Array.from({ length: 30 }, (_, idx) => {
                                    const juzNo = idx + 1;
                                    const boundary = JUZ_BOUNDARIES[idx];
                                    const pNo = getMushafPageForAyah(boundary.start.s, boundary.start.v);
                                    return (
                                        <button
                                            key={juzNo}
                                            type="button"
                                            onClick={() => openMushafPage(pNo)}
                                            className="min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex flex-col items-center justify-center text-[11px] hover:border-emerald-500/40"
                                        >
                                            <span className="font-semibold text-slate-800 dark:text-slate-100">{juzNo}. Cüz</span>
                                            <span className="font-mono text-[10px] text-slate-500">Syf {pNo}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                ) : listTab === 'bookmarks' ? (
                    <div className="space-y-2.5">
                        {bookmarks.length === 0 ? (
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 rounded-[12px] p-8 text-center space-y-2">
                                <AppIcon icon={Bookmark} size={26} className="mx-auto text-slate-400" />
                                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Henüz yer imi veya not eklenmemiş</p>
                                <p className="text-xs text-slate-500">Sure okurken herhangi bir ayette yer imi simgesine dokunarak kaydedebilirsiniz.</p>
                            </div>
                        ) : (
                            bookmarks.map((b) => (
                                <div
                                    key={b.key}
                                    className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 arch-soft-shadow rounded-[10px] p-4 space-y-2"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setScrollToVerseNum(b.verseNumber);
                                                setSelectedSurahId(b.surahId);
                                            }}
                                            className="text-left min-w-0 flex-1"
                                        >
                                            <span className="font-display text-sm font-medium text-emerald-700 dark:text-emerald-400 block truncate">
                                                {b.surahName} Suresi · {b.verseNumber}. Ayet (Syf {b.page})
                                            </span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setBookmarks(toggleQuranBookmark({
                                                surahId: b.surahId,
                                                verseNumber: b.verseNumber,
                                                surahName: b.surahName,
                                                arabic: b.arabic,
                                                turkish: b.turkish,
                                            }))}
                                            className="text-xs text-rose-600 dark:text-rose-400 font-medium px-2 py-1"
                                        >
                                            Kaldır
                                        </button>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                        {b.turkish}
                                    </p>
                                    {b.note && (
                                        <p className="text-xs bg-warm-100 dark:bg-slate-800 p-2.5 rounded-[8px] text-slate-700 dark:text-slate-200">
                                            <strong>Not:</strong> {b.note}
                                        </p>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                ) : (
                    <>
                        {/* Global Search Input (Surahs + 6,236 Verses + Surah:Verse) */}
                        <div className="relative">
                            <AppIcon icon={Search} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" sizeName="sm" />
                            <input
                                type="text"
                                enterKeyHint="search"
                                autoComplete="off"
                                autoCorrect="off"
                                placeholder="Sure, ayet meali veya 2:255 ara..."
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

                        {/* Global Verse Search Hits */}
                        {searchTerm.trim().length >= 2 && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between px-1">
                                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                        {searchingVerses ? 'Ayetlerde aranıyor...' : `Ayet Eşleşmeleri (${verseSearchHits.length})`}
                                    </span>
                                </div>
                                {verseSearchHits.length > 0 && (
                                    <div className="space-y-2 max-h-[340px] overflow-y-auto no-scrollbar">
                                        {verseSearchHits.map((hit) => (
                                            <button
                                                key={`hit-${hit.surahId}-${hit.verse.verse_number}`}
                                                type="button"
                                                onClick={() => {
                                                    setScrollToVerseNum(hit.verse.verse_number);
                                                    setSelectedSurahId(hit.surahId);
                                                }}
                                                className="w-full text-left p-3.5 rounded-[10px] limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-emerald-500/20 arch-soft-shadow space-y-1 hover:border-emerald-500/50 transition-colors"
                                            >
                                                <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                    <span>{hit.surahName} Suresi · {hit.verse.verse_number}. Ayet</span>
                                                    <span className="font-mono text-[11px] text-slate-400">
                                                        Syf {getMushafPageForAyah(hit.surahId, hit.verse.verse_number)}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                                    {hit.verse.turkish}
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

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
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                                Syf {MUSHAF_PAGE_STARTS[getMushafPageForAyah(surah.id, 1) - 1] ? getMushafPageForAyah(surah.id, 1) : 1}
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

                            {filteredSurahList.length === 0 && verseSearchHits.length === 0 && (
                                <div className="md:col-span-2 text-center py-12 text-slate-500 text-sm limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 rounded-[10px]">
                                    Aramanızla eşleşen sure veya ayet bulunamadı.
                                </div>
                            )}
                        </div>
                    </>
                )}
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

            {/* Clean Confirmation Sheet */}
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

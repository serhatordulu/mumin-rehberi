import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Play,
    Pause,
    SkipBack,
    SkipForward,
    ListMusic,
    Volume2,
    Search,
    Loader2,
    Music,
    X,
    RotateCcw,
    RotateCw,
    ChevronLeft,
    ChevronDown,
    Heart,
    Download,
    Trash2,
    CheckCircle2,
    Timer,
    Repeat,
    HardDrive,
    Check
} from './Icons';
import { SURAH_META } from '../data/quran_data';
import { normalizeTurkishSearch } from '../utils/appHelpers';
import { useAudio, QURAN_RECITERS } from '../contexts/AudioContext';
import { useApp } from '../contexts/AppContext';
import { PortalSheet } from './PortalOverlay';

interface AudioPlayerProps {
    onBack: () => void;
}

const WAVE_BARS = [
    { duration: '0.62s', height: '14px' },
    { duration: '0.78s', height: '22px' },
    { duration: '0.54s', height: '18px' },
    { duration: '0.86s', height: '26px' },
    { duration: '0.68s', height: '16px' },
    { duration: '0.74s', height: '24px' },
    { duration: '0.58s', height: '20px' },
    { duration: '0.82s', height: '15px' },
    { duration: '0.66s', height: '21px' },
    { duration: '0.72s', height: '13px' }
];

const SLEEP_OPTIONS = [null, 15, 30, 45, 60] as const;
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ onBack }) => {
    const {
        currentSurahIndex,
        isPlaying,
        duration,
        currentTime,
        isBuffering,
        audioError,
        reciter,
        playbackRate,
        repeatMode,
        favoriteSurahs,
        sleepTimerMinutes,
        sleepSecondsRemaining,
        downloadingKey,
        cacheSizeBytes,
        togglePlay,
        skipNext,
        skipPrev,
        seek,
        selectSurah,
        setReciterId,
        setPlaybackRate,
        cycleRepeatMode,
        toggleFavoriteSurah,
        setSleepTimer,
        downloadSurahAudio,
        removeCachedSurahAudio,
        clearAllAudioCache,
        isSurahCached
    } = useAudio();

    const { registerBackHandler } = useApp();
    const [showPlaylist, setShowPlaylist] = useState(false);
    const [showReciterSheet, setShowReciterSheet] = useState(false);
    const [showSleepSheet, setShowSleepSheet] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [playlistTab, setPlaylistTab] = useState<'all' | 'favorites' | 'downloaded'>('all');
    const [scrubTime, setScrubTime] = useState<number | null>(null);
    const scrubCommitTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (scrubCommitTimerRef.current !== null) {
                window.clearTimeout(scrubCommitTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        return registerBackHandler('audio-sheets', () => {
            if (showPlaylist) {
                setShowPlaylist(false);
                return true;
            }
            if (showReciterSheet) {
                setShowReciterSheet(false);
                return true;
            }
            if (showSleepSheet) {
                setShowSleepSheet(false);
                return true;
            }
            return false;
        });
    }, [registerBackHandler, showPlaylist, showReciterSheet, showSleepSheet]);

    const currentSurah = SURAH_META[currentSurahIndex] || SURAH_META[0];
    const isCurrentFav = favoriteSurahs.includes(currentSurah.id);
    const isCurrentCached = isSurahCached(currentSurah.id);
    const isCurrentDownloading = downloadingKey === `${reciter.id}:${currentSurah.id}`;

    const filteredSurahs = useMemo(() => {
        const q = normalizeTurkishSearch(searchTerm);
        return SURAH_META.filter((s) => {
            if (playlistTab === 'favorites' && !favoriteSurahs.includes(s.id)) return false;
            if (playlistTab === 'downloaded' && !isSurahCached(s.id)) return false;
            if (!q) return true;
            return normalizeTurkishSearch(s.name).includes(q) || String(s.id) === q;
        });
    }, [searchTerm, playlistTab, favoriteSurahs, isSurahCached]);

    const formatTime = (time: number) => {
        if (reciter.isTts) {
            const v = Math.max(0, Math.round(time));
            return `${v} Ayet`;
        }
        if (isNaN(time) || !isFinite(time)) return '00:00';
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    const formatSleepCountdown = (secs: number) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const formatCacheSize = (bytes: number) => {
        if (bytes <= 0) return '0 MB';
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const handleSeekRelative = (seconds: number) => {
        if (reciter.isTts) {
            const step = seconds > 0 ? 1 : -1;
            const next = Math.max(1, Math.min(duration || 1, currentTime + step));
            seek(next);
            return;
        }
        let newTime = currentTime + seconds;
        if (newTime < 0) newTime = 0;
        if (newTime > duration) newTime = duration;
        seek(newTime);
    };

    const cycleSpeed = () => {
        const idx = SPEED_OPTIONS.indexOf(playbackRate as typeof SPEED_OPTIONS[number]);
        const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
        setPlaybackRate(next);
    };

    const repeatLabel = repeatMode === 'continuous' ? 'Sıralı' : repeatMode === 'single' ? 'Tek Sure' : 'Tekrar Yok';
    const displayedTime = scrubTime !== null ? scrubTime : currentTime;
    const progressPercent = Math.min(100, Math.max(0, (displayedTime / (duration || 1)) * 100));

    const commitTtsScrub = (val: number) => {
        if (scrubCommitTimerRef.current !== null) {
            window.clearTimeout(scrubCommitTimerRef.current);
            scrubCommitTimerRef.current = null;
        }
        setScrubTime(null);
        if (duration > 0) {
            seek(val);
        }
    };

    return (
        <div className="h-full flex flex-col bg-warm-200 dark:bg-slate-950 relative overflow-hidden">
            {/* Header */}
            <header
                className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
                style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
            >
                <button
                    onClick={onBack}
                    aria-label="Geri"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ChevronLeft size={20} />
                </button>
                <button
                    type="button"
                    onClick={() => setShowReciterSheet(true)}
                    className="text-center truncate flex-1 px-2 min-h-[44px] flex flex-col items-center justify-center rounded-[8px] hover:bg-warm-100/70 dark:hover:bg-slate-900/70 transition-colors"
                >
                    <h2 className="font-display text-base sm:text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate max-w-full">
                        Sesli Kur&apos;an
                    </h2>
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate max-w-full inline-flex items-center gap-1">
                        <span className="truncate">{reciter.name}</span>
                        <ChevronDown size={12} className="shrink-0" />
                    </span>
                </button>
                <button
                    onClick={() => setShowPlaylist(true)}
                    aria-label="Sure listesi"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ListMusic size={20} />
                </button>
            </header>

            {/* Main Player Stage */}
            <div className="flex-1 min-h-0 flex flex-col items-center px-5 py-4 gap-3 overflow-y-auto no-scrollbar">
                {/* Architectural Disc & Waveform */}
                <div className="shrink-0 my-auto flex flex-col items-center justify-center w-full py-1">
                    <div className="relative flex flex-col items-center justify-center">
                        <div
                            className={`w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-slate-900 dark:bg-slate-900 border border-slate-700/80 shadow-xl flex items-center justify-center relative transition-transform duration-500 ${
                                isPlaying ? 'scale-[1.02]' : 'scale-100'
                            }`}
                        >
                            <div
                                className={`absolute inset-3 rounded-full border border-emerald-500/30 border-dashed ${
                                    isPlaying ? 'animate-[spin_18s_linear_infinite]' : ''
                                }`}
                            />
                            <div className="absolute inset-7 rounded-full border border-gold-500/20" />
                            <div className="w-16 h-16 bg-warm-50 dark:bg-slate-800 rounded-full flex items-center justify-center border border-slate-200/80 dark:border-slate-700 shadow-inner z-10">
                                <Music size={26} className="text-emerald-600 dark:text-emerald-400" />
                            </div>
                        </div>

                        <div className="h-7 mt-3 flex items-end justify-center gap-1.5" aria-hidden="true">
                            {isPlaying && !isBuffering ? (
                                WAVE_BARS.map((bar, i) => (
                                    <div
                                        key={i}
                                        className="w-1 bg-emerald-600 dark:bg-emerald-400 rounded-full animate-wave"
                                        style={{
                                            animationDuration: bar.duration,
                                            height: bar.height
                                        }}
                                    />
                                ))
                            ) : (
                                <div className="flex items-center gap-1.5 opacity-30">
                                    {WAVE_BARS.map((_, i) => (
                                        <div key={i} className="w-1 h-1.5 bg-slate-400 dark:bg-slate-600 rounded-full" />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Surah Metadata */}
                    <div className="text-center mt-3 px-2">
                        <h3 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 dark:text-slate-50 tracking-tight">
                            {currentSurah.name}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1 tabular-nums">
                            Sure {currentSurah.id} · {currentSurah.verse_count} Ayet
                            {isCurrentCached && !reciter.isTts ? ' · Çevrimdışı Hazır' : ''}
                        </p>
                        {audioError && (
                            <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">
                                {audioError}
                            </p>
                        )}
                    </div>
                </div>

                {/* Scrubber & Controls */}
                <div className="w-full max-w-sm shrink-0 pt-1 pb-3 space-y-4">
                    {/* Progress Bar */}
                    <div>
                        <div className="relative h-2 w-full bg-warm-100 dark:bg-slate-800 rounded-full overflow-visible flex items-center">
                            <div
                                className="h-2 bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-150"
                                style={{ width: `${progressPercent}%` }}
                            />
                            <input
                                type="range"
                                aria-label="İlerleme çubuğu"
                                min={0}
                                max={duration > 0 ? duration : 100}
                                value={duration > 0 ? displayedTime : 0}
                                disabled={duration <= 0}
                                onChange={(e) => {
                                    if (duration <= 0) return;
                                    const nextVal = parseFloat(e.target.value);
                                    if (!reciter.isTts) {
                                        seek(nextVal);
                                        return;
                                    }
                                    setScrubTime(nextVal);
                                    if (scrubCommitTimerRef.current !== null) {
                                        window.clearTimeout(scrubCommitTimerRef.current);
                                    }
                                    scrubCommitTimerRef.current = window.setTimeout(() => {
                                        commitTtsScrub(nextVal);
                                    }, 220);
                                }}
                                onPointerUp={(e) => {
                                    if (reciter.isTts && scrubTime !== null) {
                                        commitTtsScrub(parseFloat((e.target as HTMLInputElement).value));
                                    }
                                }}
                                onTouchEnd={(e) => {
                                    if (reciter.isTts && scrubTime !== null) {
                                        commitTtsScrub(parseFloat((e.target as HTMLInputElement).value));
                                    }
                                }}
                                onKeyUp={(e) => {
                                    if (reciter.isTts && scrubTime !== null) {
                                        commitTtsScrub(parseFloat((e.target as HTMLInputElement).value));
                                    }
                                }}
                                className={`absolute inset-0 w-full h-8 -top-3 opacity-0 ${duration > 0 ? 'cursor-pointer' : 'cursor-default'}`}
                            />
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono font-medium text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                            <span>{formatTime(displayedTime)}</span>
                            <span>{formatTime(duration)}</span>
                        </div>
                    </div>

                    {/* Transport Controls */}
                    <div className="flex items-center justify-between px-1">
                        <button
                            onClick={() => handleSeekRelative(-10)}
                            aria-label="10 saniye geri"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                        >
                            <div className="relative flex items-center justify-center">
                                <RotateCcw size={22} strokeWidth={1.9} />
                                <span className="absolute text-[8px] font-bold mt-[1px] tabular-nums">10</span>
                            </div>
                        </button>

                        <button
                            onClick={skipPrev}
                            aria-label="Önceki sure"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                        >
                            <SkipBack size={24} fill="currentColor" />
                        </button>

                        <button
                            onClick={togglePlay}
                            aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
                            className="w-16 h-16 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-600/20 active:scale-95 transition-all shrink-0"
                        >
                            {isBuffering ? (
                                <Loader2 size={26} className="animate-spin" />
                            ) : isPlaying ? (
                                <Pause size={26} fill="currentColor" />
                            ) : (
                                <Play size={26} className="ml-0.5" fill="currentColor" />
                            )}
                        </button>

                        <button
                            onClick={skipNext}
                            aria-label="Sonraki sure"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                        >
                            <SkipForward size={24} fill="currentColor" />
                        </button>

                        <button
                            onClick={() => handleSeekRelative(10)}
                            aria-label="10 saniye ileri"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                        >
                            <div className="relative flex items-center justify-center">
                                <RotateCw size={22} strokeWidth={1.9} />
                                <span className="absolute text-[8px] font-bold mt-[1px] tabular-nums">10</span>
                            </div>
                        </button>
                    </div>

                    {/* Secondary Action Strip: Speed, Repeat, Favorite, Sleep, Offline */}
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                        <button
                            type="button"
                            onClick={cycleSpeed}
                            className="min-h-[44px] px-1 rounded-[9px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col items-center justify-center text-slate-700 dark:text-slate-300 active:scale-95 transition-transform"
                        >
                            <span className="text-xs font-mono font-bold tabular-nums">{playbackRate}x</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">Hız</span>
                        </button>

                        <button
                            type="button"
                            onClick={cycleRepeatMode}
                            className={`min-h-[44px] px-1 rounded-[9px] border flex flex-col items-center justify-center active:scale-95 transition-transform ${
                                repeatMode === 'single'
                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            <Repeat size={14} />
                            <span className="text-[10px] mt-0.5 truncate max-w-full">{repeatLabel}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => toggleFavoriteSurah(currentSurah.id)}
                            aria-label="Favori sure"
                            className={`min-h-[44px] px-1 rounded-[9px] border flex flex-col items-center justify-center active:scale-95 transition-transform ${
                                isCurrentFav
                                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/60 text-rose-600 dark:text-rose-400'
                                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            <Heart size={14} fill={isCurrentFav ? 'currentColor' : 'none'} />
                            <span className="text-[10px] mt-0.5">Favori</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowSleepSheet(true)}
                            className={`min-h-[44px] px-1 rounded-[9px] border flex flex-col items-center justify-center active:scale-95 transition-transform ${
                                sleepSecondsRemaining !== null
                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            <Timer size={14} />
                            <span className="text-[10px] mt-0.5 tabular-nums">
                                {sleepSecondsRemaining !== null ? formatSleepCountdown(sleepSecondsRemaining) : 'Zaman'}
                            </span>
                        </button>

                        <button
                            type="button"
                            disabled={reciter.isTts || isCurrentDownloading}
                            onClick={() => {
                                if (isCurrentCached) {
                                    removeCachedSurahAudio(currentSurah.id);
                                } else {
                                    downloadSurahAudio(currentSurah.id);
                                }
                            }}
                            className={`min-h-[44px] px-1 rounded-[9px] border flex flex-col items-center justify-center active:scale-95 transition-transform disabled:opacity-50 ${
                                isCurrentCached
                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                        >
                            {isCurrentDownloading ? (
                                <Loader2 size={14} className="animate-spin" />
                            ) : isCurrentCached ? (
                                <CheckCircle2 size={14} />
                            ) : (
                                <Download size={14} />
                            )}
                            <span className="text-[10px] mt-0.5">
                                {reciter.isTts ? 'Çevrimdışı' : isCurrentCached ? 'İndirildi' : 'İndir'}
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Reciter Selector Sheet */}
            <PortalSheet
                isOpen={showReciterSheet}
                onClose={() => setShowReciterSheet(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[540px]"
                heightClass="h-[min(75dvh,calc(var(--vvh,100dvh)-24px))]"
                sheetClassName="bg-warm-200/98 dark:bg-slate-950/98 border-t sm:border border-slate-200/80 dark:border-slate-800 arch-soft-shadow"
                ariaLabel="Hafız ve Meal Seçimi"
            >
                <div className="px-4 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <div>
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                            Hafız & Sesli Meal Seçimi
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Seçkin kariler ve Diyanet Türkçe Sesli Meal
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowReciterSheet(false)}
                        aria-label="Kapat"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 space-y-2">
                    {QURAN_RECITERS.map((r) => {
                        const selected = r.id === reciter.id;
                        return (
                            <button
                                key={r.id}
                                type="button"
                                onClick={() => {
                                    setReciterId(r.id);
                                    setShowReciterSheet(false);
                                }}
                                className={`w-full min-h-[58px] px-4 py-3 rounded-[10px] border text-left flex items-center justify-between gap-3 transition-colors ${
                                    selected
                                        ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-600/40'
                                        : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-warm-100/70 dark:hover:bg-slate-800/60'
                                }`}
                            >
                                <div className="min-w-0">
                                    <p className={`text-sm font-semibold truncate ${selected ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-900 dark:text-slate-100'}`}>
                                        {r.name}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                        {r.style}
                                    </p>
                                </div>
                                {selected && (
                                    <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                        <Check size={14} />
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
            </PortalSheet>

            {/* Sleep Timer Sheet */}
            <PortalSheet
                isOpen={showSleepSheet}
                onClose={() => setShowSleepSheet(false)}
                maxWidthClass="max-w-[440px]"
                heightClass="h-auto"
                sheetClassName="bg-warm-200/98 dark:bg-slate-950/98 border-t sm:border border-slate-200/80 dark:border-slate-800 arch-soft-shadow"
                ariaLabel="Uyku Zamanlayıcısı"
            >
                <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                            Uyku Zamanlayıcısı
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowSleepSheet(false)}
                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500"
                        >
                            <X size={18} />
                        </button>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Seçilen süre dolduğunda oynatma otomatik olarak duraklatılır.
                    </p>
                    <div className="grid grid-cols-3 gap-2 pb-3">
                        {SLEEP_OPTIONS.map((mins) => {
                            const active = sleepTimerMinutes === mins;
                            return (
                                <button
                                    key={String(mins)}
                                    type="button"
                                    onClick={() => {
                                        setSleepTimer(mins);
                                        setShowSleepSheet(false);
                                    }}
                                    className={`min-h-[46px] rounded-[9px] border text-sm font-medium transition-colors ${
                                        active
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                                    }`}
                                >
                                    {mins === null ? 'Kapalı' : `${mins} dk`}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </PortalSheet>

            {/* Playlist & Offline Cache Sheet */}
            <PortalSheet
                isOpen={showPlaylist}
                onClose={() => setShowPlaylist(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[640px] md:max-w-[760px]"
                heightClass="h-[min(90dvh,calc(var(--vvh,100dvh)-16px))]"
                sheetClassName="bg-warm-200/98 dark:bg-slate-950/98 border-t sm:border border-slate-200/80 dark:border-slate-800 arch-soft-shadow"
                ariaLabel="Sure Listesi"
            >
                <div className="px-4 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0 space-y-2.5">
                    <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
                    <div className="flex items-center gap-2">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                            <input
                                type="text"
                                enterKeyHint="search"
                                autoComplete="off"
                                autoCorrect="off"
                                placeholder="Sure adı veya numara ara..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 rounded-[8px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    data-keep-keyboard="true"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Aramayı temizle"
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowPlaylist(false)}
                            aria-label="Listeyi kapat"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 flex items-center justify-center text-slate-600 dark:text-slate-300 active:scale-95 transition-all shrink-0"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                            {[
                                { id: 'all', label: 'Tümü' },
                                { id: 'favorites', label: `Favoriler (${favoriteSurahs.length})` },
                                { id: 'downloaded', label: 'İndirilenler' }
                            ].map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setPlaylistTab(t.id as typeof playlistTab)}
                                    className={`min-h-[36px] px-3 rounded-[8px] text-xs font-medium border transition-colors ${
                                        playlistTab === t.id
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : 'bg-warm-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-800'
                                    }`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {cacheSizeBytes > 0 && (
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="inline-flex items-center gap-1">
                                    <HardDrive size={13} />
                                    {formatCacheSize(cacheSizeBytes)}
                                </span>
                                <button
                                    type="button"
                                    onClick={clearAllAudioCache}
                                    className="text-rose-600 dark:text-rose-400 hover:underline font-medium"
                                >
                                    Temizle
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {filteredSurahs.map((surah) => {
                            const globalIndex = surah.id - 1;
                            const isActive = globalIndex === currentSurahIndex;
                            const isFav = favoriteSurahs.includes(surah.id);
                            const isCached = isSurahCached(surah.id);
                            const isDownloading = downloadingKey === `${reciter.id}:${surah.id}`;

                            return (
                                <div
                                    key={surah.id}
                                    className={`w-full min-h-[58px] flex items-center px-3 py-2 rounded-[10px] border transition-colors ${
                                        isActive
                                            ? 'bg-emerald-50/90 dark:bg-emerald-900/25 border-emerald-600/40'
                                            : 'bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border-limestone-200/10 dark:border-slate-800/80'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            selectSurah(globalIndex);
                                            setShowPlaylist(false);
                                        }}
                                        className="flex-1 min-w-0 flex items-center text-left min-h-[44px]"
                                    >
                                        <div
                                            className={`w-9 h-9 rounded-[7px] flex items-center justify-center font-mono font-semibold text-xs mr-3 tabular-nums shrink-0 ${
                                                isActive
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-warm-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                            }`}
                                        >
                                            {isActive && isPlaying ? <Volume2 size={16} /> : surah.id}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4
                                                className={`font-semibold text-sm truncate ${
                                                    isActive
                                                        ? 'text-emerald-700 dark:text-emerald-400'
                                                        : 'text-slate-900 dark:text-slate-100'
                                                }`}
                                            >
                                                {surah.name}
                                            </h4>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                                {surah.verse_count} Ayet {isCached ? '· İndirildi' : ''}
                                            </p>
                                        </div>
                                    </button>

                                    <div className="flex items-center gap-0.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => toggleFavoriteSurah(surah.id)}
                                            aria-label="Favoriye ekle"
                                            className={`w-10 h-10 rounded-[7px] flex items-center justify-center ${
                                                isFav ? 'text-rose-500' : 'text-slate-400 hover:text-slate-600'
                                            }`}
                                        >
                                            <Heart size={16} fill={isFav ? 'currentColor' : 'none'} />
                                        </button>

                                        {!reciter.isTts && (
                                            <button
                                                type="button"
                                                disabled={isDownloading}
                                                onClick={() => {
                                                    if (isCached) {
                                                        removeCachedSurahAudio(surah.id);
                                                    } else {
                                                        downloadSurahAudio(surah.id);
                                                    }
                                                }}
                                                aria-label={isCached ? 'Çevrimdışı kaydı sil' : 'Çevrimdışı indir'}
                                                className={`w-10 h-10 rounded-[7px] flex items-center justify-center ${
                                                    isCached
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                                }`}
                                            >
                                                {isDownloading ? (
                                                    <Loader2 size={16} className="animate-spin" />
                                                ) : isCached ? (
                                                    <Trash2 size={15} />
                                                ) : (
                                                    <Download size={16} />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                        {filteredSurahs.length === 0 && (
                            <div className="md:col-span-2 text-center py-10 text-sm text-slate-500 dark:text-slate-400">
                                Gösterilecek sure bulunamadı.
                            </div>
                        )}
                    </div>
                </div>
            </PortalSheet>
        </div>
    );
};

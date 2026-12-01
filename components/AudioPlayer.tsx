import React, { useState, useEffect } from 'react';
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
    ChevronLeft
} from './Icons';
import { SURAH_META } from '../data/quran_data';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { useAudio } from '../contexts/AudioContext';
import { useApp } from '../contexts/AppContext';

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

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ onBack }) => {
    const {
        currentSurahIndex,
        isPlaying,
        duration,
        currentTime,
        isBuffering,
        togglePlay,
        skipNext,
        skipPrev,
        seek,
        selectSurah
    } = useAudio();

    const { registerBackHandler, isKeyboardOpen } = useApp();
    const [showPlaylist, setShowPlaylist] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    useEffect(() => {
        return registerBackHandler('audio-playlist', () => {
            if (showPlaylist) {
                setShowPlaylist(false);
                return true;
            }
            return false;
        });
    }, [registerBackHandler, showPlaylist]);

    const filteredSurahs = SURAH_META.filter(s =>
        normalizeTurkishSearch(s.name).includes(normalizeTurkishSearch(searchTerm))
    );

    const currentSurah = SURAH_META[currentSurahIndex];

    const formatTime = (time: number) => {
        if (isNaN(time) || !isFinite(time)) return "00:00";
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    const handleSeekRelative = (seconds: number) => {
        let newTime = currentTime + seconds;
        if (newTime < 0) newTime = 0;
        if (newTime > duration) newTime = duration;
        seek(newTime);
    };

    const progressPercent = Math.min(100, Math.max(0, (currentTime / (duration || 1)) * 100));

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
                <div className="text-center truncate flex-1 px-2">
                    <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        Sesli Kur&apos;an
                    </h2>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        Mishary Rashid Alafasy
                    </p>
                </div>
                <button
                    onClick={() => setShowPlaylist(true)}
                    aria-label="Sure listesi"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ListMusic size={20} />
                </button>
            </header>

            {/* Unified Flex Player Container */}
            <div className="flex-1 flex flex-col items-center justify-between px-6 py-6 overflow-y-auto no-scrollbar">
                {/* Architectural Disc & Waveform */}
                <div className="flex-1 flex flex-col items-center justify-center w-full min-h-[210px] py-2">
                    <div className="relative flex flex-col items-center justify-center">
                        <div
                            className={`w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-slate-900 dark:bg-slate-900 border border-slate-700/80 shadow-xl flex items-center justify-center relative transition-transform duration-500 ${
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

                        <div className="h-8 mt-4 flex items-end justify-center gap-1.5" aria-hidden="true">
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

                    {/* Surah Metadata (unboxed) */}
                    <div className="text-center mt-4 px-2">
                        <h3 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 dark:text-slate-50 tracking-tight">
                            {currentSurah.name}
                        </h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1 tabular-nums">
                            Sure {currentSurah.id} · {currentSurah.verse_count} Ayet
                        </p>
                    </div>
                </div>

                {/* Scrubber & Controls */}
                <div className="w-full max-w-sm shrink-0 pt-2 pb-4 space-y-6">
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
                                max={duration || 100}
                                value={currentTime}
                                onChange={(e) => seek(parseFloat(e.target.value))}
                                className="absolute inset-0 w-full h-8 -top-3 opacity-0 cursor-pointer"
                            />
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono font-medium text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums">
                            <span>{formatTime(currentTime)}</span>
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
                            disabled={isBuffering}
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
                </div>
            </div>

            {/* Playlist Sheet */}
            {showPlaylist && (
                <div
                    className="fixed inset-x-0 z-50 bg-warm-200 dark:bg-slate-950 flex flex-col animate-slide-up max-w-[430px] mx-auto"
                    style={{
                        top: 'var(--vv-offset-top, 0px)',
                        height: 'var(--vvh, 100dvh)',
                        paddingBottom: isKeyboardOpen
                            ? '0px'
                            : 'calc(var(--sab, 0px) + var(--admob-banner-height, 0px))',
                    }}
                >
                    <div
                        className="flex items-center gap-2 px-3 bg-warm-200/95 dark:bg-slate-950/95 border-b border-slate-200/80 dark:border-slate-800 shrink-0"
                        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
                    >
                        <div className="flex-1 relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                            <input
                                type="text"
                                enterKeyHint="search"
                                autoComplete="off"
                                autoCorrect="off"
                                placeholder="Sure ara..."
                                value={searchTerm}
                                onFocus={(e) => {
                                    const t = e.currentTarget;
                                    setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                                }}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 rounded-[8px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    data-keep-keyboard="true"
                                    onClick={() => setSearchTerm("")}
                                    aria-label="Aramayı temizle"
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                        <button
                            onClick={() => setShowPlaylist(false)}
                            aria-label="Listeyi kapat"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 flex items-center justify-center text-slate-600 dark:text-slate-300 active:scale-95 transition-all"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto no-scrollbar p-4 pb-10">
                        <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                            {filteredSurahs.map((surah) => {
                                const globalIndex = surah.id - 1;
                                const isActive = globalIndex === currentSurahIndex;

                                return (
                                    <button
                                        key={surah.id}
                                        onClick={() => {
                                            selectSurah(globalIndex);
                                            setShowPlaylist(false);
                                        }}
                                        className={`w-full min-h-[56px] flex items-center px-4 py-3 text-left transition-colors ${
                                            isActive
                                                ? 'bg-emerald-50/70 dark:bg-emerald-900/20'
                                                : 'hover:bg-warm-100/60 dark:hover:bg-slate-800/40'
                                        }`}
                                    >
                                        <div
                                            className={`w-9 h-9 rounded-[7px] flex items-center justify-center font-mono font-semibold text-xs mr-3.5 tabular-nums shrink-0 ${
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
                                                {surah.verse_count} Ayet
                                            </p>
                                        </div>
                                        {isActive && (
                                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                                                Çalıyor
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                            {filteredSurahs.length === 0 && (
                                <div className="text-center py-10 text-sm text-slate-500 dark:text-slate-400">
                                    Aramanızla eşleşen sure bulunamadı.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

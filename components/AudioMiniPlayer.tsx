import React, { startTransition } from 'react';
import { useAudio } from '../contexts/AudioContext';
import { useApp } from '../contexts/AppContext';
import { SURAH_META } from '../data/quran_data';
import { AppTab } from '../types';
import { Play, Pause, SkipForward, X, Music, Loader2 } from './Icons';

export const AudioMiniPlayer: React.FC = () => {
    const {
        currentSurahIndex,
        isPlaying,
        hasActiveSession,
        duration,
        currentTime,
        isBuffering,
        reciter,
        togglePlay,
        skipNext,
        stopAndCloseAudio
    } = useAudio();
    const { activeTab, setActiveTab } = useApp();

    if (!hasActiveSession || activeTab === AppTab.AUDIO_QURAN) {
        return null;
    }

    const currentSurah = SURAH_META[currentSurahIndex] || SURAH_META[0];
    const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

    return (
        <div className="shrink-0 bg-warm-50/98 dark:bg-slate-900/98 border-t border-slate-200/90 dark:border-slate-800 relative z-40 w-full">
            <div className="h-[2px] w-full bg-warm-200 dark:bg-slate-800 overflow-hidden">
                <div
                    className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                />
            </div>

            <div className="max-w-2xl mx-auto px-3 py-1.5 flex items-center gap-2.5">
                <button
                    type="button"
                    onClick={() => startTransition(() => setActiveTab(AppTab.AUDIO_QURAN))}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left min-h-[44px]"
                >
                    <div className="w-9 h-9 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-400">
                        <Music size={17} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {currentSurah.name} Suresi
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {reciter.name}
                        </p>
                    </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={togglePlay}
                        aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
                        className="w-11 h-11 rounded-[8px] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                    >
                        {isBuffering ? (
                            <Loader2 size={19} className="animate-spin" />
                        ) : isPlaying ? (
                            <Pause size={19} fill="currentColor" />
                        ) : (
                            <Play size={19} fill="currentColor" className="ml-0.5" />
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={skipNext}
                        aria-label="Sonraki sure"
                        className="w-11 h-11 rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                    >
                        <SkipForward size={18} />
                    </button>
                    <button
                        type="button"
                        onClick={stopAndCloseAudio}
                        aria-label="Oynatıcıyı kapat"
                        className="w-10 h-11 rounded-[8px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
                    >
                        <X size={17} />
                    </button>
                </div>
            </div>
        </div>
    );
};

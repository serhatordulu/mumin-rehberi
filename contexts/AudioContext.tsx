import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { SURAH_META } from '../data/quran_data';

interface AudioContextType {
    currentSurahIndex: number;
    isPlaying: boolean;
    duration: number;
    currentTime: number;
    volume: number;
    isBuffering: boolean;
    togglePlay: () => void;
    pauseAudio: () => void;
    selectSurah: (index: number) => void;
    skipNext: () => void;
    skipPrev: () => void;
    seek: (time: number) => void;
    setVolume: (vol: number) => void;
}

const AudioContext = createContext<AudioContextType | undefined>(undefined);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [currentSurahIndex, setCurrentSurahIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [volume, setVolumeState] = useState(1);
    const [isBuffering, setIsBuffering] = useState(false);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const playAttemptRef = useRef(0);

    const getFormattedId = (id: number) => id.toString().padStart(3, '0');
    const currentSurah = SURAH_META[currentSurahIndex];
    const audioSrc = `https://server8.mp3quran.net/afs/${getFormattedId(currentSurah.id)}.mp3`;

    const safePlay = () => {
        const el = audioRef.current;
        if (!el) return;
        if (el.error) {
            el.load();
        }
        const attemptId = ++playAttemptRef.current;
        el.play().catch((e) => {
            if (attemptId !== playAttemptRef.current) return;
            if (e?.name === 'AbortError') return;
            console.error("Play error:", e);
            setIsPlaying(false);
        });
    };

    // Unmount cleanup
    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.removeAttribute('src');
            }
        };
    }, []);

    // Source Change & Autoplay
    useEffect(() => {
        if (audioRef.current && audioRef.current.src !== audioSrc) {
            setCurrentTime(0);
            setDuration(0);
            audioRef.current.src = audioSrc;
            audioRef.current.load();
            if (isPlaying) {
                safePlay();
            }
        }
    }, [currentSurahIndex, audioSrc]);

    // Play/Pause & Volume Effect
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = volume;
            if (isPlaying) {
                safePlay();
            } else {
                playAttemptRef.current++;
                audioRef.current.pause();
            }
        }
    }, [isPlaying, volume]);

    const togglePlay = () => setIsPlaying((prev) => !prev);
    const pauseAudio = useCallback(() => setIsPlaying(false), []);

    const selectSurah = (index: number) => {
        setCurrentSurahIndex(index);
        setIsPlaying(true);
    };

    const skipNext = () => {
        setCurrentSurahIndex((prev) => (prev < SURAH_META.length - 1 ? prev + 1 : prev));
        setIsPlaying(true);
    };

    const skipPrev = () => {
        setCurrentSurahIndex((prev) => (prev > 0 ? prev - 1 : prev));
        setIsPlaying(true);
    };

    const skipNextRef = useRef(skipNext);
    const skipPrevRef = useRef(skipPrev);
    skipNextRef.current = skipNext;
    skipPrevRef.current = skipPrev;

    // Media Session API
    useEffect(() => {
        if ('mediaSession' in navigator) {
            let artworkSrc = '/app-icon.png';
            try {
                if (typeof document !== 'undefined') {
                    artworkSrc = new URL('./app-icon.png', document.baseURI).href;
                }
            } catch {
                artworkSrc = '/app-icon.png';
            }
            navigator.mediaSession.metadata = new MediaMetadata({
                title: currentSurah.name,
                artist: 'Mishary Rashid Alafasy',
                album: "Mümin Rehberi - Sesli Kur'an",
                artwork: [
                    { src: artworkSrc, sizes: '512x512', type: 'image/png' }
                ]
            });
            navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

            navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
            navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
            navigator.mediaSession.setActionHandler('previoustrack', () => skipPrevRef.current());
            navigator.mediaSession.setActionHandler('nexttrack', () => skipNextRef.current());
        }
        return () => {
            if ('mediaSession' in navigator) {
                navigator.mediaSession.setActionHandler('play', null);
                navigator.mediaSession.setActionHandler('pause', null);
                navigator.mediaSession.setActionHandler('previoustrack', null);
                navigator.mediaSession.setActionHandler('nexttrack', null);
            }
        };
    }, [currentSurahIndex, currentSurah.name, isPlaying]);

    const seek = (time: number) => {
        if (audioRef.current) {
            audioRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const setVolume = (val: number) => {
        setVolumeState(val);
        if (audioRef.current) audioRef.current.volume = val;
    };

    const onTimeUpdate = () => { if (audioRef.current) setCurrentTime(audioRef.current.currentTime); };
    const onLoadedMetadata = () => { if (audioRef.current) { setDuration(audioRef.current.duration); setIsBuffering(false); } };
    const onEnded = () => {
        if (currentSurahIndex < SURAH_META.length - 1) {
            skipNext();
        } else {
            setIsPlaying(false);
        }
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);
    const onError = (e: any) => { console.error("Audio Error", e); setIsPlaying(false); setIsBuffering(false); };

    return (
        <AudioContext.Provider value={{
            currentSurahIndex, isPlaying, duration, currentTime, volume, isBuffering,
            togglePlay, pauseAudio, selectSurah, skipNext, skipPrev, seek, setVolume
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

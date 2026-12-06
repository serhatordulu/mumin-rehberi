import React, { useEffect, useState, useMemo, memo } from 'react';
import { PrayerTimeData } from '../types';
import { RefreshCcw, MapPin, ChevronDown } from './Icons';
import { cleanTimeString } from '../services/prayerService';
import { getMosqueForLocation } from '../data/city_mosques';

interface CountdownTimerProps {
    times: PrayerTimeData | null;
    nextDayImsak: string | null;
    locationName: string;
    city?: string;
    district?: string;
    isLocationRefreshing: boolean;
    onRefreshLocation: () => void;
    onLocationClick: () => void;
    officialHijriDate?: string | null;
    currentDateKey?: string;
}

type TimePhase = 'night' | 'dawn' | 'day' | 'dusk';

export const CountdownTimer = memo(({
    times,
    nextDayImsak,
    locationName,
    city,
    district,
    isLocationRefreshing,
    onRefreshLocation,
    onLocationClick,
    officialHijriDate,
    currentDateKey
}: CountdownTimerProps) => {
    const [timeLeft, setTimeLeft] = useState({ h: '00', m: '00', s: '00' });
    const [nextPrayerName, setNextPrayerName] = useState('');
    const [nextPrayerTime, setNextPrayerTime] = useState('');
    const [timePhase, setTimePhase] = useState<TimePhase>('day');
    const [imgFailed, setImgFailed] = useState(false);

    const activeMosque = useMemo(
        () => getMosqueForLocation(locationName, city, district),
        [locationName, city, district]
    );

    useEffect(() => {
        setImgFailed(false);
    }, [activeMosque.src]);

    const createDateToday = (timeStr: string): Date | null => {
        if (!timeStr) return null;
        const [h, m] = cleanTimeString(timeStr).split(':').map(Number);
        if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
        const date = new Date();
        date.setHours(h, m, 0, 0);
        return date;
    };

    const createDateTomorrow = (timeStr: string): Date | null => {
        if (!timeStr) return null;
        const [h, m] = cleanTimeString(timeStr).split(':').map(Number);
        if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
        const date = new Date();
        date.setDate(date.getDate() + 1);
        date.setHours(h, m, 0, 0);
        return date;
    };

    useEffect(() => {
        if (!times) return;

        const updateCountdown = () => {
            const now = new Date();
            const nowMs = now.getTime();

            const rawPoints = [
                { name: 'İmsak', raw: times.Imsak, date: createDateToday(times.Imsak) },
                { name: 'Güneş', raw: times.Sunrise, date: createDateToday(times.Sunrise) },
                { name: 'Öğle', raw: times.Dhuhr, date: createDateToday(times.Dhuhr) },
                { name: 'İkindi', raw: times.Asr, date: createDateToday(times.Asr) },
                { name: 'Akşam', raw: times.Maghrib, date: createDateToday(times.Maghrib) },
                { name: 'Yatsı', raw: times.Isha, date: createDateToday(times.Isha) },
                { name: 'İmsak', raw: nextDayImsak || times.Imsak, date: createDateTomorrow(nextDayImsak || times.Imsak) }
            ];

            const prayerPoints = rawPoints.filter((p): p is { name: string; raw: string; date: Date } => p.date !== null);
            if (prayerPoints.length === 0) return;

            const sunrisePoint = prayerPoints[1]?.date;
            const maghribPoint = prayerPoints[4]?.date;
            const ishaPoint = prayerPoints[5]?.date;

            if (sunrisePoint && now < sunrisePoint) setTimePhase('dawn');
            else if (maghribPoint && now < maghribPoint) setTimePhase('day');
            else if (ishaPoint && now < ishaPoint) setTimePhase('dusk');
            else setTimePhase('night');

            let nextIdx = prayerPoints.findIndex(p => p.date.getTime() > nowMs);
            if (nextIdx === -1) nextIdx = prayerPoints.length - 1;

            const targetPrayer = prayerPoints[nextIdx];
            const diffMs = targetPrayer.date.getTime() - nowMs;

            setNextPrayerTime(targetPrayer.raw ? cleanTimeString(targetPrayer.raw) : '');

            if (diffMs > 0) {
                const h = Math.floor(diffMs / (1000 * 60 * 60));
                const m = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((diffMs % (1000 * 60)) / 1000);

                setTimeLeft({
                    h: h < 10 ? '0' + h : '' + h,
                    m: m < 10 ? '0' + m : '' + m,
                    s: s < 10 ? '0' + s : '' + s
                });
                setNextPrayerName(targetPrayer.name);
            } else {
                setTimeLeft({ h: '00', m: '00', s: '00' });
                setNextPrayerName('Vakit Girdi');
            }
        };

        updateCountdown();
        const timer = setInterval(updateCountdown, 1000);
        return () => clearInterval(timer);
    }, [times, nextDayImsak, locationName]);

    const resolvedHijriDate = useMemo(() => {
        if (officialHijriDate && officialHijriDate.trim()) {
            return officialHijriDate.trim();
        }
        try {
            const date = new Date();
            const formatter = new Intl.DateTimeFormat('tr-TR-u-ca-islamic-umalqura', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            });
            let formattedDate = formatter.format(date);

            const miladiAylar = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
            const isInvalid = miladiAylar.some(ay => formattedDate.includes(ay));

            if (isInvalid) {
                const numericFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
                    day: 'numeric', month: 'numeric', year: 'numeric'
                });
                const parts = numericFormatter.formatToParts(date);
                const d = parts.find(p => p.type === 'day')?.value;
                const m = parts.find(p => p.type === 'month')?.value;
                const y = parts.find(p => p.type === 'year')?.value;

                const hicriAylar = [
                    "Muharrem", "Safer", "Rebiülevvel", "Rebiülahir",
                    "Cemaziyelevvel", "Cemaziyelahir", "Recep", "Şaban",
                    "Ramazan", "Şevval", "Zilkade", "Zilhicce"
                ];
                if (d && m && y) {
                    formattedDate = `${d} ${hicriAylar[parseInt(m, 10) - 1]} ${y}`;
                }
            }
            return formattedDate.replace(/AH|Hicri|MÖ|MS/gi, '').trim();
        } catch {
            return '';
        }
    }, [officialHijriDate, currentDateKey]);

    const getPhaseLabel = () => {
        switch (timePhase) {
            case 'dawn': return 'Fecr Vakti';
            case 'day': return 'Gündüz';
            case 'dusk': return 'Gurup Vakti';
            case 'night': return 'Gece';
        }
    };

    return (
        <section className="relative shrink-0 rounded-[10px] overflow-hidden border border-limestone-200/10 bg-slate-900 text-[#F5F1E8] min-h-[212px] sm:min-h-[252px] flex flex-col justify-between arch-soft-shadow">
            {/* City Mosque Backdrop Photography */}
            {!imgFailed ? (
                <img
                    key={activeMosque.id}
                    src={activeMosque.src}
                    alt={activeMosque.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="absolute inset-0 z-0 w-full h-full object-cover object-center block"
                />
            ) : (
                <div className="absolute inset-0 z-0 bg-gradient-to-br from-[#2C3129] via-[#1F221D] to-[#171916]" />
            )}

            {/* Subtle bottom shadow edge to ground the minimalist glass layer */}
            <div className="absolute inset-x-0 bottom-0 h-20 z-0 bg-gradient-to-t from-[#171916]/35 to-transparent pointer-events-none" />

            {/* Top Location, Refresh & Phase + Hijri Date Row */}
            <div className="relative z-10 flex items-start justify-between gap-2 px-3 sm:px-4 pt-3">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <button
                        onClick={onLocationClick}
                        className="min-h-[44px] px-3 py-1.5 rounded-[8px] arch-glass-pill hover:bg-[#171916]/75 flex items-center gap-2 text-[#ECE7DC] active:scale-[0.98] transition-all min-w-0 max-w-full"
                    >
                        <MapPin size={14} className="text-[#CEB57E] shrink-0" />
                        <span className="text-xs font-medium truncate max-w-[40vw] sm:max-w-[280px] md:max-w-[360px]">{locationName}</span>
                        <ChevronDown size={14} className="opacity-85 shrink-0" />
                    </button>

                    <button
                        onClick={onRefreshLocation}
                        disabled={isLocationRefreshing}
                        aria-label="Konumu yenile"
                        className={`min-w-[44px] min-h-[44px] rounded-[8px] arch-glass-pill hover:bg-[#171916]/75 flex items-center justify-center text-[#ECE7DC] active:scale-95 transition-all shrink-0 ${
                            isLocationRefreshing ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                    >
                        <RefreshCcw size={14} className={isLocationRefreshing ? 'animate-spin' : ''} />
                    </button>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0 max-w-[46vw] sm:max-w-none">
                    {resolvedHijriDate && (
                        <span className="text-[10.5px] font-medium text-[#ECE7DC]/95 arch-glass-pill px-2.5 py-0.5 rounded-[7px] whitespace-nowrap truncate max-w-full">
                            {resolvedHijriDate}
                        </span>
                    )}
                    <span className="text-[11px] font-medium text-[#ECE7DC] arch-glass-pill px-2.5 py-1 rounded-[7px] whitespace-nowrap">
                        {getPhaseLabel()}
                    </span>
                </div>
            </div>

            {/* Bottom Focal Anchor: 12px Blur + Subtle Noise Glassmorphism Readout Layer */}
            <div className="relative z-10 mx-2.5 sm:mx-3.5 mb-2.5 sm:mb-3.5 mt-12 sm:mt-16 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-[7px] arch-glass-panel flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[11px] text-[#E2DBD0] font-medium mb-0.5 truncate">
                        Sıradaki vakit{nextPrayerTime ? ` · ${nextPrayerTime}` : ''}
                    </p>
                    <h2 className="font-display text-[clamp(1.375rem,5.5vw,1.75rem)] font-medium text-[#FAF8F4] tracking-tight leading-none truncate">
                        {nextPrayerName || '—'}
                    </h2>
                    <p className="text-[11px] text-[#CEB57E]/95 font-medium mt-1.5 truncate">
                        {activeMosque.name}
                    </p>
                </div>

                <div className="text-right shrink-0">
                    <p className="text-[11px] text-[#E2DBD0] font-medium mb-0.5">
                        Kalan süre
                    </p>
                    <div className="font-mono text-[clamp(1.375rem,5.5vw,1.75rem)] font-semibold tracking-tight tabular-nums leading-none text-[#FAF8F4]">
                        {timeLeft.h}:{timeLeft.m}
                        <span className="text-sm sm:text-base font-medium text-[#CEB57E] ml-0.5">:{timeLeft.s}</span>
                    </div>
                </div>
            </div>
        </section>
    );
});

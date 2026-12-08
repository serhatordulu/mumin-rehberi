import React, { useState, useEffect } from 'react';
import {
    BarChart3,
    PieChart,
    ChevronLeft,
    Calendar,
    Zap,
    Target,
    TrendingUp,
    Award,
    Check,
    BookOpen,
    Share2,
    Activity
} from './Icons';
import { getLocalDateKey } from '../services/hatimService';
import { openShareSheet } from '../services/shareService';

interface IslamicInfographicsProps {
    onBack: () => void;
}

const safeParseJson = <T,>(raw: string | null, fallback: T): T => {
    if (!raw) return fallback;
    try {
        const parsed = JSON.parse(raw);
        return parsed ?? fallback;
    } catch {
        return fallback;
    }
};

const readCombinedDailyScore = (dateObj: Date, zikirHistoryMap: Record<string, number>): { prayers: number; zikir: number; score: number } => {
    const dateStr = dateObj.toDateString();
    const keyStr = getLocalDateKey(dateObj);

    let prayers = 0;
    try {
        const saved = localStorage.getItem(`completed_prayers_${dateStr}`);
        const parsed = safeParseJson<unknown>(saved, []);
        if (Array.isArray(parsed)) prayers = Math.min(5, parsed.length);
    } catch {
        prayers = 0;
    }

    let zikir = zikirHistoryMap[keyStr] || 0;
    try {
        const dz = localStorage.getItem(`daily_zikir_${keyStr}`);
        if (dz) {
            const n = parseInt(dz, 10);
            if (!Number.isNaN(n) && n > zikir) zikir = n;
        }
    } catch {
        // ignore
    }

    const score = prayers + (zikir >= 33 ? 2 : zikir > 0 ? 1 : 0);
    return { prayers, zikir, score };
};

const readZikirHistoryMap = (): Record<string, number> => {
    const map: Record<string, number> = {};
    try {
        const raw = localStorage.getItem('zikir_history_v1');
        if (!raw) return map;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            for (const [k, v] of Object.entries(parsed)) {
                if (typeof v === 'number' && Number.isFinite(v)) map[k] = v;
            }
        }
    } catch {
        // ignore
    }
    return map;
};

const StatCard = ({
    title,
    value,
    subtext,
    icon: Icon,
    tone = 'emerald'
}: {
    title: string;
    value: string | number;
    subtext: string;
    icon: any;
    tone?: 'emerald' | 'gold';
}) => (
    <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-4 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex items-start justify-between gap-2">
        <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 truncate">{title}</p>
            <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-0.5 tabular-nums">
                {value}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtext}</p>
        </div>
        <div
            className={`w-10 h-10 rounded-[7px] flex items-center justify-center shrink-0 ${
                tone === 'gold'
                    ? 'bg-gold-500/15 text-gold-500 dark:text-gold-400'
                    : 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400'
            }`}
        >
            <Icon size={19} />
        </div>
    </div>
);

const PrayerHeatmap = () => {
    const [days, setDays] = useState<{ date: string; count: number; opacity: string }[]>([]);
    const [selectedIdx, setSelectedIdx] = useState<number>(27);

    useEffect(() => {
        const loadHeatmap = () => {
            const tempDays = [];
            for (let i = 27; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const dateStr = d.toDateString();

                let completedList: unknown[] = [];
                try {
                    const saved = localStorage.getItem(`completed_prayers_${dateStr}`);
                    const parsed = safeParseJson<unknown>(saved, []);
                    if (Array.isArray(parsed)) completedList = parsed;
                } catch {
                    completedList = [];
                }
                const count = completedList.length;

                let opacity = 'opacity-15';
                if (count === 1) opacity = 'opacity-35';
                if (count === 2) opacity = 'opacity-55';
                if (count === 3) opacity = 'opacity-75';
                if (count === 4) opacity = 'opacity-90';
                if (count === 5) opacity = 'opacity-100';

                tempDays.push({
                    date: d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }),
                    count,
                    opacity
                });
            }
            setDays(tempDays);
            setSelectedIdx(Math.max(0, tempDays.length - 1));
        };

        loadHeatmap();
        window.addEventListener('ibadet-stats-updated', loadHeatmap);
        return () => window.removeEventListener('ibadet-stats-updated', loadHeatmap);
    }, []);

    const activeDay = days[selectedIdx];

    return (
        <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow">
            <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[7px] flex items-center justify-center shrink-0">
                        <Calendar size={18} />
                    </div>
                    <h3 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                        Son 28 Gün Namaz Yoğunluğu
                    </h3>
                </div>
                {activeDay && (
                    <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                        {activeDay.date} · {activeDay.count}/5
                    </span>
                )}
            </div>

            <div className="grid grid-cols-7 gap-2">
                {days.map((day, idx) => {
                    const isSelected = idx === selectedIdx;
                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedIdx(idx)}
                            aria-label={`${day.date}: ${day.count} vakit`}
                            className={`w-full aspect-square rounded-lg p-0.5 transition-all ${
                                isSelected
                                    ? 'ring-2 ring-emerald-700 dark:ring-emerald-400 ring-offset-1 ring-offset-warm-50 dark:ring-offset-slate-900'
                                    : ''
                            }`}
                        >
                            <div
                                className={`w-full h-full rounded-[6px] bg-emerald-600 dark:bg-emerald-500 transition-opacity ${day.opacity}`}
                            />
                        </button>
                    );
                })}
            </div>
            <div className="flex justify-between items-center mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Az</span>
                <div className="flex gap-1">
                    <div className="w-2.5 h-2.5 rounded-sm bg-emerald-600/20" />
                    <div className="w-2.5 h-2.5 rounded-sm bg-emerald-600/45" />
                    <div className="w-2.5 h-2.5 rounded-sm bg-emerald-600/75" />
                    <div className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                </div>
                <span>Çok</span>
            </div>
        </div>
    );
};

const NinetyDayActivityGrid = () => {
    const [cells, setCells] = useState<Array<{ dateLabel: string; prayers: number; zikir: number; score: number }>>([]);
    const [selectedCell, setSelectedCell] = useState<number>(83);

    useEffect(() => {
        const load = () => {
            const zMap = readZikirHistoryMap();
            const list: Array<{ dateLabel: string; prayers: number; zikir: number; score: number }> = [];
            for (let i = 83; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                const info = readCombinedDailyScore(d, zMap);
                list.push({
                    dateLabel: d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }),
                    ...info
                });
            }
            setCells(list);
            setSelectedCell(Math.max(0, list.length - 1));
        };
        load();
        window.addEventListener('ibadet-stats-updated', load);
        return () => window.removeEventListener('ibadet-stats-updated', load);
    }, []);

    const current = cells[selectedCell];

    return (
        <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow space-y-3">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 bg-gold-500/15 text-gold-600 dark:text-gold-400 rounded-[7px] flex items-center justify-center shrink-0">
                        <Activity size={18} />
                    </div>
                    <h3 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                        12 Haftalık İbadet Takvimi
                    </h3>
                </div>
                {current && (
                    <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {current.dateLabel}: {current.prayers}/5 namaz · {current.zikir} zikir
                    </span>
                )}
            </div>

            <div className="grid grid-cols-12 gap-1.5">
                {cells.map((cell, idx) => {
                    const bgClass =
                        cell.score >= 6
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : cell.score >= 4
                                ? 'bg-emerald-500/75 dark:bg-emerald-500/75'
                                : cell.score >= 2
                                    ? 'bg-emerald-500/45 dark:bg-emerald-500/45'
                                    : cell.score >= 1
                                        ? 'bg-emerald-500/20 dark:bg-emerald-500/20'
                                        : 'bg-warm-200 dark:bg-slate-800';
                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedCell(idx)}
                            aria-label={`${cell.dateLabel}: ${cell.prayers} vakit, ${cell.zikir} zikir`}
                            className={`aspect-square rounded-[4px] ${bgClass} ${
                                selectedCell === idx ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                            }`}
                        />
                    );
                })}
            </div>
        </div>
    );
};

const MonthlyPrayerChart = () => {
    const [data, setData] = useState<{ day: string; count: number; fullDate: string }[]>([]);
    const [selectedIdx, setSelectedIdx] = useState<number>(29);

    useEffect(() => {
        const loadChart = () => {
            const last30Days = Array.from({ length: 30 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - (29 - i));
                const dateStr = d.toDateString();
                let completedList: unknown[] = [];
                try {
                    const saved = localStorage.getItem(`completed_prayers_${dateStr}`);
                    const parsed = safeParseJson<unknown>(saved, []);
                    if (Array.isArray(parsed)) completedList = parsed;
                } catch {
                    completedList = [];
                }

                return {
                    day: d.getDate().toString(),
                    count: completedList.length,
                    fullDate: d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
                };
            });

            setData(last30Days);
            setSelectedIdx(Math.max(0, last30Days.length - 1));
        };

        loadChart();
        window.addEventListener('ibadet-stats-updated', loadChart);
        return () => window.removeEventListener('ibadet-stats-updated', loadChart);
    }, []);

    const selectedDay = data[selectedIdx];

    return (
        <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow">
            <div className="flex items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[7px] flex items-center justify-center shrink-0">
                        <BarChart3 size={18} />
                    </div>
                    <h3 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">Aylık Performans</h3>
                </div>
                {selectedDay && (
                    <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap shrink-0">
                        {selectedDay.fullDate} · {selectedDay.count}/5
                    </span>
                )}
            </div>

            <div className="flex items-end justify-between h-32 gap-[3px] pb-5">
                {data.map((item, idx) => {
                    const heightPercent = (item.count / 5) * 100;
                    const isToday = idx === 29;
                    const isSelected = idx === selectedIdx;

                    return (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedIdx(idx)}
                            aria-label={`${item.fullDate}: ${item.count} vakit`}
                            className="flex-1 flex flex-col items-center relative h-full focus:outline-none"
                        >
                            <div
                                className={`w-full bg-warm-100 dark:bg-slate-800 rounded-t-sm relative h-full flex items-end overflow-hidden transition-all ${
                                    isSelected ? 'ring-1 ring-emerald-600 dark:ring-emerald-400' : ''
                                }`}
                            >
                                <div
                                    className={`w-full rounded-t-sm transition-all duration-500 ${
                                        isSelected || isToday
                                            ? 'bg-emerald-600 dark:bg-emerald-400'
                                            : 'bg-emerald-500/45 dark:bg-emerald-500/40'
                                    }`}
                                    style={{ height: `${Math.max(6, heightPercent)}%` }}
                                />
                            </div>

                            {(idx % 5 === 0 || isToday) && (
                                <span
                                    className={`text-[9px] mt-1 font-mono font-semibold absolute top-full tabular-nums ${
                                        isSelected || isToday
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : 'text-slate-400 dark:text-slate-500'
                                    }`}
                                >
                                    {item.day}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

const KazaPieChart = () => {
    const [kazaData, setKazaData] = useState<{ label: string; count: number; color: string }[]>([]);
    const [totalKaza, setTotalKaza] = useState(0);

    useEffect(() => {
        const loadKaza = () => {
            const defaultCounts = { sabah: 0, ogle: 0, ikindi: 0, aksam: 0, yatsi: 0, vitir: 0 };
            let counts = defaultCounts;
            try {
                const saved = localStorage.getItem('kaza_counts');
                const parsed = safeParseJson<Partial<typeof defaultCounts>>(saved, defaultCounts);
                counts = { ...defaultCounts, ...parsed };
            } catch {
                counts = defaultCounts;
            }

            const data = [
                { label: 'Sabah', count: counts.sabah || 0, color: '#556847' },
                { label: 'Öğle', count: counts.ogle || 0, color: '#778D66' },
                { label: 'İkindi', count: counts.ikindi || 0, color: '#A48A51' },
                { label: 'Akşam', count: counts.aksam || 0, color: '#CEB57E' },
                { label: 'Yatsı', count: counts.yatsi || 0, color: '#615F58' },
                { label: 'Vitir', count: counts.vitir || 0, color: '#8E8A81' }
            ];

            setKazaData(data);
            setTotalKaza(data.reduce((acc, curr) => acc + curr.count, 0));
        };

        loadKaza();
        window.addEventListener('ibadet-stats-updated', loadKaza);
        return () => window.removeEventListener('ibadet-stats-updated', loadKaza);
    }, []);

    let cumulativePercent = 0;
    const getCoordinatesForPercent = (percent: number) => {
        const x = Math.cos(2 * Math.PI * percent);
        const y = Math.sin(2 * Math.PI * percent);
        return [x, y];
    };

    return (
        <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow">
            <div className="flex items-center gap-2.5 mb-5">
                <div className="w-9 h-9 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[7px] flex items-center justify-center">
                    <PieChart size={18} />
                </div>
                <h3 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm">Kaza Borcu Dağılımı</h3>
            </div>

            <div className="flex items-center gap-5">
                <div className="relative w-28 h-28 shrink-0">
                    {totalKaza === 0 ? (
                        <div className="w-full h-full rounded-full border-4 border-warm-100 dark:border-slate-800 flex items-center justify-center bg-warm-100/50 dark:bg-slate-800/40">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Borç Yok</span>
                        </div>
                    ) : (
                        <svg viewBox="-1 -1 2 2" className="transform -rotate-90 w-full h-full">
                            {kazaData.map((slice, i) => {
                                if (slice.count === 0) return null;
                                const start = cumulativePercent;
                                const slicePercent = slice.count / totalKaza;
                                cumulativePercent += slicePercent;
                                const end = cumulativePercent;

                                const [startX, startY] = getCoordinatesForPercent(start);
                                const [endX, endY] = getCoordinatesForPercent(end);
                                const largeArcFlag = slicePercent > 0.5 ? 1 : 0;

                                if (slicePercent === 1) {
                                    return <circle key={i} cx="0" cy="0" r="0.8" fill="transparent" stroke={slice.color} strokeWidth="0.3" />;
                                }

                                return (
                                    <path
                                        key={i}
                                        fill="none"
                                        stroke={slice.color}
                                        strokeWidth="0.3"
                                        d={`M ${startX * 0.8} ${startY * 0.8} A 0.8 0.8 0 ${largeArcFlag} 1 ${endX * 0.8} ${endY * 0.8}`}
                                    />
                                );
                            })}
                        </svg>
                    )}
                    {totalKaza > 0 && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none tabular-nums">
                            <span className="text-lg font-bold text-slate-900 dark:text-slate-50 leading-none">{totalKaza}</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">Vakit</span>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 w-full">
                    {kazaData.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs tabular-nums">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                <span className="text-slate-500 dark:text-slate-400 font-medium truncate">{item.label}</span>
                            </div>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{item.count}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export const IslamicInfographics: React.FC<IslamicInfographicsProps> = ({ onBack }) => {
    const [stats, setStats] = useState({
        streak: 0,
        totalZikir: 0,
        totalPrayers: 0,
        pagesRead: 0,
        xp: 0,
        level: 1
    });
    const [weeklySummary, setWeeklySummary] = useState({ prayers: 0, zikir: 0 });
    const [sharedNotice, setSharedNotice] = useState(false);

    useEffect(() => {
        const loadStats = () => {
            try {
                const savedStats = localStorage.getItem('user_stats');
                if (savedStats) {
                    const parsed = safeParseJson<Partial<typeof stats>>(savedStats, {});
                    setStats((prev) => ({
                        streak: typeof parsed.streak === 'number' ? parsed.streak : prev.streak,
                        totalZikir: typeof parsed.totalZikir === 'number' ? parsed.totalZikir : prev.totalZikir,
                        totalPrayers: typeof parsed.totalPrayers === 'number' ? parsed.totalPrayers : prev.totalPrayers,
                        pagesRead: typeof parsed.pagesRead === 'number' ? parsed.pagesRead : prev.pagesRead,
                        xp: typeof parsed.xp === 'number' ? parsed.xp : prev.xp,
                        level: typeof parsed.level === 'number' ? parsed.level : prev.level
                    }));
                } else {
                    setStats({ streak: 1, totalZikir: 0, totalPrayers: 0, pagesRead: 0, xp: 0, level: 1 });
                }

                const zMap = readZikirHistoryMap();
                let weekPrayers = 0;
                let weekZikir = 0;
                for (let i = 0; i < 7; i++) {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    const dayInfo = readCombinedDailyScore(d, zMap);
                    weekPrayers += dayInfo.prayers;
                    weekZikir += dayInfo.zikir;
                }
                setWeeklySummary({ prayers: weekPrayers, zikir: weekZikir });
            } catch {
                // Storage unavailable
            }
        };

        loadStats();
        window.addEventListener('ibadet-stats-updated', loadStats);
        return () => window.removeEventListener('ibadet-stats-updated', loadStats);
    }, []);

    const handleShareReport = async () => {
        const text = [
            'Haftalık İbadet Karnem — Mümin Rehberi',
            `• Son 7 Gün Namaz: ${weeklySummary.prayers}/35 vakit`,
            `• Son 7 Gün Zikir: ${weeklySummary.zikir.toLocaleString('tr-TR')} adet`,
            `• Günlük Seri: ${stats.streak} gün`,
            `• Okunan Sayfa: ${stats.pagesRead}`,
            `• Manevi Seviye: ${stats.level}. Seviye (${stats.xp} XP)`
        ].join('\n');

        const status = await openShareSheet({
            title: 'Haftalık İbadet Karnem',
            text,
            subtitle: 'Haftalık Manevi Karne',
        });
        if (status === 'copied' || status === 'shared') {
            setSharedNotice(true);
            setTimeout(() => setSharedNotice(false), 2000);
        }
    };

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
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
                        İbadet Karnesi &amp; İstatistikler
                    </h2>
                </div>
                <button
                    type="button"
                    onClick={handleShareReport}
                    aria-label="Haftalık özeti paylaş"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    {sharedNotice ? <Check size={18} /> : <Share2 size={18} />}
                </button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4">
                {/* Summary Cards */}
                <div className="grid grid-cols-2 gap-3">
                    <StatCard
                        title="Günlük Seri"
                        value={stats.streak}
                        subtext="Gün Aralıksız"
                        icon={TrendingUp}
                        tone="emerald"
                    />
                    <StatCard
                        title="Toplam Zikir"
                        value={stats.totalZikir}
                        subtext="Adet Tesbihat"
                        icon={Target}
                        tone="gold"
                    />
                    <StatCard
                        title="Kılınan Vakit"
                        value={stats.totalPrayers}
                        subtext="İşaretli Namaz"
                        icon={Check}
                        tone="emerald"
                    />
                    <StatCard
                        title="Okunan Sayfa"
                        value={stats.pagesRead}
                        subtext="Kur'an Okuma"
                        icon={BookOpen}
                        tone="gold"
                    />
                </div>

                {/* Weekly Shareable Report Card */}
                <div className="bg-emerald-700 rounded-[12px] p-4 text-white arch-soft-shadow flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-emerald-100 uppercase tracking-wide">
                            Haftalık İbadet Karnesi (Son 7 Gün)
                        </p>
                        <p className="font-display text-lg font-medium mt-0.5 tabular-nums">
                            {weeklySummary.prayers}/35 Vakit · {weeklySummary.zikir.toLocaleString('tr-TR')} Zikir
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleShareReport}
                        className="min-h-[40px] px-3 rounded-[8px] bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
                    >
                        {sharedNotice ? <Check size={14} /> : <Share2 size={14} />}
                        <span>{sharedNotice ? 'Kopyalandı' : 'Karneyi Paylaş'}</span>
                    </button>
                </div>

                <div className="bg-slate-900 rounded-[10px] p-5 text-white border border-limestone-200/10 arch-soft-shadow flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                            <Award size={14} /> Manevi Seviye
                        </p>
                        <h3 className="font-display text-2xl font-medium mt-1 tabular-nums">{stats.level}. Seviye</h3>
                        <p className="text-xs text-slate-400 mt-0.5 tabular-nums">Toplam {stats.xp} XP</p>
                    </div>
                    <div className="w-12 h-12 bg-slate-800 rounded-[8px] flex items-center justify-center border border-slate-700 text-gold-400">
                        <Zap size={22} />
                    </div>
                </div>

                <NinetyDayActivityGrid />
                <PrayerHeatmap />
                <MonthlyPrayerChart />
                <KazaPieChart />

                <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow text-center">
                    <p className="font-display text-slate-800 dark:text-slate-200 text-base italic leading-relaxed mb-1.5">
                        &ldquo;İki günü eşit olan ziyandadır.&rdquo;
                    </p>
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Hadis-i Şerif
                    </p>
                </div>
            </div>
        </div>
    );
};

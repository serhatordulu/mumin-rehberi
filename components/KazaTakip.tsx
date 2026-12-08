import React, { useState, useEffect, useMemo } from 'react';
import {
    Plus,
    Minus,
    AlertTriangle,
    RotateCcw,
    PenLine,
    ChevronLeft,
    Calculator,
    History,
    Target,
    Check,
    X,
    Trash2
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { PortalDialog, PortalSheet } from './PortalOverlay';
import { emitStatsUpdated, recordKazaPaid } from '../services/statsService';
import { getLocalDateKey } from '../services/hatimService';

interface KazaCounts {
    sabah: number;
    ogle: number;
    ikindi: number;
    aksam: number;
    yatsi: number;
    vitir: number;
    oruc: number;
}

interface KazaHistoryEntry {
    id: string;
    date: string;
    label: string;
    delta: number;
}

const DEFAULT_KAZA_COUNTS: KazaCounts = {
    sabah: 0,
    ogle: 0,
    ikindi: 0,
    aksam: 0,
    yatsi: 0,
    vitir: 0,
    oruc: 0
};

const KAZA_HISTORY_KEY = 'kaza_history_v1';
const KAZA_GOAL_KEY = 'kaza_daily_goal_v1';

const PRAYER_LABELS: Record<keyof KazaCounts, string> = {
    sabah: 'Sabah',
    ogle: 'Öğle',
    ikindi: 'İkindi',
    aksam: 'Akşam',
    yatsi: 'Yatsı',
    vitir: 'Vitir',
    oruc: 'Ramazan Orucu'
};

const readKazaHistory = (): KazaHistoryEntry[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(KAZA_HISTORY_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (e): e is KazaHistoryEntry =>
                e && typeof e.id === 'string' && typeof e.date === 'string' && typeof e.label === 'string' && typeof e.delta === 'number'
        );
    } catch {
        return [];
    }
};

const readDailyGoal = (): number => {
    if (typeof window === 'undefined') return 1;
    try {
        const raw = localStorage.getItem(KAZA_GOAL_KEY);
        const parsed = raw ? parseInt(raw, 10) : 1;
        return Number.isFinite(parsed) && parsed >= 1 && parsed <= 20 ? parsed : 1;
    } catch {
        return 1;
    }
};

const formatEstimatedCompletion = (daysNeeded: number): string => {
    if (daysNeeded <= 0) return 'Tamamlandı';
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + daysNeeded);
    const dateLabel = targetDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
    if (daysNeeded < 30) {
        return `Bu hızla ~${daysNeeded} gün (${dateLabel})`;
    }
    const months = Math.round(daysNeeded / 30.4375);
    if (months < 12) {
        return `Bu hızla ~${months} ay (${dateLabel})`;
    }
    const years = Math.floor(months / 12);
    const remMonths = months % 12;
    return remMonths > 0
        ? `Bu hızla ~${years} yıl ${remMonths} ay (${dateLabel})`
        : `Bu hızla ~${years} yıl (${dateLabel})`;
};

export const KazaTakip: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { vibrationEnabled, registerBackHandler } = useApp();
    const [counts, setCounts] = useState<KazaCounts>(() => {
        if (typeof window !== 'undefined') {
            try {
                const saved = localStorage.getItem('kaza_counts');
                if (saved) {
                    return { ...DEFAULT_KAZA_COUNTS, ...JSON.parse(saved) };
                }
            } catch {
                // Ignore malformed localStorage
            }
        }
        return { ...DEFAULT_KAZA_COUNTS };
    });

    const [dailyGoal, setDailyGoal] = useState<number>(() => readDailyGoal());
    const [history, setHistory] = useState<KazaHistoryEntry[]>(() => readKazaHistory());
    const [showReset, setShowReset] = useState(false);
    const [showWizard, setShowWizard] = useState(false);
    const [showHistory, setShowHistory] = useState(false);

    // Wizard states
    const [age, setAge] = useState<number>(30);
    const [ageDraft, setAgeDraft] = useState<string>('30');
    const [bulugAge, setBulugAge] = useState<number>(13);
    const [bulugAgeDraft, setBulugAgeDraft] = useState<string>('13');
    const [prayedPercent, setPrayedPercent] = useState<number>(0);
    const [missedFasts, setMissedFasts] = useState<number>(0);
    const [wizardMode, setWizardMode] = useState<'add' | 'replace'>('replace');

    useEffect(() => {
        return registerBackHandler('kaza-modals', () => {
            if (showReset) {
                setShowReset(false);
                return true;
            }
            if (showWizard) {
                setShowWizard(false);
                return true;
            }
            if (showHistory) {
                setShowHistory(false);
                return true;
            }
            return false;
        });
    }, [showReset, showWizard, showHistory, registerBackHandler]);

    useEffect(() => {
        localStorage.setItem('kaza_counts', JSON.stringify(counts));
    }, [counts]);

    useEffect(() => {
        localStorage.setItem(KAZA_GOAL_KEY, String(dailyGoal));
    }, [dailyGoal]);

    useEffect(() => {
        try {
            localStorage.setItem(KAZA_HISTORY_KEY, JSON.stringify(history.slice(0, 200)));
        } catch {
            // Storage unavailable
        }
    }, [history]);

    const appendHistory = (label: string, delta: number) => {
        const entry: KazaHistoryEntry = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            date: getLocalDateKey(),
            label,
            delta
        };
        setHistory((prev) => [entry, ...prev].slice(0, 200));
    };

    const updateCount = (key: keyof KazaCounts, delta: number) => {
        const currentValue = counts[key];
        const newValue = Math.max(0, currentValue + delta);
        const appliedDelta = newValue - currentValue;
        if (appliedDelta === 0) return;

        if (appliedDelta < 0 && key !== 'oruc') {
            recordKazaPaid(Math.abs(appliedDelta));
        } else {
            emitStatsUpdated();
        }

        appendHistory(PRAYER_LABELS[key], appliedDelta);

        setCounts((prev) => ({
            ...prev,
            [key]: newValue
        }));
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    };

    const payFullDay = () => {
        const prayerKeys: Array<keyof Omit<KazaCounts, 'oruc'>> = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi', 'vitir'];
        let paidCount = 0;
        const nextCounts = { ...counts };
        for (const k of prayerKeys) {
            if (nextCounts[k] > 0) {
                nextCounts[k] -= 1;
                paidCount += 1;
            }
        }
        if (paidCount === 0) return;
        recordKazaPaid(paidCount);
        appendHistory('1 Günlük Kaza (Tüm Vakitler)', -paidCount);
        setCounts(nextCounts);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate([40, 30, 40]);
    };

    const handleReset = () => {
        setCounts({ ...DEFAULT_KAZA_COUNTS });
        setShowReset(false);
        emitStatsUpdated();
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate([50, 50, 50]);
    };

    const missedYears = Math.max(0, age - bulugAge);
    const calculatedPerPrayer = Math.max(0, Math.round(missedYears * 365 * (1 - prayedPercent / 100)));

    const applyWizard = () => {
        const nextFasts = Math.max(0, Math.round(missedFasts));
        const prevTotal =
            counts.sabah +
            counts.ogle +
            counts.ikindi +
            counts.aksam +
            counts.yatsi +
            counts.vitir +
            counts.oruc;
        const nextCounts: KazaCounts =
            wizardMode === 'add'
                ? {
                      sabah: counts.sabah + calculatedPerPrayer,
                      ogle: counts.ogle + calculatedPerPrayer,
                      ikindi: counts.ikindi + calculatedPerPrayer,
                      aksam: counts.aksam + calculatedPerPrayer,
                      yatsi: counts.yatsi + calculatedPerPrayer,
                      vitir: counts.vitir + calculatedPerPrayer,
                      oruc: counts.oruc + nextFasts,
                  }
                : {
                      sabah: calculatedPerPrayer,
                      ogle: calculatedPerPrayer,
                      ikindi: calculatedPerPrayer,
                      aksam: calculatedPerPrayer,
                      yatsi: calculatedPerPrayer,
                      vitir: calculatedPerPrayer,
                      oruc: nextFasts,
                  };
        const nextTotal =
            nextCounts.sabah +
            nextCounts.ogle +
            nextCounts.ikindi +
            nextCounts.aksam +
            nextCounts.yatsi +
            nextCounts.vitir +
            nextCounts.oruc;
        const netDelta = nextTotal - prevTotal;

        setCounts(nextCounts);
        if (netDelta !== 0) {
            appendHistory(`Sihirbaz (${missedYears} yıl)`, netDelta);
        }
        emitStatsUpdated();
        setShowWizard(false);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(40);
    };

    const prayerTotal = counts.sabah + counts.ogle + counts.ikindi + counts.aksam + counts.yatsi + counts.vitir;
    const totalKaza = prayerTotal + counts.oruc;
    const daysNeeded = prayerTotal > 0 ? Math.ceil(prayerTotal / (dailyGoal * 6)) : 0;

    const todayKey = getLocalDateKey();
    const paidTodayCount = useMemo(
        () =>
            history
                .filter((h) => h.date === todayKey && h.delta < 0)
                .reduce((acc, item) => acc + Math.abs(item.delta), 0),
        [history, todayKey]
    );

    const PrayerRow = ({ label, count, pKey }: { label: string; count: number; pKey: keyof KazaCounts }) => (
        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-3.5 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex flex-col justify-between gap-2.5">
            <div className="flex items-baseline justify-between">
                <span className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm">{label}</span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">Borç · {count}</span>
            </div>

            <div className="flex items-center justify-between bg-warm-100 dark:bg-slate-800 p-1 rounded-[8px]">
                <button
                    onClick={() => updateCount(pKey, -1)}
                    disabled={count === 0}
                    aria-label={`${label} kaza azalt`}
                    className="w-11 h-11 flex items-center justify-center bg-warm-50 dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 rounded-[6px] border border-slate-200/80 dark:border-slate-700 disabled:opacity-40 active:scale-95 transition-all"
                >
                    <Minus size={16} strokeWidth={2.5} />
                </button>
                <span className="font-mono font-semibold text-base text-slate-900 dark:text-slate-100 tabular-nums">
                    {count}
                </span>
                <button
                    onClick={() => updateCount(pKey, 1)}
                    aria-label={`${label} kaza artır`}
                    className="w-11 h-11 flex items-center justify-center bg-warm-50 dark:bg-slate-900 text-rose-600 dark:text-rose-400 rounded-[6px] border border-slate-200/80 dark:border-slate-700 active:scale-95 transition-all"
                >
                    <Plus size={16} strokeWidth={2.5} />
                </button>
            </div>
        </div>
    );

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
                        Kaza Takibi
                    </h2>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                    <button
                        onClick={() => setShowHistory(true)}
                        aria-label="Kaza günlüğü"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                    >
                        <History size={18} />
                    </button>
                    <button
                        onClick={() => setShowReset(true)}
                        disabled={totalKaza === 0}
                        aria-label="Sıfırla"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-warm-100 dark:hover:bg-slate-900 disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all"
                    >
                        <RotateCcw size={18} />
                    </button>
                </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4">
                {totalKaza === 0 ? (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow p-6 flex flex-col items-center text-center animate-fade-in">
                        <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-900/25 rounded-[10px] flex items-center justify-center mb-3 text-emerald-700 dark:text-emerald-400">
                            <PenLine size={24} />
                        </div>
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1">
                            Kayıtlı Kaza Borcu Yok
                        </h3>
                        <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed max-w-xs mb-4">
                            Geçmiş yıllara ait kaza borcunuzu otomatik hesaplamak için sihirbazı kullanabilir veya sayaçlardan manuel giriş yapabilirsiniz.
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowWizard(true)}
                            className="min-h-[44px] px-4 py-2.5 rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 active:scale-95 transition-all"
                        >
                            <Calculator size={16} />
                            <span>Kaza Hesaplama Sihirbazı</span>
                        </button>
                    </div>
                ) : (
                    <div className="bg-slate-900 rounded-[12px] border border-limestone-200/10 arch-soft-shadow p-5 text-white space-y-4">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <p className="text-xs font-medium text-slate-400">Toplam Kaza Borcu</p>
                                <p className="font-display text-3xl font-medium mt-1 tabular-nums">
                                    {totalKaza.toLocaleString('tr-TR')}{' '}
                                    <span className="text-sm font-sans font-normal text-slate-400">Vakit / Gün</span>
                                </p>
                                {paidTodayCount > 0 && (
                                    <p className="text-[11px] text-emerald-400 font-medium mt-1">
                                        Bugün {paidTodayCount} kaza ödendi
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowWizard(true)}
                                className="min-h-[40px] px-3 rounded-[8px] bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
                            >
                                <Calculator size={14} className="text-emerald-400" />
                                <span>Sihirbaz</span>
                            </button>
                        </div>

                        {/* Daily Tempo Goal & Projected Date */}
                        <div className="pt-3 border-t border-slate-800 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-300 flex items-center gap-1.5 font-medium">
                                    <Target size={14} className="text-gold-400" />
                                    Günlük Tempo Hedefi
                                </span>
                                <div className="flex items-center gap-1">
                                    {[1, 2, 3, 5].map((goal) => (
                                        <button
                                            key={goal}
                                            type="button"
                                            onClick={() => setDailyGoal(goal)}
                                            className={`min-w-[34px] min-h-[30px] px-2 rounded-[6px] text-[11px] font-semibold transition-colors ${
                                                dailyGoal === goal
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                            }`}
                                        >
                                            {goal}g
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[11px] text-slate-400">
                                    {prayerTotal > 0 ? formatEstimatedCompletion(daysNeeded) : 'Namaz borcu tamamlandı'}
                                </span>
                                {prayerTotal > 0 && (
                                    <button
                                        type="button"
                                        onClick={payFullDay}
                                        className="min-h-[36px] px-3 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
                                    >
                                        <Check size={14} />
                                        <span>1 Gün Öde (6 Vakit)</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Farz Namazlar
                        </h3>
                        {totalKaza > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowHistory(true)}
                                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                                Geçmiş ({history.length})
                            </button>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                        <PrayerRow label="Sabah" count={counts.sabah} pKey="sabah" />
                        <PrayerRow label="Öğle" count={counts.ogle} pKey="ogle" />
                        <PrayerRow label="İkindi" count={counts.ikindi} pKey="ikindi" />
                        <PrayerRow label="Akşam" count={counts.aksam} pKey="aksam" />
                        <PrayerRow label="Yatsı" count={counts.yatsi} pKey="yatsi" />
                        <PrayerRow label="Vitir" count={counts.vitir} pKey="vitir" />
                    </div>
                </div>

                <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                        Oruç İbadeti
                    </h3>
                    <PrayerRow label="Ramazan Orucu" count={counts.oruc} pKey="oruc" />
                </div>
            </div>

            {/* Kaza Calculator Wizard Sheet */}
            <PortalSheet
                isOpen={showWizard}
                onClose={() => setShowWizard(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[540px]"
                heightClass="max-h-[min(88dvh,calc(var(--vvh,100dvh)-16px))]"
                ariaLabel="Kaza Hesaplama Sihirbazı"
            >
                <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                    <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                            Kaza Hesaplama Sihirbazı
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowWizard(false)}
                            aria-label="Kapat"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <label className="block space-y-1">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Mevcut Yaşınız</span>
                            <input
                                type="number"
                                inputMode="numeric"
                                min={10}
                                max={110}
                                value={ageDraft}
                                onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                                    setAgeDraft(digits);
                                    const parsed = parseInt(digits, 10);
                                    if (Number.isFinite(parsed)) {
                                        setAge(Math.max(10, Math.min(110, parsed)));
                                    }
                                }}
                                onBlur={() => {
                                    const parsed = parseInt(ageDraft, 10);
                                    const clamped = Number.isFinite(parsed)
                                        ? Math.max(10, Math.min(110, parsed))
                                        : 30;
                                    setAge(clamped);
                                    setAgeDraft(String(clamped));
                                }}
                                className="w-full min-h-[44px] px-3 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Buluğ / Mükellef Yaş</span>
                            <input
                                type="number"
                                inputMode="numeric"
                                min={9}
                                max={20}
                                value={bulugAgeDraft}
                                onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                                    setBulugAgeDraft(digits);
                                    const parsed = parseInt(digits, 10);
                                    if (Number.isFinite(parsed)) {
                                        setBulugAge(Math.max(9, Math.min(20, parsed)));
                                    }
                                }}
                                onBlur={() => {
                                    const parsed = parseInt(bulugAgeDraft, 10);
                                    const clamped = Number.isFinite(parsed)
                                        ? Math.max(9, Math.min(20, parsed))
                                        : 13;
                                    setBulugAge(clamped);
                                    setBulugAgeDraft(String(clamped));
                                }}
                                className="w-full min-h-[44px] px-3 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                            />
                        </label>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">Tahmini Kılınmışlık Oranı</span>
                            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">%{prayedPercent}</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                            {[0, 25, 50, 75].map((pct) => (
                                <button
                                    key={pct}
                                    type="button"
                                    onClick={() => setPrayedPercent(pct)}
                                    className={`min-h-[40px] rounded-[8px] text-xs font-semibold border transition-colors ${
                                        prayedPercent === pct
                                            ? 'bg-emerald-600 border-emerald-600 text-white'
                                            : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                    }`}
                                >
                                    %{pct}
                                </button>
                            ))}
                        </div>
                    </div>

                    <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Eksik Ramazan Orucu (Gün)</span>
                        <input
                            type="number"
                            min={0}
                            max={3000}
                            value={missedFasts || ''}
                            placeholder="0"
                            onChange={(e) => setMissedFasts(Math.max(0, parseInt(e.target.value, 10) || 0))}
                            className="w-full min-h-[44px] px-3 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                        />
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                        {[
                            { id: 'replace' as const, label: 'Sayaçlara Yaz (Sıfırdan)' },
                            { id: 'add' as const, label: 'Mevcut Borca Ekle' }
                        ].map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => setWizardMode(opt.id)}
                                className={`min-h-[44px] px-3 rounded-[9px] text-xs font-semibold border transition-colors ${
                                    wizardMode === opt.id
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>

                    <div className="p-3.5 rounded-[10px] bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 space-y-1 text-xs">
                        <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                            Hesaplanan Miktar ({missedYears} yıl esas alınarak)
                        </p>
                        <p className="text-emerald-800 dark:text-emerald-300 tabular-nums">
                            Her bir vakit için: <strong>{calculatedPerPrayer.toLocaleString('tr-TR')}</strong> vakit (Toplam {(calculatedPerPrayer * 6).toLocaleString('tr-TR')} vakit)
                        </p>
                    </div>
                </div>

                <div className="shrink-0 px-5 pt-3 pb-3 border-t border-slate-200/80 dark:border-slate-800 bg-warm-50/95 dark:bg-slate-900/95">
                    <button
                        type="button"
                        onClick={applyWizard}
                        className="w-full min-h-[44px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm active:scale-[0.99] transition-all"
                    >
                        Hesabı Uygula
                    </button>
                </div>
            </PortalSheet>

            {/* History Sheet */}
            <PortalSheet
                isOpen={showHistory}
                onClose={() => setShowHistory(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[540px]"
                heightClass="max-h-[min(85dvh,calc(var(--vvh,100dvh)-16px))]"
                ariaLabel="Kaza Günlüğü"
            >
                <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                    <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                            Tarihli Kaza Günlüğü
                        </h3>
                        <div className="flex items-center gap-1">
                            {history.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setHistory([])}
                                    aria-label="Günlüğü temizle"
                                    className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-rose-600 dark:text-rose-400"
                                >
                                    <Trash2 size={16} />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowHistory(false)}
                                aria-label="Kapat"
                                className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-2">
                    {history.length === 0 ? (
                        <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
                            Henüz kaydedilmiş bir kaza hareketi bulunmuyor.
                        </div>
                    ) : (
                        history.map((entry) => (
                            <div
                                key={entry.id}
                                className="flex items-center justify-between px-3.5 py-2.5 rounded-[10px] bg-warm-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-xs"
                            >
                                <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                        {entry.label}
                                    </p>
                                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                        {entry.date}
                                    </p>
                                </div>
                                <span
                                    className={`px-2 py-1 rounded-[6px] font-mono font-semibold tabular-nums shrink-0 ${
                                        entry.delta < 0
                                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                                            : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                                    }`}
                                >
                                    {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </PortalSheet>

            {/* Reset Modal */}
            <PortalDialog
                isOpen={showReset}
                onClose={() => setShowReset(false)}
                maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10"
                ariaLabel="Sayaçlar Sıfırlansın mı?"
            >
                <div className="flex flex-col items-center text-center mb-5">
                    <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-[10px] flex items-center justify-center mb-4">
                        <AlertTriangle size={26} />
                    </div>
                    <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                        Sayaçlar Sıfırlansın mı?
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                        Tüm kaza kayıtlarınız silinecek ve sayaçlar sıfırlanacaktır.
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => setShowReset(false)}
                        className="min-h-[44px] py-2.5 bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-[8px] font-semibold text-sm"
                    >
                        Vazgeç
                    </button>
                    <button
                        type="button"
                        onClick={handleReset}
                        className="min-h-[44px] py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-[8px] font-semibold text-sm"
                    >
                        Evet, Sıfırla
                    </button>
                </div>
            </PortalDialog>
        </div>
    );
};

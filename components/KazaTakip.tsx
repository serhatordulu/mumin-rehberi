import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from "motion/react";
import { Plus, Minus, AlertTriangle, RotateCcw, PenLine, ChevronLeft } from './Icons';
import { useApp } from '../contexts/AppContext';
import { recordKazaPaid } from '../services/statsService';

interface KazaCounts {
    sabah: number;
    ogle: number;
    ikindi: number;
    aksam: number;
    yatsi: number;
    vitir: number;
    oruc: number;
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

    const [showReset, setShowReset] = useState(false);

    useEffect(() => {
        if (!showReset) return;
        return registerBackHandler('kaza-reset-modal', () => {
            setShowReset(false);
            return true;
        });
    }, [showReset, registerBackHandler]);

    useEffect(() => {
        localStorage.setItem('kaza_counts', JSON.stringify(counts));
    }, [counts]);

    const updateCount = (key: keyof KazaCounts, delta: number) => {
        const currentValue = counts[key];
        const newValue = Math.max(0, currentValue + delta);

        if (delta < 0 && currentValue > 0 && key !== 'oruc') {
            recordKazaPaid(currentValue - newValue);
        }

        setCounts(prev => ({
            ...prev,
            [key]: Math.max(0, prev[key] + delta)
        }));
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    };

    const handleReset = () => {
        setCounts({ sabah: 0, ogle: 0, ikindi: 0, aksam: 0, yatsi: 0, vitir: 0, oruc: 0 });
        setShowReset(false);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate([50, 50, 50]);
    };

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

    const totalKaza = (Object.values(counts) as number[]).reduce((a: number, b: number) => a + b, 0);

    return (
        <div className="h-full flex flex-col bg-warm-200 dark:bg-slate-950">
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
                <button
                    onClick={() => setShowReset(true)}
                    disabled={totalKaza === 0}
                    aria-label="Sıfırla"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-warm-100 dark:hover:bg-slate-900 disabled:opacity-35 disabled:pointer-events-none active:scale-95 transition-all shrink-0"
                >
                    <RotateCcw size={18} />
                </button>
            </header>

            <div className="flex-1 overflow-y-auto no-scrollbar p-4 pb-10 space-y-5">
                {totalKaza === 0 ? (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow p-6 flex flex-col items-center text-center animate-fade-in">
                        <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-900/25 rounded-[8px] flex items-center justify-center mb-3 text-emerald-700 dark:text-emerald-400">
                            <PenLine size={24} />
                        </div>
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1">
                            Kayıtlı Kaza Borcu Yok
                        </h3>
                        <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed max-w-xs">
                            Aşağıdaki sayaçları kullanarak kaza namazı ve oruç borçlarınızı takip edebilirsiniz.
                        </p>
                    </div>
                ) : (
                    <div className="bg-slate-900 rounded-[10px] border border-limestone-200/10 arch-soft-shadow p-5 text-white flex items-center justify-between">
                        <div>
                            <p className="text-xs font-medium text-slate-400">Toplam Kaza Borcu</p>
                            <p className="font-display text-3xl font-medium mt-1 tabular-nums">
                                {totalKaza}{' '}
                                <span className="text-sm font-sans font-normal text-slate-400">Vakit / Gün</span>
                            </p>
                        </div>
                        <div className="w-11 h-11 rounded-[8px] bg-slate-800 flex items-center justify-center text-emerald-400 shrink-0">
                            <PenLine size={20} />
                        </div>
                    </div>
                )}

                <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                        Farz Namazlar
                    </h3>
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

            {/* Reset Modal */}
            <AnimatePresence>
                {showReset && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/55 backdrop-blur-sm"
                        style={{
                            touchAction: 'none',
                            paddingTop: 'calc(max(var(--sat, 0px), 12px))',
                            paddingBottom: 'calc(max(var(--sab, 0px), 12px) + var(--admob-banner-height, 0px))',
                        }}
                        onClick={() => setShowReset(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.94, opacity: 0, y: 12 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.94, opacity: 0, y: 12 }}
                            className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 w-full max-w-sm rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10"
                            onClick={(e) => e.stopPropagation()}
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
                                    onClick={() => setShowReset(false)}
                                    className="min-h-[44px] py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm"
                                >
                                    Vazgeç
                                </button>
                                <button
                                    onClick={handleReset}
                                    className="min-h-[44px] py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
                                >
                                    Evet, Sıfırla
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

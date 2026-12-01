import React, { useEffect, useState } from 'react';
import { AppTab } from '../types';
import { useApp } from '../contexts/AppContext';
import { getDailyWorshipSummary, DailyWorshipSummaryData } from '../services/statsService';
import { Check, BookOpen, Tasbih, ChevronRight, AppIcon } from './Icons';

interface DailyWorshipSummaryProps {
  showPrayerNavigation?: boolean;
}

export const DailyWorshipSummary: React.FC<DailyWorshipSummaryProps> = ({
  showPrayerNavigation = false,
}) => {
  const { setActiveTab, vibrationEnabled } = useApp();
  const [summary, setSummary] = useState<DailyWorshipSummaryData>(() => getDailyWorshipSummary());

  useEffect(() => {
    const refresh = () => setSummary(getDailyWorshipSummary());
    refresh();
    window.addEventListener('ibadet-stats-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('ibadet-stats-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (summary.overallPercent / 100) * circumference;

  const navigateTo = (tab: AppTab) => {
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
    setActiveTab(tab);
  };

  const rows = [
    {
      id: 'prayers',
      label: '5 Vakit Namaz',
      value: `${summary.prayersDone}/${summary.prayersTarget}`,
      done: summary.prayersDone >= summary.prayersTarget,
      icon: Check,
      onClick: showPrayerNavigation ? () => navigateTo(AppTab.HOME) : undefined,
    },
    {
      id: 'hatim',
      label: 'Günlük Hatim',
      value: `${summary.hatimPagesToday}/${summary.hatimPagesTarget} sf`,
      done: summary.hatimPagesToday >= summary.hatimPagesTarget,
      icon: BookOpen,
      onClick: () => navigateTo(AppTab.QURAN),
    },
    {
      id: 'zikir',
      label: 'Günlük Zikir',
      value: `${summary.zikirToday}/${summary.zikirTarget}`,
      done: summary.zikirToday >= summary.zikirTarget,
      icon: Tasbih,
      onClick: () => navigateTo(AppTab.ZIKIR),
    },
  ];

  return (
    <section className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-4 border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow shrink-0">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-100 leading-tight">
            Günlük İbadet Özeti
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Namaz, hatim ve zikir takibi
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
          {summary.prayersDone === 5 && summary.hatimPagesToday >= summary.hatimPagesTarget && summary.zikirToday >= summary.zikirTarget
            ? 'Hedef Tamam'
            : `%${summary.overallPercent} Tamamlandı`}
        </span>
      </div>

      <div className="flex items-center gap-4">
        {/* Progress Ring */}
        <div className="relative w-22 h-22 shrink-0 flex items-center justify-center">
          <svg className="w-22 h-22 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
            <circle
              cx="44"
              cy="44"
              r={radius}
              stroke="currentColor"
              strokeWidth="7"
              fill="transparent"
              className="text-warm-200 dark:text-slate-800"
            />
            <circle
              cx="44"
              cy="44"
              r={radius}
              stroke="currentColor"
              strokeWidth="7"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="text-emerald-600 dark:text-emerald-400 transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums leading-none">
              %{summary.overallPercent}
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Bugün
            </span>
          </div>
        </div>

        {/* Interactive Breakdown Rows */}
        <div className="flex-1 min-w-0 divide-y divide-slate-200/70 dark:divide-slate-800/80">
          {rows.map((row) => {
            const RowTag = row.onClick ? 'button' : 'div';
            return (
              <RowTag
                key={row.id}
                {...(row.onClick ? { type: 'button' as const, onClick: row.onClick } : {})}
                className={`w-full min-h-[42px] py-1.5 flex items-center justify-between gap-2 text-left ${
                  row.onClick ? 'active:opacity-75 transition-opacity' : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0 ${
                      row.done
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                        : 'bg-warm-200 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    <AppIcon icon={row.icon} size={13} strokeWidth={2.1} />
                  </span>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                    {row.label}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`text-xs font-mono font-semibold tabular-nums ${
                      row.done
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {row.value}
                  </span>
                  {row.onClick && (
                    <AppIcon icon={ChevronRight} size={13} className="text-slate-400 dark:text-slate-500" />
                  )}
                </div>
              </RowTag>
            );
          })}
        </div>
      </div>
    </section>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Calendar, MapPin, Loader2, Info } from './Icons';
import { Coordinates } from '../types';
import { fetchMonthlyDiyanetCalendar, MonthlyPrayerDay } from '../services/prayerService';

interface PrayerCalendarProps {
  onBack: () => void;
  coords: Coordinates | null;
  locationName: string;
  diyanetDistrictId?: string;
}

export const PrayerCalendar: React.FC<PrayerCalendarProps> = ({
  onBack,
  coords,
  locationName,
  diyanetDistrictId,
}) => {
  const initialDate = new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth() + 1); // 1-12
  const [monthlyData, setMonthlyData] = useState<MonthlyPrayerDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMonthlyTimes = useCallback(async () => {
    if (!coords) {
      setError('Konum bilgisi alınamadı.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const processed = await fetchMonthlyDiyanetCalendar(
        coords,
        viewYear,
        viewMonth,
        diyanetDistrictId
      );
      setMonthlyData(processed);
    } catch {
      setError('Aylık vakit verileri alınamadı. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  }, [coords?.latitude, coords?.longitude, viewYear, viewMonth, diyanetDistrictId]);

  useEffect(() => {
    fetchMonthlyTimes();
  }, [fetchMonthlyTimes]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleResetToCurrentMonth = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth() + 1);
  };

  const now = new Date();
  const isCurrentMonthView = viewYear === now.getFullYear() && viewMonth === now.getMonth() + 1;
  const today = now.getDate();

  const hijriMonthsSummary = Array.from(
    new Set(monthlyData.map((d) => d.hijriMonthTr).filter(Boolean))
  ).join(' / ');

  const currentMonthTitle = new Date(viewYear, viewMonth - 1, 1).toLocaleDateString('tr-TR', {
    month: 'long',
    year: 'numeric',
  });

  const hasDiyanet = monthlyData.some((d) => d.source === 'diyanet');
  const hasAladhan = monthlyData.some((d) => d.source === 'aladhan');
  const sourceBadgeLabel =
    hasDiyanet && hasAladhan
      ? 'Kaynak: Diyanet verisi ve Aladhan hesabı (Metot 13)'
      : hasDiyanet
        ? 'Kaynak: Diyanet verisi'
        : hasAladhan
          ? 'Kaynak: Aladhan hesabı (Metot 13)'
          : null;

  return (
    <div className="h-full flex flex-col bg-warm-200 dark:bg-slate-950 overflow-hidden">
      {/* Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <div className="w-[76px] flex items-center justify-start shrink-0">
          <button
            onClick={onBack}
            aria-label="Geri"
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
          >
            <ChevronLeft size={20} />
          </button>
        </div>
        <div className="text-center truncate flex-1 px-2">
          <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
            Aylık İmsakiye
          </h2>
          {locationName && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1 truncate">
              <MapPin size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{locationName}</span>
            </p>
          )}
        </div>
        <div className="w-[76px] flex items-center justify-end shrink-0">
          {!isCurrentMonthView && (
            <button
              onClick={handleResetToCurrentMonth}
              className="min-h-[40px] px-3 rounded-[8px] bg-warm-100 dark:bg-slate-900 text-xs font-semibold text-emerald-700 dark:text-emerald-400 border border-slate-200/80 dark:border-slate-800 whitespace-nowrap active:scale-95 transition-all shrink-0"
            >
              Bugün
            </button>
          )}
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-3 sm:p-4 pb-10">
        {/* Month Navigation Bar */}
        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow px-2 py-1.5 flex items-center justify-between gap-2 mb-3">
          <button
            onClick={handlePrevMonth}
            aria-label="Önceki ay"
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
          >
            <ChevronLeft size={18} />
          </button>

          <div className="text-center min-w-0 px-2">
            <div className="flex items-center justify-center gap-1.5">
              <Calendar size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-display text-base font-medium text-slate-900 dark:text-slate-100 capitalize truncate">
                {currentMonthTitle}
              </span>
            </div>
            {hijriMonthsSummary && (
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {hijriMonthsSummary}
              </p>
            )}
          </div>

          <button
            onClick={handleNextMonth}
            aria-label="Sonraki ay"
            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-warm-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400">
            <Loader2 size={28} className="animate-spin mb-3 text-emerald-600 dark:text-emerald-400" />
            <span className="text-sm font-medium">Diyanet takvimi hazırlanıyor...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-rose-600 dark:text-rose-400 font-medium text-sm">{error}</p>
            <button
              onClick={fetchMonthlyTimes}
              className="min-h-[44px] px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm active:scale-95 transition-transform"
            >
              Tekrar Dene
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow overflow-x-auto no-scrollbar">
              <table className="w-full min-w-[330px] table-fixed border-collapse">
                <thead>
                  <tr className="bg-warm-100/70 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    <th className="w-[14%] py-2.5 px-1 text-center">Gün</th>
                    <th className="w-[14.3%] py-2.5 px-0.5 text-center">İmsak</th>
                    <th className="w-[14.3%] py-2.5 px-0.5 text-center">Güneş</th>
                    <th className="w-[14.3%] py-2.5 px-0.5 text-center">Öğle</th>
                    <th className="w-[14.3%] py-2.5 px-0.5 text-center">İkindi</th>
                    <th className="w-[14.3%] py-2.5 px-0.5 text-center">Akşam</th>
                    <th className="w-[14.3%] py-2.5 px-0.5 text-center">Yatsı</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                  {monthlyData.map((day, idx) => {
                    const isToday = isCurrentMonthView && day.dayNum === today;
                    return (
                      <tr
                        key={idx}
                        className={
                          isToday
                            ? 'bg-emerald-50/85 dark:bg-emerald-900/25'
                            : 'hover:bg-warm-100/40 dark:hover:bg-slate-800/30'
                        }
                      >
                        <td className="py-2 px-1 text-center">
                          <div
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-[6px] text-xs font-mono font-semibold tabular-nums ${
                              isToday
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {day.dayNum}
                          </div>
                        </td>
                        <td
                          className={`py-2 px-0.5 text-center text-[11px] font-mono tabular-nums ${
                            isToday
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {day.timings.Imsak}
                        </td>
                        <td className="py-2 px-0.5 text-center text-[11px] font-mono font-medium tabular-nums text-slate-500 dark:text-slate-400">
                          {day.timings.Sunrise}
                        </td>
                        <td
                          className={`py-2 px-0.5 text-center text-[11px] font-mono tabular-nums ${
                            isToday
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {day.timings.Dhuhr}
                        </td>
                        <td
                          className={`py-2 px-0.5 text-center text-[11px] font-mono tabular-nums ${
                            isToday
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {day.timings.Asr}
                        </td>
                        <td
                          className={`py-2 px-0.5 text-center text-[11px] font-mono tabular-nums ${
                            isToday
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {day.timings.Maghrib}
                        </td>
                        <td
                          className={`py-2 px-0.5 text-center text-[11px] font-mono tabular-nums ${
                            isToday
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {day.timings.Isha}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {sourceBadgeLabel && (
              <div className="flex justify-end px-0.5">
                <span className="inline-flex items-center px-2.5 py-1 rounded-[7px] bg-warm-50/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {sourceBadgeLabel}
                </span>
              </div>
            )}

            <div className="flex items-start gap-3 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow">
              <Info size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Türkiye içi seçili ilçeniz için Diyanet verilerine dayalı imsakiye saatleri esas alınır; kapsam dışındaki tarihler ve konumlar için Aladhan Diyanet Metot 13 hesaplaması kullanılır.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

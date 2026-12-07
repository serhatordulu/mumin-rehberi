import React, { useState, useEffect } from 'react';
import { Calendar, Bell, BellOff, Check, X, Clock, ChevronLeft, Share2, ChevronRight } from './Icons';
import { NotificationService } from '../services/notificationService';
import { useApp } from '../contexts/AppContext';
import { PortalSheet, PortalDialog } from './PortalOverlay';
import { AppTab } from '../types';

interface ReligiousDaysProps {
  onBack: () => void;
}

interface Holiday {
  name: string;
  date: string; // YYYY-MM-DD
  desc: string;
}

// Diyanet İşleri Başkanlığı 2026 Resmi Dini Günler Takvimi
const STATIC_HOLIDAYS_2026: Holiday[] = [
  { name: 'Miraç Kandili', date: '2026-01-15', desc: '26 Recep 1447 · Perşembe' },
  { name: 'Berat Kandili', date: '2026-02-02', desc: '14 Şaban 1447 · Pazartesi' },
  { name: 'Ramazan Başlangıcı', date: '2026-02-19', desc: '1 Ramazan 1447 · Perşembe' },
  { name: 'Kadir Gecesi', date: '2026-03-16', desc: '26 Ramazan 1447 · Pazartesi' },
  { name: 'Ramazan Bayramı Arefesi', date: '2026-03-19', desc: '29 Ramazan 1447 · Perşembe' },
  { name: 'Ramazan Bayramı (1. Gün)', date: '2026-03-20', desc: '1 Şevval 1447 · Cuma' },
  { name: 'Ramazan Bayramı (2. Gün)', date: '2026-03-21', desc: '2 Şevval 1447 · Cumartesi' },
  { name: 'Ramazan Bayramı (3. Gün)', date: '2026-03-22', desc: '3 Şevval 1447 · Pazar' },
  { name: 'Kurban Bayramı Arefesi', date: '2026-05-26', desc: '9 Zilhicce 1447 · Salı' },
  { name: 'Kurban Bayramı (1. Gün)', date: '2026-05-27', desc: '10 Zilhicce 1447 · Çarşamba' },
  { name: 'Kurban Bayramı (2. Gün)', date: '2026-05-28', desc: '11 Zilhicce 1447 · Perşembe' },
  { name: 'Kurban Bayramı (3. Gün)', date: '2026-05-29', desc: '12 Zilhicce 1447 · Cuma' },
  { name: 'Kurban Bayramı (4. Gün)', date: '2026-05-30', desc: '13 Zilhicce 1447 · Cumartesi' },
  { name: 'Hicri Yılbaşı', date: '2026-06-16', desc: '1 Muharrem 1448 · Salı' },
  { name: 'Aşure Günü', date: '2026-06-25', desc: '10 Muharrem 1448 · Perşembe' },
  { name: 'Mevlid Kandili', date: '2026-08-24', desc: '11 Rebiülevvel 1448 · Pazartesi' },
  { name: 'Üç Ayların Başlangıcı', date: '2026-12-10', desc: '1 Recep 1448 · Perşembe' },
  { name: 'Regaib Kandili', date: '2026-12-10', desc: '1 Recep 1448 · Perşembe' },
];

// Diyanet İşleri Başkanlığı 2027 Resmi Dini Günler Takvimi
const STATIC_HOLIDAYS_2027: Holiday[] = [
  { name: 'Miraç Kandili', date: '2027-01-04', desc: '26 Recep 1448 · Pazartesi' },
  { name: 'Berat Kandili', date: '2027-01-22', desc: '14 Şaban 1448 · Cuma' },
  { name: 'Ramazan Başlangıcı', date: '2027-02-08', desc: '1 Ramazan 1448 · Pazartesi' },
  { name: 'Kadir Gecesi', date: '2027-03-05', desc: '26 Ramazan 1448 · Cuma' },
  { name: 'Ramazan Bayramı Arefesi', date: '2027-03-08', desc: '29 Ramazan 1448 · Pazartesi' },
  { name: 'Ramazan Bayramı (1. Gün)', date: '2027-03-09', desc: '1 Şevval 1448 · Salı' },
  { name: 'Ramazan Bayramı (2. Gün)', date: '2027-03-10', desc: '2 Şevval 1448 · Çarşamba' },
  { name: 'Ramazan Bayramı (3. Gün)', date: '2027-03-11', desc: '3 Şevval 1448 · Perşembe' },
  { name: 'Kurban Bayramı Arefesi', date: '2027-05-15', desc: '9 Zilhicce 1448 · Cumartesi' },
  { name: 'Kurban Bayramı (1. Gün)', date: '2027-05-16', desc: '10 Zilhicce 1448 · Pazar' },
  { name: 'Kurban Bayramı (2. Gün)', date: '2027-05-17', desc: '11 Zilhicce 1448 · Pazartesi' },
  { name: 'Kurban Bayramı (3. Gün)', date: '2027-05-18', desc: '12 Zilhicce 1448 · Salı' },
  { name: 'Kurban Bayramı (4. Gün)', date: '2027-05-19', desc: '13 Zilhicce 1448 · Çarşamba' },
  { name: 'Hicri Yılbaşı', date: '2027-06-06', desc: '1 Muharrem 1449 · Pazar' },
  { name: 'Aşure Günü', date: '2027-06-15', desc: '10 Muharrem 1449 · Salı' },
  { name: 'Mevlid Kandili', date: '2027-08-13', desc: '11 Rebiülevvel 1449 · Cuma' },
  { name: 'Üç Ayların Başlangıcı', date: '2027-11-29', desc: '1 Recep 1449 · Pazartesi' },
  { name: 'Regaib Kandili', date: '2027-12-02', desc: '4 Recep 1449 · Perşembe' },
  { name: 'Miraç Kandili (1449)', date: '2027-12-24', desc: '26 Recep 1449 · Cuma' },
];

const HOLIDAYS_BY_YEAR: Record<2026 | 2027, Holiday[]> = {
  2026: STATIC_HOLIDAYS_2026,
  2027: STATIC_HOLIDAYS_2027,
};

const REMINDER_OPTIONS = [
  { label: 'Gününde (Sabah)', daysBefore: 0 },
  { label: '1 Gün Önce', daysBefore: 1 },
  { label: '3 Gün Önce', daysBefore: 3 },
  { label: '1 Hafta Önce', daysBefore: 7 },
];

const parseLocalDate = (dateStr: string): Date => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const getReminderKey = (holiday: Holiday) => `${holiday.date}_${holiday.name}`;

const computeDaysLeftLabel = (dateStr: string): string => {
  const istanbulDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const [iYear, iMonth, iDay] = istanbulDateStr.split('-').map(Number);
  const todayIstanbul = new Date(iYear, iMonth - 1, iDay);
  const targetDate = parseLocalDate(dateStr);

  const diffTime = targetDate.getTime() - todayIstanbul.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'Geçti';
  if (diffDays === 0) return 'Bugün';
  return `${diffDays} Gün Kaldı`;
};

const getDefaultSelectedYear = (): 2026 | 2027 => {
  const hasUpcoming2026 = STATIC_HOLIDAYS_2026.some((h) => computeDaysLeftLabel(h.date) !== 'Geçti');
  if (hasUpcoming2026) return 2026;
  return 2027;
};

export const ReligiousDays: React.FC<ReligiousDaysProps> = ({ onBack }) => {
  const { registerBackHandler, setActiveTab } = useApp();
  const [selectedYear, setSelectedYear] = useState<2026 | 2027>(getDefaultSelectedYear);

  const [reminders, setReminders] = useState<Record<string, number[]>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('holiday_reminders_v2');
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }
    return {};
  });

  const [activeHoliday, setActiveHoliday] = useState<Holiday | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [modalMessage, setModalMessage] = useState({ title: '', message: '' });

  useEffect(() => {
    return registerBackHandler('religious-days-modals', () => {
      if (showPermissionModal) {
        setShowPermissionModal(false);
        return true;
      }
      if (showSettingsModal) {
        setShowSettingsModal(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showPermissionModal, showSettingsModal]);

  useEffect(() => {
    try {
      localStorage.setItem('holiday_reminders_v2', JSON.stringify(reminders));
    } catch {
      // Storage unavailable
    }
  }, [reminders]);

  const requestPermission = async () => {
    const granted = await NotificationService.requestPermissions();
    if (!granted) {
      setModalMessage({
        title: 'İzin Gerekli',
        message: 'Bildirimleri alabilmek için izin vermeniz gerekmektedir.',
      });
      setShowPermissionModal(true);
      return false;
    }
    return true;
  };

  const openReminderSettings = async (holiday: Holiday) => {
    const hasPermission = await requestPermission();
    if (hasPermission) {
      setActiveHoliday(holiday);
      setShowSettingsModal(true);
    }
  };

  const getActiveRemindersForHoliday = (holiday: Holiday): number[] => {
    const key = getReminderKey(holiday);
    if (reminders[key]) return reminders[key];
    // Eski yalnızca isim anahtarıyla kaydedilmiş 2026 kayıtlarıyla geriye dönük uyum
    if (holiday.date.startsWith('2026-') && reminders[holiday.name]) {
      return reminders[holiday.name];
    }
    return [];
  };

  const toggleReminderOption = async (daysBefore: number) => {
    if (!activeHoliday) return;

    const key = getReminderKey(activeHoliday);
    const holidayName = activeHoliday.name;
    const isAlreadySet = getActiveRemindersForHoliday(activeHoliday).includes(daysBefore);

    const targetDate = parseLocalDate(activeHoliday.date);
    targetDate.setDate(targetDate.getDate() - daysBefore);
    targetDate.setHours(9, 0, 0, 0);

    const hashSeed = `${activeHoliday.date}_${holidayName}`;
    let fnv = 2166136261;
    for (let i = 0; i < hashSeed.length; i++) {
      fnv ^= hashSeed.charCodeAt(i);
      fnv = Math.imul(fnv, 16777619);
    }
    const notifId = 10000000 + (Math.abs(fnv | 0) % 9000000) * 10 + (daysBefore % 10);
    const legacyNotifId =
      Math.abs(hashSeed.split('').reduce((a, b) => a * 31 + b.charCodeAt(0), 7)) % 100000 +
      daysBefore;

    if (isAlreadySet) {
      await NotificationService.cancelMany([notifId, legacyNotifId]);
      setReminders((prev) => {
        const current = prev[key] || (activeHoliday.date.startsWith('2026-') ? prev[holidayName] : []) || [];
        const updated = current.filter((d) => d !== daysBefore);
        const newObj = { ...prev, [key]: updated };
        if (updated.length === 0) delete newObj[key];
        if (activeHoliday.date.startsWith('2026-')) delete newObj[holidayName];
        return newObj;
      });
    } else {
      if (targetDate.getTime() <= Date.now()) {
        setModalMessage({
          title: 'Zaman Geçti',
          message: 'Bu hatırlatma zamanı geçmiş olduğu için bildirim planlanamadı.',
        });
        setShowPermissionModal(true);
        return;
      }

      const body =
        daysBefore === 0
          ? `${holidayName} bugün. Mübarek olsun!`
          : `${holidayName} gününe ${daysBefore} gün kaldı.`;

      await NotificationService.schedule(notifId, holidayName, body, targetDate);

      setReminders((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), daysBefore],
      }));
    }
  };

  const formatDateTR = (dateStr: string) => {
    return parseLocalDate(dateStr).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      weekday: 'long',
    });
  };

  const getDaysLeft = (dateStr: string) => computeDaysLeftLabel(dateStr);

  const holidays = HOLIDAYS_BY_YEAR[selectedYear];
  const hijriSpanLabel = selectedYear === 2026 ? '2026 · Hicrî 1447-1448' : '2027 · Hicrî 1448-1449';
  const upcomingCount = holidays.filter((h) => getDaysLeft(h.date) !== 'Geçti').length;
  const nextUpcomingIdx = holidays.findIndex((h) => getDaysLeft(h.date) !== 'Geçti');
  const hasAnyUpcomingData =
    STATIC_HOLIDAYS_2026.some((h) => getDaysLeft(h.date) !== 'Geçti') ||
    STATIC_HOLIDAYS_2027.some((h) => getDaysLeft(h.date) !== 'Geçti');
  const isPostCalendarYear = new Date().getFullYear() > 2027 || !hasAnyUpcomingData;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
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
            Mübarek Günler
          </h2>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {hijriSpanLabel}
          </p>
        </div>
        <div className="w-11 shrink-0" />
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-3">
        {/* Year Selector */}
        <div className="limestone-surface bg-warm-100/90 dark:bg-slate-900/90 p-1 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex gap-1">
          {([2026, 2027] as const).map((year) => (
            <button
              key={year}
              onClick={() => setSelectedYear(year)}
              className={`flex-1 min-h-[40px] rounded-[8px] text-xs font-mono font-semibold transition-all tabular-nums ${
                selectedYear === year
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {year} Takvimi
            </button>
          ))}
        </div>

        {/* Quick Greeting Card Studio Shortcut */}
        <button
          type="button"
          onClick={() => setActiveTab(AppTab.GREETING_CARDS)}
          className="w-full min-h-[56px] px-4 py-3 rounded-[10px] limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[8px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Share2 size={17} />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 block truncate">
                Cuma ve Kandil Tebrik Kartları
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                Özel günler için görsel tebrik kartı hazırla
              </span>
            </div>
          </div>
          <ChevronRight size={17} className="text-slate-400 shrink-0" />
        </button>

        {isPostCalendarYear ? (
          <div className="p-3.5 rounded-[10px] bg-amber-50/95 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
            Takvim yakında güncellenecek. Şu anda yalnızca 2026 ve 2027 yılı verileri yer almaktadır.
          </div>
        ) : (
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
            {upcomingCount > 0
              ? `Yaklaşan ${upcomingCount} mübarek gün`
              : `${selectedYear} yılı için yaklaşan gün kalmadı — 2027 Takvimi'ni inceleyebilirsiniz`}
          </p>
        )}

        {holidays.map((holiday, idx) => {
          const activeReminders = getActiveRemindersForHoliday(holiday);
          const isSet = activeReminders.length > 0;
          const daysLeft = getDaysLeft(holiday.date);
          const isPast = daysLeft === 'Geçti';
          const isToday = daysLeft === 'Bugün';
          const isNextUpcoming = !isToday && idx === nextUpcomingIdx;
          const localDate = parseLocalDate(holiday.date);

          return (
            <div
              key={`${selectedYear}-${idx}`}
              className={`rounded-[10px] border transition-colors arch-soft-shadow ${
                isToday
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isNextUpcoming
                    ? 'limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border-emerald-600/45 dark:border-emerald-500/45'
                    : 'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10'
              } ${isPast ? 'opacity-70' : ''}`}
            >
              <div className="flex items-center p-4 gap-3.5">
                <div
                  className={`flex flex-col items-center justify-center w-14 h-14 rounded-[7px] shrink-0 tabular-nums ${
                    isToday
                      ? 'bg-white/15 text-white'
                      : 'bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700/60'
                  }`}
                >
                  <span className="text-[10px] font-semibold uppercase">
                    {localDate.toLocaleDateString('tr-TR', { month: 'short' }).replace('.', '')}
                  </span>
                  <span className="text-xl font-bold font-mono leading-tight">
                    {localDate.getDate()}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className={`font-display font-medium text-base truncate ${isToday ? 'text-white' : 'text-slate-900 dark:text-slate-100'}`}>
                    {holiday.name}
                  </h3>
                  <p className={`text-xs truncate mt-0.5 ${isToday ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    {holiday.desc}
                  </p>

                  <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] tabular-nums">
                    <span className={`font-medium ${isToday ? 'text-emerald-50' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {formatDateTR(holiday.date)}
                    </span>
                    {!isPast && (
                      <span className={`font-semibold ${isToday ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`}>
                        {daysLeft}
                      </span>
                    )}
                  </div>
                </div>

                {!isPast && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const lower = holiday.name.toLowerCase();
                        const occasion = lower.includes('bayram') ? 'bayram' : 'kandil';
                        try {
                          localStorage.setItem(
                            'greeting_card_preset',
                            JSON.stringify({ occasion, title: `${holiday.name} Mübarek Olsun` })
                          );
                        } catch {
                          // Storage unavailable
                        }
                        setActiveTab(AppTab.GREETING_CARDS);
                      }}
                      aria-label={`${holiday.name} tebrik kartı hazırla`}
                      className={`min-w-[44px] min-h-[44px] rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
                        isToday
                          ? 'bg-white/15 text-white hover:bg-white/25'
                          : 'bg-warm-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'
                      }`}
                    >
                      <Share2 size={17} />
                    </button>

                    <button
                      onClick={() => openReminderSettings(holiday)}
                      aria-label={`${holiday.name} hatırlatıcı`}
                      className={`min-w-[44px] min-h-[44px] rounded-[7px] flex items-center justify-center transition-colors shrink-0 relative ${
                        isSet
                          ? isToday
                            ? 'bg-white text-emerald-700'
                            : 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20'
                          : isToday
                            ? 'bg-white/15 text-white hover:bg-white/25'
                            : 'bg-warm-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      {isSet ? <Bell size={18} fill="currentColor" /> : <BellOff size={18} />}
                      {isSet && (
                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-[4px] bg-gold-500 text-[9px] font-bold text-white tabular-nums">
                          {activeReminders.length}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <p className="text-center pt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Diyanet İşleri Başkanlığı {selectedYear} Dini Günler Takvimine göre düzenlenmiştir.
        </p>
      </div>

      {/* Reminder Settings Modal */}
      <PortalSheet
        isOpen={Boolean(showSettingsModal && activeHoliday)}
        onClose={() => setShowSettingsModal(false)}
        alignDesktopCenter
        maxWidthClass="max-w-[480px] sm:max-w-[520px]"
        heightClass="max-h-[min(86dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel={activeHoliday ? activeHoliday.name : 'Bildirim Tercihleri'}
      >
        {activeHoliday && (
          <>
            <div className="px-5 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex justify-between items-start gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                  {activeHoliday.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Bildirim tercihlerini seçin</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                aria-label="Kapat"
                className="min-w-[44px] min-h-[44px] bg-warm-100 dark:bg-slate-800 rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0"
              >
                <X size={19} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-2.5">
              {REMINDER_OPTIONS.map((option) => {
                const isChecked = getActiveRemindersForHoliday(activeHoliday).includes(option.daysBefore);
                return (
                  <button
                    key={option.daysBefore}
                    type="button"
                    onClick={() => toggleReminderOption(option.daysBefore)}
                    className={`w-full min-h-[48px] sm:min-h-[52px] flex items-center justify-between px-4 py-3 rounded-[10px] border transition-all ${
                      isChecked
                        ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-600/40 text-emerald-700 dark:text-emerald-400'
                        : 'bg-warm-100/60 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Clock size={17} className={isChecked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'} />
                      <span className="font-medium text-sm">{option.label}</span>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-[6px] border-2 flex items-center justify-center transition-colors shrink-0 ${
                        isChecked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isChecked && <Check size={13} />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="w-full min-h-[46px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm active:scale-95 transition-transform"
              >
                Tamam
              </button>
            </div>
          </>
        )}
      </PortalSheet>

      {/* Permission Alert Modal */}
      <PortalDialog
        isOpen={showPermissionModal}
        onClose={() => setShowPermissionModal(false)}
        maxWidthClass="max-w-[340px] sm:max-w-[380px]"
        panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-6 border border-limestone-200/10 arch-soft-shadow"
        ariaLabel={modalMessage.title || 'Bildirim İzni'}
      >
        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
          {modalMessage.title}
        </h3>
        <p className="text-slate-600 dark:text-slate-400 mb-5 text-sm leading-relaxed">
          {modalMessage.message}
        </p>
        <button
          type="button"
          onClick={() => setShowPermissionModal(false)}
          className="w-full min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm"
        >
          Tamam
        </button>
      </PortalDialog>
    </div>
  );
};

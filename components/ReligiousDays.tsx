import React, { useState, useEffect, useMemo } from 'react';
import { Calendar, Bell, BellOff, Check, X, Clock, ChevronLeft, Share2, ChevronRight, Plus, Trash2, RefreshCcw } from './Icons';
import { NotificationService } from '../services/notificationService';
import { openAppNotificationSettings } from '../services/appSettingsBridge';
import { getLocalDateKey } from '../services/hatimService';
import { useApp } from '../contexts/AppContext';
import { PortalSheet, PortalDialog } from './PortalOverlay';
import { AppTab } from '../types';

interface ReligiousDaysProps {
  onBack: () => void;
}

interface Holiday {
  id?: string;
  name: string;
  date: string; // YYYY-MM-DD
  desc: string;
  isCustom?: boolean;
}

const HIJRI_MONTHS_TR = [
  'Muharrem',
  'Safer',
  'Rebiülevvel',
  'Rebiülahir',
  'Cemaziyelevvel',
  'Cemaziyelahir',
  'Recep',
  'Şaban',
  'Ramazan',
  'Şevval',
  'Zilkade',
  'Zilhicce',
];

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

const getHijriParts = (date: Date): { day: number; month: number; year: number } | null => {
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = fmt.formatToParts(date);
    const d = Number(parts.find((p) => p.type === 'day')?.value);
    const m = Number(parts.find((p) => p.type === 'month')?.value);
    const yStr = parts.find((p) => p.type === 'year')?.value || '';
    const y = Number(yStr.replace(/[^0-9]/g, ''));
    if (d && m && y) return { day: d, month: m, year: y };
  } catch {}
  return null;
};

// Algorithmic multi-year holiday builder for 2028+ years using Umm al-Qura Hijri conversion
const generateHolidaysForYear = (year: number): Holiday[] => {
  if (year === 2026) return STATIC_HOLIDAYS_2026;
  if (year === 2027) return STATIC_HOLIDAYS_2027;

  const rules: { name: string; hMonth: number; hDay: number }[] = [
    { name: 'Hicri Yılbaşı', hMonth: 1, hDay: 1 },
    { name: 'Aşure Günü', hMonth: 1, hDay: 10 },
    { name: 'Mevlid Kandili', hMonth: 3, hDay: 12 },
    { name: 'Üç Ayların Başlangıcı', hMonth: 7, hDay: 1 },
    { name: 'Miraç Kandili', hMonth: 7, hDay: 26 },
    { name: 'Berat Kandili', hMonth: 8, hDay: 14 },
    { name: 'Ramazan Başlangıcı', hMonth: 9, hDay: 1 },
    { name: 'Kadir Gecesi', hMonth: 9, hDay: 27 },
    { name: 'Ramazan Bayramı Arefesi', hMonth: 9, hDay: 29 },
    { name: 'Ramazan Bayramı (1. Gün)', hMonth: 10, hDay: 1 },
    { name: 'Ramazan Bayramı (2. Gün)', hMonth: 10, hDay: 2 },
    { name: 'Ramazan Bayramı (3. Gün)', hMonth: 10, hDay: 3 },
    { name: 'Kurban Bayramı Arefesi', hMonth: 12, hDay: 9 },
    { name: 'Kurban Bayramı (1. Gün)', hMonth: 12, hDay: 10 },
    { name: 'Kurban Bayramı (2. Gün)', hMonth: 12, hDay: 11 },
    { name: 'Kurban Bayramı (3. Gün)', hMonth: 12, hDay: 12 },
    { name: 'Kurban Bayramı (4. Gün)', hMonth: 12, hDay: 13 },
  ];

  const found: Holiday[] = [];
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const h = getHijriParts(d);
    if (!h) continue;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const weekday = d.toLocaleDateString('tr-TR', { weekday: 'long' });

    for (const rule of rules) {
      if (h.month === rule.hMonth && h.day === rule.hDay) {
        found.push({
          name: rule.name,
          date: iso,
          desc: `${h.day} ${HIJRI_MONTHS_TR[h.month - 1]} ${h.year} · ${weekday}`,
        });
      }
    }

    // First Thursday night in Recep -> Regaib Kandili (first Thursday of Recep)
    if (h.month === 7 && d.getDay() === 4 && h.day <= 7) {
      found.push({
        name: 'Regaib Kandili',
        date: iso,
        desc: `${h.day} ${HIJRI_MONTHS_TR[h.month - 1]} ${h.year} · Perşembe`,
      });
    }
  }

  return found.sort((a, b) => a.date.localeCompare(b.date));
};

const CUSTOM_HOLIDAYS_KEY = 'custom_holidays_v1';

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

const computeHolidayNotifId = (date: string, name: string, daysBefore: number): number => {
  const hashSeed = `${date}_${name}`;
  let fnv = 2166136261;
  for (let i = 0; i < hashSeed.length; i++) {
    fnv ^= hashSeed.charCodeAt(i);
    fnv = Math.imul(fnv, 16777619);
  }
  return 10000000 + (Math.abs(fnv | 0) % 9000000) * 10 + (daysBefore % 10);
};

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

const getSelectableYears = (anchorYear: number): number[] => {
  const start = Math.max(2026, anchorYear);
  return Array.from({ length: 5 }, (_, i) => start + i);
};

export const ReligiousDays: React.FC<ReligiousDaysProps> = ({ onBack }) => {
  const { registerBackHandler, setActiveTab } = useApp();
  const currentYear = new Date().getFullYear();
  const baseYears = useMemo(() => getSelectableYears(currentYear), [currentYear]);
  const [selectedYear, setSelectedYear] = useState<number>(() => Math.max(2026, currentYear));

  const [reminders, setReminders] = useState<Record<string, number[]>>(() => {
    try {
      const saved = localStorage.getItem('holiday_reminders_v2');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [customHolidays, setCustomHolidays] = useState<Holiday[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_HOLIDAYS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeHoliday, setActiveHoliday] = useState<Holiday | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [showConverterSheet, setShowConverterSheet] = useState(false);
  const [showAddCustomModal, setShowAddCustomModal] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [customDate, setCustomDate] = useState(() => getLocalDateKey());

  // Converter state
  const [convGregorian, setConvGregorian] = useState(() => getLocalDateKey());
  const [convHijriDay, setConvHijriDay] = useState(1);
  const [convHijriMonth, setConvHijriMonth] = useState(9);
  const [convHijriYear, setConvHijriYear] = useState(1448);
  const [convHijriYearDraft, setConvHijriYearDraft] = useState('1448');

  const [modalMessage, setModalMessage] = useState<{
    title: string;
    message: string;
    showSettings?: boolean;
  }>({ title: '', message: '' });

  useEffect(() => {
    return registerBackHandler('religious-days-modals', () => {
      if (showPermissionModal) {
        setShowPermissionModal(false);
        return true;
      }
      if (showAddCustomModal) {
        setShowAddCustomModal(false);
        return true;
      }
      if (showConverterSheet) {
        setShowConverterSheet(false);
        return true;
      }
      if (showSettingsModal) {
        setShowSettingsModal(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showPermissionModal, showSettingsModal, showConverterSheet, showAddCustomModal]);

  useEffect(() => {
    try {
      localStorage.setItem('holiday_reminders_v2', JSON.stringify(reminders));
    } catch {}
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_HOLIDAYS_KEY, JSON.stringify(customHolidays));
    } catch {}
  }, [customHolidays]);

  const convertedHijriResult = useMemo(() => {
    const d = parseLocalDate(convGregorian);
    if (isNaN(d.getTime())) return 'Geçersiz tarih';
    const h = getHijriParts(d);
    if (!h) return 'Hesaplanamadı';
    return `${h.day} ${HIJRI_MONTHS_TR[h.month - 1]} ${h.year} (${d.toLocaleDateString('tr-TR', { weekday: 'long' })})`;
  }, [convGregorian]);

  const convertedGregorianResult = useMemo(() => {
    const approxYear = Math.round((convHijriYear * 354.367) / 365.2422 + 621.5);
    const start = new Date(approxYear - 1, 0, 1);
    const end = new Date(approxYear + 2, 11, 31);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const h = getHijriParts(d);
      if (h && h.year === convHijriYear && h.month === convHijriMonth && h.day === convHijriDay) {
        return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
      }
    }
    return 'Eşleşen Miladi tarih aralık dışında';
  }, [convHijriDay, convHijriMonth, convHijriYear]);

  const requestPermission = async () => {
    const granted = await NotificationService.requestPermissions();
    if (!granted) {
      setModalMessage({
        title: 'Bildirim İzni Gerekli',
        message: 'Mübarek gün ve kandil bildirimlerini alabilmek için telefonunuzun uygulama bildirim ayarlarından izin vermeniz gerekir.',
        showSettings: true,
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
    if (holiday.date.startsWith('2026-') && reminders[holiday.name]) {
      return reminders[holiday.name];
    }
    return [];
  };

  const toggleReminderOption = async (daysBefore: number) => {
    if (!activeHoliday) return;

    const key = getReminderKey(activeHoliday);
    const holidayName = activeHoliday.name;
    const activeList = getActiveRemindersForHoliday(activeHoliday);
    const isAlreadySet = activeList.includes(daysBefore);

    const targetDate = parseLocalDate(activeHoliday.date);
    targetDate.setDate(targetDate.getDate() - daysBefore);
    targetDate.setHours(9, 0, 0, 0);

    const notifId = computeHolidayNotifId(activeHoliday.date, holidayName, daysBefore);

    if (isAlreadySet) {
      await NotificationService.cancelMany([notifId]);
      setReminders((prev) => {
        const current =
          prev[key] ?? (activeHoliday.date.startsWith('2026-') ? prev[holidayName] : undefined) ?? [];
        const updated = current.filter((d) => d !== daysBefore);
        const newObj = { ...prev };
        if (activeHoliday.date.startsWith('2026-') && newObj[holidayName]) {
          delete newObj[holidayName];
        }
        if (updated.length === 0) {
          delete newObj[key];
        } else {
          newObj[key] = updated;
        }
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
          ? `${holidayName} bugün.`
          : `${holidayName} gününe ${daysBefore} gün kaldı.`;

      await NotificationService.schedule(notifId, holidayName, body, targetDate, {
        type: 'holiday',
        date: activeHoliday.date,
        name: holidayName,
        daysBefore,
      });

      setReminders((prev) => {
        const base =
          prev[key] ?? (activeHoliday.date.startsWith('2026-') ? prev[holidayName] : undefined) ?? [];
        const newObj = { ...prev, [key]: Array.from(new Set([...base, daysBefore])) };
        if (activeHoliday.date.startsWith('2026-') && newObj[holidayName]) {
          delete newObj[holidayName];
        }
        return newObj;
      });
    }
  };

  const handleAddCustomHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !customDate) return;
    const d = parseLocalDate(customDate);
    const h = getHijriParts(d);
    const desc = h
      ? `${h.day} ${HIJRI_MONTHS_TR[h.month - 1]} ${h.year} · Özel Not`
      : 'Kişisel Mübarek Gün Notu';
    const newItem: Holiday = {
      id: `custom_${Date.now()}`,
      name: customTitle.trim(),
      date: customDate,
      desc,
      isCustom: true,
    };
    setCustomHolidays((prev) => [...prev, newItem].sort((a, b) => a.date.localeCompare(b.date)));
    setCustomTitle('');
    setShowAddCustomModal(false);
    setSelectedYear(d.getFullYear());
  };

  const removeCustomHoliday = async (id: string) => {
    const target = customHolidays.find((c) => c.id === id);
    setCustomHolidays((prev) => prev.filter((c) => c.id !== id));
    if (target) {
      const key = getReminderKey(target);
      const idsToCancel = REMINDER_OPTIONS.map((opt) =>
        computeHolidayNotifId(target.date, target.name, opt.daysBefore)
      );
      await NotificationService.cancelMany(idsToCancel);
      setReminders((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const selectableYears = useMemo(() => {
    const years = new Set<number>([...baseYears, selectedYear]);
    customHolidays.forEach((c) => {
      const y = parseInt(c.date.slice(0, 4), 10);
      if (Number.isFinite(y) && y >= 2020 && y <= 2100) {
        years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => a - b);
  }, [baseYears, customHolidays, selectedYear]);

  const formatDateTR = (dateStr: string) => {
    return parseLocalDate(dateStr).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      weekday: 'long',
    });
  };

  const baseHolidays = useMemo(() => generateHolidaysForYear(selectedYear), [selectedYear]);
  const yearCustomHolidays = useMemo(
    () => customHolidays.filter((c) => c.date.startsWith(`${selectedYear}-`)),
    [customHolidays, selectedYear]
  );

  const holidays = useMemo(
    () => [...baseHolidays, ...yearCustomHolidays].sort((a, b) => a.date.localeCompare(b.date)),
    [baseHolidays, yearCustomHolidays]
  );

  const upcomingCount = holidays.filter((h) => computeDaysLeftLabel(h.date) !== 'Geçti').length;
  const nextUpcomingIdx = holidays.findIndex((h) => computeDaysLeftLabel(h.date) !== 'Geçti');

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
            {selectedYear} · Hicrî Takvim ve Çevirici
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddCustomModal(true)}
          aria-label="Özel gün ekle"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <Plus size={20} />
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-3">
        {/* Multi-Year Selector */}
        <div className="limestone-surface bg-warm-100/90 dark:bg-slate-900/90 p-1 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex gap-1 overflow-x-auto no-scrollbar">
          {selectableYears.map((year) => (
            <button
              key={year}
              onClick={() => setSelectedYear(year)}
              className={`flex-1 min-w-[60px] min-h-[38px] rounded-[8px] text-xs font-mono font-semibold transition-all tabular-nums ${
                selectedYear === year
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {year}
            </button>
          ))}
        </div>

        {/* Utility Row: Hijri Converter + Greeting Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowConverterSheet(true)}
            className="min-h-[54px] px-3.5 py-2.5 rounded-[10px] limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow flex items-center justify-between gap-2.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <RefreshCcw size={15} />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block truncate">
                  Hicrî ↔ Miladi Çevirici
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                  İstediğiniz tarihi hesaplayın
                </span>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab(AppTab.GREETING_CARDS)}
            className="min-h-[54px] px-3.5 py-2.5 rounded-[10px] limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow flex items-center justify-between gap-2.5 text-left active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Share2 size={15} />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block truncate">
                  Tebrik Kartı Stüdyosu
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                  Kandil ve bayram kartı hazırla
                </span>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 shrink-0" />
          </button>
        </div>

        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
          {upcomingCount > 0
            ? `${selectedYear} yılında yaklaşan ${upcomingCount} gün`
            : `${selectedYear} yılı için yaklaşan gün kalmadı`}
        </p>

        {holidays.map((holiday, idx) => {
          const activeReminders = getActiveRemindersForHoliday(holiday);
          const isSet = activeReminders.length > 0;
          const daysLeft = computeDaysLeftLabel(holiday.date);
          const isPast = daysLeft === 'Geçti';
          const isToday = daysLeft === 'Bugün';
          const isNextUpcoming = !isToday && idx === nextUpcomingIdx;
          const localDate = parseLocalDate(holiday.date);

          return (
            <div
              key={`${selectedYear}-${holiday.name}-${idx}`}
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

                <div className="flex items-center gap-1 shrink-0">
                  {holiday.isCustom && holiday.id && (
                    <button
                      type="button"
                      onClick={() => removeCustomHoliday(holiday.id!)}
                      aria-label="Özel günü sil"
                      className="min-w-[40px] min-h-[40px] rounded-[7px] flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}

                  {!isPast && (
                    <>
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
                          } catch {}
                          setActiveTab(AppTab.GREETING_CARDS);
                        }}
                        aria-label={`${holiday.name} tebrik kartı hazırla`}
                        className={`min-w-[42px] min-h-[42px] rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
                          isToday
                            ? 'bg-white/15 text-white hover:bg-white/25'
                            : 'bg-warm-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'
                        }`}
                      >
                        <Share2 size={16} />
                      </button>

                      <button
                        onClick={() => openReminderSettings(holiday)}
                        aria-label={`${holiday.name} hatırlatıcı`}
                        className={`min-w-[42px] min-h-[42px] rounded-[7px] flex items-center justify-center transition-colors shrink-0 relative ${
                          isSet
                            ? isToday
                              ? 'bg-white text-emerald-700'
                              : 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 border border-emerald-600/20'
                            : isToday
                              ? 'bg-white/15 text-white hover:bg-white/25'
                              : 'bg-warm-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        {isSet ? <Bell size={17} fill="currentColor" /> : <BellOff size={17} />}
                        {isSet && (
                          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-[4px] bg-gold-500 text-[9px] font-bold text-white tabular-nums">
                            {activeReminders.length}
                          </span>
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <p className="text-center pt-2 text-[11px] text-slate-500 dark:text-slate-400">
          {selectedYear <= 2027
            ? `Diyanet İşleri Başkanlığı ${selectedYear} takvimine göre düzenlenmiştir.`
            : `${selectedYear} yılı Ümmü'l-Kurâ Hicrî algoritması ile hesaplanmıştır.`}
        </p>
      </div>

      {/* Hijri <-> Gregorian Converter Sheet */}
      <PortalSheet
        isOpen={showConverterSheet}
        onClose={() => setShowConverterSheet(false)}
        alignDesktopCenter
        maxWidthClass="max-w-[480px]"
        heightClass="max-h-[min(86dvh,calc(var(--vvh,100dvh)-20px))]"
        ariaLabel="Hicri Miladi Çevirici"
      >
        <div className="px-5 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
              Hicrî ↔ Miladi Tarih Çevirici
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Çift yönlü hızlı tarih hesaplama
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowConverterSheet(false)}
            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto no-scrollbar">
          <div className="p-4 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
              Miladi Tarihten Hicrîye
            </label>
            <input
              type="date"
              value={convGregorian}
              onChange={(e) => setConvGregorian(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
            />
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 pt-1">
              {convertedHijriResult}
            </p>
          </div>

          <div className="p-4 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
              Hicrî Tarihten Miladiye
            </label>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={convHijriDay}
                onChange={(e) => setConvHijriDay(Number(e.target.value))}
                className="min-h-[44px] px-2 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
              >
                {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={convHijriMonth}
                onChange={(e) => setConvHijriMonth(Number(e.target.value))}
                className="min-h-[44px] px-2 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
              >
                {HIJRI_MONTHS_TR.map((m, idx) => (
                  <option key={m} value={idx + 1}>{m}</option>
                ))}
              </select>
              <input
                type="number"
                inputMode="numeric"
                min={1300}
                max={1600}
                value={convHijriYearDraft}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setConvHijriYearDraft(digits);
                  const parsed = parseInt(digits, 10);
                  if (Number.isFinite(parsed) && parsed >= 1300 && parsed <= 1600) {
                    setConvHijriYear(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = parseInt(convHijriYearDraft, 10);
                  const clamped = Number.isFinite(parsed)
                    ? Math.max(1300, Math.min(1600, parsed))
                    : 1448;
                  setConvHijriYear(clamped);
                  setConvHijriYearDraft(String(clamped));
                }}
                className="min-h-[44px] px-2 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 pt-1">
              {convertedGregorianResult}
            </p>
          </div>
        </div>
      </PortalSheet>

      {/* Add Custom Holiday Dialog */}
      <PortalDialog
        isOpen={showAddCustomModal}
        onClose={() => setShowAddCustomModal(false)}
        maxWidthClass="max-w-[360px]"
        panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-5 border border-limestone-200/10 arch-soft-shadow"
        ariaLabel="Özel Gün Ekle"
      >
        <form onSubmit={handleAddCustomHoliday} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
              Özel Gün / Hatırlatma Ekle
            </h3>
            <button type="button" onClick={() => setShowAddCustomModal(false)} className="text-slate-400">
              <X size={18} />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1">Başlık</label>
              <input
                type="text"
                required
                maxLength={60}
                placeholder="Örn: Hatim Duası / Mevlid"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1">Tarih</label>
              <input
                type="date"
                required
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white rounded-[9px] font-semibold text-sm"
          >
            Takvime Ekle
          </button>
        </form>
      </PortalDialog>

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
        <div className="space-y-2">
          {modalMessage.showSettings && (
            <button
              type="button"
              onClick={async () => {
                setShowPermissionModal(false);
                await openAppNotificationSettings();
              }}
              className="w-full min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm active:scale-[0.98] transition-all"
            >
              Bildirim Ayarlarını Aç
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPermissionModal(false)}
            className={`w-full min-h-[44px] py-2.5 rounded-[10px] font-semibold text-sm ${
              modalMessage.showSettings
                ? 'bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {modalMessage.showSettings ? 'Kapat' : 'Tamam'}
          </button>
        </div>
      </PortalDialog>
    </div>
  );
};

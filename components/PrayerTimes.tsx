import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AppTab } from '../types';
import {
    Bell, BellOff, X, Check, AlertTriangle, MapPin, RefreshCcw,
    BookOpen, Book, Hand, Headphones, AppIcon, Lock
} from './Icons';
import { DailyWidget } from './DailyWidget';
import { DailyWorshipSummary } from './DailyWorshipSummary';
import { useApp } from '../contexts/AppContext';
import { CountdownTimer } from './CountdownTimer';
import { recordPrayerCompletion } from '../services/statsService';
import { cleanTimeString } from '../services/prayerService';

// Custom Hooks
import { usePrayerTimes } from '../hooks/usePrayerTimes';
import { usePrayerAlarms } from '../hooks/usePrayerAlarms';

const ALARM_OPTIONS = [
    { label: "45 dk önce", value: -45 },
    { label: "30 dk önce", value: -30 },
    { label: "15 dk önce", value: -15 },
    { label: "Tam vaktinde", value: 0 },
    { label: "15 dk sonra", value: 15 },
    { label: "30 dk sonra", value: 30 },
];

const PrayerTimesSkeleton = () => (
    <div className="h-full p-4 space-y-4">
        <div className="h-[248px] rounded-[10px] bg-warm-100 dark:bg-slate-900 skeleton-shimmer" />
        <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-[72px] rounded-[10px] bg-warm-100 dark:bg-slate-900 skeleton-shimmer" />
            ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
            {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="h-[96px] bg-warm-100 dark:bg-slate-900 rounded-[10px] skeleton-shimmer" />
            ))}
        </div>
    </div>
);

export const PrayerTimes: React.FC = () => {
  const { setActiveTab, vibrationEnabled, location, refreshLocation, openLocationPicker, registerBackHandler, isKeyboardOpen } = useApp();

  const { times, nextDayImsak, hijriDate, loading: timesLoading, error: timesError, currentDateKey } = usePrayerTimes(
    location.coords,
    location.diyanetDistrictId
  );
  const { alarms, alarmOffsets, toggleAlarm, removeAlarm } = usePrayerAlarms(times);

  const [currentPrayerLabel, setCurrentPrayerLabel] = useState("");
  const [minuteTick, setMinuteTick] = useState(0);

  const [activeModalPrayer, setActiveModalPrayer] = useState<{name: string, time: string} | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState({
    title: '',
    message: '',
    type: 'info' as 'info' | 'success' | 'error'
  });

  const [completedPrayers, setCompletedPrayers] = useState<string[]>([]);
  const homeScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScrollTop = () => {
      homeScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('scroll-home-top', handleScrollTop);
    return () => window.removeEventListener('scroll-home-top', handleScrollTop);
  }, []);

  useEffect(() => {
    return registerBackHandler('prayer-times-modals', () => {
      if (showModal) {
        setShowModal(false);
        return true;
      }
      if (activeModalPrayer) {
        setActiveModalPrayer(null);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showModal, activeModalPrayer]);

  const getMinutes = (timeStr: string) => {
    if (!timeStr) return 0;
    const cleaned = cleanTimeString(timeStr);
    const [h, m] = cleaned.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return 0;
    return h * 60 + m;
  };

  useEffect(() => {
    const today = new Date().toDateString();
    try {
      const stored = localStorage.getItem(`completed_prayers_${today}`);
      setCompletedPrayers(stored ? JSON.parse(stored) : []);
    } catch {
      setCompletedPrayers([]);
    }
  }, [currentDateKey]);

  const openAlarmSettings = (prayerName: string, prayerTime: string) => {
      setActiveModalPrayer({ name: prayerName, time: cleanTimeString(prayerTime) });
  };

  const handleConfigureAlarm = async (offset: number) => {
      if (!activeModalPrayer) return;
      const result = await toggleAlarm(activeModalPrayer.name, activeModalPrayer.time, offset);
      if (result.success) {
          if (vibrationEnabled && navigator.vibrate) navigator.vibrate(30);
          setActiveModalPrayer(null);
      } else {
          setModalContent({
              title: "Bildirim Ayarlanamadı",
              message: result.error || "Bir hata oluştu.",
              type: "error"
          });
          setShowModal(true);
      }
  };

  const handleDisableAlarm = async () => {
      if (!activeModalPrayer) return;
      await removeAlarm(activeModalPrayer.name);
      setActiveModalPrayer(null);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate([25, 25]);
  };

  const handlePrayerComplete = (prayerName: string, prayerTime: string) => {
    const today = new Date().toDateString();
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const pMinutes = getMinutes(prayerTime);

    if (currentMinutes < pMinutes) {
        setModalContent({
            title: "Vakit Henüz Girmedi",
            message: `${prayerName} vakti girmeden tamamlandı olarak işaretleyemezsiniz.`,
            type: "error"
        });
        setShowModal(true);
        return;
    }

    const isAlreadyCompleted = completedPrayers.includes(prayerName);
    const newCompleted = isAlreadyCompleted
      ? completedPrayers.filter(p => p !== prayerName)
      : [...completedPrayers, prayerName];

    setCompletedPrayers(newCompleted);
    try {
      localStorage.setItem(`completed_prayers_${today}`, JSON.stringify(newCompleted));
    } catch {
      // Storage unavailable
    }
    recordPrayerCompletion(!isAlreadyCompleted);

    if (vibrationEnabled && navigator.vibrate) {
        navigator.vibrate(isAlreadyCompleted ? [20, 20] : 30);
    }
  };

  useEffect(() => {
    if (!times) return;

    const determineCurrentPrayer = () => {
        const nowMs = Date.now();
        const createDate = (timeStr: string) => {
            const [h, m] = cleanTimeString(timeStr).split(':').map(Number);
            const d = new Date();
            d.setHours(h, m, 0, 0);
            return d;
        };

        const prayers = [
            { name: 'İmsak', date: createDate(times.Imsak) },
            { name: 'Güneş', date: createDate(times.Sunrise) },
            { name: 'Öğle', date: createDate(times.Dhuhr) },
            { name: 'İkindi', date: createDate(times.Asr) },
            { name: 'Akşam', date: createDate(times.Maghrib) },
            { name: 'Yatsı', date: createDate(times.Isha) },
        ];

        const nextIdx = prayers.findIndex(p => p.date.getTime() > nowMs);
        setCurrentPrayerLabel(nextIdx !== -1 ? prayers[nextIdx].name : 'İmsak');
    };

    determineCurrentPrayer();

    let minuteTimeout: ReturnType<typeof setTimeout>;
    const scheduleNextMinuteTick = () => {
      const now = new Date();
      const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
      minuteTimeout = setTimeout(() => {
        determineCurrentPrayer();
        setMinuteTick((t) => t + 1);
        scheduleNextMinuteTick();
      }, Math.max(250, msToNextMinute));
    };

    scheduleNextMinuteTick();
    return () => clearTimeout(minuteTimeout);
  }, [times]);

  if ((location.loading || timesLoading) && !times) return <PrayerTimesSkeleton />;

  const todayFormatted = new Date().toLocaleDateString('tr-TR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
  });

  const PRAYER_LIST = times ? [
      { label: 'İmsak', time: times.Imsak },
      { label: 'Güneş', time: times.Sunrise },
      { label: 'Öğle', time: times.Dhuhr },
      { label: 'İkindi', time: times.Asr },
      { label: 'Akşam', time: times.Maghrib },
      { label: 'Yatsı', time: times.Isha }
  ] : [];

  return (
    <div ref={homeScrollRef} className="h-full overflow-y-auto px-4 pt-3.5 pb-8 space-y-4 no-scrollbar flex flex-col">
      {/* 1. Architectural Hero Countdown */}
      <CountdownTimer
        times={times}
        nextDayImsak={nextDayImsak}
        locationName={location.name}
        city={location.city}
        district={location.district}
        isLocationRefreshing={location.loading}
        onRefreshLocation={refreshLocation}
        onLocationClick={() =>
          openLocationPicker({
            subtitle: 'Resmi Diyanet il ve ilçe seçin',
            reason: location.issue,
            highlightSearch: Boolean(location.issue),
          })
        }
      />

      {/* 2. Quick Access Control Strip (Limestone Textured Architectural Slabs) */}
      <div className="grid grid-cols-4 gap-2.5 shrink-0">
        {[
          { id: 'kuran', label: "Kur'an", icon: BookOpen, tab: AppTab.QURAN },
          { id: 'hadis', label: "Hadis", icon: Book, tab: AppTab.HADITH },
          { id: 'dua', label: "Dualar", icon: Hand, tab: AppTab.DUA },
          { id: 'sesli', label: "Sesli", icon: Headphones, tab: AppTab.AUDIO_QURAN }
        ].map((link) => (
          <button
            key={link.id}
            onClick={() => {
              setActiveTab(link.tab);
              if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
            }}
            className="min-h-[68px] flex flex-col items-center justify-center gap-1.5 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 backdrop-blur-[12px] border border-limestone-200/10 rounded-[10px] px-2 py-2.5 arch-soft-shadow active:scale-[0.97] transition-all hover:border-emerald-500/45"
          >
            <AppIcon icon={link.icon} size={18} className="text-emerald-700 dark:text-emerald-400" />
            <span className="text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
              {link.label}
            </span>
          </button>
        ))}
      </div>

      {location.error && (
        <div className="p-3.5 rounded-[10px] bg-amber-50/95 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 shrink-0 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AppIcon icon={MapPin} size={16} className="text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-amber-950 dark:text-amber-100 leading-relaxed">
                {location.error}
              </p>
              {location.isFallback && (
                <p className="text-[11px] text-amber-800/85 dark:text-amber-200/80 mt-0.5">
                  Geçici olarak {location.name} vakitleri gösteriliyor.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                openLocationPicker({
                  reason: location.issue ?? 'position_unavailable',
                  subtitle: 'Bulunduğunuz il ve ilçeyi seçin',
                  highlightSearch: true,
                })
              }
              className="flex-1 min-h-[44px] px-3 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all"
            >
              <AppIcon icon={MapPin} size={13} />
              <span>Şehir Seç</span>
            </button>
            <button
              type="button"
              onClick={refreshLocation}
              disabled={location.loading}
              className="min-h-[44px] px-3 rounded-[8px] bg-warm-50 dark:bg-slate-800 border border-amber-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all"
            >
              <AppIcon icon={RefreshCcw} size={13} className={location.loading ? 'animate-spin' : ''} />
              <span>Tekrar Dene</span>
            </button>
          </div>
        </div>
      )}

      {timesError && (
        <div className="text-rose-700 dark:text-rose-300 text-xs font-medium text-center p-3 bg-rose-50 dark:bg-rose-950/30 rounded-[10px] border border-rose-200 dark:border-rose-900/40 shrink-0">
          {timesError}
        </div>
      )}

      {/* 3. Prayer Schedule Section Header */}
      {times && (
        <section className="space-y-2.5 shrink-0">
          <div className="flex items-baseline justify-between px-0.5">
            <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-100">
              Günün Vakitleri
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
              {todayFormatted}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {PRAYER_LIST.map((item) => {
              const isHighlighted = currentPrayerLabel === item.label;
              const isAlarmSet = alarms[item.label] || false;
              const isCompleted = completedPrayers.includes(item.label);

              const now = new Date();
              const [h, m] = cleanTimeString(item.time).split(':').map(Number);
              const pDate = new Date();
              pDate.setHours(h, m, 0, 0);
              const isTimeEntered = now >= pDate || minuteTick < 0;

              return (
                <div
                  key={item.label}
                  className={`flex flex-col justify-between p-3.5 rounded-[10px] border transition-all arch-soft-shadow backdrop-blur-[12px] ${
                    isHighlighted
                      ? 'limestone-surface bg-emerald-600/95 dark:bg-emerald-800/60 border-limestone-200/10 text-white'
                      : 'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={`text-xs font-medium ${
                          isHighlighted ? 'text-white/95' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.label}
                      </span>
                      {isHighlighted && (
                        <span className="text-[11px] font-medium text-white/80 whitespace-nowrap">
                          · Sıradaki
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => openAlarmSettings(item.label, item.time)}
                      aria-label={`${item.label} bildirimi`}
                      className={`min-w-[44px] min-h-[44px] -mr-2.5 -mt-2 flex items-center justify-center rounded-[8px] transition-colors active:scale-95 ${
                        isHighlighted
                          ? isAlarmSet
                            ? 'text-white bg-white/15'
                            : 'text-white/65 hover:text-white'
                          : isAlarmSet
                            ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30'
                            : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      <AppIcon icon={Bell} size={15} fill={isAlarmSet ? "currentColor" : "none"} />
                    </button>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums leading-none">
                      {cleanTimeString(item.time)}
                    </span>

                    <button
                      onClick={() => handlePrayerComplete(item.label, item.time)}
                      aria-label={`${item.label} kılındı işaretle`}
                      className={`min-w-[44px] min-h-[44px] -mr-2.5 -mb-2 rounded-[8px] flex items-center justify-center transition-all active:scale-95 ${
                        isCompleted
                          ? isHighlighted
                            ? 'bg-white text-emerald-700'
                            : 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                          : isTimeEntered
                            ? isHighlighted
                              ? 'bg-white/15 text-white hover:bg-white/25'
                              : 'bg-warm-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-emerald-700'
                            : isHighlighted
                              ? 'text-white/35 cursor-not-allowed'
                              : 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {isCompleted ? (
                        <AppIcon icon={Check} size={15} strokeWidth={2.6} />
                      ) : isTimeEntered ? (
                        <AppIcon icon={Check} size={15} strokeWidth={1.8} />
                      ) : (
                        <AppIcon icon={Lock} size={13} strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Daily Worship Progress Summary */}
      <DailyWorshipSummary />

      {/* 5. Editorial Daily Wisdom Card */}
      <DailyWidget officialHijriDate={hijriDate} currentDateKey={currentDateKey} />

      {/* Alarm Settings Sheet */}
      <AnimatePresence>
        {activeModalPrayer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-x-0 z-[200] flex items-end justify-center bg-black/50 backdrop-blur-sm"
            style={{
              top: 'var(--vv-offset-top, 0px)',
              height: 'var(--vvh, 100dvh)',
              paddingTop: 'calc(max(var(--sat, 0px), 12px))',
              paddingBottom: isKeyboardOpen
                ? '0px'
                : 'calc(var(--sab, 0px) + var(--admob-banner-height, 0px))',
            }}
            onClick={() => setActiveModalPrayer(null)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 w-full max-w-[430px] rounded-t-[16px] px-5 pt-3 pb-4 border-t border-limestone-200/10 arch-soft-shadow max-h-full overflow-y-auto no-scrollbar"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4" />

              <div className="flex justify-between items-center mb-4">
                <div>
                  <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50">
                    {activeModalPrayer.name} Bildirimi
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    Vakit · {activeModalPrayer.time}
                  </p>
                </div>
                <button
                  onClick={() => setActiveModalPrayer(null)}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
                >
                  <AppIcon icon={X} sizeName="sm" />
                </button>
              </div>

              <div className="space-y-1.5 mb-5">
                {ALARM_OPTIONS.map((opt) => {
                  const currentOffset = alarmOffsets[activeModalPrayer.name];
                  const isActive = alarms[activeModalPrayer.name] && currentOffset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => handleConfigureAlarm(opt.value)}
                      className={`w-full min-h-[48px] flex items-center justify-between px-4 rounded-xl border transition-colors active:scale-[0.99] ${
                        isActive
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-warm-200/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-emerald-500/40'
                      }`}
                    >
                      <span className="font-medium text-sm">{opt.label}</span>
                      {isActive ? <AppIcon icon={Check} sizeName="sm" /> : <AppIcon icon={Bell} sizeName="sm" className="opacity-35" />}
                    </button>
                  );
                })}
              </div>

              {alarms[activeModalPrayer.name] && (
                <button
                  onClick={handleDisableAlarm}
                  className="w-full min-h-[48px] mb-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-medium text-sm border border-rose-200 dark:border-rose-900/40 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  <AppIcon icon={BellOff} sizeName="sm" /> Bildirimi Kapat
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feedback Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-[250] flex items-center justify-center px-5 bg-black/55 backdrop-blur-sm"
          style={{
            paddingTop: 'calc(max(var(--sat, 0px), 12px))',
            paddingBottom: 'calc(max(var(--sab, 0px), 12px) + var(--admob-banner-height, 0px))',
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 w-full max-w-[320px] rounded-[10px] p-6 text-center border border-limestone-200/10 arch-soft-shadow"
            onClick={e => e.stopPropagation()}
          >
            <div className={`mx-auto w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
              modalContent.type === 'error'
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
            }`}>
              <AppIcon icon={modalContent.type === 'error' ? AlertTriangle : Check} sizeName="lg" />
            </div>
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-2">
              {modalContent.title}
            </h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm mb-6 leading-relaxed">
              {modalContent.message}
            </p>
            <button
              onClick={() => setShowModal(false)}
              className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm active:scale-[0.98] transition-all"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

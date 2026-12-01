import { useState, useEffect, useRef } from 'react';
import { PrayerTimeData, Coordinates } from '../types';
import { fetchDailyDiyanetTimes, verifyAndSyncDiyanetTimes } from '../services/prayerService';

interface PrayerTimesState {
  times: PrayerTimeData | null;
  nextDayImsak: string | null;
  hijriDate: string | null;
  loading: boolean;
  error: string | null;
  currentDateKey: string;
}

const getTodayDateKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const usePrayerTimes = (coords: Coordinates | null, diyanetDistrictId?: string) => {
  const [dateKey, setDateKey] = useState<string>(getTodayDateKey);
  const [resumeTick, setResumeTick] = useState<number>(0);
  const [state, setState] = useState<PrayerTimesState>({
    times: null,
    nextDayImsak: null,
    hijriDate: null,
    loading: true,
    error: null,
    currentDateKey: dateKey,
  });

  const lastStateRef = useRef<{ times: PrayerTimeData | null; dateKey: string }>({
    times: null,
    dateKey,
  });

  // Gece yarısı (00:00) gün değişimi takibi ve uygulama ön plana döndüğünde tarih/vakit kontrolü
  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout>;

    const scheduleMidnightCheck = () => {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
      const msUntilMidnight = Math.max(1000, tomorrow.getTime() - now.getTime());

      midnightTimer = setTimeout(() => {
        const nextKey = getTodayDateKey();
        setDateKey(nextKey);
        scheduleMidnightCheck();
      }, msUntilMidnight);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const current = getTodayDateKey();
        setDateKey((prev) => (prev !== current ? current : prev));
        setResumeTick((t) => t + 1);
      }
    };

    scheduleMidnightCheck();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimeout(midnightTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!coords) return;

    let isMounted = true;
    const isSoftResume =
      resumeTick > 0 &&
      lastStateRef.current.times !== null &&
      lastStateRef.current.dateKey === dateKey;

    if (!isSoftResume) {
      setState((prev) => ({ ...prev, loading: true, error: null, currentDateKey: dateKey }));
    }

    const loadTimes = async () => {
      try {
        const result = await fetchDailyDiyanetTimes(coords, new Date(), diyanetDistrictId);
        if (!isMounted) return;

        lastStateRef.current = { times: result.times, dateKey };
        setState({
          times: result.times,
          nextDayImsak: result.nextDayImsak,
          hijriDate: result.hijriDate,
          loading: false,
          error: null,
          currentDateKey: dateKey,
        });

        // Resmi Diyanet ilçe kodu varsa ve önbellekten geldiyse veya ön plana dönüşteyse canlı doğrulama yap
        if (diyanetDistrictId && (result.source !== 'diyanet-live' || isSoftResume)) {
          const verified = await verifyAndSyncDiyanetTimes(
            diyanetDistrictId,
            result.times,
            result.nextDayImsak,
            new Date(),
            coords
          );
          if (isMounted && verified && (verified.changed || verified.hijriDate !== result.hijriDate)) {
            lastStateRef.current = { times: verified.times, dateKey };
            setState((prev) => ({
              ...prev,
              times: verified.times,
              nextDayImsak: verified.nextDayImsak,
              hijriDate: verified.hijriDate ?? prev.hijriDate,
            }));
          }
        }
      } catch {
        if (isMounted) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: 'Diyanet vakit verileri alınamadı. İnternetinizi kontrol edin.',
          }));
        }
      }
    };

    loadTimes();

    return () => {
      isMounted = false;
    };
  }, [coords?.latitude, coords?.longitude, diyanetDistrictId, dateKey, resumeTick]);

  return state;
};

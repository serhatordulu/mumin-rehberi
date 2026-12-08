import { useState, useEffect, useRef } from 'react';
import { PrayerTimeData, Coordinates } from '../types';
import { fetchDailyDiyanetTimes, verifyAndSyncDiyanetTimes } from '../services/prayerService';

interface PrayerTimesState {
  times: PrayerTimeData | null;
  nextDayImsak: string | null;
  hijriDate: string | null;
  dataSource: 'diyanet' | 'aladhan' | null;
  loading: boolean;
  error: string | null;
  currentDateKey: string;
}

const VERIFY_THROTTLE_MS = 6 * 60 * 60 * 1000; // 6 saat
const VERIFY_TS_STORAGE_KEY = 'diyanet_last_verify_ts_v1';

const getTodayDateKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getLastVerifyTimestamp = (districtId: string): number => {
  if (typeof window === 'undefined' || !districtId) return 0;
  try {
    const raw = localStorage.getItem(VERIFY_TS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = parsed?.[districtId];
    return typeof val === 'number' && Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
};

const saveLastVerifyTimestamp = (districtId: string, ts: number): void => {
  if (typeof window === 'undefined' || !districtId) return;
  try {
    const raw = localStorage.getItem(VERIFY_TS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const safeObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    safeObj[districtId] = ts;
    localStorage.setItem(VERIFY_TS_STORAGE_KEY, JSON.stringify(safeObj));
  } catch {
    // Storage unavailable
  }
};

export const usePrayerTimes = (coords: Coordinates | null, diyanetDistrictId?: string) => {
  const [dateKey, setDateKey] = useState<string>(getTodayDateKey);
  const [resumeTick, setResumeTick] = useState<number>(0);
  const [state, setState] = useState<PrayerTimesState>({
    times: null,
    nextDayImsak: null,
    hijriDate: null,
    dataSource: null,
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

        const resolvedSource: 'diyanet' | 'aladhan' =
          result.source === 'aladhan' ? 'aladhan' : 'diyanet';

        if (diyanetDistrictId && result.source === 'diyanet-live') {
          saveLastVerifyTimestamp(diyanetDistrictId, Date.now());
        }

        lastStateRef.current = { times: result.times, dateKey };
        setState({
          times: result.times,
          nextDayImsak: result.nextDayImsak,
          hijriDate: result.hijriDate,
          dataSource: resolvedSource,
          loading: false,
          error: null,
          currentDateKey: dateKey,
        });

        // Diyanet ilçe kodu varsa önbellekten geldiyse veya ön plana dönüşte (en fazla 6 saatte bir) canlı doğrulama yap
        if (diyanetDistrictId && result.source !== 'diyanet-live') {
          const lastVerifiedAt = getLastVerifyTimestamp(diyanetDistrictId);
          const throttleElapsed = Date.now() - lastVerifiedAt >= VERIFY_THROTTLE_MS;

          if (throttleElapsed) {
            const verified = await verifyAndSyncDiyanetTimes(
              diyanetDistrictId,
              result.times,
              result.nextDayImsak,
              new Date(),
              coords
            );
            if (verified) {
              saveLastVerifyTimestamp(diyanetDistrictId, Date.now());
            }
            if (isMounted && verified && (verified.changed || verified.hijriDate !== result.hijriDate)) {
              lastStateRef.current = { times: verified.times, dateKey };
              setState((prev) => ({
                ...prev,
                times: verified.times,
                nextDayImsak: verified.nextDayImsak,
                hijriDate: verified.hijriDate ?? prev.hijriDate,
                dataSource: 'diyanet',
              }));
            }
          }
        }
      } catch {
        if (isMounted) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: 'Vakit verileri alınamadı. İnternetinizi kontrol edin.',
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

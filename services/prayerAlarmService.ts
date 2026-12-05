import { Capacitor } from '@capacitor/core';
import { LocalNotificationSchema } from '@capacitor/local-notifications';
import { Coordinates, PrayerTimeData } from '../types';
import { NotificationService, ExactAlarmStatus } from '../services/notificationService';
import { cleanTimeString, fetchMultiDayPrayerTimes } from '../services/prayerService';

export const PRAYER_ALARM_DAYS = 7;

export const PRAYER_ID_MAP: Record<string, number> = {
  'İmsak': 1,
  'Güneş': 2,
  'Öğle': 3,
  'İkindi': 4,
  'Akşam': 5,
  'Yatsı': 6,
};

export const PRAYER_KEY_MAP: Record<string, keyof PrayerTimeData> = {
  'İmsak': 'Imsak',
  'Güneş': 'Sunrise',
  'Öğle': 'Dhuhr',
  'İkindi': 'Asr',
  'Akşam': 'Maghrib',
  'Yatsı': 'Isha',
};

const PRAYER_ALARMS_KEY = 'prayer_alarms';
const PRAYER_OFFSETS_KEY = 'prayer_alarm_offsets';
const SCHEDULED_PRAYER_IDS_KEY = 'prayer_scheduled_ids_v1';
const USER_LOCATION_KEY = 'user_location';

export const buildPrayerAlarmNotificationId = (dayOffset: number, prayerIndex: number): number => {
  return 2000 + dayOffset * 10 + prayerIndex;
};

const buildBodyText = (prayerName: string, offset: number): string => {
  if (offset < 0) return `${prayerName} vaktine ${Math.abs(offset)} dakika kaldı.`;
  if (offset > 0) return `${prayerName} vakti ${offset} dakika önce girdi.`;
  return `${prayerName} vakti girdi.`;
};

const loadStoredAlarms = (): Record<string, boolean> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PRAYER_ALARMS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const loadStoredOffsets = (): Record<string, number> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PRAYER_OFFSETS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const loadStoredCoordsAndDistrict = (): { coords: Coordinates | null; diyanetDistrictId?: string } => {
  if (typeof window === 'undefined') return { coords: null };
  try {
    const raw = localStorage.getItem(USER_LOCATION_KEY);
    if (!raw) return { coords: null };
    const parsed = JSON.parse(raw);
    const coords =
      parsed?.coords &&
      Number.isFinite(parsed.coords.latitude) &&
      Number.isFinite(parsed.coords.longitude)
        ? { latitude: parsed.coords.latitude, longitude: parsed.coords.longitude }
        : null;
    const diyanetDistrictId =
      typeof parsed?.diyanetDistrictId === 'string' && parsed.diyanetDistrictId
        ? parsed.diyanetDistrictId
        : undefined;
    return { coords, diyanetDistrictId };
  } catch {
    return { coords: null };
  }
};

const loadTrackedPrayerIds = (): number[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SCHEDULED_PRAYER_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === 'number') : [];
  } catch {
    return [];
  }
};

const saveTrackedPrayerIds = (ids: number[]): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SCHEDULED_PRAYER_IDS_KEY, JSON.stringify(ids));
  } catch {
    // Storage unavailable
  }
};

const buildAllKnownPrayerAlarmIds = (extraIds: number[]): number[] => {
  const idSet = new Set<number>([1, 2, 3, 4, 5, 6, ...extraIds]);
  for (let day = 0; day < PRAYER_ALARM_DAYS; day++) {
    for (let pIdx = 1; pIdx <= 6; pIdx++) {
      idSet.add(buildPrayerAlarmNotificationId(day, pIdx));
    }
  }
  return Array.from(idSet);
};

let activeResyncPromise: Promise<{ scheduledCount: number; permissionMissing?: boolean; exactAlarmStatus?: ExactAlarmStatus }> | null = null;

export interface ResyncAlarmsOptions {
  coords?: Coordinates | null;
  diyanetDistrictId?: string;
  alarmsOverride?: Record<string, boolean>;
  offsetsOverride?: Record<string, number>;
  fallbackTodayTimes?: PrayerTimeData | null;
}

export const resyncSevenDayPrayerAlarms = async (
  options: ResyncAlarmsOptions = {}
): Promise<{ scheduledCount: number; permissionMissing?: boolean; exactAlarmStatus?: ExactAlarmStatus }> => {
  if (!Capacitor.isNativePlatform()) {
    return { scheduledCount: 0, exactAlarmStatus: 'unsupported' };
  }

  const run = async () => {
    const storedLoc = loadStoredCoordsAndDistrict();
    const coords = options.coords !== undefined ? options.coords : storedLoc.coords;
    const diyanetDistrictId =
      options.diyanetDistrictId !== undefined ? options.diyanetDistrictId : storedLoc.diyanetDistrictId;

    const alarms = options.alarmsOverride ?? loadStoredAlarms();
    const offsets = options.offsetsOverride ?? loadStoredOffsets();

    const prevTracked = loadTrackedPrayerIds();
    const pendingByType = await NotificationService.getPendingByExtraType('prayer_alarm');
    const allIdsToCancel = buildAllKnownPrayerAlarmIds([...prevTracked, ...pendingByType]);
    await NotificationService.cancelMany(allIdsToCancel);

    const enabledPrayers = Object.entries(alarms)
      .filter(([, isEnabled]) => Boolean(isEnabled))
      .map(([name]) => name)
      .filter((name) => Boolean(PRAYER_ID_MAP[name] && PRAYER_KEY_MAP[name]));

    if (enabledPrayers.length === 0) {
      saveTrackedPrayerIds([]);
      return { scheduledCount: 0 };
    }

    const hasPermission = await NotificationService.hasPermission();
    if (!hasPermission) {
      saveTrackedPrayerIds([]);
      return { scheduledCount: 0, permissionMissing: true };
    }

    const exactAlarmStatus = await NotificationService.checkExactAlarmSetting();

    let multiDayEntries = await fetchMultiDayPrayerTimes(coords, PRAYER_ALARM_DAYS, diyanetDistrictId);
    if (multiDayEntries.length === 0 && options.fallbackTodayTimes) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      multiDayEntries = Array.from({ length: PRAYER_ALARM_DAYS }, (_, dayOffset) => {
        const d = new Date(today);
        d.setDate(today.getDate() + dayOffset);
        return {
          date: d,
          times: options.fallbackTodayTimes!,
          source: 'aladhan' as const,
        };
      });
    }

    const nowMs = Date.now();
    const notifications: LocalNotificationSchema[] = [];
    const scheduledIds: number[] = [];

    multiDayEntries.forEach((dayEntry, dayOffset) => {
      for (const prayerName of enabledPrayers) {
        const prayerId = PRAYER_ID_MAP[prayerName];
        const prayerKey = PRAYER_KEY_MAP[prayerName];
        const rawTime = dayEntry.times[prayerKey];
        if (!prayerId || !rawTime) continue;

        const cleaned = cleanTimeString(rawTime);
        const [h, m] = cleaned.split(':').map(Number);
        if (!Number.isFinite(h) || !Number.isFinite(m)) continue;

        const offsetMinutes = Number(offsets[prayerName] ?? 0) || 0;
        const scheduleDate = new Date(dayEntry.date);
        scheduleDate.setHours(h, m, 0, 0);
        scheduleDate.setMinutes(scheduleDate.getMinutes() + offsetMinutes);

        if (scheduleDate.getTime() <= nowMs) continue;

        const notifId = buildPrayerAlarmNotificationId(dayOffset, prayerId);
        scheduledIds.push(notifId);
        notifications.push({
          id: notifId,
          title: 'Vakit Hatırlatıcı',
          body: buildBodyText(prayerName, offsetMinutes),
          schedule: { at: scheduleDate, allowWhileIdle: true },
          actionTypeId: '',
          extra: {
            type: 'prayer_alarm',
            prayerName,
            dayOffset,
          },
        });
      }
    });

    if (notifications.length === 0) {
      saveTrackedPrayerIds([]);
      return { scheduledCount: 0, exactAlarmStatus };
    }

    const ok = await NotificationService.scheduleBatch(notifications);
    if (ok) {
      saveTrackedPrayerIds(scheduledIds);
      return { scheduledCount: scheduledIds.length, exactAlarmStatus };
    }

    saveTrackedPrayerIds([]);
    return { scheduledCount: 0, exactAlarmStatus };
  };

  if (activeResyncPromise) {
    await activeResyncPromise.catch(() => {});
  }

  activeResyncPromise = run().finally(() => {
    activeResyncPromise = null;
  });

  return activeResyncPromise;
};

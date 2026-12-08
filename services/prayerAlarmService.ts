import { Capacitor } from '@capacitor/core';
import { LocalNotificationSchema } from '@capacitor/local-notifications';
import { Coordinates, PrayerTimeData } from '../types';
import {
  NotificationService,
  ExactAlarmStatus,
  getChannelIdForNotificationVolume,
} from '../services/notificationService';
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
export const PRAYER_PROFILES_STORAGE_KEY = 'prayer_alarm_profiles_v1';

export interface PrayerAlarmProfilesConfig {
  kerahatWarning: boolean;
  teheccudAlarm: boolean;
  cumaKehfAlarm: boolean;
  ramadanAlert: boolean;
}

export const DEFAULT_PRAYER_PROFILES_CONFIG: PrayerAlarmProfilesConfig = {
  kerahatWarning: false,
  teheccudAlarm: false,
  cumaKehfAlarm: false,
  ramadanAlert: false,
};

export const loadPrayerProfilesConfig = (): PrayerAlarmProfilesConfig => {
  if (typeof window === 'undefined') return { ...DEFAULT_PRAYER_PROFILES_CONFIG };
  try {
    const raw = localStorage.getItem(PRAYER_PROFILES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PRAYER_PROFILES_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      kerahatWarning: Boolean(parsed?.kerahatWarning),
      teheccudAlarm: Boolean(parsed?.teheccudAlarm),
      cumaKehfAlarm: Boolean(parsed?.cumaKehfAlarm),
      ramadanAlert: Boolean(parsed?.ramadanAlert),
    };
  } catch {
    return { ...DEFAULT_PRAYER_PROFILES_CONFIG };
  }
};

export const savePrayerProfilesConfig = (cfg: PrayerAlarmProfilesConfig): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PRAYER_PROFILES_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Storage unavailable
  }
};

export const buildPrayerAlarmNotificationId = (dayOffset: number, prayerIndex: number): number => {
  return 2000 + dayOffset * 10 + prayerIndex;
};

const buildSpecialAlarmNotificationId = (dayOffset: number, slotIndex: number): number => {
  return 3000 + dayOffset * 10 + slotIndex;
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
    for (let pIdx = 1; pIdx <= 9; pIdx++) {
      idSet.add(buildPrayerAlarmNotificationId(day, pIdx));
      idSet.add(buildSpecialAlarmNotificationId(day, pIdx));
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
  profilesOverride?: PrayerAlarmProfilesConfig;
  fallbackTodayTimes?: PrayerTimeData | null;
}

const isRamadanDate = (d: Date): boolean => {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).formatToParts(d);
    const mPart = parts.find((p) => p.type === 'month')?.value;
    return Number(mPart) === 9;
  } catch {
    return false;
  }
};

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
    const profilesCfg = options.profilesOverride ?? loadPrayerProfilesConfig();

    const enabledPrayers = Object.entries(alarms)
      .filter(([, isEnabled]) => Boolean(isEnabled))
      .map(([name]) => name)
      .filter((name) => Boolean(PRAYER_ID_MAP[name] && PRAYER_KEY_MAP[name]));

    const hasSpecialEnabled =
      profilesCfg.kerahatWarning ||
      profilesCfg.teheccudAlarm ||
      profilesCfg.cumaKehfAlarm ||
      profilesCfg.ramadanAlert;

    const cancelAllPrayerAlarms = async () => {
      const prevTracked = loadTrackedPrayerIds();
      const pendingByType = await NotificationService.getPendingByExtraType('prayer_alarm');
      const pendingSpecial = await NotificationService.getPendingByExtraType('prayer_special');
      const allIdsToCancel = buildAllKnownPrayerAlarmIds([...prevTracked, ...pendingByType, ...pendingSpecial]);
      await NotificationService.cancelMany(allIdsToCancel);
    };

    if (enabledPrayers.length === 0 && !hasSpecialEnabled) {
      await cancelAllPrayerAlarms();
      saveTrackedPrayerIds([]);
      return { scheduledCount: 0 };
    }

    const hasPermission = await NotificationService.hasPermission();
    if (!hasPermission) {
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

    if (multiDayEntries.length === 0) {
      // Keep previously scheduled pending alarms intact when completely offline without cache
      const prevTracked = loadTrackedPrayerIds();
      return { scheduledCount: prevTracked.length, exactAlarmStatus };
    }

    await cancelAllPrayerAlarms();

    const nowMs = Date.now();
    const notifications: LocalNotificationSchema[] = [];
    const scheduledIds: number[] = [];
    const channelId = getChannelIdForNotificationVolume();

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
          channelId,
          schedule: { at: scheduleDate, allowWhileIdle: true },
          actionTypeId: '',
          extra: {
            type: 'prayer_alarm',
            prayerName,
            dayOffset,
          },
        });
      }

      // Special alarms: Teheccüd (45 dk before İmsak)
      if (profilesCfg.teheccudAlarm && dayEntry.times.Imsak) {
        const [ih, im] = cleanTimeString(dayEntry.times.Imsak).split(':').map(Number);
        if (Number.isFinite(ih) && Number.isFinite(im)) {
          const d = new Date(dayEntry.date);
          d.setHours(ih, im, 0, 0);
          d.setMinutes(d.getMinutes() - 45);
          if (d.getTime() > nowMs) {
            const nid = buildSpecialAlarmNotificationId(dayOffset, 1);
            scheduledIds.push(nid);
            notifications.push({
              id: nid,
              title: 'Teheccüd & Seher Vakti',
              body: 'İmsak vaktine 45 dakika kaldı. Seher bereketini değerlendirebilirsiniz.',
              channelId,
              schedule: { at: d, allowWhileIdle: true },
              extra: { type: 'prayer_special', kind: 'teheccud', dayOffset },
            });
          }
        }
      }

      // Special alarms: Kerahat Uyarısı (50 dk before Akşam)
      if (profilesCfg.kerahatWarning && dayEntry.times.Maghrib) {
        const [mh, mm] = cleanTimeString(dayEntry.times.Maghrib).split(':').map(Number);
        if (Number.isFinite(mh) && Number.isFinite(mm)) {
          const d = new Date(dayEntry.date);
          d.setHours(mh, mm, 0, 0);
          d.setMinutes(d.getMinutes() - 50);
          if (d.getTime() > nowMs) {
            const nid = buildSpecialAlarmNotificationId(dayOffset, 2);
            scheduledIds.push(nid);
            notifications.push({
              id: nid,
              title: 'İkindi Vakti Hatırlatması',
              body: 'Akşam ezanına 50 dakika kaldı, kerahat vakti yaklaşıyor.',
              channelId,
              schedule: { at: d, allowWhileIdle: true },
              extra: { type: 'prayer_special', kind: 'kerahat', dayOffset },
            });
          }
        }
      }

      // Special alarms: Cuma Salâ & Kehf (Fridays at 10:30)
      if (profilesCfg.cumaKehfAlarm && dayEntry.date.getDay() === 5) {
        const d = new Date(dayEntry.date);
        d.setHours(10, 30, 0, 0);
        if (d.getTime() > nowMs) {
          const nid = buildSpecialAlarmNotificationId(dayOffset, 3);
          scheduledIds.push(nid);
          notifications.push({
            id: nid,
            title: 'Cuma Bereketi',
            body: 'Cumanız mübarek olsun. Kehf Suresi okumayı ve salavat getirmeyi unutmayın.',
            channelId,
            schedule: { at: d, allowWhileIdle: true },
            extra: { type: 'prayer_special', kind: 'cuma', dayOffset },
          });
        }
      }

      // Special alarms: Ramazan Sahur & İftar hatırlatıcıları
      if (profilesCfg.ramadanAlert && isRamadanDate(dayEntry.date)) {
        if (dayEntry.times.Imsak) {
          const [ih, im] = cleanTimeString(dayEntry.times.Imsak).split(':').map(Number);
          const sahur = new Date(dayEntry.date);
          sahur.setHours(ih, im, 0, 0);
          sahur.setMinutes(sahur.getMinutes() - 35);
          if (sahur.getTime() > nowMs) {
            const nid = buildSpecialAlarmNotificationId(dayOffset, 4);
            scheduledIds.push(nid);
            notifications.push({
              id: nid,
              title: 'Ramazan Sahur Hatırlatması',
              body: 'İmsak vaktine 35 dakika kaldı. Niyet etmeyi unutmayın.',
              channelId,
              schedule: { at: sahur, allowWhileIdle: true },
              extra: { type: 'prayer_special', kind: 'sahur', dayOffset },
            });
          }
        }
        if (dayEntry.times.Maghrib) {
          const [ah, am] = cleanTimeString(dayEntry.times.Maghrib).split(':').map(Number);
          const iftar = new Date(dayEntry.date);
          iftar.setHours(ah, am, 0, 0);
          iftar.setMinutes(iftar.getMinutes() - 10);
          if (iftar.getTime() > nowMs) {
            const nid = buildSpecialAlarmNotificationId(dayOffset, 5);
            scheduledIds.push(nid);
            notifications.push({
              id: nid,
              title: 'İftara 10 Dakika',
              body: 'İftar vakti yaklaştı. Allah orucunuzu kabul etsin.',
              channelId,
              schedule: { at: iftar, allowWhileIdle: true },
              extra: { type: 'prayer_special', kind: 'iftar', dayOffset },
            });
          }
        }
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

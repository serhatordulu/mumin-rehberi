import { NotificationService } from './notificationService';

export interface CustomDuaReminder {
  enabled: boolean;
  days: number[]; // 0=Pazar, 1=Pazartesi, 2=Salı, 3=Çarşamba, 4=Perşembe, 5=Cuma, 6=Cumartesi
  time: string; // HH:mm
}

export interface CustomDuaItem {
  id: string;
  title: string;
  text: string;
  note?: string;
  createdAt: number;
  reminder: CustomDuaReminder;
}

const CUSTOM_DUAS_KEY = 'custom_duas_v1';
const SCHEDULED_DUA_IDS_KEY = 'custom_dua_notification_ids_v1';

export const TURKISH_WEEKDAYS: { jsDay: number; short: string; label: string }[] = [
  { jsDay: 1, short: 'Pzt', label: 'Pazartesi' },
  { jsDay: 2, short: 'Sal', label: 'Salı' },
  { jsDay: 3, short: 'Çar', label: 'Çarşamba' },
  { jsDay: 4, short: 'Per', label: 'Perşembe' },
  { jsDay: 5, short: 'Cum', label: 'Cuma' },
  { jsDay: 6, short: 'Cmt', label: 'Cumartesi' },
  { jsDay: 0, short: 'Paz', label: 'Pazar' },
];

export const formatReminderDaysLabel = (days: number[]): string => {
  if (!days || days.length === 0) return 'Gün seçilmedi';
  if (days.length === 7) return 'Her gün';
  const ordered = TURKISH_WEEKDAYS.filter((d) => days.includes(d.jsDay));
  if (ordered.length === 1) return ordered[0].label;
  return ordered.map((d) => d.short).join(', ');
};

const getNotificationIdForDuaDay = (duaId: string, jsDay: number): number => {
  let hash = 2166136261;
  for (let i = 0; i < duaId.length; i++) {
    hash ^= duaId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bucket = (Math.abs(hash) % 800000) + 10000;
  return bucket * 10 + (jsDay % 7);
};

export const loadCustomDuas = (): CustomDuaItem[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_DUAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomDuaItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string' && typeof item.text === 'string')
    );
  } catch {
    return [];
  }
};

export const saveCustomDuas = (duas: CustomDuaItem[]): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_DUAS_KEY, JSON.stringify(duas));
  } catch {
    // Storage quota unavailable
  }
};

const loadTrackedNotificationIds = (): number[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SCHEDULED_DUA_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : [];
  } catch {
    return [];
  }
};

const saveTrackedNotificationIds = (ids: number[]): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SCHEDULED_DUA_IDS_KEY, JSON.stringify(ids));
  } catch {
    // Storage quota unavailable
  }
};

export const syncCustomDuaReminders = async (
  duas: CustomDuaItem[],
  requestPermissionIfNeeded: boolean = false
): Promise<{ scheduledCount: number; permissionGranted: boolean }> => {
  const previousIds = loadTrackedNotificationIds();
  const pendingNativeIds = await NotificationService.getPendingByExtraType('dua_reminder');
  const allToCancel = Array.from(new Set([...previousIds, ...pendingNativeIds]));

  const activeDuas = duas.filter(
    (d) => d.reminder?.enabled && Array.isArray(d.reminder.days) && d.reminder.days.length > 0
  );

  if (activeDuas.length === 0) {
    if (allToCancel.length > 0) {
      await NotificationService.cancelMany(allToCancel);
    }
    saveTrackedNotificationIds([]);
    return { scheduledCount: 0, permissionGranted: true };
  }

  const hasPermission = requestPermissionIfNeeded
    ? await NotificationService.requestPermissions()
    : await NotificationService.hasPermission();

  if (allToCancel.length > 0) {
    await NotificationService.cancelMany(allToCancel);
  }

  if (!hasPermission) {
    saveTrackedNotificationIds([]);
    return { scheduledCount: 0, permissionGranted: false };
  }

  const nextTrackedIds: number[] = [];

  for (const dua of activeDuas) {
    const [rawH, rawM] = (dua.reminder.time || '12:00').split(':').map(Number);
    const hour = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 12;
    const minute = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;

    const uniqueDays = Array.from(new Set(dua.reminder.days.filter((d) => d >= 0 && d <= 6)));
    for (const jsDay of uniqueDays) {
      const notifId = getNotificationIdForDuaDay(dua.id, jsDay);
      const ok = await NotificationService.scheduleWeekly(
        notifId,
        `Dua Hatırlatıcı: ${dua.title}`,
        dua.text,
        jsDay,
        hour,
        minute,
        { type: 'dua_reminder', duaId: dua.id, jsDay }
      );
      if (ok) {
        nextTrackedIds.push(notifId);
      }
    }
  }

  saveTrackedNotificationIds(nextTrackedIds);
  return { scheduledCount: nextTrackedIds.length, permissionGranted: true };
};

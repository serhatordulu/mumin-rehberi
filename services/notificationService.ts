import { LocalNotifications, LocalNotificationSchema, Weekday } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

export const DAILY_ENGAGEMENT_PREF_KEY = 'daily_engagement_notifications_enabled';
export const NOTIFICATION_VOLUME_PREF_KEY = 'notification_volume_level_v1';
export const NOTIFICATION_SMALL_ICON = 'ic_stat_mumin';
export const NOTIFICATION_ICON_COLOR = '#10b981';

export type ExactAlarmStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type NotificationVolumeLevel = 'high' | 'medium' | 'low';

export const NOTIFICATION_VOLUME_OPTIONS: {
  id: NotificationVolumeLevel;
  label: string;
  desc: string;
  channelId: string;
}[] = [
  {
    id: 'high',
    label: 'Yüksek',
    desc: 'Cihaz bildirim sesi · Yüksek öncelik ve titreşim',
    channelId: 'mumin_notif_high',
  },
  {
    id: 'medium',
    label: 'Orta',
    desc: 'Cihaz bildirim sesi · Dengeli standart uyarı',
    channelId: 'mumin_notif_medium',
  },
  {
    id: 'low',
    label: 'Kısık',
    desc: 'Cihaz bildirim sesi · Sakin ve nazik uyarı',
    channelId: 'mumin_notif_low',
  },
];

const LEGACY_CHANNEL_IDS = [
  'prayer_ezan_tam',
  'prayer_tekbir_kisa',
  'prayer_uyari_zili',
  'prayer_vibrate',
  'prayer_silent',
  'prayer_special',
];

export const normalizeNotificationVolumeLevel = (raw: unknown): NotificationVolumeLevel => {
  if (raw === 'high' || raw === 'medium' || raw === 'low') return raw;
  return 'high';
};

export const getNotificationVolumeLevel = (): NotificationVolumeLevel => {
  if (typeof window === 'undefined') return 'high';
  try {
    return normalizeNotificationVolumeLevel(localStorage.getItem(NOTIFICATION_VOLUME_PREF_KEY));
  } catch {
    return 'high';
  }
};

export const setNotificationVolumeLevelPref = (level: NotificationVolumeLevel): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTIFICATION_VOLUME_PREF_KEY, level);
    window.dispatchEvent(new CustomEvent('notification-volume-changed', { detail: level }));
  } catch {
    // Storage unavailable
  }
};

export const getChannelIdForNotificationVolume = (
  level: NotificationVolumeLevel = getNotificationVolumeLevel()
): string => {
  return NOTIFICATION_VOLUME_OPTIONS.find((o) => o.id === level)?.channelId || 'mumin_notif_high';
};

export const previewNotificationVolume = (level: NotificationVolumeLevel): void => {
  if (typeof window === 'undefined') return;
  if (level === 'high' && navigator.vibrate) {
    navigator.vibrate([80, 60, 80]);
  } else if (level === 'medium' && navigator.vibrate) {
    navigator.vibrate(60);
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const peakGain = level === 'high' ? 0.28 : level === 'medium' ? 0.13 : 0.045;
    const notes = [
      { t: 0.0, f: 523.25, d: 0.28 },
      { t: 0.16, f: 659.25, d: 0.34 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + n.t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.05);
    }
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Web Audio unavailable
  }
};

let channelsInitialized = false;

export const NotificationService = {
  isDailyEngagementEnabled(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(DAILY_ENGAGEMENT_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  },

  setDailyEngagementPreference(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(DAILY_ENGAGEMENT_PREF_KEY, enabled ? 'true' : 'false');
    } catch {
      // Storage unavailable
    }
  },

  async ensureNotificationChannels(): Promise<void> {
    if (channelsInitialized || !Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return;
    }
    try {
      // Remove legacy custom-sound channels if present from older versions
      for (const oldId of LEGACY_CHANNEL_IDS) {
        try {
          await LocalNotifications.deleteChannel({ id: oldId });
        } catch {
          // Ignore if channel does not exist
        }
      }

      // Channels omit `sound` so Android uses the user's own system default notification sound
      await LocalNotifications.createChannel({
        id: 'mumin_notif_high',
        name: 'Bildirimler · Yüksek',
        description: 'Cihazın varsayılan bildirim sesiyle yüksek öncelikli uyarılar',
        importance: 5,
        vibration: true,
        visibility: 1,
      });
      await LocalNotifications.createChannel({
        id: 'mumin_notif_medium',
        name: 'Bildirimler · Orta',
        description: 'Cihazın varsayılan bildirim sesiyle standart uyarılar',
        importance: 4,
        vibration: true,
        visibility: 1,
      });
      await LocalNotifications.createChannel({
        id: 'mumin_notif_low',
        name: 'Bildirimler · Kısık',
        description: 'Cihazın varsayılan bildirim sesiyle sakin ve nazik uyarılar',
        importance: 3,
        vibration: false,
        visibility: 1,
      });
      channelsInitialized = true;
    } catch {
      // Older Android or plugin limitation
    }
  },

  async requestPermissions(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    try {
      await this.ensureNotificationChannels();
      const result = await LocalNotifications.requestPermissions();
      return result.display === 'granted';
    } catch {
      return false;
    }
  },

  async hasPermission(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    try {
      const result = await LocalNotifications.checkPermissions();
      return result.display === 'granted';
    } catch {
      return false;
    }
  },

  async checkExactAlarmSetting(): Promise<ExactAlarmStatus> {
    if (!Capacitor.isNativePlatform()) return 'unsupported';
    if (Capacitor.getPlatform() !== 'android') return 'granted';
    try {
      const res = await LocalNotifications.checkExactNotificationSetting();
      const state = res?.exact_alarm;
      if (state === 'granted' || state === 'denied' || state === 'prompt') {
        return state;
      }
      return 'granted';
    } catch {
      return 'granted';
    }
  },

  async openExactAlarmSettings(): Promise<ExactAlarmStatus> {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return 'unsupported';
    }
    try {
      const res = await LocalNotifications.changeExactNotificationSetting();
      const state = res?.exact_alarm;
      if (state === 'granted' || state === 'denied' || state === 'prompt') {
        return state;
      }
      return 'denied';
    } catch {
      return 'denied';
    }
  },

  async schedule(
    id: number,
    title: string,
    body: string,
    scheduleDate: Date,
    extra?: Record<string, unknown>
  ): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    if (scheduleDate.getTime() <= Date.now()) {
      return false;
    }

    try {
      await this.ensureNotificationChannels();
      const channelId = getChannelIdForNotificationVolume();
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            id,
            channelId,
            smallIcon: NOTIFICATION_SMALL_ICON,
            iconColor: NOTIFICATION_ICON_COLOR,
            schedule: { at: scheduleDate, allowWhileIdle: true },
            actionTypeId: '',
            extra: extra ?? null,
          },
        ],
      });
      return true;
    } catch (e) {
      console.error('Native bildirim hatası:', e);
      return false;
    }
  },

  async scheduleBatch(notifications: LocalNotificationSchema[]): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    if (notifications.length === 0) return true;
    try {
      await this.ensureNotificationChannels();
      const defaultChannelId = getChannelIdForNotificationVolume();
      const decorated = notifications.map((n) => ({
        ...n,
        channelId: n.channelId ?? defaultChannelId,
        smallIcon: n.smallIcon ?? NOTIFICATION_SMALL_ICON,
        iconColor: n.iconColor ?? NOTIFICATION_ICON_COLOR,
      }));
      await LocalNotifications.schedule({ notifications: decorated });
      return true;
    } catch (e) {
      console.error('Toplu native bildirim hatası:', e);
      return false;
    }
  },

  async scheduleWeekly(
    id: number,
    title: string,
    body: string,
    jsDay: number,
    hour: number,
    minute: number,
    extra?: Record<string, unknown>
  ): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }

    const safeJsDay = ((jsDay % 7) + 7) % 7;
    try {
      await this.ensureNotificationChannels();
      const channelId = getChannelIdForNotificationVolume();
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            largeBody: body,
            summaryText: 'Dua Hatırlatıcı',
            id,
            channelId,
            smallIcon: NOTIFICATION_SMALL_ICON,
            iconColor: NOTIFICATION_ICON_COLOR,
            schedule: {
              on: {
                weekday: (safeJsDay + 1) as Weekday,
                hour,
                minute,
              },
              repeats: true,
              allowWhileIdle: true,
            },
            actionTypeId: '',
            extra: extra ?? null,
          },
        ],
      });
      return true;
    } catch (e) {
      console.error('Haftalık native bildirim hatası:', e);
      return false;
    }
  },

  async cancel(id: number) {
    if (Capacitor.isNativePlatform()) {
      try {
        await LocalNotifications.cancel({ notifications: [{ id }] });
      } catch {
        // Ignore if not pending
      }
    }
  },

  async cancelMany(ids: number[]) {
    if (Capacitor.isNativePlatform() && ids.length > 0) {
      try {
        await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) });
      } catch {
        // Ignore cancellation errors
      }
    }
  },

  async cancelEngagementNotifications(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const pending = await LocalNotifications.getPending();
      const idsToCancel = pending.notifications
        .filter((n) => (n.id >= 900 && n.id <= 940) || n.extra?.type === 'engagement')
        .map((n) => ({ id: n.id }));

      if (idsToCancel.length > 0) {
        await LocalNotifications.cancel({ notifications: idsToCancel });
      }
    } catch {
      // Ignore cancellation errors
    }
  },

  async getPendingByExtraType(extraType: string): Promise<number[]> {
    if (!Capacitor.isNativePlatform()) return [];
    try {
      const pending = await LocalNotifications.getPending();
      return pending.notifications
        .filter((n) => n.extra && n.extra.type === extraType)
        .map((n) => n.id);
    } catch {
      return [];
    }
  },

  async scheduleDailyEngagementNotifications(requestPermissionIfNeeded = false): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return false;

    try {
      const isEnabled = this.isDailyEngagementEnabled();
      if (!isEnabled) {
        await this.cancelEngagementNotifications();
        return false;
      }

      const isGranted = requestPermissionIfNeeded
        ? await this.requestPermissions()
        : await this.hasPermission();
      if (!isGranted) return false;

      await this.ensureNotificationChannels();
      await this.cancelEngagementNotifications();

      const engagementMessages = [
        { title: 'Günün Ayeti', body: 'Bugünün ayetini okuyup tefekkür ettiniz mi? Uygulamaya göz atın.' },
        { title: 'Tesbihat Vakti', body: 'Kısa bir ara verip tesbihatınızı yapmaya ne dersiniz?' },
        { title: 'Huzur Kapısı', body: 'Günün dualarını ve zikirlerini okuyarak huzur bulabilirsiniz.' },
        { title: 'Bir Hadis', body: "Sevgili Peygamberimiz (s.a.v.)'in bugünkü tavsiyesini merak ediyor musunuz?" },
        { title: 'Hayırlı Günler', body: 'Güne zikirle başlamak bereketi artırır. Zikirmatiğe bekleriz.' },
        { title: 'Hatırlatma', body: 'Rabbimizi zikretmek kalplere şifadır. Birkaç dakikanızı ayırın.' },
      ];

      const channelId = getChannelIdForNotificationVolume();
      const times = [10, 15, 20];
      const notificationsToSchedule: LocalNotificationSchema[] = [];

      // Schedule 7 days of distinct rotating messages (IDs 900..920)
      const nowMs = Date.now();
      const baseDaySeed = Math.floor(nowMs / (24 * 60 * 60 * 1000));
      let slotCounter = 0;

      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        for (let i = 0; i < times.length; i++) {
          const scheduleDate = new Date();
          scheduleDate.setDate(scheduleDate.getDate() + dayOffset);
          scheduleDate.setHours(times[i], 0, 0, 0);

          if (scheduleDate.getTime() <= nowMs) {
            continue;
          }

          const msgIdx = (baseDaySeed + dayOffset * 3 + i * 2) % engagementMessages.length;
          const msg = engagementMessages[msgIdx];

          notificationsToSchedule.push({
            title: msg.title,
            body: msg.body,
            id: 900 + slotCounter,
            channelId,
            smallIcon: NOTIFICATION_SMALL_ICON,
            iconColor: NOTIFICATION_ICON_COLOR,
            schedule: { at: scheduleDate, allowWhileIdle: true },
            extra: { type: 'engagement', dayOffset, slot: i },
          });
          slotCounter++;
        }
      }

      if (notificationsToSchedule.length > 0) {
        await LocalNotifications.schedule({ notifications: notificationsToSchedule });
      }
      return true;
    } catch {
      return false;
    }
  },

  async reschedulePendingHolidayNotifications(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await this.ensureNotificationChannels();
      const pending = await LocalNotifications.getPending();
      const holidayItems = pending.notifications.filter(
        (n) => n.extra?.type === 'holiday' || (n.id >= 10000000 && n.id < 20000000)
      );
      if (holidayItems.length === 0) return;

      const channelId = getChannelIdForNotificationVolume();
      const nowMs = Date.now();
      const toReschedule: LocalNotificationSchema[] = [];

      for (const item of holidayItems) {
        const atRaw = item.schedule?.at ? new Date(item.schedule.at) : null;
        if (!atRaw || Number.isNaN(atRaw.getTime()) || atRaw.getTime() <= nowMs) {
          continue;
        }
        toReschedule.push({
          id: item.id,
          title: item.title || 'Özel Gün Hatırlatması',
          body: item.body || '',
          channelId,
          smallIcon: NOTIFICATION_SMALL_ICON,
          iconColor: NOTIFICATION_ICON_COLOR,
          schedule: { at: atRaw, allowWhileIdle: true },
          actionTypeId: '',
          extra: item.extra ?? { type: 'holiday' },
        });
      }

      if (toReschedule.length > 0) {
        await LocalNotifications.cancel({
          notifications: toReschedule.map((n) => ({ id: n.id })),
        });
        await LocalNotifications.schedule({ notifications: toReschedule });
      }
    } catch {
      // Ignore pending query/reschedule errors
    }
  },
};

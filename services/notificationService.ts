import { LocalNotifications, LocalNotificationSchema, Weekday } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

export const DAILY_ENGAGEMENT_PREF_KEY = 'daily_engagement_notifications_enabled';

export type ExactAlarmStatus = 'granted' | 'denied' | 'prompt' | 'unsupported';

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

  // İzin İsteme (yalnızca yerel mobil platformda gerçek izin ister)
  async requestPermissions(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      return false;
    }
    try {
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

  // Android tam zamanlı alarm (Exact Alarm) izin durumu kontrolü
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

  // Android tam zamanlı alarm ayarları ekranına yönlendir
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

  // Bildirim Planlama (Tek seferlik tarih — web'de sahte başarı dönmez)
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
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            id,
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
      await LocalNotifications.schedule({ notifications });
      return true;
    } catch (e) {
      console.error('Toplu native bildirim hatası:', e);
      return false;
    }
  },

  // Haftalık Belirli Gün ve Saatte Tekrarlayan Bildirim (Android)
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
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            largeBody: body,
            summaryText: 'Dua Hatırlatıcı',
            id,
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

  // Planlanmış Bildirimi İptal Etme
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
        .filter((n) => (n.id >= 900 && n.id <= 910) || n.extra?.type === 'engagement')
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

  // Günlük Etkileşim Bildirimlerini Planla (varsayılan KAPALI, otomatik izin istemez)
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

      // Önce eski hatırlatıcıları temizle (ID aralığı: 900-910)
      await this.cancelEngagementNotifications();

      const engagementMessages = [
        { title: 'Günün Ayeti', body: 'Bugünün ayetini okuyup tefekkür ettiniz mi? Uygulamaya göz atın.' },
        { title: 'Tesbihat Vakti', body: 'Kısa bir ara verip tesbihatınızı yapmaya ne dersiniz?' },
        { title: 'Huzur Kapısı', body: 'Günün dualarını ve zikirlerini okuyarak huzur bulabilirsiniz.' },
        { title: 'Bir Hadis', body: "Sevgili Peygamberimiz (s.a.v.)'in bugünkü tavsiyesini merak ediyor musunuz?" },
        { title: 'Hayırlı Günler', body: 'Güne zikirle başlamak bereketi artırır. Zikirmatiğe bekleriz.' },
        { title: 'Hatırlatma', body: 'Rabbimizi zikretmek kalplere şifadır. Birkaç dakikanızı ayırın.' },
      ];

      const times = [10, 15, 20];

      for (let i = 0; i < times.length; i++) {
        const msg = engagementMessages[Math.floor(Math.random() * engagementMessages.length)];
        const scheduleDate = new Date();
        scheduleDate.setHours(times[i], 0, 0, 0);

        if (scheduleDate.getTime() <= Date.now()) {
          scheduleDate.setDate(scheduleDate.getDate() + 1);
        }

        await LocalNotifications.schedule({
          notifications: [
            {
              title: msg.title,
              body: msg.body,
              id: 900 + i,
              schedule: { at: scheduleDate, repeats: true, every: 'day' },
              extra: { type: 'engagement' },
            },
          ],
        });
      }
      return true;
    } catch {
      return false;
    }
  },
};

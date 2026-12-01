import { LocalNotifications, Weekday } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

export const NotificationService = {
  // İzin İsteme
  async requestPermissions(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const result = await LocalNotifications.requestPermissions();
      return result.display === 'granted';
    }
    return true;
  },

  async hasPermission(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
      const result = await LocalNotifications.checkPermissions();
      return result.display === 'granted';
    }
    return true;
  },

  // Bildirim Planlama (Tek seferlik tarih)
  async schedule(id: number, title: string, body: string, scheduleDate: Date) {
    if (!Capacitor.isNativePlatform()) {
      return scheduleDate.getTime() > Date.now();
    }

    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            title,
            body,
            id,
            schedule: { at: scheduleDate, allowWhileIdle: true },
            actionTypeId: "",
            extra: null
          }
        ]
      });
      return true;
    } catch (e) {
      console.error("Native bildirim hatası:", e);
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
      return true;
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
            actionTypeId: "",
            extra: extra ?? null,
          }
        ]
      });
      return true;
    } catch (e) {
      console.error("Haftalık native bildirim hatası:", e);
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
        await LocalNotifications.cancel({ notifications: ids.map(id => ({ id })) });
      } catch {
        // Ignore cancellation errors
      }
    }
  },

  async getPendingByExtraType(extraType: string): Promise<number[]> {
    if (!Capacitor.isNativePlatform()) return [];
    try {
      const pending = await LocalNotifications.getPending();
      return pending.notifications
        .filter(n => n.extra && n.extra.type === extraType)
        .map(n => n.id);
    } catch {
      return [];
    }
  },

  // Günlük Etkileşim Bildirimlerini Planla
  async scheduleDailyEngagementNotifications() {
    if (!Capacitor.isNativePlatform()) return;

    const isGranted = await this.requestPermissions();
    if (!isGranted) return;

    // Önce eski hatırlatıcıları temizle (ID aralığı: 900-910)
    const pending = await LocalNotifications.getPending();
    const idsToCancel = pending.notifications
      .filter(n => n.id >= 900 && n.id <= 910)
      .map(n => ({ id: n.id }));

    if (idsToCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: idsToCancel });
    }

    const engagementMessages = [
      { title: "Günün Ayeti", body: "Bugünün ayetini okuyup tefekkür ettiniz mi? Uygulamaya göz atın." },
      { title: "Vakit Daralıyor", body: "Bir sonraki namaz vaktine az kaldı, hazırlıklarınızı tamamladınız mı?" },
      { title: "Tesbihat Vakti", body: "Kısa bir ara verip tesbihatınızı yapmaya ne dersiniz?" },
      { title: "Huzur Kapısı", body: "Günün dualarını ve zikirlerini okuyarak huzur bulabilirsiniz." },
      { title: "Bir Hadis", body: "Sevgili Peygamberimiz (s.a.v.)'in bugünkü tavsiyesini merak ediyor musunuz?" },
      { title: "Hayırlı Günler", body: "Güne zikirle başlamak bereketi artırır. Zikirmatiğe bekleriz." },
      { title: "Hatırlatma", body: "Rabbimizi zikretmek kalplere şifadır. Birkaç dakikanızı ayırın." }
    ];

    // Günde 3 farklı saatte rastgele bildirim planla
    const times = [10, 15, 20];

    for (let i = 0; i < times.length; i++) {
      const msg = engagementMessages[Math.floor(Math.random() * engagementMessages.length)];
      const scheduleDate = new Date();
      scheduleDate.setHours(times[i], 0, 0, 0);

      if (scheduleDate.getTime() < new Date().getTime()) {
        scheduleDate.setDate(scheduleDate.getDate() + 1);
      }

      await LocalNotifications.schedule({
        notifications: [
          {
            title: msg.title,
            body: msg.body,
            id: 900 + i,
            schedule: { at: scheduleDate, repeats: true, every: 'day' },
            extra: { type: 'engagement' }
          }
        ]
      });
    }
  }
};

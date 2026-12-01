import { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { PrayerTimeData } from '../types';
import { NotificationService } from '../services/notificationService';
import { cleanTimeString } from '../services/prayerService';

const PRAYER_ID_MAP: Record<string, number> = {
  'İmsak': 1,
  'Güneş': 2,
  'Öğle': 3,
  'İkindi': 4,
  'Akşam': 5,
  'Yatsı': 6,
};

const PRAYER_KEY_MAP: Record<string, keyof PrayerTimeData> = {
  'İmsak': 'Imsak',
  'Güneş': 'Sunrise',
  'Öğle': 'Dhuhr',
  'İkindi': 'Asr',
  'Akşam': 'Maghrib',
  'Yatsı': 'Isha',
};

const getDateFromTimeWithOffset = (timeStr: string, offsetMinutes: number): Date | null => {
  const cleaned = cleanTimeString(timeStr);
  const [h, m] = cleaned.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  const date = new Date();
  date.setHours(h, m, 0, 0);
  date.setMinutes(date.getMinutes() + offsetMinutes);
  return date;
};

const buildBodyText = (prayerName: string, offset: number) => {
  if (offset < 0) return `${prayerName} vaktine ${Math.abs(offset)} dakika kaldı.`;
  if (offset > 0) return `${prayerName} vakti ${offset} dakika önce girdi.`;
  return `${prayerName} vakti girdi.`;
};

export const usePrayerAlarms = (times?: PrayerTimeData | null) => {
  const [alarms, setAlarms] = useState<Record<string, boolean>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('prayer_alarms');
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }
    return {};
  });

  const [alarmOffsets, setAlarmOffsets] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('prayer_alarm_offsets');
        return saved ? JSON.parse(saved) : {};
      } catch {
        return {};
      }
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem('prayer_alarms', JSON.stringify(alarms));
    } catch {
      // Storage unavailable
    }
  }, [alarms]);

  useEffect(() => {
    try {
      localStorage.setItem('prayer_alarm_offsets', JSON.stringify(alarmOffsets));
    } catch {
      // Storage unavailable
    }
  }, [alarmOffsets]);

  const scheduleAlarmSilent = useCallback(async (prayerName: string, prayerTime: string, offset: number) => {
    const notificationId = PRAYER_ID_MAP[prayerName] || 99;
    await NotificationService.cancel(notificationId);

    const scheduleDate = getDateFromTimeWithOffset(prayerTime, offset);
    if (!scheduleDate) return false;
    if (scheduleDate < new Date()) {
      scheduleDate.setDate(scheduleDate.getDate() + 1);
    }

    return NotificationService.schedule(
      notificationId,
      'Vakit Hatırlatıcı',
      buildBodyText(prayerName, offset),
      scheduleDate
    );
  }, []);

  // Konum değiştiğinde veya gün yenilendiğinde kurulu alarmları yeni vakitlere göre otomatik yeniden planla
  useEffect(() => {
    if (!times) return;

    const canRescheduleSilently =
      Capacitor.isNativePlatform() ||
      (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted');

    if (!canRescheduleSilently) return;

    Object.entries(alarms).forEach(([prayerName, isEnabled]) => {
      if (!isEnabled) return;
      const key = PRAYER_KEY_MAP[prayerName];
      const timeVal = key ? times[key] : undefined;
      if (!timeVal) return;
      const offset = alarmOffsets[prayerName] ?? 0;
      scheduleAlarmSilent(prayerName, timeVal, offset);
    });
  }, [times, alarms, alarmOffsets, scheduleAlarmSilent]);

  const toggleAlarm = async (prayerName: string, prayerTime: string, offset: number) => {
    const hasPermission = await NotificationService.requestPermissions();

    if (!hasPermission) {
      return { success: false, error: 'Bildirim izni gerekli.' };
    }

    const success = await scheduleAlarmSilent(prayerName, prayerTime, offset);

    if (success) {
      setAlarms((prev) => ({ ...prev, [prayerName]: true }));
      setAlarmOffsets((prev) => ({ ...prev, [prayerName]: offset }));
      return { success: true };
    } else {
      return { success: false, error: 'Bildirim zamanlanamadı.' };
    }
  };

  const removeAlarm = async (prayerName: string) => {
    const notificationId = PRAYER_ID_MAP[prayerName] || 99;
    await NotificationService.cancel(notificationId);
    setAlarms((prev) => ({ ...prev, [prayerName]: false }));
  };

  return {
    alarms,
    alarmOffsets,
    toggleAlarm,
    removeAlarm,
  };
};

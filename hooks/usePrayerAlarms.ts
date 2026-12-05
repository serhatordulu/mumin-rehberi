import { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { PrayerTimeData } from '../types';
import { NotificationService, ExactAlarmStatus } from '../services/notificationService';
import { resyncSevenDayPrayerAlarms } from '../services/prayerAlarmService';
import { useApp } from '../contexts/AppContext';

export const usePrayerAlarms = (times?: PrayerTimeData | null) => {
  const { location } = useApp();
  const isNative = Capacitor.isNativePlatform();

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

  const [exactAlarmStatus, setExactAlarmStatus] = useState<ExactAlarmStatus>(
    isNative ? 'granted' : 'unsupported'
  );

  const refreshExactAlarmStatus = useCallback(async () => {
    const status = await NotificationService.checkExactAlarmSetting();
    setExactAlarmStatus(status);
    return status;
  }, []);

  useEffect(() => {
    refreshExactAlarmStatus();
  }, [refreshExactAlarmStatus]);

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

  // Konum, vakitler veya alarm ayarları değiştiğinde ileri 7 günü gerçek vakitlere göre sessizce yeniden kur
  useEffect(() => {
    if (!times || !isNative) return;

    resyncSevenDayPrayerAlarms({
      coords: location.coords,
      diyanetDistrictId: location.diyanetDistrictId,
      alarmsOverride: alarms,
      offsetsOverride: alarmOffsets,
      fallbackTodayTimes: times,
    })
      .then((res) => {
        if (res.exactAlarmStatus) {
          setExactAlarmStatus(res.exactAlarmStatus);
        }
      })
      .catch(() => {});
  }, [times, alarms, alarmOffsets, location.coords?.latitude, location.coords?.longitude, location.diyanetDistrictId, isNative]);

  const toggleAlarm = async (
    prayerName: string,
    _prayerTime: string,
    offset: number
  ): Promise<{ success: boolean; error?: string; exactAlarmDisabled?: boolean }> => {
    if (!Capacitor.isNativePlatform()) {
      return {
        success: false,
        error: 'Vakit alarmları yalnızca mobil uygulamada çalışır.',
      };
    }

    const hasPermission = await NotificationService.requestPermissions();
    if (!hasPermission) {
      return { success: false, error: 'Bildirim izni gerekli.' };
    }

    const exactStatus = await NotificationService.checkExactAlarmSetting();
    setExactAlarmStatus(exactStatus);

    const nextAlarms = { ...alarms, [prayerName]: true };
    const nextOffsets = { ...alarmOffsets, [prayerName]: offset };

    const res = await resyncSevenDayPrayerAlarms({
      coords: location.coords,
      diyanetDistrictId: location.diyanetDistrictId,
      alarmsOverride: nextAlarms,
      offsetsOverride: nextOffsets,
      fallbackTodayTimes: times,
    });

    if (res.scheduledCount > 0) {
      setAlarms(nextAlarms);
      setAlarmOffsets(nextOffsets);
      return {
        success: true,
        exactAlarmDisabled: exactStatus !== 'granted',
      };
    }

    return { success: false, error: 'Önümüzdeki 7 gün için bildirim zamanlanamadı.' };
  };

  const removeAlarm = async (prayerName: string) => {
    const nextAlarms = { ...alarms, [prayerName]: false };
    setAlarms(nextAlarms);

    if (Capacitor.isNativePlatform()) {
      await resyncSevenDayPrayerAlarms({
        coords: location.coords,
        diyanetDistrictId: location.diyanetDistrictId,
        alarmsOverride: nextAlarms,
        offsetsOverride: alarmOffsets,
        fallbackTodayTimes: times,
      });
    }
  };

  const openExactAlarmSettings = async () => {
    const updated = await NotificationService.openExactAlarmSettings();
    setExactAlarmStatus(updated);
    return updated;
  };

  return {
    alarms,
    alarmOffsets,
    toggleAlarm,
    removeAlarm,
    isNativeAlarmsSupported: isNative,
    exactAlarmStatus,
    openExactAlarmSettings,
    refreshExactAlarmStatus,
  };
};

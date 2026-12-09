import { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { PrayerTimeData } from '../types';
import {
  NotificationService,
  ExactAlarmStatus,
  NotificationVolumeLevel,
  getNotificationVolumeLevel,
  setNotificationVolumeLevelPref,
} from '../services/notificationService';
import {
  resyncSevenDayPrayerAlarms,
  PrayerAlarmProfilesConfig,
  loadPrayerProfilesConfig,
  savePrayerProfilesConfig,
} from '../services/prayerAlarmService';
import { loadCustomDuas, syncCustomDuaReminders } from '../services/duaReminderService';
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

  const [profilesConfig, setProfilesConfig] = useState<PrayerAlarmProfilesConfig>(loadPrayerProfilesConfig);
  const [notificationVolume, setNotificationVolumeState] = useState<NotificationVolumeLevel>(() =>
    getNotificationVolumeLevel()
  );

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
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshExactAlarmStatus();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshExactAlarmStatus]);

  useEffect(() => {
    const handleVolChanged = (e: Event) => {
      const detail = (e as CustomEvent<NotificationVolumeLevel>).detail;
      if (detail === 'high' || detail === 'medium' || detail === 'low') {
        setNotificationVolumeState(detail);
      } else {
        setNotificationVolumeState(getNotificationVolumeLevel());
      }
    };
    window.addEventListener('notification-volume-changed', handleVolChanged);
    return () => window.removeEventListener('notification-volume-changed', handleVolChanged);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('prayer_alarms', JSON.stringify(alarms));
    } catch {}
  }, [alarms]);

  useEffect(() => {
    try {
      localStorage.setItem('prayer_alarm_offsets', JSON.stringify(alarmOffsets));
    } catch {}
  }, [alarmOffsets]);

  useEffect(() => {
    savePrayerProfilesConfig(profilesConfig);
  }, [profilesConfig]);

  const setNotificationVolume = useCallback(async (level: NotificationVolumeLevel) => {
    setNotificationVolumeLevelPref(level);
    setNotificationVolumeState(level);
    if (Capacitor.isNativePlatform()) {
      resyncSevenDayPrayerAlarms({
        coords: location.coords,
        diyanetDistrictId: location.diyanetDistrictId,
        alarmsOverride: alarms,
        offsetsOverride: alarmOffsets,
        profilesOverride: profilesConfig,
        fallbackTodayTimes: times,
      }).catch(() => {});
      NotificationService.scheduleDailyEngagementNotifications(false).catch(() => {});
      NotificationService.reschedulePendingHolidayNotifications().catch(() => {});
      syncCustomDuaReminders(loadCustomDuas(), false).catch(() => {});
    }
  }, [location.coords, location.diyanetDistrictId, alarms, alarmOffsets, profilesConfig, times]);

  const toggleAlarm = async (
    prayerName: string,
    _prayerTime: string,
    offset: number
  ): Promise<{ success: boolean; error?: string; exactAlarmDisabled?: boolean; permissionDenied?: boolean }> => {
    if (!Capacitor.isNativePlatform()) {
      return {
        success: false,
        error: 'Vakit alarmları yalnızca telefon uygulamasında çalışır.',
      };
    }

    const hasPermission = await NotificationService.requestPermissions();
    if (!hasPermission) {
      return {
        success: false,
        permissionDenied: true,
        error: 'Ezan ve vakit bildirimlerini alabilmek için telefonunuzun uygulama bildirim ayarlarından izin vermeniz gerekir.',
      };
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
      profilesOverride: profilesConfig,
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

  const toggleSpecialAlarm = async (
    key: 'kerahatWarning' | 'teheccudAlarm' | 'cumaKehfAlarm' | 'ramadanAlert'
  ): Promise<{ granted: boolean; permissionDenied?: boolean }> => {
    const nextVal = !profilesConfig[key];
    if (nextVal && Capacitor.isNativePlatform()) {
      const ok = await NotificationService.requestPermissions();
      if (!ok) return { granted: false, permissionDenied: true };
    }
    const nextProfiles = { ...profilesConfig, [key]: nextVal };
    setProfilesConfig(nextProfiles);
    savePrayerProfilesConfig(nextProfiles);
    if (Capacitor.isNativePlatform()) {
      resyncSevenDayPrayerAlarms({
        coords: location.coords,
        diyanetDistrictId: location.diyanetDistrictId,
        alarmsOverride: alarms,
        offsetsOverride: alarmOffsets,
        profilesOverride: nextProfiles,
        fallbackTodayTimes: times,
      }).catch(() => {});
    }
    return { granted: true };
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
        profilesOverride: profilesConfig,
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
    profilesConfig,
    notificationVolume,
    setNotificationVolume,
    toggleAlarm,
    removeAlarm,
    toggleSpecialAlarm,
    isNativeAlarmsSupported: isNative,
    exactAlarmStatus,
    openExactAlarmSettings,
    refreshExactAlarmStatus,
  };
};

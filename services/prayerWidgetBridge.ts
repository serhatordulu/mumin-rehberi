import { Capacitor, registerPlugin } from '@capacitor/core';
import { PrayerTimeData } from '../types';
import { cleanTimeString } from './prayerService';

interface PrayerWidgetPluginInterface {
    syncPrayerData(options: {
        location: string;
        hijri: string;
        dateKey: string;
        imsak: string;
        gunes: string;
        ogle: string;
        ikindi: string;
        aksam: string;
        yatsi: string;
        tomorrowDateKey?: string;
        tomorrow_imsak?: string;
        tomorrow_gunes?: string;
        tomorrow_ogle?: string;
        tomorrow_ikindi?: string;
        tomorrow_aksam?: string;
        tomorrow_yatsi?: string;
        scheduleJson?: string;
    }): Promise<{ synced: boolean }>;
}

const PrayerWidget = registerPlugin<PrayerWidgetPluginInterface>('PrayerWidget');

const formatDateKey = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const syncNativePrayerWidget = async (
    times: PrayerTimeData | null,
    locationName: string,
    hijriDate?: string | null,
    tomorrowTimes?: PrayerTimeData | null,
    multiDaySchedule?: Array<{ date: Date; times: PrayerTimeData }>
): Promise<void> => {
    if (!times || !Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
        return;
    }
    try {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(now.getDate() + 1);

        let scheduleJson: string | undefined;
        if (multiDaySchedule && multiDaySchedule.length > 0) {
            const scheduleMap: Record<string, string[]> = {};
            for (const entry of multiDaySchedule) {
                if (!entry?.date || !entry?.times) continue;
                scheduleMap[formatDateKey(entry.date)] = [
                    cleanTimeString(entry.times.Imsak),
                    cleanTimeString(entry.times.Sunrise),
                    cleanTimeString(entry.times.Dhuhr),
                    cleanTimeString(entry.times.Asr),
                    cleanTimeString(entry.times.Maghrib),
                    cleanTimeString(entry.times.Isha),
                ];
            }
            if (Object.keys(scheduleMap).length > 0) {
                scheduleJson = JSON.stringify(scheduleMap);
            }
        }

        await PrayerWidget.syncPrayerData({
            location: locationName || 'İstanbul',
            hijri: hijriDate || 'Mümin Rehberi',
            dateKey: formatDateKey(now),
            imsak: cleanTimeString(times.Imsak),
            gunes: cleanTimeString(times.Sunrise),
            ogle: cleanTimeString(times.Dhuhr),
            ikindi: cleanTimeString(times.Asr),
            aksam: cleanTimeString(times.Maghrib),
            yatsi: cleanTimeString(times.Isha),
            ...(tomorrowTimes
                ? {
                      tomorrowDateKey: formatDateKey(tomorrow),
                      tomorrow_imsak: cleanTimeString(tomorrowTimes.Imsak),
                      tomorrow_gunes: cleanTimeString(tomorrowTimes.Sunrise),
                      tomorrow_ogle: cleanTimeString(tomorrowTimes.Dhuhr),
                      tomorrow_ikindi: cleanTimeString(tomorrowTimes.Asr),
                      tomorrow_aksam: cleanTimeString(tomorrowTimes.Maghrib),
                      tomorrow_yatsi: cleanTimeString(tomorrowTimes.Isha),
                  }
                : {}),
            ...(scheduleJson ? { scheduleJson } : {}),
        });
    } catch {
        // Ignore if native widget bridge is unavailable
    }
};

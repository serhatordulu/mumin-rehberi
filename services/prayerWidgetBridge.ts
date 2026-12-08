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
    }): Promise<{ synced: boolean }>;
}

const PrayerWidget = registerPlugin<PrayerWidgetPluginInterface>('PrayerWidget');

const formatDateKey = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const syncNativePrayerWidget = async (
    times: PrayerTimeData | null,
    locationName: string,
    hijriDate?: string | null,
    tomorrowTimes?: PrayerTimeData | null
): Promise<void> => {
    if (!times || !Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
        return;
    }
    try {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(now.getDate() + 1);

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
        });
    } catch {
        // Ignore if native widget bridge is unavailable
    }
};

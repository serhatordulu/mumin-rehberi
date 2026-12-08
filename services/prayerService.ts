import { Coordinates, DiyanetDistrict, PrayerTimeData } from '../types';
import { formatTurkishTitleCase, getDistrictsForCity, normalizeTurkishSearch } from '../data/turkey_data';
import { getPrayerCache, setPrayerCache } from './db';

export interface MonthlyPrayerDay {
  dayNum: number;
  monthShort: string;
  hijri: string;
  hijriMonthTr: string;
  timings: PrayerTimeData;
  source: 'diyanet' | 'aladhan';
}

export interface MultiDayPrayerEntry {
  date: Date;
  times: PrayerTimeData;
  source: 'diyanet' | 'aladhan';
}

interface DiyanetApiDistrictRaw {
  IlceAdi: string;
  IlceAdiEn?: string;
  IlceID: string | number;
}

interface DiyanetApiVakitRaw {
  Imsak: string;
  Gunes: string;
  Ogle: string;
  Ikindi: string;
  Aksam: string;
  Yatsi: string;
  MiladiTarihKisa: string; // "29.11.2026"
  HicriTarihUzun?: string; // "19 Cemaziyelahir 1448"
}

const DIYANET_API_BASE = 'https://ezanvakti.emushaf.net';
const ALADHAN_METHOD = 13;
const DISTRICTS_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const CALENDAR_TTL_MS = 45 * 24 * 60 * 60 * 1000;

const memoryCalendarCache = new Map<string, any[]>();
const memoryDistrictsCache = new Map<string, DiyanetDistrict[]>();
const memoryVakitlerCache = new Map<string, DiyanetApiVakitRaw[]>();

const HIJRI_MONTHS_TR: Record<number, string> = {
  1: 'Muharrem',
  2: 'Safer',
  3: 'Rebiülevvel',
  4: 'Rebiülahir',
  5: 'Cemaziyelevvel',
  6: 'Cemaziyelahir',
  7: 'Recep',
  8: 'Şaban',
  9: 'Ramazan',
  10: 'Şevval',
  11: 'Zilkade',
  12: 'Zilhicce',
};

const isWithinTurkeyBounds = (lat: number, lon: number): boolean =>
  lat >= 35.8 && lat <= 42.2 && lon >= 25.6 && lon <= 44.9;

const getAladhanCacheKey = (year: number, month: number, coords: Coordinates) => {
  const lat = coords.latitude.toFixed(3);
  const lon = coords.longitude.toFixed(3);
  return `diyanet_cal_${year}_${month}_${lat}_${lon}`;
};

const formatDateDot = (date: Date): string => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
};

export const cleanTimeString = (timeStr?: string): string => {
  if (!timeStr) return '00:00';
  return String(timeStr).trim().split(' ')[0];
};

const isValidTimeString = (val: unknown): val is string =>
  typeof val === 'string' && /^\d{1,2}:\d{2}(\s.*)?$/.test(val.trim());

const isValidDiyanetDistrictArray = (rawList: unknown): rawList is DiyanetApiDistrictRaw[] => {
  if (!Array.isArray(rawList) || rawList.length === 0) return false;
  return rawList.some(
    (item) =>
      item &&
      typeof item === 'object' &&
      (typeof (item as DiyanetApiDistrictRaw).IlceID === 'string' ||
        typeof (item as DiyanetApiDistrictRaw).IlceID === 'number') &&
      typeof (item as DiyanetApiDistrictRaw).IlceAdi === 'string' &&
      (item as DiyanetApiDistrictRaw).IlceAdi.trim().length > 0
  );
};

const isValidDiyanetVakitArray = (rows: unknown): rows is DiyanetApiVakitRaw[] => {
  if (!Array.isArray(rows) || rows.length === 0) return false;
  return rows.every(
    (row) =>
      row &&
      typeof row === 'object' &&
      typeof (row as DiyanetApiVakitRaw).MiladiTarihKisa === 'string' &&
      /^\d{2}\.\d{2}\.\d{4}$/.test((row as DiyanetApiVakitRaw).MiladiTarihKisa) &&
      isValidTimeString((row as DiyanetApiVakitRaw).Imsak) &&
      isValidTimeString((row as DiyanetApiVakitRaw).Gunes) &&
      isValidTimeString((row as DiyanetApiVakitRaw).Ogle) &&
      isValidTimeString((row as DiyanetApiVakitRaw).Ikindi) &&
      isValidTimeString((row as DiyanetApiVakitRaw).Aksam) &&
      isValidTimeString((row as DiyanetApiVakitRaw).Yatsi)
  );
};

const isValidAladhanCalendarArray = (data: unknown): data is any[] => {
  if (!Array.isArray(data) || data.length < 28) return false;
  return data.every(
    (day) =>
      day &&
      typeof day === 'object' &&
      day.timings &&
      typeof day.timings === 'object' &&
      isValidTimeString(day.timings.Fajr) &&
      isValidTimeString(day.timings.Sunrise) &&
      isValidTimeString(day.timings.Dhuhr) &&
      isValidTimeString(day.timings.Asr) &&
      isValidTimeString(day.timings.Maghrib) &&
      isValidTimeString(day.timings.Isha) &&
      day.date?.gregorian?.day
  );
};

const findAladhanDayEntry = (monthData: any[], dayNumber: number) =>
  monthData.find((d) => Number(d?.date?.gregorian?.day) === dayNumber) ?? monthData[dayNumber - 1];

// Yabancı saat dilimindeki (meta.timezone) "HH:mm" vaktini cihaz yerel saat dilimine çevirir
const convertTimeFromTimezoneToDevice = (
  timeStr: string | undefined,
  year: number,
  month: number,
  day: number,
  sourceTimezone?: string
): string => {
  const cleaned = cleanTimeString(timeStr);
  if (!sourceTimezone || !/^\d{1,2}:\d{2}$/.test(cleaned)) {
    return cleaned;
  }

  try {
    const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (deviceTimezone && deviceTimezone === sourceTimezone) {
      return cleaned;
    }

    const [hourStr, minuteStr] = cleaned.split(':');
    const hour = Number(hourStr);
    const minute = Number(minuteStr);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return cleaned;

    const getWallParts = (utcMs: number, tz: string) => {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      const parts = dtf.formatToParts(new Date(utcMs));
      const map: Record<string, number> = {};
      for (const p of parts) {
        if (p.type !== 'literal') {
          map[p.type] = Number(p.value);
        }
      }
      const h = map.hour === 24 ? 0 : map.hour;
      return Date.UTC(map.year, map.month - 1, map.day, h, map.minute, 0, 0);
    };

    const targetWallMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
    const offsetAtGuess = getWallParts(targetWallMs, sourceTimezone) - targetWallMs;
    let candidateUtcMs = targetWallMs - offsetAtGuess;
    const refinedOffset = getWallParts(candidateUtcMs, sourceTimezone) - candidateUtcMs;
    candidateUtcMs = targetWallMs - refinedOffset;

    const deviceDate = new Date(candidateUtcMs);
    if (Number.isNaN(deviceDate.getTime())) return cleaned;
    const hh = String(deviceDate.getHours()).padStart(2, '0');
    const mm = String(deviceDate.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch {
    return cleaned;
  }
};

export const getTurkishHijriMonth = (monthNumber?: number | string, fallbackEn?: string): string => {
  const num = typeof monthNumber === 'string' ? parseInt(monthNumber, 10) : monthNumber;
  if (num && HIJRI_MONTHS_TR[num]) {
    return HIJRI_MONTHS_TR[num];
  }
  return fallbackEn || '';
};

const fetchWithTimeout = async (
  url: string,
  timeoutMs = 8000,
  fetchInit?: RequestInit
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...fetchInit, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

// Diyanet ilçe listesi (SehirID -> DiyanetDistrict[])
export const fetchDiyanetDistricts = async (
  diyanetCityId?: string,
  fallbackCityName?: string
): Promise<DiyanetDistrict[]> => {
  if (!diyanetCityId) {
    return getDistrictsForCity(fallbackCityName || '').map((name) => ({
      id: '',
      name,
      isCenter: name === 'Merkez',
    }));
  }

  if (memoryDistrictsCache.has(diyanetCityId)) {
    return memoryDistrictsCache.get(diyanetCityId)!;
  }

  const storageKey = `diyanet_districts_v1_${diyanetCityId}`;
  try {
    const cachedEntry = await getPrayerCache<DiyanetDistrict[]>(storageKey);
    if (cachedEntry && Array.isArray(cachedEntry.data) && cachedEntry.data.length > 0) {
      memoryDistrictsCache.set(diyanetCityId, cachedEntry.data);
      return cachedEntry.data;
    }
  } catch {
    // IndexedDB unavailable
  }

  try {
    const response = await fetchWithTimeout(`${DIYANET_API_BASE}/ilceler/${diyanetCityId}`, 7000);
    if (!response.ok) throw new Error('İlçe listesi alınamadı');
    const rawList: unknown = await response.json();
    if (!isValidDiyanetDistrictArray(rawList)) throw new Error('İlçe veri formatı geçersiz');

    const normalizedCity = normalizeTurkishSearch(fallbackCityName || '');
    const mapped: DiyanetDistrict[] = rawList
      .filter((item) => item && typeof item.IlceAdi === 'string' && item.IlceAdi.trim().length > 0)
      .map((item) => {
        const formatted = formatTurkishTitleCase(item.IlceAdi);
        const isCenter = Boolean(normalizedCity && normalizeTurkishSearch(formatted) === normalizedCity);
        return {
          id: String(item.IlceID),
          name: isCenter ? `${formatted} (Merkez)` : formatted,
          nameEn: item.IlceAdiEn,
          isCenter,
        };
      });

    if (mapped.length === 0) throw new Error('Boş ilçe listesi');

    mapped.sort((a, b) => {
      if (a.isCenter && !b.isCenter) return -1;
      if (!a.isCenter && b.isCenter) return 1;
      return a.name.localeCompare(b.name, 'tr');
    });

    memoryDistrictsCache.set(diyanetCityId, mapped);
    await setPrayerCache(storageKey, mapped, DISTRICTS_TTL_MS);
    return mapped;
  } catch {
    return getDistrictsForCity(fallbackCityName || '').map((name) => ({
      id: '',
      name,
      isCenter: name === 'Merkez',
    }));
  }
};

export interface DailyPrayerFetchResult {
  times: PrayerTimeData;
  nextDayImsak: string | null;
  hijriDate: string | null;
  source: 'diyanet-live' | 'diyanet-cache' | 'aladhan';
}

const hasCoverageForDays = (rows: DiyanetApiVakitRaw[], daysCount: number): boolean => {
  const safeDays = Math.max(1, daysCount);
  const rowDates = new Set(rows.map((r) => r.MiladiTarihKisa));
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    if (!rowDates.has(formatDateDot(d))) {
      return false;
    }
  }
  return true;
};

const fetchDiyanetVakitlerWithSource = async (
  diyanetDistrictId: string,
  minDaysCoverage = 1
): Promise<{ rows: DiyanetApiVakitRaw[]; fromCache: boolean }> => {
  if (!diyanetDistrictId) {
    throw new Error('Geçersiz Diyanet ilçe kodu.');
  }

  let fallbackRows: DiyanetApiVakitRaw[] | null = null;

  const mem = memoryVakitlerCache.get(diyanetDistrictId);
  if (mem) {
    if (hasCoverageForDays(mem, minDaysCoverage)) {
      return { rows: mem, fromCache: true };
    }
    if (hasCoverageForDays(mem, 1)) {
      fallbackRows = mem;
    }
  }

  const storageKey = `diyanet_vakitler_v1_${diyanetDistrictId}`;
  try {
    const cachedEntry = await getPrayerCache<DiyanetApiVakitRaw[]>(storageKey);
    if (cachedEntry && isValidDiyanetVakitArray(cachedEntry.data)) {
      if (hasCoverageForDays(cachedEntry.data, minDaysCoverage)) {
        memoryVakitlerCache.set(diyanetDistrictId, cachedEntry.data);
        return { rows: cachedEntry.data, fromCache: true };
      }
      if (!fallbackRows && hasCoverageForDays(cachedEntry.data, 1)) {
        fallbackRows = cachedEntry.data;
      }
    }
  } catch {
    // Ignore cache read error
  }

  try {
    const response = await fetchWithTimeout(
      `${DIYANET_API_BASE}/vakitler/${diyanetDistrictId}`,
      8000,
      { cache: 'no-store' }
    );
    if (!response.ok) {
      throw new Error('Diyanet verilerine dayalı vakitler alınamadı.');
    }

    const rows: unknown = await response.json();
    if (!isValidDiyanetVakitArray(rows)) {
      throw new Error('Diyanet vakit verisi formatı geçersiz.');
    }

    memoryVakitlerCache.set(diyanetDistrictId, rows);
    await setPrayerCache(storageKey, rows, CALENDAR_TTL_MS);

    return { rows, fromCache: false };
  } catch (err) {
    if (fallbackRows) {
      memoryVakitlerCache.set(diyanetDistrictId, fallbackRows);
      return { rows: fallbackRows, fromCache: true };
    }
    throw err;
  }
};

// Diyanet verilerine dayalı Aylık/30 Günlük Vakit Tablosu (IlceID)
export const fetchDiyanetVakitlerRaw = async (
  diyanetDistrictId: string,
  minDaysCoverage = 1
): Promise<DiyanetApiVakitRaw[]> => {
  const { rows } = await fetchDiyanetVakitlerWithSource(diyanetDistrictId, minDaysCoverage);
  return rows;
};

const mapDiyanetRowToPrayerTimes = (row: DiyanetApiVakitRaw): PrayerTimeData => ({
  Imsak: cleanTimeString(row.Imsak),
  Fajr: cleanTimeString(row.Imsak),
  Sunrise: cleanTimeString(row.Gunes),
  Dhuhr: cleanTimeString(row.Ogle),
  Asr: cleanTimeString(row.Ikindi),
  Sunset: cleanTimeString(row.Aksam),
  Maghrib: cleanTimeString(row.Aksam),
  Isha: cleanTimeString(row.Yatsi),
  Midnight: '00:00',
});

// Yedek / Yurtdışı Koordinat Hesaplaması (Aladhan Metot 13)
export const fetchDiyanetCalendarRaw = async (
  year: number,
  month: number,
  coords: Coordinates
): Promise<any[]> => {
  const key = getAladhanCacheKey(year, month, coords);

  if (memoryCalendarCache.has(key)) {
    return memoryCalendarCache.get(key)!;
  }

  try {
    const cachedEntry = await getPrayerCache<any[]>(key);
    if (cachedEntry && isValidAladhanCalendarArray(cachedEntry.data)) {
      memoryCalendarCache.set(key, cachedEntry.data);
      return cachedEntry.data;
    }
  } catch {
    // IndexedDB unavailable
  }

  const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${coords.latitude}&longitude=${coords.longitude}&method=${ALADHAN_METHOD}`;
  const response = await fetchWithTimeout(url, 8000);
  if (!response.ok) {
    throw new Error('Vakit verileri sunucudan alınamadı.');
  }

  const json: unknown = await response.json();
  const payload = json as { code?: unknown; data?: unknown };
  if (payload?.code !== 200 || !isValidAladhanCalendarArray(payload?.data)) {
    throw new Error('Vakit verileri işlenemedi.');
  }

  memoryCalendarCache.set(key, payload.data);
  await setPrayerCache(key, payload.data, CALENDAR_TTL_MS);

  return payload.data;
};

export const mapRawDayToPrayerTimes = (
  rawTimings: any,
  conversionMeta?: { year: number; month: number; day: number; timezone?: string }
): PrayerTimeData => {
  const formatField = (value?: string) => {
    if (!conversionMeta?.timezone) return cleanTimeString(value);
    return convertTimeFromTimezoneToDevice(
      value,
      conversionMeta.year,
      conversionMeta.month,
      conversionMeta.day,
      conversionMeta.timezone
    );
  };

  const imsakTime = formatField(rawTimings.Fajr);
  return {
    Fajr: imsakTime,
    Imsak: imsakTime,
    Sunrise: formatField(rawTimings.Sunrise),
    Dhuhr: formatField(rawTimings.Dhuhr),
    Asr: formatField(rawTimings.Asr),
    Sunset: formatField(rawTimings.Sunset),
    Maghrib: formatField(rawTimings.Maghrib),
    Isha: formatField(rawTimings.Isha),
    Midnight: formatField(rawTimings.Midnight),
  };
};

const resolveAladhanConversionMeta = (
  dayEntry: any,
  date: Date,
  coords: Coordinates,
  diyanetDistrictId?: string
) => {
  const isOutsideTurkey = !diyanetDistrictId && !isWithinTurkeyBounds(coords.latitude, coords.longitude);
  if (!isOutsideTurkey) return undefined;
  const tz = typeof dayEntry?.meta?.timezone === 'string' ? dayEntry.meta.timezone.trim() : '';
  if (!tz) return undefined;
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    timezone: tz,
  };
};

const resolveNextDayImsakFallback = async (
  tomorrow: Date,
  fallbackTime: string,
  coords?: Coordinates,
  diyanetDistrictId?: string
): Promise<string> => {
  if (!coords) return fallbackTime;
  try {
    const monthData = await fetchDiyanetCalendarRaw(
      tomorrow.getFullYear(),
      tomorrow.getMonth() + 1,
      coords
    );
    const tomorrowEntry = findAladhanDayEntry(monthData, tomorrow.getDate());
    if (tomorrowEntry?.timings?.Fajr) {
      const convMeta = resolveAladhanConversionMeta(tomorrowEntry, tomorrow, coords, diyanetDistrictId);
      return convMeta?.timezone
        ? convertTimeFromTimezoneToDevice(
            tomorrowEntry.timings.Fajr,
            convMeta.year,
            convMeta.month,
            convMeta.day,
            convMeta.timezone
          )
        : cleanTimeString(tomorrowEntry.timings.Fajr);
    }
  } catch {
    // Fall back to today's Imsak when offline
  }
  return fallbackTime;
};

export const fetchDailyDiyanetTimes = async (
  coords: Coordinates,
  targetDate: Date = new Date(),
  diyanetDistrictId?: string
): Promise<DailyPrayerFetchResult> => {
  // 1. Öncelik: Diyanet verilerine dayalı ilçe kodu (ezanvakti.emushaf.net/vakitler/{IlceID})
  if (diyanetDistrictId) {
    try {
      const { rows, fromCache } = await fetchDiyanetVakitlerWithSource(diyanetDistrictId);
      const targetDot = formatDateDot(targetDate);
      const tomorrow = new Date(targetDate);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowDot = formatDateDot(tomorrow);

      const todayRow = rows.find((r) => r.MiladiTarihKisa === targetDot);
      if (todayRow) {
        const tomorrowRow = rows.find((r) => r.MiladiTarihKisa === tomorrowDot);
        const times = mapDiyanetRowToPrayerTimes(todayRow);
        const nextDayImsak = tomorrowRow
          ? cleanTimeString(tomorrowRow.Imsak)
          : await resolveNextDayImsakFallback(tomorrow, times.Imsak, coords, diyanetDistrictId);

        return {
          times,
          nextDayImsak,
          hijriDate: todayRow.HicriTarihUzun?.trim() || null,
          source: fromCache ? 'diyanet-cache' : 'diyanet-live',
        };
      }
    } catch {
      // Ağ veya ilçe hatasında koordinat tabanlı Metot 13 yedeğine düş
    }
  }

  // 2. Yedek: Koordinat tabanlı Metot 13 (Aladhan)
  const year = targetDate.getFullYear();
  const month = targetDate.getMonth() + 1;

  const monthData = await fetchDiyanetCalendarRaw(year, month, coords);
  const todayEntry = findAladhanDayEntry(monthData, targetDate.getDate());

  if (!todayEntry?.timings) {
    throw new Error('Günün vakit verisi bulunamadı.');
  }

  const todayConvMeta = resolveAladhanConversionMeta(todayEntry, targetDate, coords, diyanetDistrictId);
  const times = mapRawDayToPrayerTimes(todayEntry.timings, todayConvMeta);

  const tomorrow = new Date(targetDate);
  tomorrow.setDate(tomorrow.getDate() + 1);

  let nextDayImsak: string | null = null;
  const sameMonthTomorrowEntry =
    tomorrow.getMonth() === targetDate.getMonth()
      ? findAladhanDayEntry(monthData, tomorrow.getDate())
      : null;

  if (sameMonthTomorrowEntry?.timings?.Fajr) {
    const nextEntry = sameMonthTomorrowEntry;
    const nextConvMeta = resolveAladhanConversionMeta(nextEntry, tomorrow, coords, diyanetDistrictId);
    nextDayImsak = nextConvMeta?.timezone
      ? convertTimeFromTimezoneToDevice(
          nextEntry.timings.Fajr,
          nextConvMeta.year,
          nextConvMeta.month,
          nextConvMeta.day,
          nextConvMeta.timezone
        )
      : cleanTimeString(nextEntry.timings.Fajr);
  } else {
    const nextMonthDate = new Date(year, month, 1);
    try {
      const nextMonthData = await fetchDiyanetCalendarRaw(
        nextMonthDate.getFullYear(),
        nextMonthDate.getMonth() + 1,
        coords
      );
      const nextFirstEntry = findAladhanDayEntry(nextMonthData, 1);
      if (nextFirstEntry?.timings?.Fajr) {
        const nextEntry = nextFirstEntry;
        const nextConvMeta = resolveAladhanConversionMeta(nextEntry, nextMonthDate, coords, diyanetDistrictId);
        nextDayImsak = nextConvMeta?.timezone
          ? convertTimeFromTimezoneToDevice(
              nextEntry.timings.Fajr,
              nextConvMeta.year,
              nextConvMeta.month,
              nextConvMeta.day,
              nextConvMeta.timezone
            )
          : cleanTimeString(nextEntry.timings.Fajr);
      } else {
        nextDayImsak = times.Imsak;
      }
    } catch {
      nextDayImsak = times.Imsak;
    }
  }

  const hijriMonthTr = getTurkishHijriMonth(
    todayEntry?.date?.hijri?.month?.number,
    todayEntry?.date?.hijri?.month?.en
  );
  const hijriDay = todayEntry?.date?.hijri?.day;
  const hijriYear = todayEntry?.date?.hijri?.year;
  const hijriDate = hijriDay && hijriMonthTr && hijriYear
    ? `${hijriDay} ${hijriMonthTr} ${hijriYear}`
    : null;

  return { times, nextDayImsak, hijriDate, source: 'aladhan' };
};

// Önümüzdeki N günün gerçek vakitlerini (Diyanet önbelleği veya Aladhan aylık takvim) döndürür
export const fetchMultiDayPrayerTimes = async (
  coords: Coordinates | null,
  daysCount = 7,
  diyanetDistrictId?: string
): Promise<MultiDayPrayerEntry[]> => {
  const results: MultiDayPrayerEntry[] = [];
  const baseDate = new Date();
  baseDate.setHours(0, 0, 0, 0);

  let diyanetRows: DiyanetApiVakitRaw[] = [];
  if (diyanetDistrictId) {
    try {
      diyanetRows = await fetchDiyanetVakitlerRaw(diyanetDistrictId, daysCount);
    } catch {
      diyanetRows = [];
    }
  }

  const diyanetByDate = new Map<string, DiyanetApiVakitRaw>();
  for (const row of diyanetRows) {
    if (row.MiladiTarihKisa) {
      diyanetByDate.set(row.MiladiTarihKisa, row);
    }
  }

  const aladhanMonthCache = new Map<string, any[]>();

  for (let offset = 0; offset < daysCount; offset++) {
    const targetDate = new Date(baseDate);
    targetDate.setDate(baseDate.getDate() + offset);
    const dotKey = formatDateDot(targetDate);

    const officialRow = diyanetByDate.get(dotKey);
    if (officialRow) {
      results.push({
        date: targetDate,
        times: mapDiyanetRowToPrayerTimes(officialRow),
        source: 'diyanet',
      });
      continue;
    }

    if (!coords) continue;

    const year = targetDate.getFullYear();
    const month = targetDate.getMonth() + 1;
    const ymKey = `${year}-${month}`;

    let monthData = aladhanMonthCache.get(ymKey);
    if (!monthData) {
      try {
        monthData = await fetchDiyanetCalendarRaw(year, month, coords);
        aladhanMonthCache.set(ymKey, monthData);
      } catch {
        monthData = [];
        aladhanMonthCache.set(ymKey, monthData);
      }
    }

    const dayEntry = findAladhanDayEntry(monthData, targetDate.getDate());
    if (dayEntry?.timings) {
      const convMeta = resolveAladhanConversionMeta(dayEntry, targetDate, coords, diyanetDistrictId);
      results.push({
        date: targetDate,
        times: mapRawDayToPrayerTimes(dayEntry.timings, convMeta),
        source: 'aladhan',
      });
    }
  }

  return results;
};

// Önbelleği atlayarak doğrudan Diyanet endpoint'i üzerinden vakit doğrulaması yapar
export const verifyAndSyncDiyanetTimes = async (
  diyanetDistrictId: string,
  currentTimes: PrayerTimeData,
  currentNextDayImsak: string | null,
  targetDate: Date = new Date(),
  coords?: Coordinates
): Promise<{
  changed: boolean;
  times: PrayerTimeData;
  nextDayImsak: string | null;
  hijriDate: string | null;
} | null> => {
  if (!diyanetDistrictId) return null;

  try {
    const response = await fetchWithTimeout(
      `${DIYANET_API_BASE}/vakitler/${diyanetDistrictId}`,
      7000,
      { cache: 'no-store' }
    );
    if (!response.ok) return null;

    const rows: unknown = await response.json();
    if (!isValidDiyanetVakitArray(rows)) return null;

    memoryVakitlerCache.set(diyanetDistrictId, rows);
    await setPrayerCache(`diyanet_vakitler_v1_${diyanetDistrictId}`, rows, CALENDAR_TTL_MS);

    const targetDot = formatDateDot(targetDate);
    const tomorrow = new Date(targetDate);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowDot = formatDateDot(tomorrow);

    const todayRow = rows.find((r) => r.MiladiTarihKisa === targetDot);
    if (!todayRow) return null;

    const tomorrowRow = rows.find((r) => r.MiladiTarihKisa === tomorrowDot);
    const liveTimes = mapDiyanetRowToPrayerTimes(todayRow);
    const liveNextDayImsak = tomorrowRow
      ? cleanTimeString(tomorrowRow.Imsak)
      : await resolveNextDayImsakFallback(tomorrow, liveTimes.Imsak, coords, diyanetDistrictId);
    const liveHijriDate = todayRow.HicriTarihUzun?.trim() || null;

    const changed =
      liveTimes.Imsak !== currentTimes.Imsak ||
      liveTimes.Fajr !== currentTimes.Fajr ||
      liveTimes.Sunrise !== currentTimes.Sunrise ||
      liveTimes.Dhuhr !== currentTimes.Dhuhr ||
      liveTimes.Asr !== currentTimes.Asr ||
      liveTimes.Sunset !== currentTimes.Sunset ||
      liveTimes.Maghrib !== currentTimes.Maghrib ||
      liveTimes.Isha !== currentTimes.Isha ||
      liveNextDayImsak !== currentNextDayImsak;

    return {
      changed,
      times: liveTimes,
      nextDayImsak: liveNextDayImsak,
      hijriDate: liveHijriDate,
    };
  } catch {
    return null;
  }
};

export const fetchMonthlyDiyanetCalendar = async (
  coords: Coordinates,
  year: number = new Date().getFullYear(),
  month: number = new Date().getMonth() + 1,
  diyanetDistrictId?: string
): Promise<MonthlyPrayerDay[]> => {
  const [aladhanResult, diyanetResult] = await Promise.allSettled([
    fetchDiyanetCalendarRaw(year, month, coords),
    diyanetDistrictId ? fetchDiyanetVakitlerRaw(diyanetDistrictId) : Promise.resolve([] as DiyanetApiVakitRaw[]),
  ]);

  const officialRows = diyanetResult.status === 'fulfilled' ? diyanetResult.value : [];
  const officialByDate = new Map<string, DiyanetApiVakitRaw>();
  officialRows.forEach((row) => {
    if (row.MiladiTarihKisa) {
      officialByDate.set(row.MiladiTarihKisa, row);
    }
  });

  if (aladhanResult.status === 'fulfilled' && Array.isArray(aladhanResult.value) && aladhanResult.value.length > 0) {
    const isOutsideTurkey = !diyanetDistrictId && !isWithinTurkeyBounds(coords.latitude, coords.longitude);

    return aladhanResult.value.map((day: any) => {
      const dayNum = parseInt(day.date.gregorian.day, 10);
      const keyDot = `${String(dayNum).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
      const officialRow = officialByDate.get(keyDot);

      const hijriMonthTr = getTurkishHijriMonth(day.date?.hijri?.month?.number, day.date?.hijri?.month?.en);
      const hijriStr = officialRow?.HicriTarihUzun
        ? officialRow.HicriTarihUzun
        : `${day.date.hijri.day} ${hijriMonthTr}`;

      const tz = typeof day?.meta?.timezone === 'string' ? day.meta.timezone.trim() : '';
      const convMeta = isOutsideTurkey && tz
        ? { year, month, day: dayNum, timezone: tz }
        : undefined;

      return {
        dayNum,
        monthShort: new Date(year, month - 1, dayNum)
          .toLocaleDateString('tr-TR', { month: 'short' })
          .replace('.', ''),
        hijri: hijriStr,
        hijriMonthTr,
        timings: officialRow ? mapDiyanetRowToPrayerTimes(officialRow) : mapRawDayToPrayerTimes(day.timings, convMeta),
        source: officialRow ? 'diyanet' : 'aladhan',
      };
    });
  }

  // Aladhan ulaşılamazsa ve seçili ay için Diyanet verilerine dayalı satırlar mevcutsa doğrudan onları kullan
  const targetSuffix = `.${String(month).padStart(2, '0')}.${year}`;
  const matchingOfficial = officialRows
    .filter((row) => row.MiladiTarihKisa?.endsWith(targetSuffix))
    .map((row) => {
      const dayNum = parseInt(row.MiladiTarihKisa.split('.')[0], 10);
      const hijriParts = row.HicriTarihUzun?.trim().split(/\s+/) || [];
      const hijriMonthTr = hijriParts.length >= 2 ? hijriParts.slice(1, -1).join(' ') : '';
      return {
        dayNum,
        monthShort: new Date(year, month - 1, dayNum)
          .toLocaleDateString('tr-TR', { month: 'short' })
          .replace('.', ''),
        hijri: row.HicriTarihUzun?.trim() || '',
        hijriMonthTr,
        timings: mapDiyanetRowToPrayerTimes(row),
        source: 'diyanet' as const,
      };
    })
    .filter((item) => Number.isFinite(item.dayNum))
    .sort((a, b) => a.dayNum - b.dayNum);

  if (matchingOfficial.length > 0) {
    return matchingOfficial;
  }

  throw new Error('Aylık vakit verileri sunucudan alınamadı.');
};

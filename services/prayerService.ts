import { Coordinates, DiyanetDistrict, PrayerTimeData } from '../types';
import { formatTurkishTitleCase, getDistrictsForCity, normalizeTurkishSearch } from '../data/turkey_data';

export interface MonthlyPrayerDay {
  dayNum: number;
  monthShort: string;
  hijri: string;
  hijriMonthTr: string;
  timings: PrayerTimeData;
}

interface DiyanetApiDistrictRaw {
  IlceAdi: string;
  IlceAdiEn?: string;
  IlceID: string;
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
  return timeStr.split(' ')[0];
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

// Resmi Diyanet İlçe Listesi (SehirID -> DiyanetDistrict[])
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
    const cachedRaw = localStorage.getItem(storageKey);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && Array.isArray(parsed.data) && parsed.data.length > 0 && Date.now() - (parsed.ts || 0) < 1000 * 60 * 60 * 24 * 14) {
        memoryDistrictsCache.set(diyanetCityId, parsed.data);
        return parsed.data;
      }
    }
  } catch {
    // Storage unavailable
  }

  try {
    const response = await fetchWithTimeout(`${DIYANET_API_BASE}/ilceler/${diyanetCityId}`, 7000);
    if (!response.ok) throw new Error('İlçe listesi alınamadı');
    const rawList: DiyanetApiDistrictRaw[] = await response.json();
    if (!Array.isArray(rawList) || rawList.length === 0) throw new Error('Boş ilçe listesi');

    const normalizedCity = normalizeTurkishSearch(fallbackCityName || '');
    const mapped: DiyanetDistrict[] = rawList.map((item) => {
      const formatted = formatTurkishTitleCase(item.IlceAdi);
      const isCenter = Boolean(normalizedCity && normalizeTurkishSearch(formatted) === normalizedCity);
      return {
        id: String(item.IlceID),
        name: isCenter ? `${formatted} (Merkez)` : formatted,
        nameEn: item.IlceAdiEn,
        isCenter,
      };
    });

    mapped.sort((a, b) => {
      if (a.isCenter && !b.isCenter) return -1;
      if (!a.isCenter && b.isCenter) return 1;
      return a.name.localeCompare(b.name, 'tr');
    });

    memoryDistrictsCache.set(diyanetCityId, mapped);
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data: mapped }));
    } catch {
      // Quota error
    }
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

const fetchDiyanetVakitlerWithSource = async (
  diyanetDistrictId: string
): Promise<{ rows: DiyanetApiVakitRaw[]; fromCache: boolean }> => {
  if (!diyanetDistrictId) {
    throw new Error('Geçersiz Diyanet ilçe kodu.');
  }

  const todayDot = formatDateDot(new Date());

  const mem = memoryVakitlerCache.get(diyanetDistrictId);
  if (mem && mem.some((row) => row.MiladiTarihKisa === todayDot)) {
    return { rows: mem, fromCache: true };
  }

  const storageKey = `diyanet_vakitler_v1_${diyanetDistrictId}`;
  try {
    const cachedRaw = localStorage.getItem(storageKey);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed) && parsed.some((row: DiyanetApiVakitRaw) => row.MiladiTarihKisa === todayDot)) {
        memoryVakitlerCache.set(diyanetDistrictId, parsed);
        return { rows: parsed, fromCache: true };
      }
    }
  } catch {
    // Ignore storage read error
  }

  const response = await fetchWithTimeout(
    `${DIYANET_API_BASE}/vakitler/${diyanetDistrictId}`,
    8000,
    { cache: 'no-store' }
  );
  if (!response.ok) {
    throw new Error('Resmi Diyanet vakit verisi alınamadı.');
  }

  const rows: DiyanetApiVakitRaw[] = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Diyanet vakit listesi boş.');
  }

  memoryVakitlerCache.set(diyanetDistrictId, rows);
  try {
    localStorage.setItem(storageKey, JSON.stringify(rows));
  } catch {
    // Storage quota full
  }

  return { rows, fromCache: false };
};

// Resmi Diyanet Aylık/30 Günlük Vakit Tablosu (IlceID)
export const fetchDiyanetVakitlerRaw = async (
  diyanetDistrictId: string
): Promise<DiyanetApiVakitRaw[]> => {
  const { rows } = await fetchDiyanetVakitlerWithSource(diyanetDistrictId);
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
    const cachedStr = localStorage.getItem(key);
    if (cachedStr) {
      const parsed = JSON.parse(cachedStr);
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryCalendarCache.set(key, parsed);
        return parsed;
      }
    }
  } catch {
    // Storage unavailable
  }

  const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${coords.latitude}&longitude=${coords.longitude}&method=${ALADHAN_METHOD}`;
  const response = await fetchWithTimeout(url, 8000);
  if (!response.ok) {
    throw new Error('Diyanet vakit verileri sunucudan alınamadı.');
  }

  const json = await response.json();
  if (json.code !== 200 || !Array.isArray(json.data) || json.data.length === 0) {
    throw new Error('Vakit verileri işlenemedi.');
  }

  memoryCalendarCache.set(key, json.data);
  try {
    localStorage.setItem(key, JSON.stringify(json.data));
  } catch {
    // Storage quota full
  }

  return json.data;
};

export const mapRawDayToPrayerTimes = (rawTimings: any): PrayerTimeData => {
  const imsakTime = cleanTimeString(rawTimings.Fajr);
  return {
    Fajr: imsakTime,
    Imsak: imsakTime,
    Sunrise: cleanTimeString(rawTimings.Sunrise),
    Dhuhr: cleanTimeString(rawTimings.Dhuhr),
    Asr: cleanTimeString(rawTimings.Asr),
    Sunset: cleanTimeString(rawTimings.Sunset),
    Maghrib: cleanTimeString(rawTimings.Maghrib),
    Isha: cleanTimeString(rawTimings.Isha),
    Midnight: cleanTimeString(rawTimings.Midnight),
  };
};

const resolveNextDayImsakFallback = async (
  tomorrow: Date,
  fallbackTime: string,
  coords?: Coordinates
): Promise<string> => {
  if (!coords) return fallbackTime;
  try {
    const monthData = await fetchDiyanetCalendarRaw(
      tomorrow.getFullYear(),
      tomorrow.getMonth() + 1,
      coords
    );
    const tomorrowEntry = monthData[tomorrow.getDate() - 1];
    if (tomorrowEntry?.timings?.Fajr) {
      return cleanTimeString(tomorrowEntry.timings.Fajr);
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
  // 1. Öncelik: Resmi Diyanet İlçe ID (ezanvakti.emushaf.net/vakitler/{IlceID})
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
          : await resolveNextDayImsakFallback(tomorrow, times.Imsak, coords);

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

  // 2. Yedek: Koordinat tabanlı Metot 13
  const year = targetDate.getFullYear();
  const month = targetDate.getMonth() + 1;
  const dayIndex = targetDate.getDate() - 1;

  const monthData = await fetchDiyanetCalendarRaw(year, month, coords);
  const todayEntry = monthData[dayIndex];

  if (!todayEntry?.timings) {
    throw new Error('Günün vakit verisi bulunamadı.');
  }

  const times = mapRawDayToPrayerTimes(todayEntry.timings);

  let nextDayImsak: string | null = null;
  if (monthData[dayIndex + 1]?.timings?.Fajr) {
    nextDayImsak = cleanTimeString(monthData[dayIndex + 1].timings.Fajr);
  } else {
    const nextMonthDate = new Date(year, month, 1);
    try {
      const nextMonthData = await fetchDiyanetCalendarRaw(
        nextMonthDate.getFullYear(),
        nextMonthDate.getMonth() + 1,
        coords
      );
      if (nextMonthData[0]?.timings?.Fajr) {
        nextDayImsak = cleanTimeString(nextMonthData[0].timings.Fajr);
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

// Önbelleği atlayarak doğrudan Diyanet canlı endpoint'i üzerinden vakit doğrulaması yapar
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

    const rows: DiyanetApiVakitRaw[] = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;

    memoryVakitlerCache.set(diyanetDistrictId, rows);
    try {
      localStorage.setItem(`diyanet_vakitler_v1_${diyanetDistrictId}`, JSON.stringify(rows));
    } catch {
      // Storage quota full
    }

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
      : await resolveNextDayImsakFallback(tomorrow, liveTimes.Imsak, coords);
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
    return aladhanResult.value.map((day: any) => {
      const dayNum = parseInt(day.date.gregorian.day, 10);
      const keyDot = `${String(dayNum).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`;
      const officialRow = officialByDate.get(keyDot);

      const hijriMonthTr = getTurkishHijriMonth(day.date?.hijri?.month?.number, day.date?.hijri?.month?.en);
      const hijriStr = officialRow?.HicriTarihUzun
        ? officialRow.HicriTarihUzun
        : `${day.date.hijri.day} ${hijriMonthTr}`;

      return {
        dayNum,
        monthShort: new Date(year, month - 1, dayNum)
          .toLocaleDateString('tr-TR', { month: 'short' })
          .replace('.', ''),
        hijri: hijriStr,
        hijriMonthTr,
        timings: officialRow ? mapDiyanetRowToPrayerTimes(officialRow) : mapRawDayToPrayerTimes(day.timings),
      };
    });
  }

  // Aladhan ulaşılamazsa ve seçili ay için resmi Diyanet satırları mevcutsa doğrudan onları kullan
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
      };
    })
    .filter((item) => Number.isFinite(item.dayNum))
    .sort((a, b) => a.dayNum - b.dayNum);

  if (matchingOfficial.length > 0) {
    return matchingOfficial;
  }

  throw new Error('Aylık vakit verileri sunucudan alınamadı.');
};

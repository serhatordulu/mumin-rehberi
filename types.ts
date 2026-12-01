
export enum AppTab {
  HOME = 'HOME',
  ZIKIR = 'ZIKIR',
  QIBLA = 'QIBLA',
  AI_ASSISTANT = 'AI_ASSISTANT',
  CALENDAR = 'CALENDAR',
  PROFILE = 'PROFILE',
  KAZA = 'KAZA',
  QURAN = 'QURAN',
  AUDIO_QURAN = 'AUDIO_QURAN',
  MOSQUE_FINDER = 'MOSQUE_FINDER',
  NAMES = 'NAMES',
  ZAKAT = 'ZAKAT',
  LIBRARY = 'LIBRARY',
  HADITH = 'HADITH',
  DUA = 'DUA',
  CUZ = 'CUZ',
  ESMA_HUSNA = 'ESMA_HUSNA',
  QUIZ = 'QUIZ',
  PRAYER_CALENDAR = 'PRAYER_CALENDAR',
  PRIVACY = 'PRIVACY',
  CENAZE = 'CENAZE',
  HAJJ_UMRAH = 'HAJJ_UMRAH',
  GREETING_CARDS = 'GREETING_CARDS',
}

export type ThemeMode = 'light' | 'dark' | 'system' | 'dynamic';

export interface PrayerTimeData {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Sunset: string;
  Maghrib: string;
  Isha: string;
  Imsak: string;
  Midnight: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DiyanetDistrict {
  id: string;
  name: string;
  nameEn?: string;
  isCenter?: boolean;
}

export interface SavedLocationEntry {
  name: string;
  city: string;
  district: string;
  diyanetCityId?: string;
  diyanetDistrictId?: string;
  coords: Coordinates;
  updatedAt?: number;
}

export type LocationIssueReason =
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unsupported';

export interface LocationState {
  name: string;
  city?: string;
  district?: string;
  diyanetCityId?: string;
  diyanetDistrictId?: string;
  coords: Coordinates | null;
  loading: boolean;
  error: string | null;
  issue?: LocationIssueReason | null;
  isFallback?: boolean;
}

export interface Surah {
  id: number;
  name: string;
  slug: string;
  verse_count: number;
  verses: Verse[];
}

export interface Verse {
  id: number;
  surah_id: number;
  verse_number: number;
  arabic: string;
  turkish: string; // Diyanet Meali
}

// Audio Player Props Interface
export interface AudioPlayerControlProps {
    currentSurahIndex: number;
    isPlaying: boolean;
    duration: number;
    currentTime: number;
    isBuffering: boolean;
    volume: number;
    togglePlay: () => void;
    skipNext: () => void;
    skipPrev: () => void;
    seek: (time: number) => void;
    selectSurah: (index: number) => void;
    onVolumeChange: (val: number) => void;
}
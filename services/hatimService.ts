export type HatimGoalUnit = 'page' | 'juz';

export interface HatimProgressState {
  dailyGoalUnit: HatimGoalUnit;
  dailyGoalAmount: number; // e.g., 5 (pages) or 1 (juz) or 0.5 (juz)
  totalPagesRead: number; // 0..604
  todayPagesRead: number;
  todayDateKey: string; // YYYY-MM-DD local date
  completedHatims: number;
  lastSurahId?: number;
  updatedAt: number;
}

export const TOTAL_QURAN_PAGES = 604;
export const PAGES_PER_JUZ = 20;

const HATIM_STORAGE_KEY = 'hatim_progress_v1';

export const getLocalDateKey = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Standard Madinah Mushaf page estimate per Surah (total sums closely across the 604-page Mushaf)
const SURAH_ESTIMATED_PAGES: Record<number, number> = {
  1: 1, 2: 48, 3: 27, 4: 29, 5: 22, 6: 23, 7: 26, 8: 10, 9: 21, 10: 14,
  11: 14, 12: 14, 13: 7, 14: 7, 15: 6, 16: 15, 17: 12, 18: 12, 19: 8, 20: 10,
  21: 10, 22: 10, 23: 9, 24: 10, 25: 8, 26: 10, 27: 9, 28: 11, 29: 8, 30: 7,
  31: 4, 32: 3, 33: 10, 34: 7, 35: 6, 36: 6, 37: 7, 38: 6, 39: 9, 40: 10,
  41: 6, 42: 7, 43: 7, 44: 3, 45: 4, 46: 5, 47: 4, 48: 5, 49: 3, 50: 3,
  51: 3, 52: 3, 53: 3, 54: 3, 55: 4, 56: 4, 57: 5, 58: 4, 59: 4, 60: 3,
  61: 2, 62: 2, 63: 2, 64: 2, 65: 2, 66: 2, 67: 3, 68: 3, 69: 2, 70: 2,
  71: 2, 72: 2, 73: 2, 74: 2, 75: 2, 76: 2, 77: 2, 78: 2, 79: 2, 80: 1,
  81: 1, 82: 1, 83: 2, 84: 1, 85: 1, 86: 1, 87: 1, 88: 1, 89: 2, 90: 1,
  91: 1, 92: 1, 93: 1, 94: 1, 95: 1, 96: 1, 97: 1, 98: 1, 99: 1, 100: 1,
  101: 1, 102: 1, 103: 1, 104: 1, 105: 1, 106: 1, 107: 1, 108: 1, 109: 1,
  110: 1, 111: 1, 112: 1, 113: 1, 114: 1,
};

export const getEstimatedSurahPages = (surahId: number): number =>
  SURAH_ESTIMATED_PAGES[surahId] || 1;

export const getDefaultHatimState = (): HatimProgressState => ({
  dailyGoalUnit: 'page',
  dailyGoalAmount: 10,
  totalPagesRead: 0,
  todayPagesRead: 0,
  todayDateKey: getLocalDateKey(),
  completedHatims: 0,
  updatedAt: Date.now(),
});

export const loadHatimProgress = (): HatimProgressState => {
  const todayKey = getLocalDateKey();
  if (typeof window === 'undefined') return getDefaultHatimState();
  try {
    const raw = localStorage.getItem(HATIM_STORAGE_KEY);
    if (!raw) return getDefaultHatimState();
    const parsed = JSON.parse(raw);
    const merged: HatimProgressState = {
      ...getDefaultHatimState(),
      ...parsed,
    };
    merged.totalPagesRead = Math.max(0, Math.min(TOTAL_QURAN_PAGES, Number(merged.totalPagesRead) || 0));
    merged.dailyGoalAmount = Math.max(
      merged.dailyGoalUnit === 'juz' ? 0.5 : 1,
      Number(merged.dailyGoalAmount) || 10
    );
    merged.completedHatims = Math.max(0, Number(merged.completedHatims) || 0);

    if (merged.todayDateKey !== todayKey) {
      merged.todayDateKey = todayKey;
      merged.todayPagesRead = 0;
    } else {
      merged.todayPagesRead = Math.max(0, Number(merged.todayPagesRead) || 0);
    }

    return merged;
  } catch {
    return getDefaultHatimState();
  }
};

export const saveHatimProgress = (state: HatimProgressState): HatimProgressState => {
  const normalized: HatimProgressState = {
    ...state,
    todayDateKey: getLocalDateKey(),
    totalPagesRead: Math.max(0, Math.min(TOTAL_QURAN_PAGES, state.totalPagesRead)),
    todayPagesRead: Math.max(0, state.todayPagesRead),
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HATIM_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new Event('ibadet-stats-updated'));
    } catch {
      // Storage quota unavailable
    }
  }
  return normalized;
};

export const getDailyGoalPages = (state: HatimProgressState): number => {
  if (state.dailyGoalUnit === 'juz') {
    return Math.max(1, Math.round(state.dailyGoalAmount * PAGES_PER_JUZ));
  }
  return Math.max(1, Math.round(state.dailyGoalAmount));
};

export const JUZ_START_PAGES: readonly number[] = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

export const getCurrentJuzNumber = (totalPagesRead: number): number => {
  if (totalPagesRead <= 0) return 1;
  if (totalPagesRead >= TOTAL_QURAN_PAGES) return 30;
  for (let i = JUZ_START_PAGES.length - 1; i >= 0; i--) {
    if (totalPagesRead >= JUZ_START_PAGES[i]) {
      return i + 1;
    }
  }
  return 1;
};

export const formatGoalSummary = (state: HatimProgressState): string => {
  if (state.dailyGoalUnit === 'juz') {
    const label = state.dailyGoalAmount === 0.5 ? 'Yarım' : String(state.dailyGoalAmount).replace('.', ',');
    return `Günde ${label} Cüz (${getDailyGoalPages(state)} Sayfa)`;
  }
  return `Günde ${state.dailyGoalAmount} Sayfa`;
};

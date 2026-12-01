import { getDailyGoalPages, getLocalDateKey, loadHatimProgress } from './hatimService';

export interface UserStats {
    totalZikir: number;
    totalPrayers: number;
    streak: number;
    xp: number;
    level: number;
    lastLogin: string;
    quizCorrect: number;
    kazaPaid: number;
    pagesRead: number;
    totalDaysActive?: number;
}

export interface DailyWorshipSummaryData {
    prayersDone: number;
    prayersTarget: number;
    hatimPagesToday: number;
    hatimPagesTarget: number;
    zikirToday: number;
    zikirTarget: number;
    overallPercent: number;
}

const CANONICAL_DAILY_PRAYERS = ['İmsak', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];

export const emitStatsUpdated = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ibadet-stats-updated'));
    }
};

const getDefaultStats = (): UserStats => ({
    totalZikir: 0,
    totalPrayers: 0,
    streak: 1,
    xp: 0,
    level: 1,
    lastLogin: new Date().toDateString(),
    quizCorrect: 0,
    kazaPaid: 0,
    pagesRead: 0,
    totalDaysActive: 1
});

export const getUserStats = (): UserStats => {
    if (typeof window === 'undefined') return getDefaultStats();
    try {
        const raw = localStorage.getItem('user_stats');
        if (!raw) return getDefaultStats();
        return { ...getDefaultStats(), ...JSON.parse(raw) };
    } catch {
        return getDefaultStats();
    }
};

const saveUserStats = (stats: UserStats) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('user_stats', JSON.stringify(stats));
    emitStatsUpdated();
};

const advanceDailyTasks = (
    stats: UserStats,
    matcher: (task: any) => boolean,
    amount: number = 1
): UserStats => {
    if (typeof window === 'undefined' || amount <= 0) return stats;
    const savedTasks = localStorage.getItem('daily_tasks');
    if (!savedTasks) return stats;

    try {
        const tasks = JSON.parse(savedTasks);
        if (!Array.isArray(tasks)) return stats;

        let updated = false;
        let xpGained = 0;

        const nextTasks = tasks.map((t: any) => {
            if (!t.completed && matcher(t)) {
                const nextCurrent = Math.min(t.target || 1, (t.current || 0) + amount);
                const isNowDone = nextCurrent >= (t.target || 1);
                updated = true;
                if (isNowDone && !t.completed) {
                    xpGained += t.xpReward || 0;
                }
                return { ...t, current: nextCurrent, completed: isNowDone };
            }
            return t;
        });

        if (updated) {
            localStorage.setItem('daily_tasks', JSON.stringify(nextTasks));
            if (xpGained > 0) {
                return { ...stats, xp: (stats.xp || 0) + xpGained };
            }
        }
    } catch {
        // Ignore malformed localStorage
    }
    return stats;
};

export const getDailyZikirCount = (): number => {
    if (typeof window === 'undefined') return 0;
    try {
        const key = `daily_zikir_${getLocalDateKey()}`;
        const raw = localStorage.getItem(key);
        const parsed = raw ? parseInt(raw, 10) : 0;
        return Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    } catch {
        return 0;
    }
};

export const recordZikirIncrement = (
    amount: number = 1,
    taskMatcher?: (task: any) => boolean
) => {
    if (typeof window === 'undefined' || amount <= 0) return;
    try {
        const key = `daily_zikir_${getLocalDateKey()}`;
        const nextDaily = getDailyZikirCount() + amount;
        localStorage.setItem(key, String(nextDaily));
    } catch {
        // Storage unavailable
    }

    let stats = getUserStats();
    stats.totalZikir = (stats.totalZikir || 0) + amount;
    if (taskMatcher) {
        stats = advanceDailyTasks(stats, taskMatcher, amount);
    }
    saveUserStats(stats);
};

export const getDailyWorshipSummary = (): DailyWorshipSummaryData => {
    const prayersTarget = 5;
    let prayersDone = 0;

    if (typeof window !== 'undefined') {
        try {
            const today = new Date().toDateString();
            const stored = localStorage.getItem(`completed_prayers_${today}`);
            const parsed = stored ? JSON.parse(stored) : [];
            if (Array.isArray(parsed)) {
                prayersDone = parsed.filter((p) => CANONICAL_DAILY_PRAYERS.includes(p)).length;
            }
        } catch {
            prayersDone = 0;
        }
    }

    const hatimState = loadHatimProgress();
    const hatimPagesToday = hatimState.todayPagesRead;
    const hatimPagesTarget = getDailyGoalPages(hatimState);

    const zikirToday = getDailyZikirCount();
    let zikirTarget = 33;
    if (typeof window !== 'undefined') {
        try {
            const savedTarget = parseInt(localStorage.getItem('zikir_target') || '33', 10);
            if (!Number.isNaN(savedTarget) && savedTarget > 0) {
                zikirTarget = savedTarget;
            }
        } catch {
            zikirTarget = 33;
        }
    }

    const prayerRatio = Math.min(1, prayersDone / prayersTarget);
    const hatimRatio = Math.min(1, hatimPagesToday / Math.max(1, hatimPagesTarget));
    const zikirRatio = Math.min(1, zikirToday / Math.max(1, zikirTarget));
    const overallPercent = Math.round(((prayerRatio + hatimRatio + zikirRatio) / 3) * 100);

    return {
        prayersDone,
        prayersTarget,
        hatimPagesToday,
        hatimPagesTarget,
        zikirToday,
        zikirTarget,
        overallPercent,
    };
};

export const recordKazaPaid = (count: number = 1) => {
    if (typeof window === 'undefined' || count <= 0) return;
    let stats = getUserStats();
    stats.kazaPaid = (stats.kazaPaid || 0) + count;
    stats = advanceDailyTasks(stats, (t) => t.type === 'kaza', count);
    saveUserStats(stats);
};

export const recordReadingActivity = (kind: 'quran' | 'library' | 'hadith') => {
    if (typeof window === 'undefined') return;
    let stats = getUserStats();

    if (kind === 'quran' || kind === 'library') {
        stats.pagesRead = (stats.pagesRead || 0) + 1;
        stats = advanceDailyTasks(stats, (t) => {
            if (t.type !== 'read') return false;
            if (kind === 'library') return t.text?.includes('Kıssa') || t.text?.includes('Kütüphane');
            return t.text?.includes("Kur'an") || t.text?.includes('Sayfa');
        }, 1);
    } else if (kind === 'hadith') {
        stats = advanceDailyTasks(stats, (t) => Boolean(t.text?.includes('Hadis')), 1);
    }

    saveUserStats(stats);
};

export const recordQuizResult = (correctCount: number) => {
    if (typeof window === 'undefined') return;
    let stats = getUserStats();
    stats.xp = (stats.xp || 0) + correctCount * 10;
    stats.quizCorrect = (stats.quizCorrect || 0) + correctCount;
    if (correctCount > 0) {
        stats = advanceDailyTasks(
            stats,
            (t) => t.type === 'quiz' && !t.text?.includes('Hadis'),
            correctCount
        );
    }
    saveUserStats(stats);
};

export const recordPrayerCompletion = (completed: boolean): UserStats => {
    const stats = getUserStats();
    if (typeof window === 'undefined') return stats;

    let nextStats = { ...stats };
    if (completed) {
        nextStats.totalPrayers = (nextStats.totalPrayers || 0) + 1;
        nextStats = advanceDailyTasks(nextStats, (t) => t.type === 'prayer', 1);
    } else {
        nextStats.totalPrayers = Math.max(0, (nextStats.totalPrayers || 0) - 1);
    }

    saveUserStats(nextStats);
    return nextStats;
};

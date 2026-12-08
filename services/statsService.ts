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

export interface DailyTaskItem {
    id: number;
    text: string;
    target: number;
    current: number;
    type: 'zikir' | 'prayer' | 'quiz' | 'read' | 'kaza';
    xpReward: number;
    completed: boolean;
}

export const RANKS = [
    { level: 1, name: "Başlangıç", minXp: 0 },
    { level: 2, name: "Öğrenci", minXp: 200 },
    { level: 3, name: "Gönüllü", minXp: 500 },
    { level: 4, name: "Gayretli", minXp: 1000 },
    { level: 5, name: "Müdavim", minXp: 2000 },
    { level: 6, name: "Tutarlı", minXp: 3500 },
    { level: 7, name: "Samimi", minXp: 5500 },
    { level: 8, name: "Güvenilir", minXp: 8000 },
    { level: 9, name: "Bilge", minXp: 11000 },
    { level: 10, name: "Örnek", minXp: 15000 },
    { level: 11, name: "Rehber", minXp: 20000 },
    { level: 12, name: "Üstad", minXp: 30000 }
];

export const TASK_POOL: Omit<DailyTaskItem, 'current' | 'completed'>[] = [
    { id: 101, text: "100 Defa Zikir Çek", target: 100, type: 'zikir', xpReward: 50 },
    { id: 102, text: "33 Defa Sübhanallah", target: 33, type: 'zikir', xpReward: 25 },
    { id: 103, text: "33 Defa Elhamdülillah", target: 33, type: 'zikir', xpReward: 25 },
    { id: 104, text: "33 Defa Allahu Ekber", target: 33, type: 'zikir', xpReward: 25 },
    { id: 105, text: "99 Defa Kelime-i Tevhid", target: 99, type: 'zikir', xpReward: 75 },
    { id: 201, text: "2 Vakit Namazı İşaretle", target: 2, type: 'prayer', xpReward: 40 },
    { id: 202, text: "5 Vakit Namazı Tamamla", target: 5, type: 'prayer', xpReward: 150 },
    { id: 203, text: "Sabah Namazını Kıl", target: 1, type: 'prayer', xpReward: 50 },
    { id: 301, text: "Bilgi Yarışmasında 3 Doğru Yap", target: 3, type: 'quiz', xpReward: 60 },
    { id: 302, text: "Bilgi Yarışmasında 10 Doğru Yap", target: 10, type: 'quiz', xpReward: 200 },
    { id: 401, text: "Bir Kaza Namazı Öde", target: 1, type: 'kaza', xpReward: 50 },
    { id: 501, text: "Kütüphaneden Bir Kıssa Oku", target: 1, type: 'read', xpReward: 30 },
    { id: 601, text: "Günlük Program: 1 Sayfa Kur'an Oku", target: 1, type: 'read', xpReward: 40 },
    { id: 602, text: "Günlük Program: 1 Hadis Öğren", target: 1, type: 'quiz', xpReward: 20 },
    { id: 603, text: "Günlük Program: 100 Salavat Çek", target: 100, type: 'zikir', xpReward: 60 }
];

export const computeLevelForXp = (xp: number): number => {
    const found = RANKS.slice().reverse().find((l) => (xp || 0) >= l.minXp);
    return found ? found.level : 1;
};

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
        const merged = { ...getDefaultStats(), ...JSON.parse(raw) };
        merged.level = computeLevelForXp(merged.xp || 0);
        return merged;
    } catch {
        return getDefaultStats();
    }
};

const saveUserStats = (stats: UserStats) => {
    if (typeof window === 'undefined') return;
    const normalized: UserStats = {
        ...stats,
        level: computeLevelForXp(stats.xp || 0),
    };
    localStorage.setItem('user_stats', JSON.stringify(normalized));
    emitStatsUpdated();
};

export const syncDailyLoginStreak = (): UserStats => {
    const currentStats = getUserStats();
    if (typeof window === 'undefined') return currentStats;

    const now = new Date();
    const today = now.toDateString();
    let changed = false;

    if (!localStorage.getItem('user_stats')) {
        changed = true;
    }

    if (currentStats.lastLogin !== today) {
        const last = new Date(currentStats.lastLogin);
        if (!Number.isNaN(last.getTime())) {
            const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            const lastMidnight = new Date(last.getFullYear(), last.getMonth(), last.getDate()).getTime();
            const diff = Math.round((todayMidnight - lastMidnight) / (1000 * 60 * 60 * 24));

            if (diff === 1) {
                currentStats.streak = (currentStats.streak || 0) + 1;
            } else if (diff > 1 || diff < 0) {
                currentStats.streak = 1;
            }
        } else {
            currentStats.streak = 1;
        }

        currentStats.totalDaysActive = (currentStats.totalDaysActive || 1) + 1;
        currentStats.lastLogin = today;
        changed = true;
    }

    currentStats.level = computeLevelForXp(currentStats.xp || 0);
    if (changed) {
        saveUserStats(currentStats);
    }
    return currentStats;
};

export const ensureTodayDailyTasks = (forceRegenerate: boolean = false): DailyTaskItem[] => {
    if (typeof window === 'undefined') return [];
    const today = new Date().toDateString();
    const savedTasksDate = localStorage.getItem('tasks_date');
    const savedTasks = localStorage.getItem('daily_tasks');

    if (!forceRegenerate && savedTasks && savedTasksDate === today) {
        try {
            const parsed = JSON.parse(savedTasks);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed as DailyTaskItem[];
            }
        } catch {
            // Regenerate malformed tasks
        }
    }

    const regularTasks = TASK_POOL.filter((t) => t.id < 600);
    const routineTasks = TASK_POOL.filter((t) => t.id >= 600);
    const shuffled = [...regularTasks].sort(() => 0.5 - Math.random());

    const selectedTasks: DailyTaskItem[] = [...shuffled.slice(0, 2), ...routineTasks].map((t) => ({
        ...t,
        current: 0,
        completed: false
    }));

    try {
        localStorage.setItem('tasks_date', today);
        localStorage.setItem('daily_tasks', JSON.stringify(selectedTasks));
    } catch {
        // Storage unavailable
    }

    return selectedTasks;
};

export const refreshRemainingDailyTasks = (): DailyTaskItem[] => {
    if (typeof window === 'undefined') return [];
    const current = ensureTodayDailyTasks(false);
    const today = new Date().toDateString();

    const completedTasks = current.filter((t) => t.completed);
    const completedIds = new Set(completedTasks.map((t) => t.id));
    const keptRoutines = current.filter((t) => t.id >= 600 && !t.completed);
    const neededRegularCount = Math.max(0, 2 - completedTasks.filter((t) => t.id < 600).length);

    const regularCandidates = TASK_POOL.filter((t) => t.id < 600 && !completedIds.has(t.id));
    const shuffled = [...regularCandidates].sort(() => 0.5 - Math.random());
    const replacementRegulars: DailyTaskItem[] = shuffled.slice(0, neededRegularCount).map((t) => ({
        ...t,
        current: 0,
        completed: false,
    }));

    const nextTasks = [
        ...completedTasks.filter((t) => t.id < 600),
        ...replacementRegulars,
        ...completedTasks.filter((t) => t.id >= 600),
        ...keptRoutines,
    ];

    try {
        localStorage.setItem('tasks_date', today);
        localStorage.setItem('daily_tasks', JSON.stringify(nextTasks));
    } catch {
        // Storage unavailable
    }

    return nextTasks;
};

export const resetAllUserStats = () => {
    if (typeof window === 'undefined') return;
    const keysToRemove = [
        'user_stats',
        'daily_tasks',
        'tasks_date',
        'zikir_count',
        'zikir_target',
        'zikir_name',
        'zikir_slots_v1',
        'zikir_active_slot_v1',
        'zikir_history_v1',
        'kaza_counts',
        'kaza_history_v1',
        'kaza_daily_goal_v1',
        'hatim_progress_v1',
        'zakat_history_v1',
        'library_read_ids_v1',
        'quiz_wrong_ids_v1',
    ];
    for (const k of keysToRemove) {
        localStorage.removeItem(k);
    }

    const dynamicKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('completed_prayers_') || k.startsWith('daily_zikir_'))) {
            dynamicKeys.push(k);
        }
    }
    for (const k of dynamicKeys) {
        localStorage.removeItem(k);
    }

    emitStatsUpdated();
};

const advanceDailyTasks = (
    stats: UserStats,
    matcher: (task: DailyTaskItem) => boolean,
    amount: number = 1
): UserStats => {
    if (typeof window === 'undefined' || amount <= 0) return stats;

    try {
        const tasks = ensureTodayDailyTasks(false);
        if (!Array.isArray(tasks) || tasks.length === 0) return stats;

        let updated = false;
        let xpGained = 0;

        const nextTasks = tasks.map((t) => {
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

export const recordReadingActivity = (kind: 'quran' | 'library' | 'hadith', amount: number = 1) => {
    if (typeof window === 'undefined' || amount <= 0) return;
    let stats = getUserStats();
    const safeAmount = Math.max(1, Math.round(amount));

    if (kind === 'quran' || kind === 'library') {
        stats.pagesRead = (stats.pagesRead || 0) + safeAmount;
        stats = advanceDailyTasks(stats, (t) => {
            if (t.type !== 'read') return false;
            if (kind === 'library') return t.text?.includes('Kıssa') || t.text?.includes('Kütüphane');
            return t.text?.includes("Kur'an") || t.text?.includes('Sayfa');
        }, safeAmount);
    } else if (kind === 'hadith') {
        stats = advanceDailyTasks(stats, (t) => Boolean(t.text?.includes('Hadis')), safeAmount);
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

export const recordPrayerCompletion = (completed: boolean, prayerName?: string): UserStats => {
    const stats = getUserStats();
    if (typeof window === 'undefined') return stats;

    let nextStats = { ...stats };
    if (completed) {
        nextStats.totalPrayers = (nextStats.totalPrayers || 0) + 1;
        nextStats = advanceDailyTasks(
            nextStats,
            (t) => {
                if (t.type !== 'prayer') return false;
                if (t.id === 203 || t.text?.toLowerCase().includes('sabah')) {
                    return prayerName === 'İmsak' || prayerName === 'Sabah';
                }
                return true;
            },
            1
        );
    } else {
        nextStats.totalPrayers = Math.max(0, (nextStats.totalPrayers || 0) - 1);
    }

    saveUserStats(nextStats);
    return nextStats;
};

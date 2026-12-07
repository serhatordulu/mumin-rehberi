import React, { useState, useEffect } from 'react';
import {
    User,
    Award,
    TrendingUp,
    Target,
    Medal,
    Check,
    Star,
    Zap,
    RotateCcw,
    AlertTriangle,
    Sparkles,
    ChevronLeft,
    BookOpen,
    Brain,
    Lock,
    Trophy,
    Calendar,
    Crown,
    Info,
    X,
    BarChart3,
    ChevronRight,
    Bell,
    Download,
    Upload
} from './Icons';
import { Capacitor } from '@capacitor/core';
import { IslamicInfographics } from './IslamicInfographics';
import { DailyWorshipSummary } from './DailyWorshipSummary';
import { useApp } from '../contexts/AppContext';
import { PortalDialog, PortalSheet } from './PortalOverlay';
import { NotificationService } from '../services/notificationService';
import { exportUserDataBackup, restoreUserDataFromJson } from '../services/backupService';

interface ProfileProps {
    onBack: () => void;
}

interface UserStats {
    totalZikir: number;
    totalPrayers: number;
    streak: number;
    xp: number;
    level: number;
    lastLogin: string;
    quizCorrect: number;
    kazaPaid: number;
    pagesRead: number;
}

interface Task {
    id: number;
    text: string;
    target: number;
    current: number;
    type: 'zikir' | 'prayer' | 'quiz' | 'read' | 'kaza';
    xpReward: number;
    completed: boolean;
}

interface Badge {
    id: string;
    name: string;
    description: string;
    icon: any;
    tone: 'emerald' | 'gold';
    condition: (stats: UserStats) => boolean;
}

const RANKS = [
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

const TASK_POOL: Omit<Task, 'current' | 'completed'>[] = [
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

const ALL_BADGES: Badge[] = [
    { id: 'first_step', name: "İlk Adım", description: "Uygulamaya ilk giriş ve başlangıç.", icon: Zap, tone: 'gold', condition: (s) => s.xp > 0 },
    { id: 'zikir_1k', name: "Tesbih Ehli", description: "Toplam 1.000 zikir çek.", icon: Target, tone: 'emerald', condition: (s) => s.totalZikir >= 1000 },
    { id: 'zikir_10k', name: "Zikir Üstadı", description: "Toplam 10.000 zikir çek.", icon: Sparkles, tone: 'gold', condition: (s) => s.totalZikir >= 10000 },
    { id: 'streak_3', name: "İstikrar", description: "3 gün üst üste giriş yap.", icon: TrendingUp, tone: 'emerald', condition: (s) => s.streak >= 3 },
    { id: 'streak_7', name: "Süreklilik", description: "7 gün üst üste giriş yap.", icon: Calendar, tone: 'emerald', condition: (s) => s.streak >= 7 },
    { id: 'prayer_50', name: "Cami Dostu", description: "50 vakit namazı vaktinde kıl.", icon: Check, tone: 'emerald', condition: (s) => s.totalPrayers >= 50 },
    { id: 'prayer_500', name: "Sadık Kul", description: "500 vakit namazı vaktinde kıl.", icon: Crown, tone: 'gold', condition: (s) => s.totalPrayers >= 500 },
    { id: 'quiz_50', name: "İlim Talibi", description: "Bilgi yarışmasında toplam 50 doğru cevap ver.", icon: Brain, tone: 'emerald', condition: (s) => s.quizCorrect >= 50 },
    { id: 'quiz_200', name: "Âlim", description: "Bilgi yarışmasında toplam 200 doğru cevap ver.", icon: BookOpen, tone: 'gold', condition: (s) => s.quizCorrect >= 200 },
    { id: 'kaza_10', name: "Borçsuz", description: "10 vakit kaza namazı öde.", icon: RotateCcw, tone: 'emerald', condition: (s) => s.kazaPaid >= 10 },
    { id: 'level_5', name: "Yolcu", description: "5. Seviyeye ulaş.", icon: Medal, tone: 'emerald', condition: (s) => s.level >= 5 },
    { id: 'level_10', name: "Gönül Dostu", description: "10. Seviyeye ulaş.", icon: Star, tone: 'gold', condition: (s) => s.level >= 10 }
];

export const Profile: React.FC<ProfileProps> = ({ onBack }) => {
    const { vibrationEnabled, setVibrationEnabled, setThemeMode, registerBackHandler } = useApp();
    const isNativePlatform = Capacitor.isNativePlatform();
    const [stats, setStats] = useState<UserStats>({
        totalZikir: 0,
        totalPrayers: 0,
        streak: 1,
        xp: 0,
        level: 1,
        lastLogin: new Date().toDateString(),
        quizCorrect: 0,
        kazaPaid: 0,
        pagesRead: 0
    });

    const [tasks, setTasks] = useState<Task[]>([]);
    const [showResetModal, setShowResetModal] = useState(false);
    const [showRankModal, setShowRankModal] = useState(false);
    const [showStatsView, setShowStatsView] = useState(false);
    const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
    const [dailyEngagementEnabled, setDailyEngagementEnabled] = useState<boolean>(() =>
        NotificationService.isDailyEngagementEnabled()
    );
    const [isTogglingEngagement, setIsTogglingEngagement] = useState(false);
    const [feedbackDialog, setFeedbackDialog] = useState<{ title: string; message: string; isError?: boolean } | null>(null);
    const fileInputRef = React.useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        return registerBackHandler('profile-navigation', () => {
            if (feedbackDialog) {
                setFeedbackDialog(null);
                return true;
            }
            if (selectedBadge) {
                setSelectedBadge(null);
                return true;
            }
            if (showRankModal) {
                setShowRankModal(false);
                return true;
            }
            if (showResetModal) {
                setShowResetModal(false);
                return true;
            }
            if (showStatsView) {
                setShowStatsView(false);
                return true;
            }
            return false;
        });
    }, [registerBackHandler, feedbackDialog, selectedBadge, showRankModal, showResetModal, showStatsView]);

    const loadData = () => {
        if (typeof window === 'undefined') return;

        const defaultStats: UserStats = {
            totalZikir: 0,
            totalPrayers: 0,
            streak: 1,
            xp: 0,
            level: 1,
            lastLogin: new Date().toDateString(),
            quizCorrect: 0,
            kazaPaid: 0,
            pagesRead: 0
        };

        let currentStats: UserStats = { ...defaultStats };
        try {
            const savedStats = localStorage.getItem('user_stats');
            if (savedStats) {
                currentStats = { ...defaultStats, ...JSON.parse(savedStats) };
            }
        } catch {
            // Ignore malformed user_stats
        }

        if (currentStats.quizCorrect === undefined) currentStats.quizCorrect = 0;
        if (currentStats.kazaPaid === undefined) currentStats.kazaPaid = 0;
        if (currentStats.pagesRead === undefined) currentStats.pagesRead = 0;
        if ((currentStats as any).totalDaysActive === undefined) {
            (currentStats as any).totalDaysActive = 1;
        }

        const now = new Date();
        const today = now.toDateString();
        if (currentStats.lastLogin !== today) {
            const last = new Date(currentStats.lastLogin);
            if (!Number.isNaN(last.getTime())) {
                const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                const lastMidnight = new Date(last.getFullYear(), last.getMonth(), last.getDate()).getTime();
                const diff = Math.round((todayMidnight - lastMidnight) / (1000 * 60 * 60 * 24));

                if (diff === 1) currentStats.streak += 1;
                else if (diff > 1) currentStats.streak = 1;
            } else {
                currentStats.streak = 1;
            }

            (currentStats as any).totalDaysActive += 1;
            currentStats.lastLogin = today;
            localStorage.setItem('user_stats', JSON.stringify(currentStats));
        }

        const currentLevelObj = RANKS.slice().reverse().find(l => currentStats.xp >= l.minXp) || RANKS[0];
        currentStats.level = currentLevelObj.level;

        setStats(currentStats);

        const savedTasksDate = localStorage.getItem('tasks_date');
        const savedTasks = localStorage.getItem('daily_tasks');

        let parsedSavedTasks: Task[] | null = null;
        if (savedTasks && savedTasksDate === today) {
            try {
                const parsed = JSON.parse(savedTasks);
                if (Array.isArray(parsed)) parsedSavedTasks = parsed;
            } catch {
                parsedSavedTasks = null;
            }
        }

        if (!parsedSavedTasks) {
            const regularTasks = TASK_POOL.filter(t => t.id < 600);
            const routineTasks = TASK_POOL.filter(t => t.id >= 600);
            const shuffled = [...regularTasks].sort(() => 0.5 - Math.random());

            const selectedTasks = [...shuffled.slice(0, 2), ...routineTasks].map((t) => ({
                ...t,
                current: 0,
                completed: false
            }));

            setTasks(selectedTasks as Task[]);
            localStorage.setItem('tasks_date', today);
            localStorage.setItem('daily_tasks', JSON.stringify(selectedTasks));
        } else {
            setTasks(parsedSavedTasks);
        }
    };

    const handleResetConfirm = () => {
        if (typeof window === 'undefined') return;
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate([50, 50, 50]);

        localStorage.removeItem('user_stats');
        localStorage.removeItem('daily_tasks');
        localStorage.removeItem('tasks_date');
        localStorage.removeItem('zikir_count');
        localStorage.removeItem('zikir_target');
        localStorage.removeItem('kaza_counts');

        const today = new Date().toDateString();
        localStorage.removeItem(`completed_prayers_${today}`);

        setShowResetModal(false);
        loadData();
    };

    const getLevelInfo = () => {
        const current = RANKS.find(l => l.level === stats.level) || RANKS[0];
        const next = RANKS.find(l => l.level === stats.level + 1);
        return { current, next };
    };

    const { current: currentLevel, next: nextLevel } = getLevelInfo();
    const progress = nextLevel
        ? ((stats.xp - currentLevel.minXp) / (nextLevel.minXp - currentLevel.minXp)) * 100
        : 100;

    const totalDaysActive = (stats as any).totalDaysActive || 1;
    const prayerPercentage = Math.min(100, Math.round((stats.totalPrayers / (totalDaysActive * 5)) * 100));

    const earnedBadgesCount = ALL_BADGES.filter((b) => b.condition(stats)).length;

    const handleAddPage = () => {
        if (typeof window === 'undefined') return;
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);

        const newStats = { ...stats, pagesRead: (stats.pagesRead || 0) + 1 };
        setStats(newStats);
        localStorage.setItem('user_stats', JSON.stringify(newStats));
    };

    const handleToggleDailyEngagement = async () => {
        if (!isNativePlatform || isTogglingEngagement) return;
        setIsTogglingEngagement(true);
        try {
            const nextState = !dailyEngagementEnabled;
            if (nextState) {
                NotificationService.setDailyEngagementPreference(true);
                const scheduled = await NotificationService.scheduleDailyEngagementNotifications(true);
                if (!scheduled) {
                    NotificationService.setDailyEngagementPreference(false);
                    setDailyEngagementEnabled(false);
                    setFeedbackDialog({
                        title: 'Bildirim İzni Gerekli',
                        message: 'Günlük hatırlatıcıları açmak için cihaz ayarlarından bildirim izni vermeniz gerekmektedir.',
                        isError: true,
                    });
                    return;
                }
                setDailyEngagementEnabled(true);
            } else {
                NotificationService.setDailyEngagementPreference(false);
                await NotificationService.cancelEngagementNotifications();
                setDailyEngagementEnabled(false);
            }
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
        } finally {
            setIsTogglingEngagement(false);
        }
    };

    const handleBackupExport = async () => {
        try {
            const res = await exportUserDataBackup();
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
            setFeedbackDialog({
                title: 'Yedek Hazır',
                message:
                    res.method === 'share'
                        ? `${res.count} veri kaydı paylaşım menüsü üzerinden yedeklenmeye hazırlandı.`
                        : `${res.count} veri kaydı JSON dosyası olarak indirildi.`,
            });
        } catch (err: any) {
            const msg = String(err?.message || err || '').toLowerCase();
            if (msg.includes('cancel') || msg.includes('abort')) return;
            setFeedbackDialog({
                title: 'Yedekleme Başarısız',
                message: 'Veriler dışa aktarılırken bir hata oluştu.',
                isError: true,
            });
        }
    };

    const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        try {
            const text = await file.text();
            const result = restoreUserDataFromJson(text);
            if (!result.ok) {
                setFeedbackDialog({
                    title: 'Yedek Geri Yüklenemedi',
                    message: result.error,
                    isError: true,
                });
                return;
            }

            if (result.data.theme_mode) {
                const tm = result.data.theme_mode;
                if (tm === 'light' || tm === 'dark' || tm === 'system' || tm === 'dynamic') {
                    setThemeMode(tm);
                }
            }
            if (result.data.vibration_enabled) {
                setVibrationEnabled(result.data.vibration_enabled !== 'false');
            }
            setDailyEngagementEnabled(NotificationService.isDailyEngagementEnabled());
            loadData();

            if (vibrationEnabled && navigator.vibrate) navigator.vibrate([25, 25]);
            setFeedbackDialog({
                title: 'Yedek Geri Yüklendi',
                message: `${result.restoredCount} veri kaydı doğrulandı ve başarıyla geri yüklendi.`,
            });
        } catch {
            setFeedbackDialog({
                title: 'Dosya Okunamadı',
                message: 'Seçilen yedek dosyası okunurken bir hata oluştu.',
                isError: true,
            });
        }
    };

    if (showStatsView) {
        return <IslamicInfographics onBack={() => setShowStatsView(false)} />;
    }

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950 no-scrollbar">
            {/* Header */}
            <header
                className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
                style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
            >
                <button
                    onClick={onBack}
                    aria-label="Geri"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ChevronLeft size={20} />
                </button>
                <div className="text-center truncate flex-1 px-2">
                    <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        Manevi Karne
                    </h2>
                </div>
                <button
                    onClick={() => setShowRankModal(true)}
                    aria-label="Rütbeler"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-gold-500 dark:text-gold-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <Trophy size={19} />
                </button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 space-y-5 pb-10">
                {/* Level Card */}
                <div className="bg-slate-900 rounded-[12px] p-5 text-white border border-limestone-200/10 arch-soft-shadow">
                    <div className="flex items-center justify-between gap-3 mb-5">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-14 h-14 bg-slate-800 rounded-[10px] flex items-center justify-center border border-slate-700 shrink-0">
                                <User size={26} className="text-emerald-400" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-medium text-emerald-400 tabular-nums">
                                    Seviye {stats.level} · {stats.xp} XP
                                </p>
                                <h3 className="font-display text-2xl font-medium tracking-tight mt-0.5 truncate">
                                    {currentLevel.name}
                                </h3>
                            </div>
                        </div>
                        <button
                            onClick={() => setShowRankModal(true)}
                            className="min-h-[44px] px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-[8px] border border-slate-700 flex items-center gap-1.5 text-xs font-medium text-slate-200 transition-colors shrink-0"
                        >
                            <Info size={15} className="text-emerald-400" />
                            <span>Rütbeler</span>
                        </button>
                    </div>

                    <div>
                        <div className="flex justify-between text-xs text-slate-400 mb-2 tabular-nums">
                            <span>Sonraki Seviye</span>
                            <span>
                                {nextLevel ? `${nextLevel.minXp - stats.xp} XP · ${nextLevel.name}` : 'En Üst Seviye'}
                            </span>
                        </div>
                        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                                style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* Today's Worship Summary Ring */}
                <DailyWorshipSummary showPrayerNavigation />

                {/* Stats Navigation Row */}
                <button
                    onClick={() => setShowStatsView(true)}
                    className="w-full min-h-[64px] bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-4 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex items-center justify-between gap-3 active:scale-[0.99] transition-all"
                >
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[8px] flex items-center justify-center shrink-0">
                            <BarChart3 size={20} />
                        </div>
                        <div className="text-left min-w-0">
                            <h3 className="font-display font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                                İstatistikler ve Grafikler
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                İbadet takibini görselleştir
                            </p>
                        </div>
                    </div>
                    <ChevronRight size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
                </button>

                {/* Activity Rings */}
                <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[10px] p-5 border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow">
                    <div className="flex items-center justify-between mb-5">
                        <h3 className="font-display font-medium text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Target className="text-emerald-600 dark:text-emerald-400" size={18} />
                            <span>Aktivite Halkaları</span>
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400">Özet</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        {/* Zikir Ring */}
                        <div className="flex flex-col items-center">
                            <div className="relative flex items-center justify-center w-20 h-20">
                                <svg className="w-full h-full -rotate-90">
                                    <circle cx="40" cy="40" r="33" stroke="currentColor" strokeWidth="7" fill="transparent" className="text-warm-100 dark:text-slate-800" />
                                    <circle
                                        cx="40"
                                        cy="40"
                                        r="33"
                                        stroke="currentColor"
                                        strokeWidth="7"
                                        fill="transparent"
                                        strokeDasharray="207"
                                        strokeDashoffset={207 - (Math.min(100, (stats.totalZikir / 1000) * 100) / 100) * 207}
                                        strokeLinecap="round"
                                        className="text-emerald-600 dark:text-emerald-400 transition-all duration-700"
                                    />
                                </svg>
                                <Target size={18} className="absolute text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                                {stats.totalZikir}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">Zikir</span>
                        </div>

                        {/* Namaz Ring */}
                        <div className="flex flex-col items-center">
                            <div className="relative flex items-center justify-center w-20 h-20">
                                <svg className="w-full h-full -rotate-90">
                                    <circle cx="40" cy="40" r="33" stroke="currentColor" strokeWidth="7" fill="transparent" className="text-warm-100 dark:text-slate-800" />
                                    <circle
                                        cx="40"
                                        cy="40"
                                        r="33"
                                        stroke="currentColor"
                                        strokeWidth="7"
                                        fill="transparent"
                                        strokeDasharray="207"
                                        strokeDashoffset={207 - (Math.min(100, prayerPercentage) / 100) * 207}
                                        strokeLinecap="round"
                                        className="text-emerald-500 dark:text-emerald-500 transition-all duration-700"
                                    />
                                </svg>
                                <Check size={18} className="absolute text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                                %{prayerPercentage}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">Namaz</span>
                        </div>

                        {/* Okuma Ring */}
                        <button
                            type="button"
                            onClick={handleAddPage}
                            className="flex flex-col items-center group active:scale-95 transition-transform"
                        >
                            <div className="relative flex items-center justify-center w-20 h-20">
                                <svg className="w-full h-full -rotate-90">
                                    <circle cx="40" cy="40" r="33" stroke="currentColor" strokeWidth="7" fill="transparent" className="text-warm-100 dark:text-slate-800" />
                                    <circle
                                        cx="40"
                                        cy="40"
                                        r="33"
                                        stroke="currentColor"
                                        strokeWidth="7"
                                        fill="transparent"
                                        strokeDasharray="207"
                                        strokeDashoffset={207 - (Math.min(100, ((stats.pagesRead || 0) / 30) * 100) / 100) * 207}
                                        strokeLinecap="round"
                                        className="text-gold-500 dark:text-gold-400 transition-all duration-700"
                                    />
                                </svg>
                                <BookOpen size={18} className="absolute text-gold-500 dark:text-gold-400" />
                            </div>
                            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                                {stats.pagesRead || 0}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">Okuma (+1)</span>
                        </button>
                    </div>
                </div>

                {/* Daily Routine */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Award className="text-emerald-600 dark:text-emerald-400" size={18} />
                            <span>Günün İslami Rutini</span>
                        </h3>
                        <button
                            onClick={() => {
                                localStorage.removeItem('tasks_date');
                                loadData();
                            }}
                            aria-label="Rutini yenile"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex items-center justify-center text-slate-500 hover:text-emerald-600 transition-colors"
                        >
                            <RotateCcw size={16} />
                        </button>
                    </div>

                    <div className="space-y-2.5">
                        {tasks.map(task => {
                            const taskProgress = Math.min(100, (task.current / task.target) * 100);
                            return (
                                <div
                                    key={task.id}
                                    className={`p-4 rounded-[10px] border arch-soft-shadow transition-colors ${
                                        task.completed
                                            ? 'bg-emerald-50/75 dark:bg-emerald-900/20 border-emerald-600/30 dark:border-emerald-500/30 limestone-surface'
                                            : 'bg-warm-50/95 dark:bg-slate-900/95 border-limestone-200/10 dark:border-slate-800/80 limestone-surface'
                                    }`}
                                >
                                    <div className="flex justify-between items-start gap-2 mb-2.5">
                                        <div className="min-w-0">
                                            <p
                                                className={`font-medium text-sm ${
                                                    task.completed
                                                        ? 'text-emerald-800 dark:text-emerald-300 font-semibold'
                                                        : 'text-slate-900 dark:text-slate-100'
                                                }`}
                                            >
                                                {task.text}
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 tabular-nums">
                                                <span className="text-gold-500 dark:text-gold-400 font-semibold">
                                                    +{task.xpReward} XP
                                                </span>
                                                {task.completed && (
                                                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                                                        <Check size={11} /> Tamamlandı
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                        <span
                                            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                                                task.completed
                                                    ? 'text-emerald-700 dark:text-emerald-400'
                                                    : 'text-slate-500 dark:text-slate-400'
                                            }`}
                                        >
                                            {task.current}/{task.target}
                                        </span>
                                    </div>

                                    <div className="w-full h-1.5 bg-warm-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-500"
                                            style={{ width: `${taskProgress}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Badges */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Medal className="text-gold-500 dark:text-gold-400" size={18} />
                            <span>Rozet Koleksiyonu</span>
                        </h3>
                        <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                            {earnedBadgesCount} / {ALL_BADGES.length}
                        </span>
                    </div>

                    <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                        {ALL_BADGES.map((badge) => {
                            const isEarned = badge.condition(stats);
                            return (
                                <button
                                    key={badge.id}
                                    onClick={() => setSelectedBadge(badge)}
                                    className={`aspect-square rounded-[10px] flex flex-col items-center justify-center p-1.5 border arch-soft-shadow transition-all relative ${
                                        isEarned
                                            ? 'bg-warm-50/95 dark:bg-slate-900/95 limestone-surface border-limestone-200/10 dark:border-slate-800/80 hover:border-emerald-600/40'
                                            : 'bg-warm-100/60 dark:bg-slate-900/50 border-slate-200/50 dark:border-slate-800/60 opacity-60'
                                    }`}
                                >
                                    <div
                                        className={`mb-1 ${
                                            isEarned
                                                ? badge.tone === 'gold'
                                                    ? 'text-gold-500 dark:text-gold-400'
                                                    : 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-slate-400 dark:text-slate-600'
                                        }`}
                                    >
                                        <badge.icon size={24} />
                                    </div>
                                    <span
                                        className={`text-[10px] text-center font-medium leading-tight line-clamp-2 ${
                                            isEarned ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500'
                                        }`}
                                    >
                                        {badge.name}
                                    </span>

                                    {!isEarned && (
                                        <div className="absolute top-1.5 right-1.5 text-slate-400 dark:text-slate-600">
                                            <Lock size={10} />
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Notification & Data Backup Controls */}
                <div className="space-y-3">
                    {/* Günlük Etkileşim Bildirimleri */}
                    <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[10px] p-4 border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[8px] flex items-center justify-center shrink-0">
                                <Bell size={18} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-display font-medium text-sm text-slate-900 dark:text-slate-100">
                                    Günlük Etkileşim Bildirimleri
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                    {isNativePlatform
                                        ? 'Günün ayeti, hadis ve zikir hatırlatmaları (varsayılan kapalı)'
                                        : 'Bildirimler yalnızca mobil uygulamada çalışır'}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            role="switch"
                            aria-checked={isNativePlatform ? dailyEngagementEnabled : false}
                            aria-label="Günlük etkileşim bildirimlerini aç veya kapat"
                            disabled={!isNativePlatform || isTogglingEngagement}
                            onClick={handleToggleDailyEngagement}
                            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 disabled:opacity-45 ${
                                isNativePlatform && dailyEngagementEnabled
                                    ? 'bg-emerald-600'
                                    : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                        >
                            <span
                                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                    isNativePlatform && dailyEngagementEnabled ? 'translate-x-5' : 'translate-x-0'
                                }`}
                            />
                        </button>
                    </div>

                    {/* Verilerimi Yedekle / Yedekten Geri Yükle */}
                    <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[10px] p-4 border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow space-y-3">
                        <div>
                            <h3 className="font-display font-medium text-sm text-slate-900 dark:text-slate-100">
                                Veri Yedekleme ve Geri Yükleme
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                Kaza, zikir, ibadet istatistikleri ve ayarlarınızı JSON dosyası olarak saklayın.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={handleBackupExport}
                                className="min-h-[44px] px-3.5 py-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                            >
                                <Download size={15} />
                                <span>Verilerimi yedekle</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="min-h-[44px] px-3.5 py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-500/40 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                            >
                                <Upload size={15} />
                                <span>Yedekten geri yükle</span>
                            </button>
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/json,.json"
                            onChange={handleBackupFileSelected}
                            className="hidden"
                        />
                    </div>
                </div>

                {/* Reset Button */}
                <div className="pt-2">
                    <button
                        onClick={() => setShowResetModal(true)}
                        className="w-full min-h-[44px] py-3 rounded-[8px] bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 border border-rose-200/60 dark:border-rose-900/40 transition-colors"
                    >
                        <RotateCcw size={14} />
                        Tüm İstatistikleri Sıfırla
                    </button>
                </div>

                {/* Backup / Notification Feedback Dialog */}
                <PortalDialog
                    isOpen={Boolean(feedbackDialog)}
                    onClose={() => setFeedbackDialog(null)}
                    maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                    panelClassName="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[14px] p-6 text-center arch-soft-shadow border border-limestone-200/10 dark:border-slate-800"
                    ariaLabel={feedbackDialog?.title || 'Bilgi'}
                >
                    {feedbackDialog && (
                        <>
                            <div
                                className={`mx-auto w-12 h-12 rounded-[10px] flex items-center justify-center mb-4 ${
                                    feedbackDialog.isError
                                        ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                                        : 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400'
                                }`}
                            >
                                {feedbackDialog.isError ? <AlertTriangle size={22} /> : <Check size={22} />}
                            </div>
                            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                                {feedbackDialog.title}
                            </h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm mb-5 leading-relaxed">
                                {feedbackDialog.message}
                            </p>
                            <button
                                type="button"
                                onClick={() => setFeedbackDialog(null)}
                                className="w-full min-h-[44px] py-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
                            >
                                Tamam
                            </button>
                        </>
                    )}
                </PortalDialog>

                {/* Reset Modal */}
                <PortalDialog
                    isOpen={showResetModal}
                    onClose={() => setShowResetModal(false)}
                    maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                    panelClassName="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10 dark:border-slate-800"
                    ariaLabel="İstatistikleri Sıfırla"
                >
                    <div className="flex flex-col items-center text-center mb-5">
                        <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-[10px] flex items-center justify-center mb-4">
                            <AlertTriangle size={26} />
                        </div>
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                            Emin misiniz?
                        </h3>
                        <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                            Tüm seviye, rozet, günlük görev, zikir, kaza ve bugünkü namaz işaretlemeleriniz kalıcı olarak sıfırlanacaktır.
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => setShowResetModal(false)}
                            className="min-h-[44px] py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm"
                        >
                            Vazgeç
                        </button>
                        <button
                            type="button"
                            onClick={handleResetConfirm}
                            className="min-h-[44px] py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
                        >
                            Evet, Sıfırla
                        </button>
                    </div>
                </PortalDialog>

                {/* Badge Detail Modal */}
                <PortalDialog
                    isOpen={Boolean(selectedBadge)}
                    onClose={() => setSelectedBadge(null)}
                    maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                    panelClassName="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10 dark:border-slate-800 relative"
                    ariaLabel={selectedBadge?.name || 'Rozet Detayı'}
                >
                    {selectedBadge && (
                        <>
                            <button
                                type="button"
                                onClick={() => setSelectedBadge(null)}
                                aria-label="Kapat"
                                className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-800"
                            >
                                <X size={20} />
                            </button>

                            <div className="flex flex-col items-center text-center pt-2">
                                <div
                                    className={`w-20 h-20 rounded-[12px] flex items-center justify-center mb-4 border ${
                                        selectedBadge.condition(stats)
                                            ? selectedBadge.tone === 'gold'
                                                ? 'bg-gold-500/15 border-gold-500/20 text-gold-500 dark:text-gold-400'
                                                : 'bg-emerald-50 dark:bg-emerald-900/25 border-emerald-600/20 text-emerald-700 dark:text-emerald-400'
                                            : 'bg-warm-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-400'
                                    }`}
                                >
                                    <selectedBadge.icon size={34} />
                                </div>
                                <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                                    {selectedBadge.name}
                                </h3>
                                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-5">
                                    {selectedBadge.description}
                                </p>

                                {selectedBadge.condition(stats) ? (
                                    <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[8px] font-semibold text-xs flex items-center gap-1.5">
                                        <Check size={15} /> Kazanıldı
                                    </div>
                                ) : (
                                    <div className="px-4 py-2 bg-warm-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-[8px] font-semibold text-xs flex items-center gap-1.5">
                                        <Lock size={14} /> Henüz Kazanılmadı
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </PortalDialog>

                {/* Rank Modal */}
                <PortalSheet
                    isOpen={showRankModal}
                    onClose={() => setShowRankModal(false)}
                    alignDesktopCenter
                    maxWidthClass="max-w-[480px] sm:max-w-[540px]"
                    heightClass="h-[min(84dvh,calc(var(--vvh,100dvh)-16px))]"
                    ariaLabel="Rütbe Ağacı"
                >
                    <div className="px-5 pt-3 pb-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />
                        <div className="flex justify-between items-center">
                            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 flex items-center gap-2">
                                <Trophy className="text-gold-500 dark:text-gold-400" size={18} />
                                <span>Rütbe Ağacı</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowRankModal(false)}
                                aria-label="Kapat"
                                className="min-w-[44px] min-h-[44px] bg-warm-100 dark:bg-slate-800 rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400"
                            >
                                <X size={19} />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 space-y-2.5 pb-8">
                        {RANKS.map((rank) => {
                            const isUnlocked = stats.xp >= rank.minXp;
                            const isCurrent = rank.level === stats.level;
                            const isNext = rank.level === stats.level + 1;
                            const remainingXP = Math.max(0, rank.minXp - stats.xp);
                            const estimatedTasks = Math.ceil(remainingXP / 50);

                            return (
                                <div
                                    key={rank.level}
                                    className={`p-3.5 rounded-[10px] border transition-colors ${
                                        isCurrent
                                            ? 'bg-emerald-50/70 dark:bg-emerald-900/20 border-emerald-600/50'
                                            : isUnlocked
                                                ? 'bg-warm-50/90 dark:bg-slate-800/50 border-limestone-200/10 dark:border-slate-800'
                                                : 'bg-warm-100/60 dark:bg-slate-900 border-slate-200/50 dark:border-slate-800/60 opacity-70'
                                    }`}
                                >
                                    <div className="flex justify-between items-center">
                                        <div className="flex items-center gap-3">
                                            <div
                                                className={`w-8 h-8 rounded-[7px] flex items-center justify-center text-xs font-mono font-semibold tabular-nums ${
                                                    isCurrent
                                                        ? 'bg-emerald-600 text-white'
                                                        : isUnlocked
                                                            ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                                                            : 'bg-warm-200 dark:bg-slate-800 text-slate-500'
                                                }`}
                                            >
                                                {rank.level}
                                            </div>
                                            <div>
                                                <span
                                                    className={`text-sm font-semibold block ${
                                                        isCurrent
                                                            ? 'text-emerald-700 dark:text-emerald-400'
                                                            : 'text-slate-900 dark:text-slate-100'
                                                    }`}
                                                >
                                                    {rank.name}
                                                </span>
                                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                                    {rank.minXp} XP
                                                </span>
                                            </div>
                                        </div>
                                        {isCurrent && (
                                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                Mevcut
                                            </span>
                                        )}
                                        {!isUnlocked && !isNext && <Lock size={15} className="text-slate-400" />}
                                        {isUnlocked && !isCurrent && <Check size={16} className="text-emerald-600 dark:text-emerald-400" />}
                                    </div>

                                    {isNext && (
                                        <div className="mt-3 space-y-2">
                                            <div className="w-full h-1.5 bg-warm-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-500"
                                                    style={{ width: `${Math.min(100, (stats.xp / rank.minXp) * 100)}%` }}
                                                />
                                            </div>
                                            <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                                                Sonraki rütbe için <b>{remainingXP} XP</b> (yaklaşık <b>{estimatedTasks} görev</b>) gerekiyor.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </PortalSheet>
            </div>
        </div>
    );
};

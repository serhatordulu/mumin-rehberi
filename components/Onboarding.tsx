import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
    ChevronRight,
    ChevronLeft,
    Bell,
    Loader2,
    Clock,
    Compass,
    BookOpen,
    Headphones,
    Tasbih,
    Book,
    Calendar,
    Coins,
    Check,
    AppIcon,
    MapPin,
    Timer,
    CheckCircle2,
    AlertTriangle,
    Shield,
} from './Icons';
import { NotificationService, ExactAlarmStatus } from '../services/notificationService';
import {
    checkNativeLocationPermission,
    openAppNotificationSettings,
    openAppPermissionsSettings,
} from '../services/appSettingsBridge';
import { useApp } from '../contexts/AppContext';

const waitForActiveAndSettle = async (delayMs: number): Promise<void> => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                document.removeEventListener('visibilitychange', onVis);
                resolve();
            };
            const onVis = () => {
                if (document.visibilityState === 'visible') finish();
            };
            document.addEventListener('visibilitychange', onVis);
            setTimeout(finish, 4000);
        });
    }
    if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
};

interface OnboardingProps {
    onComplete: () => void;
}

interface FeatureRow {
    icon: React.ElementType;
    title: string;
    desc: string;
}

interface OnboardingStepMeta {
    kicker: string;
    invocation?: string;
    title: string;
    desc: string;
    features: FeatureRow[];
    isPermissionStep?: boolean;
}

const STEPS: OnboardingStepMeta[] = [
    {
        kicker: 'Vakit ve Kur’an Rehberi',
        invocation: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ',
        title: 'Vaktin bereketi ve Kur’an hep yanında',
        desc: 'Namaz vakitlerinden kıble yönüne ve 604 sayfa Mushaf’a kadar temel ibadet araçların tek ekranda.',
        features: [
            {
                icon: Clock,
                title: 'Namaz Vakitleri, İmsakiye ve Widget',
                desc: 'Diyanet uyumlu anlık vakitler, 30 günlük imsakiye ve ana ekran widget’ları.',
            },
            {
                icon: Compass,
                title: 'Kıble Bulucu ve Yakın Camiler',
                desc: 'Pusula, harita ve güneş açısıyla kıbleyi bul; çevrendeki camilere ulaş.',
            },
            {
                icon: BookOpen,
                title: 'Kur’an-ı Kerim ve 604 Sayfa Mushaf',
                desc: 'Elmalılı ve Diyanet meali, karşılaştırmalı tefsir ve rahat okuma temaları.',
            },
            {
                icon: Headphones,
                title: 'Sesli Kur’an, Ezber ve Hatim',
                desc: 'Sureleri sesli dinle, tekrarlı ezber yap ve günlük hatmini takip et.',
            },
        ],
    },
    {
        kicker: 'Zikir, İlim ve Takip',
        title: 'Maneviyatını düzen ve ilimle güçlendir',
        desc: 'Sahih kaynaklardan günlük zikirlere, kaza takibinden zekât hesabına kadar tüm yardımcılar elinin altında.',
        features: [
            {
                icon: Tasbih,
                title: 'Zikirmatik ve Esmaü’l-Hüsna',
                desc: 'Çoklu sayaçlar, titreşimli tesbihat ve anlamlarıyla 99 güzel isim.',
            },
            {
                icon: Book,
                title: 'Sahih Hadis, Dua ve İslam Kütüphanesi',
                desc: 'Buhârî hadisleri, özel dua hatırlatıcıları, Siyer ve Dini Asistan.',
            },
            {
                icon: Calendar,
                title: 'Kaza Takibi ve Mübarek Günler',
                desc: 'Kaza namazı ve oruç kaydı, kandil takvimi ve tebrik kartları.',
            },
            {
                icon: Coins,
                title: 'Zekât, Rehberler ve Yedekleme',
                desc: 'Güncel kurla zekât hesabı; Hac, Umre, cenaze rehberleri ve cihaz yedeği.',
            },
        ],
    },
    {
        kicker: 'Kurulum ve İzinler',
        invocation: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ',
        title: 'Kardeşim, her vaktin bereketi seninle olsun',
        desc: 'Vakit bildirimleri, tam zamanlı alarmlar ve konum doğruluğu için üç kısa ayarı tamamlayalım.',
        features: [],
        isPermissionStep: true,
    },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
    const { location, openLocationPicker, requestLocationPermission, registerBackHandler } = useApp();

    const [step, setStep] = useState(0);
    const [isBusy, setIsBusy] = useState(false);
    const pendingLocationSettingsRefreshRef = useRef(false);
    const locationPermissionGrantedRef = useRef(false);

    // İzin durumları
    const [notifStatus, setNotifStatus] = useState<'granted' | 'prompt' | 'denied'>('prompt');
    const [alarmStatus, setAlarmStatus] = useState<'granted' | 'prompt' | 'denied' | 'web_ready'>('prompt');
    const [locationStatus, setLocationStatus] = useState<'granted' | 'manual' | 'prompt' | 'denied'>('prompt');
    const [showNotifSuppressedHint, setShowNotifSuppressedHint] = useState(false);

    const refreshPermissionStates = useCallback(async () => {
        if (Capacitor.isNativePlatform()) {
            try {
                const perm = await LocalNotifications.checkPermissions();
                if (perm.display === 'granted') {
                    setNotifStatus('granted');
                } else if (perm.display === 'denied') {
                    setNotifStatus('denied');
                } else {
                    setNotifStatus('prompt');
                }
            } catch {
                setNotifStatus('prompt');
            }

            try {
                const exact: ExactAlarmStatus = await NotificationService.checkExactAlarmSetting();
                if (exact === 'granted' || exact === 'unsupported') {
                    setAlarmStatus(NotificationService.isDailyEngagementEnabled() ? 'granted' : 'prompt');
                } else if (exact === 'denied') {
                    setAlarmStatus('denied');
                } else {
                    setAlarmStatus('prompt');
                }
            } catch {
                setAlarmStatus('prompt');
            }
        } else {
            if (typeof window !== 'undefined' && 'Notification' in window) {
                if (Notification.permission === 'granted') setNotifStatus('granted');
                else if (Notification.permission === 'denied') setNotifStatus('denied');
                else setNotifStatus('prompt');
            }
            if (NotificationService.isDailyEngagementEnabled()) {
                setAlarmStatus('web_ready');
            }
        }

        if (!location.isFallback && location.coords) {
            setLocationStatus((prev) => (prev === 'granted' ? 'granted' : 'manual'));
            return;
        }

        if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
            const nativeLoc = await checkNativeLocationPermission();
            if (nativeLoc) {
                if (nativeLoc.status === 'granted') {
                    locationPermissionGrantedRef.current = true;
                    setLocationStatus((prev) => (prev === 'granted' ? 'granted' : 'prompt'));
                } else if (nativeLoc.status === 'denied') {
                    setLocationStatus('denied');
                } else {
                    setLocationStatus('prompt');
                }
                return;
            }
        }

        if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
            try {
                const res = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
                if (res.state === 'denied') {
                    setLocationStatus('denied');
                } else if (res.state === 'granted') {
                    locationPermissionGrantedRef.current = true;
                    setLocationStatus((prev) => (prev === 'denied' ? 'prompt' : prev));
                }
            } catch {
                // permissions.query desteklenmiyor olabilir
            }
        }
    }, [location.isFallback, location.coords]);

    useEffect(() => {
        refreshPermissionStates();
    }, [refreshPermissionStates]);

    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return;
        let handle: { remove: () => Promise<void> } | null = null;
        let mounted = true;
        CapacitorApp.addListener('appStateChange', (state) => {
            if (state.isActive && mounted) {
                refreshPermissionStates();
                if (pendingLocationSettingsRefreshRef.current) {
                    pendingLocationSettingsRefreshRef.current = false;
                    requestLocationPermission()
                        .then((res) => {
                            if (!mounted) return;
                            if (res.permissionGranted) {
                                locationPermissionGrantedRef.current = true;
                            }
                            if (res.status === 'granted') setLocationStatus('granted');
                            else if (res.status === 'permission_denied') setLocationStatus('denied');
                        })
                        .catch(() => {});
                }
            }
        }).then((h) => {
            if (mounted) handle = h;
            else h.remove();
        });
        return () => {
            mounted = false;
            handle?.remove();
        };
    }, [refreshPermissionStates, requestLocationPermission]);

    const finishOnboarding = useCallback(() => {
        try {
            localStorage.setItem('has_seen_onboarding', 'true');
            localStorage.setItem('permission_explained', 'true');
            if (!localStorage.getItem('user_location') && !locationPermissionGrantedRef.current) {
                localStorage.setItem('location_onboarding_skipped', 'true');
            }
        } catch {
            // Storage unavailable
        }
        onComplete();
    }, [onComplete]);

    useEffect(() => {
        return registerBackHandler('onboarding-steps', () => {
            if (isBusy) return true;
            if (step > 0) {
                setStep((s) => Math.max(0, s - 1));
                return true;
            }
            return false;
        });
    }, [registerBackHandler, step, isBusy]);

    const handleRequestNotification = async (): Promise<boolean> => {
        setShowNotifSuppressedHint(false);
        try {
            localStorage.setItem('notif_permission_requested', 'true');
        } catch {
            // Storage unavailable
        }

        const startedAt = Date.now();
        if (Capacitor.isNativePlatform()) {
            const current = await LocalNotifications.checkPermissions().catch(() => null);
            if (current?.display === 'granted') {
                setNotifStatus('granted');
                return true;
            }
            const granted = await NotificationService.requestPermissions();
            const elapsed = Date.now() - startedAt;
            if (granted) {
                setNotifStatus('granted');
                return true;
            }
            setNotifStatus('denied');
            if (elapsed < 250) {
                setShowNotifSuppressedHint(true);
            }
            return false;
        }

        if (typeof window !== 'undefined' && 'Notification' in window) {
            if (Notification.permission === 'granted') {
                setNotifStatus('granted');
                return true;
            }
            if (Notification.permission === 'default') {
                const res = await Notification.requestPermission().catch(() => 'denied');
                const ok = res === 'granted';
                setNotifStatus(ok ? 'granted' : 'denied');
                return ok;
            }
            setNotifStatus('denied');
            setShowNotifSuppressedHint(true);
            return false;
        }
        return false;
    };

    const handleRequestAlarmAndReminder = async (): Promise<boolean> => {
        try {
            localStorage.setItem('alarm_permission_requested', 'true');
        } catch {
            // Storage unavailable
        }
        NotificationService.setDailyEngagementPreference(true);

        if (Capacitor.isNativePlatform()) {
            const currentExact = await NotificationService.checkExactAlarmSetting();
            if (currentExact === 'granted' || currentExact === 'unsupported') {
                setAlarmStatus('granted');
                return true;
            }
            const updatedExact = await NotificationService.openExactAlarmSettings();
            if (updatedExact === 'granted' || updatedExact === 'unsupported') {
                setAlarmStatus('granted');
                return true;
            }
            setAlarmStatus('denied');
            return false;
        }

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            const res = await Notification.requestPermission().catch(() => 'default');
            if (res === 'granted') setNotifStatus('granted');
        }
        setAlarmStatus('web_ready');
        return true;
    };

    const handleRequestLocation = async (maxCoordWaitMs?: number): Promise<boolean> => {
        const res = await requestLocationPermission(maxCoordWaitMs ? { maxCoordWaitMs } : undefined);
        if (res.permissionGranted) {
            locationPermissionGrantedRef.current = true;
        }
        if (res.status === 'granted') {
            setLocationStatus('granted');
            return true;
        }
        setLocationStatus(res.status === 'permission_denied' ? 'denied' : 'prompt');
        return false;
    };

    // 3. adım ana butonunda sırayla Bildirim -> Konum -> Tam Vakit Alarmı ister
    const requestAllMissingPermissionsAndFinish = async () => {
        if (isBusy) return;
        setIsBusy(true);
        try {
            if (notifStatus !== 'granted') {
                await handleRequestNotification();
                await waitForActiveAndSettle(450);
            }

            if (locationStatus !== 'granted' && locationStatus !== 'manual') {
                await handleRequestLocation(2500);
                await waitForActiveAndSettle(350);
            }

            if (alarmStatus !== 'granted' && alarmStatus !== 'web_ready') {
                await handleRequestAlarmAndReminder();
                if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                    await new Promise<void>((resolve) => {
                        let done = false;
                        const finishWait = () => {
                            if (done) return;
                            done = true;
                            document.removeEventListener('visibilitychange', onVis);
                            resolve();
                        };
                        const onVis = () => {
                            if (document.visibilityState === 'visible') finishWait();
                        };
                        document.addEventListener('visibilitychange', onVis);
                        setTimeout(finishWait, 15000);
                    });
                }
            }
        } finally {
            setIsBusy(false);
            finishOnboarding();
        }
    };

    const handleNext = async () => {
        if (step < STEPS.length - 1) {
            setStep((s) => s + 1);
            return;
        }
        await requestAllMissingPermissionsAndFinish();
    };

    const current = STEPS[step];
    const alarmReady = alarmStatus === 'granted' || alarmStatus === 'web_ready';
    const locationReady = locationStatus === 'granted' || locationStatus === 'manual';
    const allReady = notifStatus === 'granted' && alarmReady && locationReady;

    return (
        <div
            className="fixed inset-x-0 z-[100] bg-warm-200 dark:bg-slate-950 text-slate-900 dark:text-slate-50 flex flex-col w-full max-w-[480px] sm:max-w-[680px] mx-auto sm:border-x border-slate-200/80 dark:border-slate-800 overflow-hidden"
            style={{
                top: 'var(--vv-offset-top, 0px)',
                height: 'var(--vvh, 100dvh)',
                paddingTop: 'calc(max(var(--sat, 0px), 8px))',
                paddingBottom: 'calc(max(var(--sab, 0px), 10px))',
                paddingLeft: 'var(--sal, 0px)',
                paddingRight: 'var(--sar, 0px)',
            }}
        >
            {/* Kompakt Üst Çubuk */}
            <header className="flex items-center justify-between px-4 sm:px-6 pb-1.5 shrink-0">
                <span className="font-display text-base font-medium tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap truncate">
                    Mümin Rehberi
                </span>

                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {step + 1} / {STEPS.length}
                </span>

                <button
                    type="button"
                    onClick={finishOnboarding}
                    disabled={isBusy}
                    className="min-h-[44px] min-w-[44px] px-2 flex items-center justify-end text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors shrink-0 disabled:opacity-50 whitespace-nowrap"
                >
                    Atla
                </button>
            </header>

            {/* Ekrana Sığan Ana İçerik Alanı (Büyük yazı tipi için güvenli taşma korumalı) */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 sm:px-8 py-1 flex flex-col">
                <div className="my-auto w-full max-w-xl mx-auto">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        >
                            <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 rounded-[16px] arch-soft-shadow overflow-hidden">
                                {/* Kart Üst Başlığı */}
                                <div className="px-4 pt-3.5 pb-3 sm:px-6 sm:pt-5 sm:pb-4 border-b border-slate-200/70 dark:border-slate-800">
                                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                            {current.kicker}
                                        </span>
                                        {current.invocation && (
                                            <span dir="rtl" className="font-arabic text-base leading-none text-gold-600 dark:text-gold-400">
                                                {current.invocation}
                                            </span>
                                        )}
                                    </div>

                                    <h2 className="font-display text-[19px] sm:text-2xl font-medium text-slate-900 dark:text-slate-50 leading-snug text-balance">
                                        {current.title}
                                    </h2>
                                    <p className="mt-1 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {current.desc}
                                    </p>
                                </div>

                                {!current.isPermissionStep ? (
                                    /* Adım 1 & 2: Kompakt 4 Satırlı Özellik Listesi */
                                    <ul className="divide-y divide-slate-200/70 dark:divide-slate-800">
                                        {current.features.map((item) => (
                                            <li
                                                key={item.title}
                                                className="px-4 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-3"
                                            >
                                                <div className="w-8 h-8 rounded-[8px] bg-warm-200/80 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <AppIcon icon={item.icon} size={17} />
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                                        {item.title}
                                                    </h3>
                                                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                                                        {item.desc}
                                                    </p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    /* Adım 3: Kompakt 3 Satırlı İzin Kutusu + Satır İçi Şehir Seç */
                                    <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                                        {/* Satır 1: Bildirimler */}
                                        <button
                                            type="button"
                                            onClick={notifStatus === 'denied' ? openAppNotificationSettings : handleRequestNotification}
                                            disabled={isBusy || notifStatus === 'granted'}
                                            className="w-full min-h-[60px] px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 text-left hover:bg-warm-100/60 dark:hover:bg-slate-800/40 transition-colors disabled:hover:bg-transparent"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-[9px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <AppIcon icon={Bell} size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                                        Bildirimler
                                                    </h3>
                                                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 leading-snug mt-0.5 truncate">
                                                        Ezan vakti, kandil ve günlük hatırlatmalar
                                                    </p>
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap ${
                                                    notifStatus === 'granted'
                                                        ? 'text-emerald-700 dark:text-emerald-400'
                                                        : notifStatus === 'denied'
                                                            ? 'text-amber-700 dark:text-amber-300'
                                                            : 'text-slate-500 dark:text-slate-400'
                                                }`}
                                            >
                                                <AppIcon
                                                    icon={notifStatus === 'granted' ? CheckCircle2 : notifStatus === 'denied' ? AlertTriangle : Bell}
                                                    size={14}
                                                />
                                                <span>
                                                    {notifStatus === 'granted'
                                                        ? 'Aktif'
                                                        : notifStatus === 'denied'
                                                            ? 'Ayarları Aç'
                                                            : 'Bekliyor'}
                                                </span>
                                            </span>
                                        </button>

                                        {showNotifSuppressedHint && (
                                            <div className="px-4 py-1.5 sm:px-6 bg-amber-50/90 dark:bg-amber-950/35 flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-200 leading-snug">
                                                <span>Bildirim izni telefonda kapalı; uygulama bildirim ayarlarından açabilirsiniz.</span>
                                                <button
                                                    type="button"
                                                    onClick={openAppNotificationSettings}
                                                    className="px-2 py-1 rounded bg-amber-600 text-white font-semibold whitespace-nowrap shrink-0"
                                                >
                                                    Ayarları Aç
                                                </button>
                                            </div>
                                        )}

                                        {/* Satır 2: Tam Vakit Alarmı & Hatırlatıcı */}
                                        <button
                                            type="button"
                                            onClick={handleRequestAlarmAndReminder}
                                            disabled={isBusy || alarmReady}
                                            className="w-full min-h-[60px] px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 text-left hover:bg-warm-100/60 dark:hover:bg-slate-800/40 transition-colors disabled:hover:bg-transparent"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-[9px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <AppIcon icon={Timer} size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                                        Tam Vakit Alarmı &amp; Hatırlatıcı
                                                    </h3>
                                                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 leading-snug mt-0.5 truncate">
                                                        Uyku modunda bile tam dakikasında uyarı
                                                    </p>
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap ${
                                                    alarmReady
                                                        ? 'text-emerald-700 dark:text-emerald-400'
                                                        : alarmStatus === 'denied'
                                                            ? 'text-amber-700 dark:text-amber-300'
                                                            : 'text-slate-500 dark:text-slate-400'
                                                }`}
                                            >
                                                <AppIcon icon={alarmReady ? CheckCircle2 : Timer} size={14} />
                                                <span>{alarmReady ? 'Hazır' : 'Bekliyor'}</span>
                                            </span>
                                        </button>

                                        {/* Satır 3: Konum İzni & Şehir */}
                                        <div className="min-h-[60px] px-4 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-2.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (locationStatus === 'denied') {
                                                        pendingLocationSettingsRefreshRef.current = true;
                                                        void openAppPermissionsSettings();
                                                    } else {
                                                        void handleRequestLocation();
                                                    }
                                                }}
                                                disabled={isBusy || location.loading}
                                                className="flex items-center justify-between gap-2.5 min-w-0 flex-1 text-left min-h-[44px]"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-9 h-9 rounded-[9px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                        <AppIcon
                                                            icon={location.loading ? Loader2 : MapPin}
                                                            size={18}
                                                            className={location.loading ? 'animate-spin' : ''}
                                                        />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                                            Konum İzni
                                                        </h3>
                                                        <p
                                                            className={`text-[11px] sm:text-xs leading-snug mt-0.5 truncate ${
                                                                locationReady
                                                                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                                                    : locationStatus === 'denied'
                                                                        ? 'text-amber-700 dark:text-amber-300'
                                                                        : 'text-slate-600 dark:text-slate-400'
                                                            }`}
                                                        >
                                                            {location.loading
                                                                ? 'Konum alınıyor...'
                                                                : locationStatus === 'granted'
                                                                    ? `Konum Alındı · ${location.name}`
                                                                    : locationStatus === 'manual'
                                                                        ? `Seçili Şehir · ${location.name}`
                                                                        : locationStatus === 'denied'
                                                                            ? 'İzin kapalı — Ayarları aç veya şehir seç'
                                                                            : 'Otomatik konum için dokunun'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <span
                                                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 whitespace-nowrap ${
                                                        locationReady
                                                            ? 'text-emerald-700 dark:text-emerald-400'
                                                            : locationStatus === 'denied'
                                                                ? 'text-amber-700 dark:text-amber-300'
                                                                : 'text-slate-500 dark:text-slate-400'
                                                    }`}
                                                >
                                                    <AppIcon
                                                        icon={
                                                            locationReady
                                                                ? CheckCircle2
                                                                : locationStatus === 'denied'
                                                                    ? AlertTriangle
                                                                    : MapPin
                                                        }
                                                        size={14}
                                                    />
                                                    <span>
                                                        {locationStatus === 'granted'
                                                            ? 'Aktif'
                                                            : locationStatus === 'manual'
                                                                ? 'Seçildi'
                                                                : locationStatus === 'denied'
                                                                    ? 'Ayarları Aç'
                                                                    : 'İzin Ver'}
                                                    </span>
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openLocationPicker({
                                                        subtitle: 'Doğru vakit ve kıble için il ve ilçenizi seçin',
                                                    })
                                                }
                                                disabled={isBusy}
                                                className="min-h-[40px] px-2.5 rounded-[8px] border border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 text-xs font-medium inline-flex items-center gap-1 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                                            >
                                                <span>Şehir Seç</span>
                                            </button>
                                        </div>

                                        {/* Kısa Gizlilik Notu */}
                                        <div className="px-4 py-2 sm:px-6 bg-warm-100/70 dark:bg-slate-950/50 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                            <AppIcon icon={Shield} size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            <span>Tercihlerin yalnızca telefonunda saklanır; dilediğinde Ayarlar’dan değiştirebilirsin.</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            {/* Alt İlerleme ve Tek Ana CTA Çubuğu */}
            <div className="px-4 sm:px-6 pt-2 shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md">
                <div className="max-w-xl mx-auto">
                    <div className="flex items-center gap-1.5 mb-2">
                        {STEPS.map((s, i) => (
                            <button
                                key={s.kicker}
                                type="button"
                                aria-label={`Adım ${i + 1}: ${s.kicker}`}
                                onClick={() => {
                                    if (isBusy) return;
                                    setStep(i);
                                }}
                                className="flex-1 py-1.5 flex items-center"
                            >
                                <span
                                    className={`block w-full h-1 rounded-full transition-colors duration-200 ${
                                        i <= step
                                            ? 'bg-emerald-600 dark:bg-emerald-400'
                                            : 'bg-slate-300/80 dark:bg-slate-800'
                                    }`}
                                />
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2.5">
                        {step > 0 && (
                            <button
                                type="button"
                                onClick={() => setStep((s) => Math.max(0, s - 1))}
                                disabled={isBusy}
                                aria-label="Önceki adım"
                                className="min-w-[48px] min-h-[48px] rounded-[11px] bg-warm-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform shrink-0 disabled:opacity-50"
                            >
                                <ChevronLeft size={18} />
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={handleNext}
                            disabled={isBusy}
                            className="flex-1 min-h-[48px] px-5 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm rounded-[11px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-70"
                        >
                            {isBusy ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span className="whitespace-nowrap">İzinler Hazırlanıyor...</span>
                                </>
                            ) : current.isPermissionStep ? (
                                allReady ? (
                                    <>
                                        <Check size={17} />
                                        <span className="whitespace-nowrap">Mümin Rehberi’ne Başla</span>
                                    </>
                                ) : (
                                    <>
                                        <Bell size={17} />
                                        <span className="whitespace-nowrap">İzinleri Tamamla ve Başla</span>
                                    </>
                                )
                            ) : (
                                <>
                                    <span className="whitespace-nowrap">Devam Et</span>
                                    <ChevronRight size={18} />
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

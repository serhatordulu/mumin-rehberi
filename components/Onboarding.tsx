import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
    ChevronRight,
    ChevronLeft,
    Bell,
    Loader2,
    Clock,
    Compass,
    Mosque,
    BookOpen,
    Target,
    Book,
    Tasbih,
    Calendar,
    Coins,
    Hand,
    Check,
    AppIcon,
} from './Icons';
import { NotificationService } from '../services/notificationService';

interface OnboardingProps {
    onComplete: () => void;
}

interface FeatureRow {
    icon: React.ElementType;
    title: string;
    desc: string;
}

interface OnboardingStep {
    kicker: string;
    invocation?: string;
    heroIcon: React.ElementType;
    title: string;
    desc: string;
    features: FeatureRow[];
    isPermissionStep?: boolean;
}

const STEPS: OnboardingStep[] = [
    {
        kicker: 'Vakit ve Kıble',
        invocation: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ',
        heroIcon: Clock,
        title: 'Gününüz bereketle, kalbiniz huzurla dolsun',
        desc: 'Mümin Rehberi’ne hoş geldiniz. Günlük ibadetlerinizi kolaylaştırmak için ihtiyacınız olan her şey sade bir düzende elinizin altında.',
        features: [
            {
                icon: Clock,
                title: 'Namaz Vakitleri ve İmsakiye',
                desc: 'Şehrinize özel vakitleri, kalan süreyi ve 30 günlük imsakiyeyi anlık takip edin.',
            },
            {
                icon: Compass,
                title: 'Hassas Kıble Pusulası',
                desc: 'Yolculukta ya da yabancı bir yerde yönünüzü güvenle ve kolayca bulun.',
            },
            {
                icon: Mosque,
                title: 'Yakındaki Camiler',
                desc: 'Bulunduğunuz konuma en yakın camileri mesafesiyle birlikte görüntüleyin.',
            },
        ],
    },
    {
        kicker: 'Kur’an, Hadis ve İlim',
        heroIcon: BookOpen,
        title: 'Kelâm-ı Kadîm ve Sünnet ışığında',
        desc: 'Okumaktan dinlemeye, ezberden araştırmaya kadar güvenilir kaynaklara çevrimdışı da ulaşın.',
        features: [
            {
                icon: BookOpen,
                title: 'Kur’an-ı Kerim, Meal ve Sesli Dinleme',
                desc: 'Günışığı, Sepia ve Gece modlarıyla okuyun; Diyanet meali, tefsir ve ezber moduyla çalışın.',
            },
            {
                icon: Target,
                title: 'Hatim Takibi ve 30 Cüz',
                desc: 'Günlük sayfa veya cüz hedefinizi belirleyin, hatminizi kaldığınız yerden sürdürün.',
            },
            {
                icon: Book,
                title: 'Hadisler, Kütüphane ve Dini Asistan',
                desc: 'Sahih-i Buhârî arşivi, Siyer-i Nebi ve kaynaklı rehberlik her an yanınızda olsun.',
            },
        ],
    },
    {
        kicker: 'Zikir ve Günlük İbadet',
        heroIcon: Tasbih,
        title: 'Her anınızda yanınızda bir yol arkadaşı',
        desc: 'Tesbihatınızdan kaza borçlarınıza, mübarek günlerden hayır hesaplarına kadar günlük hayatınızı düzene koyun.',
        features: [
            {
                icon: Tasbih,
                title: 'Zikirmatik, Dualar ve Esmaü’l-Hüsna',
                desc: 'Dokunsal zikirmatik, Allah’ın 99 güzel ismi, günlük dualar ve kaza namazı-oruç takibi.',
            },
            {
                icon: Calendar,
                title: 'Mübarek Günler ve Tebrik Kartları',
                desc: 'Kandil ve bayramları önceden görün, sevdiklerinize gönülden tebrik kartları hazırlayın.',
            },
            {
                icon: Coins,
                title: 'Zekât, Hac/Umre ve Rehberler',
                desc: 'Güncel altın kuruyla nisap hesabı yapın; Hac, Umre ve cenaze rehberlerinden yararlanın.',
            },
        ],
    },
    {
        kicker: 'Vakit ve Dua Hatırlatıcı',
        heroIcon: Bell,
        title: 'Hiçbir vakti ve duayı kaçırmayın',
        desc: 'Rabbimiz vaktini bilen ve huzura koşan kullarından eylesin. Uyarıların tam zamanında size ulaşabilmesi için bildirim izni yeterlidir.',
        features: [
            {
                icon: Bell,
                title: 'Ezan ve Vakit Alarmları',
                desc: 'Her vakit için dilediğiniz sesi, sessiz bildirimi veya vakit öncesi hatırlatmayı seçebilirsiniz.',
            },
            {
                icon: Hand,
                title: 'Dua ve Mübarek Gece Uyarıları',
                desc: 'Kurduğunuz özel dua saatleri, kandiller ve cuma vakti hatırlatmaları zamanında ulaşır.',
            },
            {
                icon: Check,
                title: 'Tam Kontrol Sizde',
                desc: 'Bildirim tercihlerinizi uygulama içindeki ayarlardan dilediğiniz zaman değiştirebilirsiniz.',
            },
        ],
        isPermissionStep: true,
    },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
    const [step, setStep] = useState(0);
    const [isRequestingPermission, setIsRequestingPermission] = useState(false);
    const [showSuppressedNotice, setShowSuppressedNotice] = useState(false);

    const finishOnboarding = () => {
        try {
            localStorage.setItem('has_seen_onboarding', 'true');
            localStorage.setItem('permission_explained', 'true');
        } catch {
            // Storage unavailable
        }
        onComplete();
    };

    const requestNotificationPermission = async () => {
        if (isRequestingPermission) return;
        setIsRequestingPermission(true);
        setShowSuppressedNotice(false);

        const startedAt = Date.now();
        try {
            try {
                localStorage.setItem('notif_permission_requested', 'true');
            } catch {
                // Storage unavailable
            }
            if (Capacitor.isNativePlatform()) {
                const current = await LocalNotifications.checkPermissions().catch(() => null);
                if (current?.display === 'granted') {
                    finishOnboarding();
                    return;
                }

                const granted = await NotificationService.requestPermissions();
                const elapsed = Date.now() - startedAt;

                if (granted || elapsed >= 250) {
                    finishOnboarding();
                    return;
                }

                setShowSuppressedNotice(true);
                return;
            }

            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
                await Notification.requestPermission().catch(() => {});
            }
            finishOnboarding();
        } finally {
            setIsRequestingPermission(false);
        }
    };

    const handleNext = async () => {
        if (step < STEPS.length - 1) {
            setShowSuppressedNotice(false);
            setStep((s) => s + 1);
            return;
        }
        await requestNotificationPermission();
    };

    const current = STEPS[step];

    return (
        <div
            className="fixed inset-x-0 z-[9999] bg-warm-200 dark:bg-slate-950 text-slate-900 dark:text-slate-50 flex flex-col w-full max-w-[480px] sm:max-w-[680px] md:max-w-[820px] mx-auto sm:border-x border-slate-200/80 dark:border-slate-800 overflow-hidden"
            style={{
                top: 'var(--vv-offset-top, 0px)',
                height: 'var(--vvh, 100dvh)',
                paddingTop: 'calc(max(var(--sat, 0px), 10px))',
                paddingBottom: 'calc(max(var(--sab, 0px), 12px))',
                paddingLeft: 'var(--sal, 0px)',
                paddingRight: 'var(--sar, 0px)',
            }}
        >
            {/* Top Bar */}
            <header className="flex items-center justify-between px-4 sm:px-6 pb-2 shrink-0">
                <span className="font-display text-base sm:text-lg font-medium tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap truncate">
                    Mümin Rehberi
                </span>
                <button
                    type="button"
                    onClick={finishOnboarding}
                    disabled={isRequestingPermission}
                    className="min-h-[44px] min-w-[44px] px-3 flex items-center justify-end text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors shrink-0 disabled:opacity-50"
                >
                    Atla
                </button>
            </header>

            {/* Step Content */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 sm:px-8 py-2 flex flex-col">
                <div className="my-auto w-full max-w-xl mx-auto py-2">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                            className="space-y-4"
                        >
                            {/* Single-Elevation Feature Summary Card */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-[16px] arch-soft-shadow overflow-hidden">
                                {/* Card Intro */}
                                <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 sm:pb-5 border-b border-slate-200/70 dark:border-slate-800">
                                    <div className="flex items-center justify-between gap-3 mb-4">
                                        <div className="w-11 h-11 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                            <AppIcon icon={current.heroIcon} size={22} />
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums min-w-0">
                                            <span className="truncate text-emerald-700 dark:text-emerald-400 font-semibold">
                                                {current.kicker}
                                            </span>
                                            <span aria-hidden="true">·</span>
                                            <span className="shrink-0">
                                                {step + 1} / {STEPS.length}
                                            </span>
                                        </div>
                                    </div>

                                    {current.invocation && (
                                        <p
                                            dir="rtl"
                                            className="font-arabic text-lg text-gold-600 dark:text-gold-400 mb-1.5 leading-relaxed text-right"
                                        >
                                            {current.invocation}
                                        </p>
                                    )}

                                    <h2 className="font-display text-xl sm:text-2xl font-medium text-slate-900 dark:text-slate-50 leading-snug text-balance">
                                        {current.title}
                                    </h2>
                                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {current.desc}
                                    </p>
                                </div>

                                {/* Feature Rows */}
                                <ul className="divide-y divide-slate-200/70 dark:divide-slate-800">
                                    {current.features.map((item) => (
                                        <li
                                            key={item.title}
                                            className="px-5 py-3.5 sm:px-6 sm:py-4 flex items-start gap-3.5"
                                        >
                                            <div className="w-9 h-9 rounded-[8px] bg-warm-200/80 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                                <AppIcon icon={item.icon} size={18} />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                                                    {item.title}
                                                </h3>
                                                <p className="mt-0.5 text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                                                    {item.desc}
                                                </p>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {showSuppressedNotice && current.isPermissionStep && (
                                <div className="p-4 rounded-[14px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-100 space-y-2.5">
                                    <p className="font-semibold flex items-center gap-1.5">
                                        <AppIcon icon={Bell} size={15} className="shrink-0" />
                                        <span>Bildirim izni daha önce kapatılmış görünüyor</span>
                                    </p>
                                    <p className="text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                                        Cihazınız sistem bildirim penceresini engellediyse telefonunuzun Ayarlar &gt; Uygulamalar &gt; Mümin Rehberi &gt; Bildirimler bölümünden izin verebilirsiniz.
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                        <button
                                            type="button"
                                            onClick={requestNotificationPermission}
                                            className="min-h-[44px] px-4 py-2 rounded-[9px] bg-amber-600 text-white font-semibold text-xs active:scale-[0.98] transition-transform"
                                        >
                                            Tekrar Dene
                                        </button>
                                        <button
                                            type="button"
                                            onClick={finishOnboarding}
                                            className="min-h-[44px] px-4 py-2 rounded-[9px] bg-warm-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-amber-300/70 dark:border-amber-800 font-semibold text-xs active:scale-[0.98] transition-transform"
                                        >
                                            Uygulamaya Geç
                                        </button>
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            {/* Bottom Controls */}
            <div className="px-4 sm:px-6 pt-2.5 shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md">
                <div className="max-w-xl mx-auto">
                    <div className="flex items-center gap-2 mb-2.5">
                        {STEPS.map((s, i) => (
                            <button
                                key={s.kicker}
                                type="button"
                                aria-label={`Adım ${i + 1}: ${s.kicker}`}
                                onClick={() => {
                                    if (isRequestingPermission) return;
                                    setShowSuppressedNotice(false);
                                    setStep(i);
                                }}
                                className="flex-1 py-2 flex items-center"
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
                                onClick={() => {
                                    setShowSuppressedNotice(false);
                                    setStep((s) => Math.max(0, s - 1));
                                }}
                                disabled={isRequestingPermission}
                                aria-label="Önceki adım"
                                className="min-w-[48px] min-h-[48px] rounded-[11px] bg-warm-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform shrink-0 disabled:opacity-50"
                            >
                                <ChevronLeft size={18} />
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={handleNext}
                            disabled={isRequestingPermission}
                            className="flex-1 min-h-[48px] px-5 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm rounded-[11px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-70"
                        >
                            {isRequestingPermission ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span>İzin İsteniyor...</span>
                                </>
                            ) : current.isPermissionStep ? (
                                <>
                                    <Bell size={17} />
                                    <span className="whitespace-nowrap">İzin Ver ve Başla</span>
                                </>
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

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, Bell, Check } from './Icons';
import onboardingVakitImg from '../src/assets/images/onboarding_vakit_qibla_1796118468282.jpg';
import onboardingQuranImg from '../src/assets/images/onboarding_quran_dhikr_1796118468167.jpg';
import onboardingPeaceImg from '../src/assets/images/onboarding_peace_guidance_1796118469508.jpg';

interface OnboardingProps {
    onComplete: () => void;
}

const SLIDES = [
    {
        kicker: '01 · Vakit ve Kıble',
        title: 'Şehrinize özel vakitler ve doğru kıble yönü',
        desc: 'Diyanet verilerine dayalı namaz vakitlerini takip edin, kalibre edilmiş kıble pusulasıyla yönünüzü bulun ve çevrenizdeki camilere kolayca ulaşın.',
        image: onboardingVakitImg,
    },
    {
        kicker: '02 · Kur’an, Hatim ve Zikir',
        title: 'Göz yormayan okuma ve günlük hatim takibi',
        desc: 'Günışığı, Sepia ve Gece modlarıyla Kur’an okuyun; günlük cüz hedefinizi takip edin ve dokunsal zikirmatik ile tesbihatınızı düzenleyin.',
        image: onboardingQuranImg,
    },
    {
        kicker: '03 · Vakit ve Dua Hatırlatıcı',
        title: 'Önemli vakitleri ve dualarınızı kaçırmayın',
        desc: 'Vakit alarmlarını veya özel dua hatırlatıcılarını dilediğiniz zaman açabilirsiniz; bildirim izni yalnızca siz bir alarm ya da hatırlatıcı etkinleştirdiğinizde istenir.',
        image: onboardingPeaceImg,
        isPermissionStep: true,
    },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
    const [step, setStep] = useState(0);

    const finishOnboarding = () => {
        try {
            localStorage.setItem('has_seen_onboarding', 'true');
            localStorage.setItem('permission_explained', 'true');
        } catch {
            // Storage unavailable
        }
        onComplete();
    };

    const handleNext = () => {
        if (step < SLIDES.length - 1) {
            setStep((s) => s + 1);
            return;
        }
        finishOnboarding();
    };

    const slide = SLIDES[step];

    return (
        <div
            className="fixed inset-x-0 z-[9999] bg-white dark:bg-slate-950 text-slate-900 dark:text-white flex flex-col w-full max-w-[480px] sm:max-w-[680px] md:max-w-[820px] mx-auto sm:border-x border-slate-200/80 dark:border-slate-800 overflow-hidden"
            style={{
                top: 'var(--vv-offset-top, 0px)',
                height: 'var(--vvh, 100dvh)',
                paddingTop: 'calc(max(var(--sat, 0px), 10px))',
                paddingBottom: 'calc(max(var(--sab, 0px), 12px))',
            }}
        >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 sm:px-6 pb-2 shrink-0">
                <span className="font-display text-base sm:text-lg font-medium tracking-tight text-slate-900 dark:text-white truncate">
                    Mümin Rehberi
                </span>
                <button
                    type="button"
                    onClick={finishOnboarding}
                    className="min-h-[44px] min-w-[44px] px-3 flex items-center justify-end text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
                >
                    Atla
                </button>
            </div>

            {/* Slide Content */}
            <div className="flex-1 min-h-0 flex flex-col justify-center px-5 sm:px-8 py-2 overflow-y-auto no-scrollbar">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={step}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="flex flex-col justify-center space-y-4 sm:space-y-5 max-w-xl w-full mx-auto"
                    >
                        <div className="relative w-full aspect-[4/3] max-h-[26dvh] xs:max-h-[30dvh] sm:max-h-[36dvh] rounded-[14px] overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm shrink-0">
                            <img
                                src={slide.image}
                                alt={slide.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent pointer-events-none" />
                        </div>

                        <div className="space-y-2 px-0.5">
                            <p className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tracking-wide">
                                {slide.kicker}
                            </p>
                            <h2 className="font-display text-xl sm:text-2xl font-medium text-slate-900 dark:text-white leading-snug text-balance">
                                {slide.title}
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                {slide.desc}
                            </p>
                        </div>
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Bottom Controls */}
            <div className="px-5 pt-3 shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950">
                <div className="flex items-center gap-2 mb-3">
                    {SLIDES.map((_, i) => (
                        <button
                            key={i}
                            type="button"
                            aria-label={`Adım ${i + 1}`}
                            onClick={() => setStep(i)}
                            className="flex-1 py-2 flex items-center"
                        >
                            <span
                                className={`block w-full h-1 rounded-full transition-colors duration-200 ${
                                    i <= step
                                        ? 'bg-emerald-600 dark:bg-emerald-400'
                                        : 'bg-slate-200 dark:bg-slate-800'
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
                            aria-label="Önceki adım"
                            className="min-w-[48px] min-h-[48px] rounded-[11px] bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-transform shrink-0"
                        >
                            <ChevronLeft size={18} />
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleNext}
                        className="flex-1 min-h-[48px] px-5 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm rounded-[11px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                    >
                        {slide.isPermissionStep ? (
                            <>
                                <Check size={18} />
                                <span>Başla</span>
                            </>
                        ) : (
                            <>
                                <span>Devam Et</span>
                                <ChevronRight size={18} />
                            </>
                        )}
                    </button>
                </div>

                {slide.isPermissionStep && (
                    <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                        <Bell size={12} />
                        <span>İzinler yalnızca ilgili özelliği açtığınızda istenir</span>
                    </p>
                )}
            </div>
        </div>
    );
};

import React, { useState, useEffect, useCallback } from 'react';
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
    MapPin,
    Navigation,
    Sun,
    Feather,
    Moon,
    Headphones,
    MessageCircle,
    Award,
    RotateCcw,
    Send,
    Timer,
    CheckCircle2,
    AlertTriangle,
    Shield,
} from './Icons';
import { NotificationService, ExactAlarmStatus } from '../services/notificationService';
import { useApp } from '../contexts/AppContext';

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
        kicker: 'Vakit, Kıble ve Camiler',
        invocation: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ',
        title: 'Gününüz vaktin bereketiyle huzura açılsın',
        desc: 'Diyanet takvimiyle uyumlu namaz vakitlerinden kıble pusulasına, yakınındaki camilerden ana ekran widget’larına kadar tüm günlük vakit araçları tek çatı altında.',
        features: [
            {
                icon: Clock,
                title: 'Namaz Vakitleri, 30 Günlük İmsakiye ve Widget’lar',
                desc: 'İlçenize özel anlık vakitleri, geri sayımı, aylık imsakiyeyi ve telefon ana ekran widget’larını takip edin.',
            },
            {
                icon: Compass,
                title: 'Hassas Kıble Pusulası',
                desc: 'Bulunduğunuz her yerde cihaz sensörüyle yönünüzü güvenle ve kolayca bulun.',
            },
            {
                icon: Mosque,
                title: 'Yakınlardaki Camiler',
                desc: 'Konumunuza en yakın camileri mesafesiyle görüntüleyin ve kolayca yol tarifi alın.',
            },
        ],
    },
    {
        kicker: 'Kur’an, Mushaf ve Hatim',
        title: 'Kelâm-ı Kadîm okumak ve dinlemek hep elinizin altında',
        desc: '604 sayfalık Mushaf düzeninden karşılaştırmalı tefsire, tekrarlı ezber modundan sesli tilavete ve hatim takibine kadar her detay sizin için düşünüldü.',
        features: [
            {
                icon: BookOpen,
                title: 'Kur’an-ı Kerim ve 604 Sayfa Mushaf',
                desc: 'Günışığı, Sepia ve Gece modlarıyla okuyun; Elmalılı ve Diyanet mealiyle karşılaştırıp ayet notları alın.',
            },
            {
                icon: Headphones,
                title: 'Sesli Kur’an, Ezber Modu ve 30 Cüz',
                desc: 'Sureleri sesli veya Türkçe meal olarak dinleyin; ayet tekrarıyla ezber çalışın ve cüzlere hızla ulaşın.',
            },
            {
                icon: Target,
                title: 'Günlük Hedefli Hatim Takibi',
                desc: 'Sayfa veya cüz hedefinizi belirleyin, kaldığınız ayetten ve sayfadan kesintisiz devam edin.',
            },
        ],
    },
    {
        kicker: 'İlim, Dua ve Rehberlik',
        title: 'Sahih kaynaklar ve günlük dualarla manevi derinlik',
        desc: 'Sahih-i Buhârî hadislerinden Esmaü’l-Hüsna’ya, özel dua hatırlatıcılarından İslam Kütüphanesi ve kaynaklı Dini Asistan’a kadar zengin ilim hazinesi.',
        features: [
            {
                icon: Book,
                title: 'Sahih-i Buhârî Hadisleri ve İslam Kütüphanesi',
                desc: 'Aranabilir hadis arşivi, Siyer-i Nebi, peygamber kıssaları ve İslami Bilgi Yarışması.',
            },
            {
                icon: Hand,
                title: 'Dua Hazinesi ve Esmaü’l-Hüsna',
                desc: 'Günlük dualara özel hatırlatma saatleri kurun, Allah’ın 99 güzel ismini anlamlarıyla tefekkür edin.',
            },
            {
                icon: MessageCircle,
                title: 'Dini Asistan ve Kaynaklı Rehberlik',
                desc: 'Merak ettiğiniz fıkıh ve ibadet sorularını hazır konu kartları ve açıklamalarla araştırın.',
            },
        ],
    },
    {
        kicker: 'Zikir ve Manevi Takip',
        title: 'İbadet düzeninizi sevgiyle ve istikrarla kurun',
        desc: 'Dokunsal titreşimli zikirmatikten kaza namazı-oruç takibine, rozetli manevi karneden cihazlar arası yedeklemeye kadar tüm takip araçları elinizde.',
        features: [
            {
                icon: Tasbih,
                title: 'Çoklu Slotlu Zikirmatik',
                desc: 'Farklı zikirler için ayrı sayaçlar açın, hedef koyun, hazır tesbihatları ve dokunsal titreşimi kullanın.',
            },
            {
                icon: Clock,
                title: 'Kaza Namazı ve Oruç Takibi',
                desc: 'Geçmiş kaza borçlarınızı düzenli kaydedip eda ettikçe kolayca düşün.',
            },
            {
                icon: Award,
                title: 'Manevi Karne, Seri ve Yedekleme',
                desc: 'Günlük ibadet programınızı, okuma serinizi, seviye rozetlerinizi görün; verilerinizi dilediğiniz an yedekleyin.',
            },
        ],
    },
    {
        kicker: 'Takvim, Kartlar ve Rehberler',
        title: 'Mübarek günler ve hayatın her anı için rehberler',
        desc: 'Kandillerden hatlı tebrik kartlarına, güncel altın kuruyla zekât hesabından Hac, Umre, cenaze ve dini isim rehberlerine kadar kapsamlı destek.',
        features: [
            {
                icon: Calendar,
                title: 'Mübarek Günler ve Tebrik Kartı Stüdyosu',
                desc: 'Kandil ve bayramları önceden görün; Cuma ve özel günler için Arapça hatlı tebrik kartları hazırlayıp paylaşın.',
            },
            {
                icon: Coins,
                title: 'Zekât Hesaplayıcı',
                desc: 'Güncel altın kuruna göre nisap miktarını ve zekâtınızı tek ekranda zahmetsizce hesaplayın.',
            },
            {
                icon: BookOpen,
                title: 'Hac/Umre, Cenaze ve Dini İsim Rehberi',
                desc: 'Adım adım Hac ve Umre rehberi, cenaze adabı ve anlamlarıyla seçkin İslami isimler.',
            },
        ],
    },
    {
        kicker: 'İzinler ve Başlangıç',
        invocation: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ',
        title: 'Kardeşim, her vaktin bereketi seninle olsun',
        desc: 'Mümin Rehberi’ni gönül huzuruyla kullanabilmen için vakit bildirimleri, tam zamanlı alarmlar ve konum ayarını birlikte tamamlayalım. Rabbimiz attığın her adımı hayra, vaktini berekete tebdil eylesin.',
        features: [],
        isPermissionStep: true,
    },
];

// --- Canlı Mini Önizleme Kartları (Adımlar 1–5) ---

const MINI_PRAYERS = [
    { name: 'İmsak', time: '05:24' },
    { name: 'Güneş', time: '06:48' },
    { name: 'Öğle', time: '13:09' },
    { name: 'İkindi', time: '16:38' },
    { name: 'Akşam', time: '19:19' },
    { name: 'Yatsı', time: '20:38' },
];

const PrayerPreviewCard: React.FC = () => {
    const [selectedIdx, setSelectedIdx] = useState(3);
    const active = MINI_PRAYERS[selectedIdx];

    return (
        <div className="p-4 sm:p-5 bg-warm-100/75 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    İstanbul · 18 Ramazan
                </span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                    {active.name} · {active.time}
                </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {MINI_PRAYERS.map((p, idx) => {
                    const isActive = idx === selectedIdx;
                    return (
                        <button
                            key={p.name}
                            type="button"
                            onClick={() => setSelectedIdx(idx)}
                            className={`min-h-[46px] px-2 py-1.5 rounded-[9px] border text-center transition-colors ${
                                isActive
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/40'
                            }`}
                        >
                            <span className="block text-[11px] font-medium truncate">{p.name}</span>
                            <span className="block text-xs font-mono tabular-nums font-semibold mt-0.5">{p.time}</span>
                        </button>
                    );
                })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 truncate">
                    <AppIcon icon={Compass} size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">Kıble Açısı: 151° G-D</span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                    <AppIcon icon={Mosque} size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>En yakın cami 240 m</span>
                </span>
            </div>
        </div>
    );
};

const QuranPreviewCard: React.FC = () => {
    const [mode, setMode] = useState<'daylight' | 'sepia' | 'night'>('sepia');

    const surfaceStyles =
        mode === 'daylight'
            ? 'bg-white text-slate-900 border-slate-200'
            : mode === 'sepia'
                ? 'bg-[#F5EBD6] text-[#3B2E1E] border-[#DFCFAF]'
                : 'bg-slate-950 text-slate-100 border-slate-800';

    const mutedStyle =
        mode === 'daylight'
            ? 'text-slate-600'
            : mode === 'sepia'
                ? 'text-[#6E5940]'
                : 'text-slate-400';

    return (
        <div className="p-4 sm:p-5 bg-warm-100/75 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Okuma Teması Önizlemesi
                </span>
                <div className="inline-flex items-center gap-1 p-1 rounded-[9px] bg-warm-200/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                    {(
                        [
                            { id: 'daylight', label: 'Günışığı', icon: Sun },
                            { id: 'sepia', label: 'Sepia', icon: Feather },
                            { id: 'night', label: 'Gece', icon: Moon },
                        ] as const
                    ).map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            onClick={() => setMode(m.id)}
                            className={`min-h-[34px] px-2.5 rounded-[7px] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                                mode === m.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-warm-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            <AppIcon icon={m.icon} size={13} />
                            <span>{m.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className={`p-3.5 rounded-[12px] border transition-colors ${surfaceStyles}`}>
                <div className={`flex items-center justify-between text-[11px] mb-1.5 ${mutedStyle}`}>
                    <span>Bakara Suresi · 152. Ayet</span>
                    <span className="font-mono tabular-nums">3. Cüz · Syf 23</span>
                </div>
                <p dir="rtl" className="font-arabic text-xl text-right leading-relaxed">
                    فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي
                </p>
                <p className={`text-xs mt-1.5 leading-relaxed ${mutedStyle}`}>
                    &ldquo;Öyleyse yalnız Beni anın ki Ben de sizi anayım. Bana şükredin.&rdquo;
                </p>
            </div>

            <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Hatim İlerlemesi</span>
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                        142 / 604 Syf · %24
                    </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-warm-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full w-[24%] bg-emerald-600 dark:bg-emerald-400 rounded-full" />
                </div>
            </div>
        </div>
    );
};

const WisdomPreviewCard: React.FC = () => {
    const [tab, setTab] = useState<'hadis' | 'dua' | 'esma'>('hadis');

    return (
        <div className="p-4 sm:p-5 bg-warm-100/75 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-warm-200/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                {(
                    [
                        { id: 'hadis', label: 'Hadis-i Şerif' },
                        { id: 'dua', label: 'Dua & Hatırlatıcı' },
                        { id: 'esma', label: 'Esmaü’l-Hüsna' },
                    ] as const
                ).map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`min-h-[38px] px-2 rounded-[7px] text-xs font-medium whitespace-nowrap truncate transition-colors ${
                            tab === item.id
                                ? 'bg-warm-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-400'
                        }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            <div className="p-3.5 rounded-[12px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 min-h-[104px] flex flex-col justify-center">
                {tab === 'hadis' && (
                    <div className="space-y-1.5">
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            Sahih-i Buhârî · İlim Bölümü
                        </span>
                        <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                            &ldquo;Kolaylaştırınız, zorlaştırmayınız; müjdeleyiniz, nefret ettirmeyiniz.&rdquo;
                        </p>
                    </div>
                )}
                {tab === 'dua' && (
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            <span>Sabah Duası</span>
                            <span className="font-mono tabular-nums">Hatırlatıcı · 07:30</span>
                        </div>
                        <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                            &ldquo;Allah’ım, Senden faydalı ilim, temiz rızık ve kabul olunacak amel dilerim.&rdquo;
                        </p>
                    </div>
                )}
                {tab === 'esma' && (
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                02 · Er-Rahmân
                            </span>
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                                Dünyada bütün mahlûkata şefkat ve merhametle muamele eden.
                            </p>
                        </div>
                        <span dir="rtl" className="font-arabic text-2xl text-gold-600 dark:text-gold-400 shrink-0">
                            الرَّحْمٰنُ
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
};

const ZikirPreviewCard: React.FC = () => {
    const [count, setCount] = useState(31);
    const target = 33;
    const progress = Math.min(1, (count % target === 0 && count > 0 ? target : count % target) / target);
    const radius = 26;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progress);

    const handleTap = () => {
        setCount((c) => c + 1);
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate(12);
        }
    };

    return (
        <div className="p-4 sm:p-5 bg-warm-100/75 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-[12px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Canlı Zikirmatik Denemesi
                    </span>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        Sübhanallah · Elhamdülillah
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Sayaç halkasına dokunarak deneyin
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={handleTap}
                        aria-label="Zikir sayacını artır"
                        className="relative w-16 h-16 rounded-full flex items-center justify-center bg-warm-100 dark:bg-slate-800 active:scale-95 transition-transform"
                    >
                        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                            <circle
                                cx="32"
                                cy="32"
                                r={radius}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="4"
                                className="text-slate-200 dark:text-slate-700"
                            />
                            <circle
                                cx="32"
                                cy="32"
                                r={radius}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="4"
                                strokeLinecap="round"
                                strokeDasharray={circumference}
                                strokeDashoffset={dashOffset}
                                className="text-emerald-600 dark:text-emerald-400 transition-all duration-150"
                            />
                        </svg>
                        <span className="absolute font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50">
                            {count}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setCount(0)}
                        aria-label="Sayacı sıfırla"
                        className="min-w-[40px] min-h-[40px] rounded-[8px] border border-slate-200/80 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 flex items-center justify-center"
                    >
                        <AppIcon icon={RotateCcw} size={15} />
                    </button>
                </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                <span>12 Günlük İbadet Serisi</span>
                <span>Kaza Kaydı · Hazır</span>
            </div>
        </div>
    );
};

const LifestylePreviewCard: React.FC = () => {
    const [occasion, setOccasion] = useState<'cuma' | 'kandil' | 'bayram'>('cuma');

    const cardMeta =
        occasion === 'cuma'
            ? {
                  arabic: 'جُمُعَةٌ مُبَارَكَةٌ',
                  title: 'Hayırlı Cumalar',
                  body: 'Gönlünüzün dualarla aydınlandığı, bereketli bir Cuma dilerim.',
                  surface: 'bg-emerald-700 text-white border-emerald-600',
              }
            : occasion === 'kandil'
                ? {
                      arabic: 'لَيْلَةٌ مُبَارَكَةٌ',
                      title: 'Kandiliniz Mübarek Olsun',
                      body: 'Bu mübarek gecenin rahmeti ve mağfireti üzerinize olsun.',
                      surface: 'bg-slate-900 text-amber-100 border-amber-500/40',
                  }
                : {
                      arabic: 'عِيدٌ مُبَارَكٌ',
                      title: 'Bayramınız Mübarek Olsun',
                      body: 'Sevdiklerinizle huzur, sağlık ve muhabbet dolu nice bayramlara.',
                      surface: 'bg-[#1D4E4E] text-amber-50 border-emerald-500/40',
                  };

    return (
        <div className="p-4 sm:p-5 bg-warm-100/75 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Tebrik Kartı Teması
                </span>
                <div className="inline-flex items-center gap-1 p-1 rounded-[9px] bg-warm-200/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                    {(
                        [
                            { id: 'cuma', label: 'Cuma' },
                            { id: 'kandil', label: 'Kandil' },
                            { id: 'bayram', label: 'Bayram' },
                        ] as const
                    ).map((o) => (
                        <button
                            key={o.id}
                            type="button"
                            onClick={() => setOccasion(o.id)}
                            className={`min-h-[34px] px-3 rounded-[7px] text-xs font-medium whitespace-nowrap transition-colors ${
                                occasion === o.id
                                    ? 'bg-emerald-600 text-white'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-warm-50 dark:hover:bg-slate-800'
                            }`}
                        >
                            {o.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className={`p-4 rounded-[12px] border text-center space-y-1 transition-colors ${cardMeta.surface}`}>
                <p dir="rtl" className="font-arabic text-xl text-amber-300">
                    {cardMeta.arabic}
                </p>
                <p className="font-display text-base font-medium">{cardMeta.title}</p>
                <p className="text-xs opacity-90 leading-relaxed">{cardMeta.body}</p>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                    <AppIcon icon={Coins} size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Güncel Nisap Zekât Hesabı</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <AppIcon icon={Send} size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Kartı Görsel Paylaş</span>
                </span>
            </div>
        </div>
    );
};

// --- Ana Bileşen ---

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
    const { location, openLocationPicker, requestLocationPermission } = useApp();

    const [step, setStep] = useState(0);
    const [isBusy, setIsBusy] = useState(false);

    // İzin durumları
    const [notifStatus, setNotifStatus] = useState<'granted' | 'prompt' | 'denied'>('prompt');
    const [alarmStatus, setAlarmStatus] = useState<'granted' | 'prompt' | 'denied' | 'web_ready'>('prompt');
    const [locationStatus, setLocationStatus] = useState<'granted' | 'manual' | 'prompt' | 'denied'>('prompt');
    const [showNotifSuppressedHint, setShowNotifSuppressedHint] = useState(false);

    const refreshPermissionStates = useCallback(async () => {
        // 1. Bildirim izni kontrolü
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

            // 2. Android Tam Vakit Alarm & Hatırlatıcı kontrolü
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

        // 3. Konum / Şehir durumu kontrolü
        if (!location.isFallback && location.coords) {
            setLocationStatus((prev) => (prev === 'granted' ? 'granted' : 'manual'));
        } else if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
            try {
                const res = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
                if (res.state === 'granted') setLocationStatus('granted');
                else if (res.state === 'denied') setLocationStatus('denied');
            } catch {
                // Tarayıcı permissions.query desteklemiyor olabilir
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
            }
        }).then((h) => {
            if (mounted) handle = h;
            else h.remove();
        });
        return () => {
            mounted = false;
            handle?.remove();
        };
    }, [refreshPermissionStates]);

    const finishOnboarding = useCallback(() => {
        try {
            localStorage.setItem('has_seen_onboarding', 'true');
            localStorage.setItem('permission_explained', 'true');
        } catch {
            // Storage unavailable
        }
        onComplete();
    }, [onComplete]);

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

        // Web / PWA ortamında tarayıcı bildirimi yoksa onu da iste ve günlük hatırlatıcıyı etkinleştir
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
            const res = await Notification.requestPermission().catch(() => 'default');
            if (res === 'granted') setNotifStatus('granted');
        }
        setAlarmStatus('web_ready');
        return true;
    };

    const handleRequestLocation = async (): Promise<boolean> => {
        const res = await requestLocationPermission();
        if (res.status === 'granted') {
            setLocationStatus('granted');
            return true;
        }
        setLocationStatus(res.status === 'permission_denied' ? 'denied' : 'prompt');
        return false;
    };

    // Hem "Atla" butonunda hem de Adım 06 ana butonunda önce uygulama içi izinleri (Bildirim -> Konum), ardından sistem ayarını (Alarm & Hatırlatıcı) ister
    const requestAllMissingPermissionsAndFinish = async () => {
        if (isBusy) return;
        setIsBusy(true);
        try {
            // 1. Bildirim İzni
            if (notifStatus !== 'granted') {
                await handleRequestNotification();
            }

            // 2. Konum İzni (kullanıcı daha önce GPS veya manuel şehir seçmediyse sistem ayarından önce iste)
            if (locationStatus !== 'granted' && locationStatus !== 'manual') {
                await handleRequestLocation();
            }

            // 3. Alarm & Hatırlatıcı İzni (harici Sistem Ayarları açabileceğinden en sonda)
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
    const allReady =
        notifStatus === 'granted' &&
        (alarmStatus === 'granted' || alarmStatus === 'web_ready') &&
        (locationStatus === 'granted' || locationStatus === 'manual');

    const renderStepPreview = (stepIndex: number) => {
        switch (stepIndex) {
            case 0:
                return <PrayerPreviewCard />;
            case 1:
                return <QuranPreviewCard />;
            case 2:
                return <WisdomPreviewCard />;
            case 3:
                return <ZikirPreviewCard />;
            case 4:
                return <LifestylePreviewCard />;
            default:
                return null;
        }
    };

    return (
        <div
            className="fixed inset-x-0 z-[100] bg-warm-200 dark:bg-slate-950 text-slate-900 dark:text-slate-50 flex flex-col w-full max-w-[480px] sm:max-w-[720px] md:max-w-[920px] mx-auto sm:border-x border-slate-200/80 dark:border-slate-800 overflow-hidden"
            style={{
                top: 'var(--vv-offset-top, 0px)',
                height: 'var(--vvh, 100dvh)',
                paddingTop: 'calc(max(var(--sat, 0px), 10px))',
                paddingBottom: 'calc(max(var(--sab, 0px), 12px))',
                paddingLeft: 'var(--sal, 0px)',
                paddingRight: 'var(--sar, 0px)',
            }}
        >
            {/* Kompakt Üst Çubuk (Tek satır · 3 bölge) */}
            <header className="flex items-center justify-between px-4 sm:px-6 pb-2 shrink-0">
                <span className="font-display text-base sm:text-lg font-medium tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap truncate">
                    Mümin Rehberi
                </span>

                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {String(step + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}
                </span>

                <button
                    type="button"
                    onClick={requestAllMissingPermissionsAndFinish}
                    disabled={isBusy}
                    className="min-h-[44px] min-w-[44px] px-3 flex items-center justify-end text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors shrink-0 disabled:opacity-50 whitespace-nowrap"
                >
                    Atla
                </button>
            </header>

            {/* Ana Kaydırılabilir İçerik */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 sm:px-8 py-2 flex flex-col">
                <div className="my-auto w-full max-w-2xl mx-auto py-1">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                            className="space-y-4"
                        >
                            {/* Tek Seviye Editoryal Kart */}
                            <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 rounded-[18px] arch-soft-shadow overflow-hidden">
                                {/* Üst Başlık ve Dua */}
                                <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 sm:pb-5 border-b border-slate-200/70 dark:border-slate-800">
                                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                            {current.kicker}
                                        </span>
                                        {current.invocation && (
                                            <span dir="rtl" className="font-arabic text-base text-gold-600 dark:text-gold-400">
                                                {current.invocation}
                                            </span>
                                        )}
                                    </div>

                                    <h2 className="font-display text-xl sm:text-2xl font-medium text-slate-900 dark:text-slate-50 leading-snug text-balance">
                                        {current.title}
                                    </h2>
                                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {current.desc}
                                    </p>
                                </div>

                                {/* Adımlar 1–5: Canlı Etkileşimli Önizleme + Özellik Satırları */}
                                {!current.isPermissionStep ? (
                                    <>
                                        {renderStepPreview(step)}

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
                                    </>
                                ) : (
                                    /* Adım 6: 3 Ayrı Samimi İzin ve Şehir Kurulum Kartı */
                                    <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                                        {/* 1. Bildirim İzni */}
                                        <div className="p-4 sm:px-6 sm:py-4 space-y-2.5">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-start gap-3 min-w-0">
                                                    <div className="w-10 h-10 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                        <AppIcon icon={Bell} size={19} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                                            1. Vakit ve Dua Bildirimleri
                                                        </h3>
                                                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                                                            Ezan vakti geldiğinde, kandil gecelerinde ve günlük zikir hatırlatmalarında telefonunun kendi bildirim sesiyle (Yüksek, Orta veya Kısık ayarla) seni nazikçe haberdar edelim.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 pl-[52px] flex-wrap">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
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
                                                            ? 'Bildirim İzni Verildi'
                                                            : notifStatus === 'denied'
                                                                ? 'İzin Kısıtlı (Ayarlardan Açabilirsiniz)'
                                                                : 'İzin Bekliyor'}
                                                    </span>
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={handleRequestNotification}
                                                    disabled={isBusy || notifStatus === 'granted'}
                                                    className={`min-h-[44px] px-4 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                                                        notifStatus === 'granted'
                                                            ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]'
                                                    }`}
                                                >
                                                    <AppIcon icon={notifStatus === 'granted' ? Check : Bell} size={14} />
                                                    <span>{notifStatus === 'granted' ? 'Aktif' : 'Bildirim İzni Ver'}</span>
                                                </button>
                                            </div>

                                            {showNotifSuppressedHint && (
                                                <p className="ml-[52px] text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-[8px] px-3 py-2 leading-relaxed">
                                                    Bildirim penceresi cihaz tarafından engellenmiş görünüyor. Ayarlar &gt; Uygulamalar &gt; Mümin Rehberi &gt; Bildirimler bölümünden dilediğiniz zaman açabilirsiniz.
                                                </p>
                                            )}
                                        </div>

                                        {/* 2. Alarm ve Hatırlatıcı İzni */}
                                        <div className="p-4 sm:px-6 sm:py-4 space-y-2.5">
                                            <div className="flex items-start gap-3">
                                                <div className="w-10 h-10 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <AppIcon icon={Timer} size={19} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                                        2. Tam Vakit Alarmı ve Hatırlatıcılar
                                                    </h3>
                                                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                                                        Telefonun uyku modundayken bile namaz vakti alarmlarının, teheccüd/sahur uyarılarının ve özel dua hatırlatıcılarının tam dakikasında çalması için izin ver.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between gap-2 pl-[52px] flex-wrap">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                                        alarmStatus === 'granted' || alarmStatus === 'web_ready'
                                                            ? 'text-emerald-700 dark:text-emerald-400'
                                                            : alarmStatus === 'denied'
                                                                ? 'text-amber-700 dark:text-amber-300'
                                                                : 'text-slate-500 dark:text-slate-400'
                                                    }`}
                                                >
                                                    <AppIcon
                                                        icon={alarmStatus === 'granted' || alarmStatus === 'web_ready' ? CheckCircle2 : Timer}
                                                        size={14}
                                                    />
                                                    <span>
                                                        {alarmStatus === 'granted' || alarmStatus === 'web_ready'
                                                            ? 'Alarm & Hatırlatıcı Hazır'
                                                            : alarmStatus === 'denied'
                                                                ? 'Tam Vakit Alarm İzni Bekliyor'
                                                                : 'Onay Bekliyor'}
                                                    </span>
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={handleRequestAlarmAndReminder}
                                                    disabled={isBusy || alarmStatus === 'granted' || alarmStatus === 'web_ready'}
                                                    className={`min-h-[44px] px-4 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                                                        alarmStatus === 'granted' || alarmStatus === 'web_ready'
                                                            ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]'
                                                    }`}
                                                >
                                                    <AppIcon
                                                        icon={alarmStatus === 'granted' || alarmStatus === 'web_ready' ? Check : Timer}
                                                        size={14}
                                                    />
                                                    <span>
                                                        {alarmStatus === 'granted' || alarmStatus === 'web_ready'
                                                            ? 'Aktif'
                                                            : 'Alarm ve Hatırlatıcıya İzin Ver'}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>

                                        {/* 3. Konum İzni ve Şehir Seçimi */}
                                        <div className="p-4 sm:px-6 sm:py-4 space-y-2.5">
                                            <div className="flex items-start gap-3">
                                                <div className="w-10 h-10 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <AppIcon icon={MapPin} size={19} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                                        3. Konum İzni ve Şehir Seçimi
                                                    </h3>
                                                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                                                        Bulunduğun ilçeye en doğru Diyanet vakitlerini, hassas kıble açısını ve yakınındaki camileri gösterebilmemiz için konum izni ver ya da şehrini kendin seç.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="pl-[52px] space-y-2.5">
                                                <div className="flex items-center gap-1.5 text-xs font-semibold">
                                                    <AppIcon
                                                        icon={
                                                            locationStatus === 'granted' || locationStatus === 'manual'
                                                                ? CheckCircle2
                                                                : location.loading
                                                                    ? Loader2
                                                                    : MapPin
                                                        }
                                                        size={14}
                                                        className={`${
                                                            location.loading
                                                                ? 'animate-spin text-emerald-600'
                                                                : locationStatus === 'granted' || locationStatus === 'manual'
                                                                    ? 'text-emerald-700 dark:text-emerald-400'
                                                                    : locationStatus === 'denied'
                                                                        ? 'text-amber-700 dark:text-amber-300'
                                                                        : 'text-slate-500 dark:text-slate-400'
                                                        }`}
                                                    />
                                                    <span
                                                        className={
                                                            locationStatus === 'granted' || locationStatus === 'manual'
                                                                ? 'text-emerald-700 dark:text-emerald-400'
                                                                : locationStatus === 'denied'
                                                                    ? 'text-amber-700 dark:text-amber-300'
                                                                    : 'text-slate-600 dark:text-slate-400'
                                                        }
                                                    >
                                                        {location.loading
                                                            ? 'Konum alınıyor...'
                                                            : locationStatus === 'granted'
                                                                ? `Konum Alındı · ${location.name}`
                                                                : locationStatus === 'manual'
                                                                    ? `Seçili Şehir · ${location.name}`
                                                                    : locationStatus === 'denied'
                                                                        ? 'Konum İzni Reddedildi — Şehir Seçebilirsiniz'
                                                                        : `Konum Bekliyor (Geçici: ${location.name})`}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <button
                                                        type="button"
                                                        onClick={handleRequestLocation}
                                                        disabled={isBusy || location.loading}
                                                        className={`min-h-[44px] px-4 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                                                            locationStatus === 'granted'
                                                                ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                                                : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]'
                                                        }`}
                                                    >
                                                        <AppIcon icon={locationStatus === 'granted' ? Check : Navigation} size={14} />
                                                        <span>{locationStatus === 'granted' ? 'Konum Güncelle' : 'Konum İzni Ver'}</span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openLocationPicker({
                                                                subtitle: 'Doğru vakit ve kıble için il ve ilçenizi seçin',
                                                            })
                                                        }
                                                        disabled={isBusy}
                                                        className="min-h-[44px] px-4 rounded-[9px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap"
                                                    >
                                                        <AppIcon icon={MapPin} size={14} className="text-emerald-700 dark:text-emerald-400" />
                                                        <span>Şehir / İlçe Seç</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="px-4 sm:px-6 py-3 bg-warm-100/70 dark:bg-slate-950/50 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                            <AppIcon icon={Shield} size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            <span>
                                                Konumun ve tercihlerin yalnızca cihazında saklanır; tüm izinleri dilediğinde uygulama içinden değiştirebilirsin.
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            {/* Alt İlerleme ve Ana CTA Çubuğu */}
            <div className="px-4 sm:px-6 pt-2.5 shrink-0 border-t border-slate-200/80 dark:border-slate-800 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md">
                <div className="max-w-2xl mx-auto">
                    <div className="flex items-center gap-1.5 mb-2.5">
                        {STEPS.map((s, i) => (
                            <button
                                key={s.kicker}
                                type="button"
                                aria-label={`Adım ${i + 1}: ${s.kicker}`}
                                onClick={() => {
                                    if (isBusy) return;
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

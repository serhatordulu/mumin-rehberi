import React, { useRef, useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AppTab, ThemeMode } from '../types';
import {
    Clock, Tasbih, Compass, User, LayoutGrid, Calendar, Settings,
    Sun, Moon, Smartphone, Check, X, Search,
    MessageCircle, MapPin, Baby, BookOpen,
    Hand, Layers, AlignRight, Trophy, Book, Headphones, Calculator, Send, Shield,
    Vibrate, VibrateOff, Users, Globe, AppIcon, ChevronRight, WifiOff
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { LocationPickerModal } from './LocationPickerModal';
import { PortalSheet } from './PortalOverlay';
import { normalizeTurkishSearch } from '../data/turkey_data';

interface MainLayoutProps {
    children: React.ReactNode;
    showHeader?: boolean;
    showBottomNav?: boolean;
}

interface MenuItem {
    id: string;
    label: string;
    desc: string;
    icon: React.ElementType;
    tab?: AppTab;
    action?: () => void;
}

const MODULE_GROUPS: { category: string; items: MenuItem[] }[] = [
    {
        category: "Kur'an ve Sünnet",
        items: [
            { id: 'kuran', label: "Kur'an-ı Kerim", desc: 'Sure okuma, meal, tefsir ve hatim', icon: BookOpen, tab: AppTab.QURAN },
            { id: 'sesli', label: "Sesli Kur'an", desc: 'Sure tilavetleri ve dinleme', icon: Headphones, tab: AppTab.AUDIO_QURAN },
            { id: 'cuz', label: "Kur'an Cüzleri", desc: '30 cüz hızlı okuma dizini', icon: Layers, tab: AppTab.CUZ },
            { id: 'hadis', label: 'Hadis-i Şerifler', desc: 'Sahih-i Buhârî arşivi', icon: Book, tab: AppTab.HADITH },
            { id: 'dua', label: 'Dua Hazinesi', desc: 'Günlük dualar ve dua hatırlatıcı', icon: Hand, tab: AppTab.DUA },
            { id: 'esma', label: 'Esma-ül Hüsna', desc: "Allah'ın 99 güzel ismi", icon: AlignRight, tab: AppTab.ESMA_HUSNA }
        ]
    },
    {
        category: 'İbadet ve Günlük Yaşam',
        items: [
            { id: 'takvim', label: 'Aylık İmsakiye', desc: '30 günlük namaz vakitleri', icon: Calendar, tab: AppTab.PRAYER_CALENDAR },
            { id: 'kaza', label: 'Kaza Takibi', desc: 'Namaz ve oruç kaza kaydı', icon: Clock, tab: AppTab.KAZA },
            { id: 'zekat', label: 'Zekât Hesapla', desc: 'Güncel altın kuruyla nisap hesabı', icon: Calculator, tab: AppTab.ZAKAT },
            { id: 'cami', label: 'Yakınlardaki Camiler', desc: 'Konuma göre mesafeli liste', icon: MapPin, tab: AppTab.MOSQUE_FINDER },
            { id: 'hac', label: 'Hac ve Umre Rehberi', desc: 'Adım adım ibadet ve kavramlar', icon: Globe, tab: AppTab.HAJJ_UMRAH },
            { id: 'cenaze', label: 'Cenaze Rehberi', desc: 'Teçhiz, tekfin ve defin usulü', icon: Users, tab: AppTab.CENAZE }
        ]
    },
    {
        category: 'Takvim, Kültür ve İlim',
        items: [
            { id: 'gunler', label: 'Mübarek Günler', desc: 'Kandil ve bayram hatırlatıcıları', icon: Calendar, tab: AppTab.CALENDAR },
            { id: 'kartlar', label: 'Tebrik Kartları', desc: 'Cuma ve kandil tebrik kartı oluştur', icon: Send, tab: AppTab.GREETING_CARDS },
            { id: 'kutuphane', label: 'İslam Kütüphanesi', desc: 'Siyer-i Nebi ve peygamberler', icon: Book, tab: AppTab.LIBRARY },
            { id: 'isimler', label: 'Dini İsimler', desc: 'İsimler ve anlam rehberi', icon: Baby, tab: AppTab.NAMES },
            { id: 'quiz', label: 'Bilgi Yarışması', desc: 'İslami ilimlerle kendini sına', icon: Trophy, tab: AppTab.QUIZ }
        ]
    }
];

const FEATURED_ASSISTANT_ITEM: MenuItem = {
    id: 'assistant',
    label: 'Dini Asistan',
    desc: 'Konu kartları ve kaynaklı rehberlik',
    icon: MessageCircle,
    tab: AppTab.AI_ASSISTANT
};

interface NavTabProps {
    isActive: boolean;
    icon: React.ElementType;
    label: string;
    onClick: () => void;
    ariaExpanded?: boolean;
    ariaHaspopup?: 'dialog' | 'menu' | 'true' | 'false';
}

const NavTab: React.FC<NavTabProps> = ({ isActive, icon: Icon, label, onClick, ariaExpanded, ariaHaspopup }) => (
    <button
        type="button"
        onClick={onClick}
        aria-expanded={ariaExpanded}
        aria-haspopup={ariaHaspopup}
        className={`relative flex flex-col items-center justify-center min-h-[48px] flex-1 min-w-0 px-0.5 transition-colors duration-150 active:scale-95 ${
            isActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
    >
        <span
            className={`absolute top-0 w-7 h-0.5 rounded-full transition-opacity duration-150 ${
                isActive ? 'bg-emerald-600 dark:bg-emerald-400 opacity-100' : 'opacity-0'
            }`}
        />
        <AppIcon icon={Icon} size={20} strokeWidth={isActive ? 2.1 : 1.7} />
        <span className={`text-[10.5px] sm:text-xs mt-1 tracking-tight whitespace-nowrap truncate max-w-full ${isActive ? 'font-semibold' : 'font-medium'}`}>
            {label}
        </span>
    </button>
);

export const MainLayout: React.FC<MainLayoutProps> = ({
    children,
    showHeader = true,
    showBottomNav = true
}) => {
    const {
        activeTab, setActiveTab,
        showMenu, setShowMenu,
        themeMode, setThemeMode,
        vibrationEnabled, setVibrationEnabled,
        isKeyboardOpen,
        isOnline,
        locationPickerOpen,
        locationIssueReason,
        locationPickerSubtitle,
        locationPickerHighlightSearch,
        closeLocationPicker
    } = useApp();

    const [showThemeMenu, setShowThemeMenu] = useState(false);
    const [menuSearch, setMenuSearch] = useState('');
    const themeMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
                setShowThemeMenu(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setShowThemeMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    useEffect(() => {
        if (!showMenu && menuSearch) {
            setMenuSearch('');
        }
    }, [showMenu, menuSearch]);

    const handleThemeSelect = (mode: ThemeMode) => {
        setThemeMode(mode);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
        setShowThemeMenu(false);
    };

    const handlePrivacyClick = () => {
        setActiveTab(AppTab.PRIVACY);
        setShowThemeMenu(false);
        setShowMenu(false);
    };

    const openModuleTab = (tab: AppTab) => {
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
        setActiveTab(tab);
        setShowMenu(false);
    };

    const normalizedMenuQuery = normalizeTurkishSearch(menuSearch);

    const searchMatches = useMemo(() => {
        if (!normalizedMenuQuery) return [];
        const allModules: MenuItem[] = [
            FEATURED_ASSISTANT_ITEM,
            ...MODULE_GROUPS.flatMap((g) => g.items),
            { id: 'profile', label: 'Manevi Karne', desc: 'Seviye, rozetler ve günlük program', icon: User, tab: AppTab.PROFILE },
            { id: 'privacy', label: 'Gizlilik Politikası', desc: 'Veri ve izin bilgilendirmesi', icon: Shield, tab: AppTab.PRIVACY }
        ];
        return allModules.filter((item) =>
            normalizeTurkishSearch(item.label).includes(normalizedMenuQuery) ||
            normalizeTurkishSearch(item.desc).includes(normalizedMenuQuery)
        );
    }, [normalizedMenuQuery]);

    return (
        <div className="flex flex-col h-full w-full max-w-[480px] sm:max-w-[720px] md:max-w-[900px] lg:max-w-[1040px] mx-auto bg-warm-200 dark:bg-slate-950 sm:border-x border-slate-200/80 dark:border-slate-800 relative overflow-hidden">
            {showHeader && (
                <header
                    className="bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md px-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2 shrink-0 z-[110] sticky top-0"
                    style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
                >
                    <button
                        onClick={() => {
                            setActiveTab(AppTab.HOME);
                            setShowMenu(false);
                        }}
                        className="flex items-center min-h-[44px] text-left whitespace-nowrap min-w-0"
                    >
                        <span className="font-display text-lg sm:text-xl font-medium tracking-tight text-slate-900 dark:text-slate-50 truncate">
                            Mümin Rehberi
                        </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0" ref={themeMenuRef}>
                        <button
                            onClick={() => {
                                setActiveTab(AppTab.PROFILE);
                                setShowMenu(false);
                            }}
                            aria-label="Manevi Karne"
                            className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center transition-colors active:scale-95 ${
                                activeTab === AppTab.PROFILE
                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900'
                            }`}
                        >
                            <AppIcon icon={User} sizeName="md" />
                        </button>

                        <div className="relative">
                            <button
                                onClick={() => setShowThemeMenu(!showThemeMenu)}
                                aria-label="Görünüm ve Ayarlar"
                                className={`min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center transition-colors active:scale-95 ${
                                    showThemeMenu
                                        ? 'bg-warm-100 dark:bg-slate-800 text-slate-900 dark:text-slate-50'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900'
                                }`}
                            >
                                <AppIcon icon={Settings} sizeName="md" />
                            </button>

                            <AnimatePresence>
                                {showThemeMenu && (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.96, y: -4 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.96, y: -4 }}
                                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                                        className="absolute right-0 top-full mt-2 w-56 max-h-[min(360px,calc(var(--vvh,100dvh)-140px))] overflow-y-auto no-scrollbar overscroll-contain limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 rounded-[10px] z-50 arch-soft-shadow"
                                    >
                                        <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-slate-800">
                                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                Görünüm
                                            </span>
                                        </div>
                                        <div className="p-1.5 flex flex-col gap-0.5">
                                            {[
                                                { mode: 'light' as ThemeMode, label: 'Aydınlık', icon: Sun },
                                                { mode: 'dark' as ThemeMode, label: 'Karanlık', icon: Moon },
                                                { mode: 'system' as ThemeMode, label: 'Sistem', icon: Smartphone },
                                                { mode: 'dynamic' as ThemeMode, label: 'Vakte Göre', icon: Clock }
                                            ].map(item => (
                                                <button
                                                    key={item.mode}
                                                    onClick={() => handleThemeSelect(item.mode)}
                                                    className={`flex items-center gap-3 px-3 min-h-[44px] rounded-[8px] text-sm font-medium transition-colors w-full text-left ${
                                                        themeMode === item.mode
                                                            ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                                                            : 'text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-800'
                                                    }`}
                                                >
                                                    <AppIcon icon={item.icon} sizeName="sm" />
                                                    <span className="flex-1">{item.label}</span>
                                                    {themeMode === item.mode && <AppIcon icon={Check} sizeName="xs" />}
                                                </button>
                                            ))}
                                        </div>

                                        <div className="border-t border-slate-200/70 dark:border-slate-800 p-1.5 flex flex-col gap-0.5">
                                            <button
                                                onClick={() => {
                                                    setVibrationEnabled(!vibrationEnabled);
                                                    if (!vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
                                                }}
                                                className="flex items-center gap-3 px-3 min-h-[44px] rounded-[8px] text-sm font-medium transition-colors w-full text-left text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-800"
                                            >
                                                <AppIcon icon={vibrationEnabled ? Vibrate : VibrateOff} sizeName="sm" />
                                                <span className="flex-1">Dokunsal Titreşim</span>
                                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                                    {vibrationEnabled ? 'Açık' : 'Kapalı'}
                                                </span>
                                            </button>

                                            <button
                                                onClick={handlePrivacyClick}
                                                className="flex items-center gap-3 px-3 min-h-[44px] rounded-[8px] text-sm font-medium transition-colors w-full text-left text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-800"
                                            >
                                                <AppIcon icon={Shield} sizeName="sm" />
                                                <span>Gizlilik Politikası</span>
                                            </button>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </header>
            )}

            <main className="flex-1 flex flex-col relative overflow-hidden bg-warm-200 dark:bg-slate-950 w-full">
                {!isOnline && (
                    <div className="shrink-0 px-3.5 py-2 bg-amber-50/95 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800/60 flex items-center gap-2 text-amber-950 dark:text-amber-100 text-xs font-medium z-30">
                        <AppIcon icon={WifiOff} size={14} className="shrink-0 text-amber-700 dark:text-amber-300" />
                        <span className="truncate">Çevrimdışı mod · Kayıtlı verileriniz ve zikirmatik kullanılabilir.</span>
                    </div>
                )}
                <div className="flex-1 min-h-0 relative overflow-hidden w-full">
                    {children}
                </div>
            </main>

            {showBottomNav && !isKeyboardOpen && (
                <div className="shrink-0 bg-warm-50/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 relative z-50 w-full">
                    <nav className="min-h-[56px] sm:min-h-[60px] py-1 flex items-stretch justify-around px-1 sm:px-4 w-full max-w-2xl mx-auto">
                        <NavTab
                            isActive={activeTab === AppTab.HOME && !showMenu}
                            icon={Clock}
                            label="Vakitler"
                            onClick={() => openModuleTab(AppTab.HOME)}
                        />
                        <NavTab
                            isActive={activeTab === AppTab.QURAN && !showMenu}
                            icon={BookOpen}
                            label="Kur'an"
                            onClick={() => openModuleTab(AppTab.QURAN)}
                        />
                        <NavTab
                            isActive={activeTab === AppTab.ZIKIR && !showMenu}
                            icon={Tasbih}
                            label="Zikir"
                            onClick={() => openModuleTab(AppTab.ZIKIR)}
                        />
                        <NavTab
                            isActive={activeTab === AppTab.QIBLA && !showMenu}
                            icon={Compass}
                            label="Kıble"
                            onClick={() => openModuleTab(AppTab.QIBLA)}
                        />
                        <NavTab
                            isActive={showMenu}
                            icon={LayoutGrid}
                            label="Menü"
                            ariaExpanded={showMenu}
                            ariaHaspopup="dialog"
                            onClick={() => {
                                setShowThemeMenu(false);
                                setShowMenu((prev) => !prev);
                                if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
                            }}
                        />
                    </nav>
                </div>
            )}

            {/* Single-Owner Bottom Safe-Area & Native AdMob Adaptive Banner Spacer */}
            {!isKeyboardOpen && (
                <div
                    className={`shrink-0 w-full transition-all duration-300 pointer-events-none ${
                        showBottomNav ? 'bg-warm-50/95 dark:bg-slate-900/95' : 'bg-warm-200 dark:bg-slate-950'
                    }`}
                    style={{ height: 'calc(var(--sab, 0px) + var(--admob-banner-height, 0px))' }}
                />
            )}

            {/* Consolidated & Searchable Modules Sheet (Root-Portaled & Multi-Column on Tablets) */}
            <PortalSheet
                isOpen={showMenu}
                onClose={() => setShowMenu(false)}
                zIndexClass="z-[300]"
                alignDesktopCenter
                maxWidthClass="max-w-[480px] sm:max-w-[700px] md:max-w-[860px]"
                heightClass="h-[min(86dvh,calc(var(--vvh,100dvh)-16px))] sm:h-[min(86dvh,calc(var(--vvh,100dvh)-24px))] [@media(max-height:520px)]:h-[calc(var(--vvh,100dvh)-12px)]"
                sheetClassName="bg-warm-200 dark:bg-slate-950 border-t sm:border border-slate-200 dark:border-slate-800 arch-soft-shadow"
                ariaLabel="Tüm Modüller"
            >
                {/* Grab Handle, Sheet Title & Search Input */}
                <div className="pt-2 pb-2.5 sm:pt-3 sm:pb-3 px-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800 shrink-0 space-y-2">
                    <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden [@media(max-height:520px)]:hidden" />
                    <div className="flex justify-between items-center gap-2">
                        <h3 className="font-display text-lg sm:text-xl font-medium text-slate-900 dark:text-slate-50 tracking-tight truncate">
                            Tüm Modüller
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowMenu(false)}
                            aria-label="Kapat"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
                        >
                            <AppIcon icon={X} sizeName="md" />
                        </button>
                    </div>

                    <div className="relative">
                        <AppIcon
                            icon={Search}
                            size={16}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
                        />
                        <input
                            type="text"
                            enterKeyHint="search"
                            autoComplete="off"
                            autoCorrect="off"
                            placeholder="Modül veya konu ara..."
                            value={menuSearch}
                            onChange={(e) => setMenuSearch(e.target.value)}
                            className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-warm-50/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 rounded-[10px] text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                        />
                        {menuSearch && (
                            <button
                                type="button"
                                data-keep-keyboard="true"
                                onClick={() => setMenuSearch('')}
                                aria-label="Aramayı temizle"
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-[7px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                                <AppIcon icon={X} size={16} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-3.5 sm:py-4 no-scrollbar overscroll-contain space-y-4 sm:space-y-5">
                    {normalizedMenuQuery ? (
                        searchMatches.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {searchMatches.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => {
                                            if (item.tab) openModuleTab(item.tab);
                                        }}
                                        className="w-full flex items-center gap-3.5 px-3.5 py-2.5 min-h-[56px] text-left bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-[10px] arch-soft-shadow hover:bg-warm-100/80 dark:hover:bg-slate-800/80 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                                    >
                                        <div className="w-9 h-9 rounded-[7px] bg-warm-200 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                            <AppIcon icon={item.icon} sizeName="sm" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 block truncate">
                                                {item.label}
                                            </span>
                                            <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                                                {item.desc}
                                            </span>
                                        </div>
                                        <AppIcon icon={ChevronRight} sizeName="sm" className="text-slate-400 shrink-0" />
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="py-12 text-center space-y-2">
                                <AppIcon icon={Search} size={28} className="mx-auto text-slate-400 dark:text-slate-600" />
                                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                                    Aramanızla eşleşen modül bulunamadı.
                                </p>
                            </div>
                        )
                    ) : (
                        <>
                            {/* Featured Assistant Entry */}
                            <button
                                onClick={() => openModuleTab(AppTab.AI_ASSISTANT)}
                                className="w-full flex items-center justify-between p-4 rounded-[10px] bg-emerald-600 dark:bg-emerald-700 text-white arch-soft-shadow active:scale-[0.99] transition-transform text-left"
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="w-11 h-11 rounded-[7px] bg-white/15 flex items-center justify-center shrink-0">
                                        <AppIcon icon={MessageCircle} sizeName="md" />
                                    </div>
                                    <div className="min-w-0">
                                        <span className="font-display text-base font-medium block leading-tight truncate">
                                            {FEATURED_ASSISTANT_ITEM.label}
                                        </span>
                                        <span className="text-xs text-white/80 block mt-0.5 truncate">
                                            {FEATURED_ASSISTANT_ITEM.desc}
                                        </span>
                                    </div>
                                </div>
                                <AppIcon icon={ChevronRight} sizeName="md" className="text-white/80 shrink-0" />
                            </button>

                            {/* Consolidated 3 Categories */}
                            {MODULE_GROUPS.map((group) => (
                                <div key={group.category} className="space-y-2">
                                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                                        {group.category}
                                    </h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                        {group.items.map((item) => (
                                            <button
                                                key={item.id}
                                                onClick={() => {
                                                    if (item.action) {
                                                        item.action();
                                                    } else if (item.tab) {
                                                        openModuleTab(item.tab);
                                                    }
                                                }}
                                                className="w-full flex items-center gap-3.5 px-3.5 py-2.5 min-h-[56px] text-left bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-[10px] arch-soft-shadow hover:bg-warm-100/80 dark:hover:bg-slate-800/80 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                                            >
                                                <div className="w-9 h-9 rounded-[7px] bg-warm-200 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                    <AppIcon icon={item.icon} sizeName="sm" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 block truncate">
                                                        {item.label}
                                                    </span>
                                                    <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                                                        {item.desc}
                                                    </span>
                                                </div>
                                                <AppIcon icon={ChevronRight} sizeName="sm" className="text-slate-400 shrink-0" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                    {/* Inline utility shortcuts on compact landscape / short viewports */}
                    {!normalizedMenuQuery && (
                        <div className="hidden [@media(max-height:500px)]:grid grid-cols-3 gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => openModuleTab(AppTab.PROFILE)}
                                className="min-h-[44px] px-2.5 py-2 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 arch-soft-shadow flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300 active:scale-95 transition-transform min-w-0"
                            >
                                <AppIcon icon={User} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="text-xs font-medium truncate">Manevi Karne</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => openModuleTab(AppTab.PRIVACY)}
                                className="min-h-[44px] px-2.5 py-2 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 arch-soft-shadow flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300 active:scale-95 transition-transform min-w-0"
                            >
                                <AppIcon icon={Shield} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="text-xs font-medium truncate">Gizlilik</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
                                    window.location.href = 'mailto:serhatordulu83@gmail.com?subject=M%C3%BCmin%20Rehberi%20-%20Geri%20Bildirim';
                                }}
                                className="min-h-[44px] px-2.5 py-2 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 arch-soft-shadow flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300 active:scale-95 transition-transform min-w-0"
                            >
                                <AppIcon icon={Send} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="text-xs font-medium truncate">Bize Yazın</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Pinned Footer Utility Links (Hidden on short/landscape viewports or when keyboard is open) */}
                {!isKeyboardOpen && (
                    <div className="shrink-0 [@media(max-height:500px)]:hidden px-4 sm:px-6 py-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-warm-200 dark:bg-slate-950">
                        <div className="grid grid-cols-3 gap-2">
                            <button
                                type="button"
                                onClick={() => openModuleTab(AppTab.PROFILE)}
                                className="min-h-[44px] px-2 py-2 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 arch-soft-shadow flex flex-col items-center justify-center gap-1 text-slate-700 dark:text-slate-300 active:scale-95 transition-transform min-w-0"
                            >
                                <AppIcon icon={User} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-medium truncate max-w-full">Manevi Karne</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => openModuleTab(AppTab.PRIVACY)}
                                className="min-h-[44px] px-2 py-2 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 arch-soft-shadow flex flex-col items-center justify-center gap-1 text-slate-700 dark:text-slate-300 active:scale-95 transition-transform min-w-0"
                            >
                                <AppIcon icon={Shield} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-medium truncate max-w-full">Gizlilik</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
                                    window.location.href = 'mailto:serhatordulu83@gmail.com?subject=M%C3%BCmin%20Rehberi%20-%20Geri%20Bildirim';
                                }}
                                className="min-h-[44px] px-2 py-2 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 arch-soft-shadow flex flex-col items-center justify-center gap-1 text-slate-700 dark:text-slate-300 active:scale-95 transition-transform min-w-0"
                            >
                                <AppIcon icon={Send} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                                <span className="text-[11px] sm:text-xs font-medium truncate max-w-full">Bize Yazın</span>
                            </button>
                        </div>
                    </div>
                )}
            </PortalSheet>

            <LocationPickerModal
                isOpen={locationPickerOpen}
                onClose={closeLocationPicker}
                subtitle={locationPickerSubtitle}
                issueReason={locationIssueReason}
                highlightSearch={locationPickerHighlightSearch}
            />
        </div>
    );
};
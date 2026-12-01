import React, { useState, useEffect, Suspense } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SafeArea } from 'capacitor-plugin-safe-area';
import { Capacitor } from '@capacitor/core';
import { AppTab } from './types';
import { WifiOff, RefreshCcw, Loader2, AppIcon } from './components/Icons';
import { NotificationService } from './services/notificationService';
import { loadCustomDuas, syncCustomDuaReminders } from './services/duaReminderService';
import { AdMobHandler } from './components/AdMobHandler';
import { MainLayout } from './components/MainLayout';
import { AppProvider, useApp } from './contexts/AppContext';
import { AudioProvider } from './contexts/AudioContext';
import { Onboarding } from './components/Onboarding';
import { SplashScreen } from '@capacitor/splash-screen';
import { ErrorBoundary } from './components/ErrorBoundary';

// --- LAZY LOADING SETUP ---
const PrayerTimes = React.lazy(() => import('./components/PrayerTimes').then(module => ({ default: module.PrayerTimes })));
const Zikirmatik = React.lazy(() => import('./components/Zikirmatik').then(module => ({ default: module.Zikirmatik })));
const Qibla = React.lazy(() => import('./components/Qibla').then(module => ({ default: module.Qibla })));
const GeminiAssistant = React.lazy(() => import('./components/GeminiAssistant').then(module => ({ default: module.GeminiAssistant })));
const ReligiousDays = React.lazy(() => import('./components/ReligiousDays').then(module => ({ default: module.ReligiousDays })));
const PrayerCalendar = React.lazy(() => import('./components/PrayerCalendar').then(module => ({ default: module.PrayerCalendar })));
const Profile = React.lazy(() => import('./components/Profile').then(module => ({ default: module.Profile })));
const KazaTakip = React.lazy(() => import('./components/KazaTakip').then(module => ({ default: module.KazaTakip })));
const MosqueFinder = React.lazy(() => import('./components/MosqueFinder').then(module => ({ default: module.MosqueFinder })));
const ReligiousNames = React.lazy(() => import('./components/ReligiousNames').then(module => ({ default: module.ReligiousNames })));
const ZakatCalculator = React.lazy(() => import('./components/ZakatCalculator').then(module => ({ default: module.ZakatCalculator })));
const IslamicQuiz = React.lazy(() => import('./components/IslamicQuiz').then(module => ({ default: module.IslamicQuiz })));
const DuaCollection = React.lazy(() => import('./components/DuaCollection').then(module => ({ default: module.DuaCollection })));
const CuzFinder = React.lazy(() => import('./components/CuzFinder').then(module => ({ default: module.CuzFinder })));
const FuneralGuide = React.lazy(() => import('./components/FuneralGuide').then(module => ({ default: module.FuneralGuide })));
const HajjUmrahGuide = React.lazy(() => import('./components/HajjUmrahGuide').then(module => ({ default: module.HajjUmrahGuide })));
const QuranReader = React.lazy(() => import('./components/QuranReader').then(module => ({ default: module.QuranReader })));
const AudioPlayer = React.lazy(() => import('./components/AudioPlayer').then(module => ({ default: module.AudioPlayer })));
const IslamicLibrary = React.lazy(() => import('./components/IslamicLibrary').then(module => ({ default: module.IslamicLibrary })));
const HadithReader = React.lazy(() => import('./components/HadithReader').then(module => ({ default: module.HadithReader })));
const EsmaulHusna = React.lazy(() => import('./components/EsmaulHusna').then(module => ({ default: module.EsmaulHusna })));
const PrivacyPolicy = React.lazy(() => import('./components/PrivacyPolicy').then(module => ({ default: module.PrivacyPolicy })));
const GreetingCardStudio = React.lazy(() => import('./components/GreetingCardStudio').then(module => ({ default: module.GreetingCardStudio })));

const PageLoader = () => (
    <div className="h-full flex flex-col items-center justify-center bg-warm-200 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
        <AppIcon icon={Loader2} sizeName="lg" className="animate-spin mb-3 text-emerald-600 dark:text-emerald-400" />
        <span className="text-xs font-medium tracking-wide">Yükleniyor</span>
    </div>
);

const AppContent: React.FC = () => {
  const {
      activeTab, setActiveTab,
      showMenu, setShowMenu,
      locationPickerOpen, closeLocationPicker,
      triggerBackHandler,
      isOnline, location,
      themeMode
  } = useApp();

  const [showOnboarding, setShowOnboarding] = useState(() => {
      if (typeof window === 'undefined') return false;
      return !localStorage.getItem('has_seen_onboarding');
  });

  // Hide native splash immediately & refresh scheduled notifications
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide();
      NotificationService.scheduleDailyEngagementNotifications();
      syncCustomDuaReminders(loadCustomDuas(), false).catch(() => {});
    }
  }, []);

  // Android Edge-to-Edge & SafeArea Insets (mount-only with listener cleanup)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let safeAreaHandle: { remove: () => Promise<void> } | null = null;
    let isMounted = true;

    const setupSafeArea = async () => {
      try {
        await StatusBar.setOverlaysWebView({ overlay: true });
        const { insets } = await SafeArea.getSafeAreaInsets();
        if (isMounted && insets) {
          document.documentElement.style.setProperty('--sat', `${insets.top}px`);
          document.documentElement.style.setProperty('--sab', `${insets.bottom}px`);
          document.documentElement.style.setProperty('--sal', `${insets.left}px`);
          document.documentElement.style.setProperty('--sar', `${insets.right}px`);
        }

        const handle = await SafeArea.addListener('safeAreaChanged', (data) => {
          const { insets: nextInsets } = data;
          document.documentElement.style.setProperty('--sat', `${nextInsets.top}px`);
          document.documentElement.style.setProperty('--sab', `${nextInsets.bottom}px`);
          document.documentElement.style.setProperty('--sal', `${nextInsets.left}px`);
          document.documentElement.style.setProperty('--sar', `${nextInsets.right}px`);
        });
        if (isMounted) {
          safeAreaHandle = handle;
        } else {
          handle.remove();
        }
      } catch (e) {
        console.error('SafeArea setup error:', e);
      }
    };

    setupSafeArea();

    return () => {
      isMounted = false;
      safeAreaHandle?.remove();
    };
  }, []);

  // Sync StatusBar icon contrast with active theme
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const isDark = document.documentElement.classList.contains('dark');
    StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
  }, [themeMode]);

  // Android Back Button Handler (Modal -> Menu -> Sub-view -> Home -> Exit)
  useEffect(() => {
      let backHandle: { remove: () => Promise<void> } | null = null;
      let isMounted = true;

      CapacitorApp.addListener('backButton', () => {
          if (locationPickerOpen) {
              closeLocationPicker();
              return;
          }
          if (showMenu) {
              setShowMenu(false);
              return;
          }
          if (triggerBackHandler()) {
              return;
          }
          if (activeTab !== AppTab.HOME) {
              setActiveTab(AppTab.HOME);
              return;
          }
          CapacitorApp.exitApp();
      }).then((handle) => {
          if (isMounted) {
              backHandle = handle;
          } else {
              handle.remove();
          }
      });

      return () => {
          isMounted = false;
          backHandle?.remove();
      };
  }, [locationPickerOpen, closeLocationPicker, showMenu, activeTab, setActiveTab, setShowMenu, triggerBackHandler]);

  const goHome = () => setActiveTab(AppTab.HOME);

  const renderContent = () => {
    const isAssistant = activeTab === AppTab.AI_ASSISTANT;

    return (
        <Suspense fallback={<PageLoader />}>
            <div key={activeTab} className={`h-full w-full ${isAssistant ? '' : 'animate-page-enter'}`}>
                {(() => {
                    switch (activeTab) {
                        case AppTab.HOME:
                            return <PrayerTimes />;
                        case AppTab.ZIKIR:
                            return <Zikirmatik onBack={goHome} />;
                        case AppTab.QIBLA:
                            return <Qibla onBack={goHome} />;
                        case AppTab.AI_ASSISTANT:
                            return <GeminiAssistant onBack={goHome} />;
                        case AppTab.CALENDAR:
                            return <ReligiousDays onBack={goHome} />;
                        case AppTab.PRAYER_CALENDAR:
                            return (
                                <PrayerCalendar
                                    onBack={goHome}
                                    coords={location.coords}
                                    locationName={location.name}
                                    diyanetDistrictId={location.diyanetDistrictId}
                                />
                            );
                        case AppTab.PROFILE:
                            return <Profile onBack={goHome} />;
                        case AppTab.KAZA:
                            return <KazaTakip onBack={goHome} />;
                        case AppTab.QURAN:
                            return <QuranReader onBack={goHome} />;
                        case AppTab.AUDIO_QURAN:
                            return <AudioPlayer onBack={goHome} />;
                        case AppTab.MOSQUE_FINDER:
                            return <MosqueFinder onBack={goHome} />;
                        case AppTab.NAMES:
                            return <ReligiousNames onBack={goHome} />;
                        case AppTab.ZAKAT:
                            return <ZakatCalculator onBack={goHome} />;
                        case AppTab.LIBRARY:
                            return <IslamicLibrary onBack={goHome} />;
                        case AppTab.HADITH:
                            return <HadithReader onBack={goHome} />;
                        case AppTab.DUA:
                            return <DuaCollection onBack={goHome} />;
                        case AppTab.CUZ:
                            return <CuzFinder onBack={goHome} />;
                        case AppTab.ESMA_HUSNA:
                            return <EsmaulHusna onBack={goHome} />;
                        case AppTab.QUIZ:
                            return <IslamicQuiz onBack={goHome} />;
                        case AppTab.PRIVACY:
                            return <PrivacyPolicy onBack={goHome} />;
                        case AppTab.CENAZE:
                            return <FuneralGuide onBack={goHome} />;
                        case AppTab.HAJJ_UMRAH:
                            return <HajjUmrahGuide onBack={goHome} />;
                        case AppTab.GREETING_CARDS:
                            return <GreetingCardStudio onBack={goHome} />;
                        default:
                            return <PrayerTimes />;
                    }
                })()}
            </div>
        </Suspense>
    );
  };

  if (!isOnline) {
    return (
      <div className="flex flex-col h-full w-full max-w-[430px] mx-auto items-center justify-center bg-warm-200 dark:bg-slate-950 p-6 text-center border-x border-slate-200/70 dark:border-slate-800">
         <div className="w-full max-w-sm bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-6 rounded-[12px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex flex-col items-center">
           <div className="w-16 h-16 bg-warm-100 dark:bg-slate-800 border border-limestone-200/10 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-[10px] flex items-center justify-center mb-5">
             <AppIcon icon={WifiOff} sizeName="xl" strokeWidth={1.6} />
           </div>
           <h2 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-2.5 tracking-tight">İnternet Bağlantısı Yok</h2>
           <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-xs leading-relaxed text-sm">
             Çevrimiçi içeriklere erişebilmek için lütfen internet bağlantınızı kontrol edin.
           </p>
           <button
             onClick={() => window.location.reload()}
             className="w-full min-h-[48px] px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[8px] font-semibold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2.5"
           >
             <AppIcon icon={RefreshCcw} sizeName="sm" /> Tekrar Dene
           </button>
         </div>
      </div>
    );
  }

  if (showOnboarding) {
      return <Onboarding onComplete={() => setShowOnboarding(false)} />;
  }

  const shouldShowHeader = activeTab === AppTab.HOME;
  const shouldShowBottomNav = [
    AppTab.HOME,
    AppTab.QURAN,
    AppTab.ZIKIR,
    AppTab.QIBLA
  ].includes(activeTab);

  return (
    <MainLayout showHeader={shouldShowHeader} showBottomNav={shouldShowBottomNav}>
        <AdMobHandler />
        <Suspense fallback={<PageLoader />}>
           {renderContent()}
        </Suspense>
    </MainLayout>
  );
};

export const App: React.FC = () => {
    return (
        <ErrorBoundary>
            <AppProvider>
                <AudioProvider>
                    <AppContent />
                </AudioProvider>
            </AppProvider>
        </ErrorBoundary>
    );
};

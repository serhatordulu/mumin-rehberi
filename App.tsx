import React, { useState, useEffect, useRef, Suspense } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SafeArea } from 'capacitor-plugin-safe-area';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AppTab } from './types';
import { Loader2, AppIcon } from './components/Icons';
import { NotificationService } from './services/notificationService';
import { loadCustomDuas, syncCustomDuaReminders } from './services/duaReminderService';
import { resyncSevenDayPrayerAlarms } from './services/prayerAlarmService';
import { migrateAndEvictPrayerCaches } from './services/db';
import { syncDailyLoginStreak } from './services/statsService';
import { AdMobHandler } from './components/AdMobHandler';
import { MainLayout } from './components/MainLayout';
import { AppProvider, useApp } from './contexts/AppContext';
import { AudioProvider } from './contexts/AudioContext';
import { Onboarding } from './components/Onboarding';
import { AppRatingModal } from './components/AppRatingModal';
import { LocationPickerModal } from './components/LocationPickerModal';
import { ShareSheetModal } from './components/ShareSheetModal';
import {
    recordAppLaunchAndCheckEligibility,
    markAppRated,
    snoozeAppRating,
    dismissAppRating,
    openPlayStoreListing,
} from './services/ratingService';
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
      locationPickerOpen,
      locationIssueReason,
      locationPickerSubtitle,
      locationPickerHighlightSearch,
      closeLocationPicker,
      requestLocationPermission,
      triggerBackHandler,
      isOnline: _isOnline, location,
      themeMode,
      isKeyboardOpen,
  } = useApp();

  const [showOnboarding, setShowOnboarding] = useState(() => {
      if (typeof window === 'undefined') return false;
      return !localStorage.getItem('has_seen_onboarding');
  });

  const [pendingRatingPrompt, setPendingRatingPrompt] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [isStoryOpen, setIsStoryOpen] = useState(false);

  const startupNotifPromptedRef = useRef(false);
  const launchCheckedRef = useRef(false);

  useEffect(() => {
    const handleStoryChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ active?: boolean }>;
      setIsStoryOpen(Boolean(customEvent?.detail?.active));
    };
    window.addEventListener('story-fullscreen-change', handleStoryChange);
    return () => window.removeEventListener('story-fullscreen-change', handleStoryChange);
  }, []);

  useEffect(() => {
    syncDailyLoginStreak();
  }, []);

  useEffect(() => {
    if (showOnboarding || launchCheckedRef.current) return;
    launchCheckedRef.current = true;
    const eligible = recordAppLaunchAndCheckEligibility();
    if (eligible) {
      setPendingRatingPrompt(true);
    }
  }, [showOnboarding]);

  useEffect(() => {
    if (
      !pendingRatingPrompt ||
      showRatingModal ||
      showOnboarding ||
      activeTab !== AppTab.HOME ||
      showMenu ||
      locationPickerOpen ||
      isStoryOpen ||
      isKeyboardOpen
    ) {
      return;
    }

    const timer = setTimeout(() => {
      setPendingRatingPrompt(false);
      setShowRatingModal(true);
    }, 2500);

    return () => clearTimeout(timer);
  }, [
    pendingRatingPrompt,
    showRatingModal,
    showOnboarding,
    activeTab,
    showMenu,
    locationPickerOpen,
    isStoryOpen,
    isKeyboardOpen,
  ]);

  // Hide native splash, migrate/evict old prayer caches, request notification permission on startup, and sync notifications
  useEffect(() => {
    migrateAndEvictPrayerCaches().catch(() => {});

    if (!Capacitor.isNativePlatform()) return;

    SplashScreen.hide().catch(() => {});

    const syncScheduledNotifications = () => {
      if (NotificationService.isDailyEngagementEnabled()) {
        NotificationService.scheduleDailyEngagementNotifications(false).catch(() => {});
      } else {
        NotificationService.cancelEngagementNotifications().catch(() => {});
      }
      syncCustomDuaReminders(loadCustomDuas(), false).catch(() => {});
      resyncSevenDayPrayerAlarms({
        coords: location.coords,
        diyanetDistrictId: location.diyanetDistrictId,
      }).catch(() => {});
    };

    const initStartupNotifications = async () => {
      if (!showOnboarding && !startupNotifPromptedRef.current) {
        startupNotifPromptedRef.current = true;
        let alreadyPromptedNotif = false;
        let alreadyPromptedAlarm = false;
        let alreadyPromptedLocation = false;
        try {
          alreadyPromptedNotif = localStorage.getItem('notif_permission_requested') === 'true';
          alreadyPromptedAlarm = localStorage.getItem('alarm_permission_requested') === 'true';
          alreadyPromptedLocation = localStorage.getItem('location_permission_requested') === 'true' || Boolean(localStorage.getItem('user_location'));
        } catch {
          alreadyPromptedNotif = false;
          alreadyPromptedAlarm = false;
          alreadyPromptedLocation = false;
        }

        const waitForActiveSettle = async (delayMs: number) => {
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

        if (!alreadyPromptedNotif) {
          try {
            localStorage.setItem('notif_permission_requested', 'true');
            await new Promise((resolve) => setTimeout(resolve, 350));
            const perm = await LocalNotifications.checkPermissions();
            if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
              await NotificationService.requestPermissions();
              await waitForActiveSettle(450);
            }
          } catch {
            // Ignore permission prompt errors
          }
        }

        if (!alreadyPromptedLocation) {
          try {
            localStorage.setItem('location_permission_requested', 'true');
            const locRes = await requestLocationPermission({ maxCoordWaitMs: 2500 }).catch(() => null);
            if (locRes && !locRes.permissionGranted && !localStorage.getItem('user_location')) {
              localStorage.setItem('location_onboarding_skipped', 'true');
            }
            await waitForActiveSettle(350);
          } catch {
            // Ignore location errors
          }
        }

        if (!alreadyPromptedAlarm) {
          try {
            localStorage.setItem('alarm_permission_requested', 'true');
            const exactState = await NotificationService.checkExactAlarmSetting();
            if (exactState === 'prompt' || exactState === 'denied') {
              await NotificationService.openExactAlarmSettings();
            }
          } catch {
            // Ignore exact alarm errors
          }
        }
      }
      syncScheduledNotifications();
    };

    initStartupNotifications();

    let appStateHandle: { remove: () => Promise<void> } | null = null;
    let isMounted = true;
    CapacitorApp.addListener('appStateChange', (state) => {
      if (state.isActive) {
        syncScheduledNotifications();
      }
    }).then((handle) => {
      if (isMounted) {
        appStateHandle = handle;
      } else {
        handle.remove();
      }
    });

    return () => {
      isMounted = false;
      appStateHandle?.remove();
    };
  }, [showOnboarding, location.coords?.latitude, location.coords?.longitude, location.diyanetDistrictId]);

  // Android Edge-to-Edge & SafeArea Insets (mount-only with listener cleanup)
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let safeAreaHandle: { remove: () => Promise<void> } | null = null;
    let appStateHandle: { remove: () => Promise<void> } | null = null;
    let settleTimer1: ReturnType<typeof setTimeout> | null = null;
    let settleTimer2: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;

    const applySafeAreaInsets = (insets?: { top?: number; bottom?: number; left?: number; right?: number } | null) => {
      if (!isMounted || !insets) return;
      document.documentElement.style.setProperty('--sat', `${Math.max(0, Math.ceil(insets.top || 0))}px`);
      document.documentElement.style.setProperty('--sab', `${Math.max(0, Math.ceil(insets.bottom || 0))}px`);
      document.documentElement.style.setProperty('--sal', `${Math.max(0, Math.ceil(insets.left || 0))}px`);
      document.documentElement.style.setProperty('--sar', `${Math.max(0, Math.ceil(insets.right || 0))}px`);
    };

    const refreshSafeAreaInsets = async () => {
      try {
        const { insets } = await SafeArea.getSafeAreaInsets();
        applySafeAreaInsets(insets);
      } catch {
        // Ignore transient inset query errors
      }
    };

    const setupSafeArea = async () => {
      try {
        await StatusBar.setOverlaysWebView({ overlay: true });
        await refreshSafeAreaInsets();
        // Re-check once Android DecorView WindowInsets settle after edge-to-edge layout
        settleTimer1 = setTimeout(() => {
          if (isMounted) refreshSafeAreaInsets();
        }, 250);
        settleTimer2 = setTimeout(() => {
          if (isMounted) refreshSafeAreaInsets();
        }, 900);

        const handle = await SafeArea.addListener('safeAreaChanged', (data) => {
          applySafeAreaInsets(data?.insets);
        });
        if (isMounted) {
          safeAreaHandle = handle;
        } else {
          handle.remove();
        }

        const stateHandle = await CapacitorApp.addListener('appStateChange', (state) => {
          if (state.isActive && isMounted) {
            refreshSafeAreaInsets();
          }
        });
        if (isMounted) {
          appStateHandle = stateHandle;
        } else {
          stateHandle.remove();
        }
      } catch (e) {
        console.error('SafeArea setup error:', e);
      }
    };

    setupSafeArea();

    return () => {
      isMounted = false;
      if (settleTimer1) clearTimeout(settleTimer1);
      if (settleTimer2) clearTimeout(settleTimer2);
      safeAreaHandle?.remove();
      appStateHandle?.remove();
    };
  }, []);

  // Sync StatusBar icon contrast with active theme
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const isDark = document.documentElement.classList.contains('dark');
    StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
  }, [themeMode]);

  const backButtonStateRef = useRef({
      locationPickerOpen,
      closeLocationPicker,
      showMenu,
      activeTab,
      setActiveTab,
      setShowMenu,
      triggerBackHandler,
  });
  backButtonStateRef.current = {
      locationPickerOpen,
      closeLocationPicker,
      showMenu,
      activeTab,
      setActiveTab,
      setShowMenu,
      triggerBackHandler,
  };

  // Android Back Button Handler (Modal -> Menu -> Sub-view -> Home -> Exit)
  useEffect(() => {
      let backHandle: { remove: () => Promise<void> } | null = null;
      let isMounted = true;

      CapacitorApp.addListener('backButton', () => {
          const s = backButtonStateRef.current;
          if (s.locationPickerOpen) {
              s.closeLocationPicker();
              return;
          }
          if (s.showMenu) {
              s.setShowMenu(false);
              return;
          }
          if (s.triggerBackHandler()) {
              return;
          }
          if (s.activeTab !== AppTab.HOME) {
              s.setActiveTab(AppTab.HOME);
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
  }, []);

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

  const locationModal = (
    <LocationPickerModal
        isOpen={locationPickerOpen}
        onClose={closeLocationPicker}
        subtitle={locationPickerSubtitle}
        issueReason={locationIssueReason}
        highlightSearch={locationPickerHighlightSearch}
    />
  );

  if (showOnboarding) {
      return (
          <>
              <Onboarding onComplete={() => setShowOnboarding(false)} />
              {locationModal}
          </>
      );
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
        <AppRatingModal
            isOpen={showRatingModal}
            onRate={() => {
                markAppRated();
                setShowRatingModal(false);
                openPlayStoreListing();
            }}
            onSnooze={() => {
                snoozeAppRating(3);
                setShowRatingModal(false);
            }}
            onDismiss={() => {
                dismissAppRating();
                setShowRatingModal(false);
            }}
        />
        {locationModal}
        <ShareSheetModal />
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

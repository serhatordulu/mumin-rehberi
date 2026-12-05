import React, { useEffect, useRef } from 'react';
import {
  AdMob,
  BannerAdSize,
  BannerAdPosition,
  BannerAdPluginEvents,
  InterstitialAdPluginEvents,
} from '@capacitor-community/admob';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { useApp } from '../contexts/AppContext';
import { AppTab } from '../types';

const BANNER_ID = 'ca-app-pub-1771718011335866/5207213038';
const INTERSTITIAL_ID = 'ca-app-pub-1771718011335866/2280232602';
const IS_TESTING = !import.meta.env.PROD;

// Dini uygulama hassasiyeti:
// İlk açılışta 90 sn bekleme, geçişler arası en az 4 dakika, en az 4 ekran adımı ve oturum başına en fazla 3 reklam
const INITIAL_INTERSTITIAL_DELAY_MS = 90 * 1000;
const INTERSTITIAL_COOLDOWN_MS = 4 * 60 * 1000;
const FAILED_LOAD_RETRY_MS = 45 * 1000;
const MIN_NAV_STEPS_BETWEEN_INTERSTITIALS = 4;
const MAX_INTERSTITIALS_PER_SESSION = 3;

// Ana ekrana dönüşte ve ibadet/okuma/hassas ekranlara geçerken tam ekran reklam gösterilmez
const QUIET_WORSHIP_ENTRY_TABS = new Set<AppTab>([
  AppTab.HOME,
  AppTab.QURAN,
  AppTab.ZIKIR,
  AppTab.QIBLA,
  AppTab.DUA,
  AppTab.CUZ,
  AppTab.HADITH,
  AppTab.AUDIO_QURAN,
  AppTab.ESMA_HUSNA,
  AppTab.CENAZE,
  AppTab.AI_ASSISTANT,
  AppTab.PRIVACY,
]);

export const AdMobHandler: React.FC = () => {
  const { isKeyboardOpen, activeTab, showMenu, locationPickerOpen } = useApp();
  const initializedRef = useRef(false);
  const bannerShownRef = useRef(false);
  const isAppActiveRef = useRef(true);
  const isKeyboardOpenRef = useRef(isKeyboardOpen);
  const isStoryOpenRef = useRef(false);
  const lastBannerHeightRef = useRef(0);
  const showMenuRef = useRef(showMenu);
  const locationPickerOpenRef = useRef(locationPickerOpen);

  const isInterstitialReadyRef = useRef(false);
  const cooldownElapsedRef = useRef(false);
  const isShowingInterstitialRef = useRef(false);
  const lastInterstitialShownAtRef = useRef<number>(0);
  const interstitialCountRef = useRef(0);
  const prevTabRef = useRef(activeTab);
  const navStepCountRef = useRef(0);

  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryPrepareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isKeyboardOpenRef.current = isKeyboardOpen;
  }, [isKeyboardOpen]);

  useEffect(() => {
    showMenuRef.current = showMenu;
  }, [showMenu]);

  useEffect(() => {
    locationPickerOpenRef.current = locationPickerOpen;
  }, [locationPickerOpen]);

  const setBannerHeightVar = (heightPx: number) => {
    const safeHeight = heightPx > 0 ? Math.ceil(heightPx) : 0;
    document.documentElement.style.setProperty('--admob-banner-height', `${safeHeight}px`);
  };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    let isMounted = true;
    const listenerHandles: PluginListenerHandle[] = [];

    const clearAllTimers = () => {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = null;
      }
      if (retryPrepareTimerRef.current) {
        clearTimeout(retryPrepareTimerRef.current);
        retryPrepareTimerRef.current = null;
      }
      if (bannerRetryTimerRef.current) {
        clearTimeout(bannerRetryTimerRef.current);
        bannerRetryTimerRef.current = null;
      }
    };

    const registerListener = async (promise: Promise<PluginListenerHandle>) => {
      try {
        const handle = await promise;
        if (isMounted) {
          listenerHandles.push(handle);
        } else {
          handle.remove().catch(() => {});
        }
      } catch {
        // Ignore listener registration errors
      }
    };

    const armCooldownTimer = (delayMs: number) => {
      if (!isMounted) return;
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      cooldownElapsedRef.current = false;
      cooldownTimerRef.current = setTimeout(() => {
        if (isMounted) {
          cooldownElapsedRef.current = true;
        }
      }, delayMs);
    };

    const prepareInterstitialSafe = async () => {
      if (
        !isMounted ||
        isShowingInterstitialRef.current ||
        interstitialCountRef.current >= MAX_INTERSTITIALS_PER_SESSION
      ) {
        return false;
      }
      try {
        await AdMob.prepareInterstitial({
          adId: INTERSTITIAL_ID,
          isTesting: IS_TESTING,
        });
        if (isMounted) {
          isInterstitialReadyRef.current = true;
        }
        return true;
      } catch {
        if (isMounted) {
          isInterstitialReadyRef.current = false;
          if (retryPrepareTimerRef.current) clearTimeout(retryPrepareTimerRef.current);
          retryPrepareTimerRef.current = setTimeout(() => {
            if (isMounted) prepareInterstitialSafe();
          }, FAILED_LOAD_RETRY_MS);
        }
        return false;
      }
    };

    const initAndShow = async () => {
      if (initializedRef.current || !isMounted) return;
      initializedRef.current = true;

      try {
        await AdMob.initialize({
          initializeForTesting: IS_TESTING,
        });
        if (!isMounted) return;

        await registerListener(
          AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info: { width: number; height: number }) => {
            if (!isMounted) return;
            if ((info?.height || 0) > 0) {
              lastBannerHeightRef.current = info.height;
            }
            if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
              setBannerHeightVar(0);
              return;
            }
            setBannerHeightVar(info?.height || 0);
          })
        );

        await registerListener(
          AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
            if (!isMounted) return;
            bannerShownRef.current = true;
            if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
              setBannerHeightVar(0);
              AdMob.hideBanner().catch(() => {});
            }
          })
        );

        await registerListener(
          AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
            setBannerHeightVar(0);
          })
        );

        await registerListener(
          App.addListener('appStateChange', (state) => {
            isAppActiveRef.current = state.isActive;
            if (state.isActive && bannerShownRef.current && !isKeyboardOpenRef.current && !isStoryOpenRef.current) {
              AdMob.resumeBanner().catch(() => {});
            }
          })
        );

        await registerListener(
          AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
            if (isMounted) isInterstitialReadyRef.current = true;
          })
        );

        await registerListener(
          AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
            if (!isMounted) return;
            isInterstitialReadyRef.current = false;
            if (retryPrepareTimerRef.current) clearTimeout(retryPrepareTimerRef.current);
            retryPrepareTimerRef.current = setTimeout(() => {
              if (isMounted) prepareInterstitialSafe();
            }, FAILED_LOAD_RETRY_MS);
          })
        );

        await registerListener(
          AdMob.addListener(InterstitialAdPluginEvents.Showed, () => {
            isShowingInterstitialRef.current = true;
            lastInterstitialShownAtRef.current = Date.now();
          })
        );

        await registerListener(
          AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
            isShowingInterstitialRef.current = false;
            isInterstitialReadyRef.current = false;
            navStepCountRef.current = 0;
            lastInterstitialShownAtRef.current = Date.now();
            armCooldownTimer(INTERSTITIAL_COOLDOWN_MS);
            if (interstitialCountRef.current < MAX_INTERSTITIALS_PER_SESSION) {
              prepareInterstitialSafe();
            }
          })
        );

        await registerListener(
          AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
            isShowingInterstitialRef.current = false;
            isInterstitialReadyRef.current = false;
            if (interstitialCountRef.current < MAX_INTERSTITIALS_PER_SESSION) {
              prepareInterstitialSafe();
            }
          })
        );

        const showBanner = async (retryCount = 0) => {
          if (!isMounted || retryCount > 5) return;
          try {
            await AdMob.showBanner({
              adId: BANNER_ID,
              adSize: BannerAdSize.ADAPTIVE_BANNER,
              position: BannerAdPosition.BOTTOM_CENTER,
              margin: 0,
              isTesting: IS_TESTING,
            });
            bannerShownRef.current = true;
            if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
              setBannerHeightVar(0);
              AdMob.hideBanner().catch(() => {});
            }
          } catch {
            if (isMounted) {
              bannerRetryTimerRef.current = setTimeout(() => showBanner(retryCount + 1), 8000);
            }
          }
        };

        showBanner();
        prepareInterstitialSafe();
        armCooldownTimer(INITIAL_INTERSTITIAL_DELAY_MS);
      } catch {
        // AdMob unavailable
      }
    };

    initAndShow();

    return () => {
      isMounted = false;
      initializedRef.current = false;
      clearAllTimers();
      listenerHandles.forEach((h) => h.remove().catch(() => {}));
      if (bannerShownRef.current) {
        AdMob.hideBanner().catch(() => {});
      }
      setBannerHeightVar(0);
    };
  }, []);

  // Show interstitial at natural transitions once cooldown and step threshold elapse, without interrupting worship entry
  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    navStepCountRef.current += 1;

    if (!Capacitor.isNativePlatform()) return;
    if (
      interstitialCountRef.current >= MAX_INTERSTITIALS_PER_SESSION ||
      QUIET_WORSHIP_ENTRY_TABS.has(activeTab) ||
      navStepCountRef.current < MIN_NAV_STEPS_BETWEEN_INTERSTITIALS ||
      !isAppActiveRef.current ||
      isKeyboardOpenRef.current ||
      showMenuRef.current ||
      locationPickerOpenRef.current ||
      isShowingInterstitialRef.current ||
      !cooldownElapsedRef.current ||
      !isInterstitialReadyRef.current
    ) {
      return;
    }

    const now = Date.now();
    if (lastInterstitialShownAtRef.current > 0 && now - lastInterstitialShownAtRef.current < INTERSTITIAL_COOLDOWN_MS) {
      return;
    }

    cooldownElapsedRef.current = false;
    isShowingInterstitialRef.current = true;

    AdMob.showInterstitial()
      .then(() => {
        isInterstitialReadyRef.current = false;
        navStepCountRef.current = 0;
        lastInterstitialShownAtRef.current = Date.now();
        interstitialCountRef.current += 1;
      })
      .catch(() => {
        isShowingInterstitialRef.current = false;
        isInterstitialReadyRef.current = false;
        if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
        cooldownTimerRef.current = setTimeout(() => {
          cooldownElapsedRef.current = true;
        }, FAILED_LOAD_RETRY_MS);
      });
  }, [activeTab]);

  // Hide native AdMob banner while software keyboard or fullscreen story is open
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !bannerShownRef.current) return;
    if (isKeyboardOpen || isStoryOpenRef.current) {
      setBannerHeightVar(0);
      AdMob.hideBanner().catch(() => {});
    } else {
      if (lastBannerHeightRef.current > 0) {
        setBannerHeightVar(lastBannerHeightRef.current);
      }
      AdMob.resumeBanner().catch(() => {});
    }
  }, [isKeyboardOpen]);

  useEffect(() => {
    const handleStoryChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ active?: boolean }>;
      const active = Boolean(customEvent?.detail?.active);
      isStoryOpenRef.current = active;
      if (!Capacitor.isNativePlatform() || !bannerShownRef.current) return;

      if (active || isKeyboardOpenRef.current) {
        setBannerHeightVar(0);
        AdMob.hideBanner().catch(() => {});
      } else {
        if (lastBannerHeightRef.current > 0) {
          setBannerHeightVar(lastBannerHeightRef.current);
        }
        AdMob.resumeBanner().catch(() => {});
      }
    };

    window.addEventListener('story-fullscreen-change', handleStoryChange);
    return () => window.removeEventListener('story-fullscreen-change', handleStoryChange);
  }, []);

  return null;
};

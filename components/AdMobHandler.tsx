import React, { useEffect, useRef } from 'react';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdSize,
  BannerAdPosition,
  BannerAdPluginEvents,
  InterstitialAdPluginEvents,
} from '@capacitor-community/admob';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { SafeArea } from 'capacitor-plugin-safe-area';
import { useApp } from '../contexts/AppContext';
import {
  AD_ENSURE_BANNER_EVENT,
  AD_TRANSITION_EVENT,
  APP_RATING_DIALOG_EVENT,
} from '../services/adService';

const BANNER_ID = 'ca-app-pub-1771718011335866/5207213038';
const INTERSTITIAL_ID = 'ca-app-pub-1771718011335866/2280232602';
const IS_TESTING = !import.meta.env.PROD;

// İlk reklam açılıştan 60 saniye sonra, sonrakiler en az 210 saniye arayla ve oturum başı maks. 3 kez
const INITIAL_INTERSTITIAL_DELAY_MS = 60 * 1000;
const INTERSTITIAL_COOLDOWN_MS = 210 * 1000;
const FAILED_INTERSTITIAL_RETRY_MS = 30 * 1000;
const MAX_INTERSTITIALS_PER_SESSION = 3;

const BANNER_RETRY_BACKOFF_MS = [5000, 10000, 20000, 30000];

type BannerStatus = 'idle' | 'loading' | 'loaded' | 'hidden' | 'destroyed';

export const AdMobHandler: React.FC = () => {
  const { isKeyboardOpen, activeTab, showMenu, locationPickerOpen } = useApp();

  const isAdMobInitializedRef = useRef(false);
  const bannerStatusRef = useRef<BannerStatus>('idle');
  const isBannerRequestInFlightRef = useRef(false);
  const bannerRetryAttemptRef = useRef(0);
  const lastBannerHeightRef = useRef(0);
  const appliedBannerMarginRef = useRef(0);

  const isAppActiveRef = useRef(true);
  const isKeyboardOpenRef = useRef(isKeyboardOpen);
  const isStoryOpenRef = useRef(false);
  const isRatingOpenRef = useRef(false);
  const showMenuRef = useRef(showMenu);
  const locationPickerOpenRef = useRef(locationPickerOpen);

  const sessionStartAtRef = useRef<number>(Date.now());
  const isInterstitialReadyRef = useRef(false);
  const cooldownElapsedRef = useRef(false);
  const isShowingInterstitialRef = useRef(false);
  const lastInterstitialShownAtRef = useRef<number>(0);
  const interstitialCountRef = useRef(0);
  const lastTransitionAttemptAtRef = useRef(0);

  const prevTabRef = useRef(activeTab);
  const prevMenuRef = useRef(showMenu);

  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryPrepareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerRecoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerVerifyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerWatchdogIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const ensureBannerVisibleRef = useRef<() => void>(() => {});
  const tryShowInterstitialRef = useRef<() => void>(() => {});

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
      if (bannerRecoverTimerRef.current) {
        clearTimeout(bannerRecoverTimerRef.current);
        bannerRecoverTimerRef.current = null;
      }
      if (bannerVerifyTimerRef.current) {
        clearTimeout(bannerVerifyTimerRef.current);
        bannerVerifyTimerRef.current = null;
      }
      if (bannerWatchdogIntervalRef.current) {
        clearInterval(bannerWatchdogIntervalRef.current);
        bannerWatchdogIntervalRef.current = null;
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

    const scheduleBannerRecovery = () => {
      if (!isMounted || !isAdMobInitializedRef.current) return;
      if (bannerRecoverTimerRef.current) clearTimeout(bannerRecoverTimerRef.current);

      const idx = Math.min(bannerRetryAttemptRef.current, BANNER_RETRY_BACKOFF_MS.length - 1);
      const delay = BANNER_RETRY_BACKOFF_MS[idx];
      bannerRetryAttemptRef.current += 1;

      bannerRecoverTimerRef.current = setTimeout(() => {
        if (!isMounted) return;
        if (!isKeyboardOpenRef.current && !isStoryOpenRef.current && isAppActiveRef.current) {
          showOrRecreateBanner();
        }
      }, delay);
    };

    const readCssSabPx = () => {
      try {
        const raw = getComputedStyle(document.documentElement).getPropertyValue('--sab');
        const val = parseFloat(raw);
        return Number.isFinite(val) && val > 0 ? Math.ceil(val) : 0;
      } catch {
        return 0;
      }
    };

    const resolveBottomMarginDp = async (): Promise<number> => {
      let nativeBottom = 0;
      try {
        const { insets } = await SafeArea.getSafeAreaInsets();
        if (insets && typeof insets.bottom === 'number' && Number.isFinite(insets.bottom)) {
          nativeBottom = Math.max(0, Math.ceil(insets.bottom));
          if (nativeBottom > 0) {
            document.documentElement.style.setProperty('--sab', `${nativeBottom}px`);
          }
        }
      } catch {
        // Ignore SafeArea error
      }
      return Math.max(nativeBottom, readCssSabPx());
    };

    const showOrRecreateBanner = async (overrideMarginDp?: number) => {
      if (
        !isMounted ||
        !isAdMobInitializedRef.current ||
        isBannerRequestInFlightRef.current ||
        !isAppActiveRef.current ||
        isKeyboardOpenRef.current ||
        isStoryOpenRef.current
      ) {
        return;
      }

      isBannerRequestInFlightRef.current = true;
      bannerStatusRef.current = 'loading';
      if (bannerVerifyTimerRef.current) {
        clearTimeout(bannerVerifyTimerRef.current);
        bannerVerifyTimerRef.current = null;
      }

      try {
        const bottomMargin =
          typeof overrideMarginDp === 'number'
            ? Math.max(0, Math.ceil(overrideMarginDp))
            : await resolveBottomMarginDp();

        if (!isMounted || isKeyboardOpenRef.current || isStoryOpenRef.current) {
          bannerStatusRef.current = 'hidden';
          return;
        }

        appliedBannerMarginRef.current = bottomMargin;

        await AdMob.showBanner({
          adId: BANNER_ID,
          adSize: BannerAdSize.ADAPTIVE_BANNER,
          position: BannerAdPosition.BOTTOM_CENTER,
          margin: bottomMargin,
          isTesting: IS_TESTING,
        });

        // Native BannerExecutor resolves before OnAdLoaded/FailedToLoad; if still stuck in 'loading', recover safely
        bannerVerifyTimerRef.current = setTimeout(() => {
          if (!isMounted) return;
          if (bannerStatusRef.current === 'loading') {
            bannerStatusRef.current = 'destroyed';
            scheduleBannerRecovery();
          }
        }, 12000);
      } catch {
        if (isMounted) {
          bannerStatusRef.current = 'destroyed';
          scheduleBannerRecovery();
        }
      } finally {
        isBannerRequestInFlightRef.current = false;
      }
    };

    const syncBannerMarginIfChanged = async (candidateMarginDp?: number) => {
      if (!isMounted || !isAdMobInitializedRef.current) return;
      const nextMargin =
        typeof candidateMarginDp === 'number'
          ? Math.max(0, Math.ceil(candidateMarginDp))
          : await resolveBottomMarginDp();

      if (Math.abs(nextMargin - appliedBannerMarginRef.current) < 1) {
        return;
      }

      appliedBannerMarginRef.current = nextMargin;
      if (bannerStatusRef.current === 'idle' || bannerStatusRef.current === 'destroyed') {
        if (!isKeyboardOpenRef.current && !isStoryOpenRef.current && isAppActiveRef.current) {
          showOrRecreateBanner(nextMargin);
        }
        return;
      }

      // Native BannerExecutor does not update LayoutParams margins on existing mAdView, so remove & recreate
      bannerStatusRef.current = 'destroyed';
      try {
        await AdMob.removeBanner();
      } catch {
        // Ignore removeBanner errors
      }
      if (isMounted && !isKeyboardOpenRef.current && !isStoryOpenRef.current && isAppActiveRef.current) {
        showOrRecreateBanner(nextMargin);
      }
    };

    const hideBannerTemporarily = () => {
      if (bannerVerifyTimerRef.current) {
        clearTimeout(bannerVerifyTimerRef.current);
        bannerVerifyTimerRef.current = null;
      }
      setBannerHeightVar(0);
      if (bannerStatusRef.current === 'loaded' || bannerStatusRef.current === 'loading') {
        bannerStatusRef.current = 'hidden';
        AdMob.hideBanner().catch(() => {
          bannerStatusRef.current = 'destroyed';
        });
      }
    };

    const ensureBannerVisible = () => {
      if (!isMounted || !isAdMobInitializedRef.current) return;

      if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
        hideBannerTemporarily();
        return;
      }

      if (!isAppActiveRef.current) return;

      if (lastBannerHeightRef.current > 0) {
        setBannerHeightVar(lastBannerHeightRef.current);
      }

      if (bannerStatusRef.current === 'loaded') {
        return;
      }

      if (bannerStatusRef.current === 'hidden') {
        if (bannerVerifyTimerRef.current) clearTimeout(bannerVerifyTimerRef.current);

        AdMob.resumeBanner()
          .then(() => {
            if (!isMounted) return;
            // Native resumeBanner silently no-ops if mAdView was destroyed; verify height/loaded state shortly
            bannerVerifyTimerRef.current = setTimeout(() => {
              if (!isMounted) return;
              if (
                bannerStatusRef.current !== 'loaded' &&
                !isKeyboardOpenRef.current &&
                !isStoryOpenRef.current &&
                isAppActiveRef.current
              ) {
                bannerStatusRef.current = 'destroyed';
                showOrRecreateBanner();
              }
            }, 550);
          })
          .catch(() => {
            if (!isMounted) return;
            bannerStatusRef.current = 'destroyed';
            showOrRecreateBanner();
          });
        return;
      }

      if (bannerStatusRef.current === 'destroyed' || bannerStatusRef.current === 'idle') {
        showOrRecreateBanner();
      }
    };

    ensureBannerVisibleRef.current = ensureBannerVisible;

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
        !isAdMobInitializedRef.current ||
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
          }, FAILED_INTERSTITIAL_RETRY_MS);
        }
        return false;
      }
    };

    const tryShowInterstitialOnTransition = () => {
      if (!isMounted || !isAdMobInitializedRef.current) return;

      const now = Date.now();
      if (now - lastTransitionAttemptAtRef.current < 350) return;
      lastTransitionAttemptAtRef.current = now;

      if (
        interstitialCountRef.current >= MAX_INTERSTITIALS_PER_SESSION ||
        !isAppActiveRef.current ||
        isKeyboardOpenRef.current ||
        isStoryOpenRef.current ||
        isRatingOpenRef.current ||
        showMenuRef.current ||
        locationPickerOpenRef.current ||
        isShowingInterstitialRef.current ||
        !cooldownElapsedRef.current ||
        !isInterstitialReadyRef.current
      ) {
        return;
      }

      if (now - sessionStartAtRef.current < INITIAL_INTERSTITIAL_DELAY_MS) {
        return;
      }

      if (
        lastInterstitialShownAtRef.current > 0 &&
        now - lastInterstitialShownAtRef.current < INTERSTITIAL_COOLDOWN_MS
      ) {
        return;
      }

      cooldownElapsedRef.current = false;
      isShowingInterstitialRef.current = true;

      AdMob.showInterstitial()
        .then(() => {
          if (!isMounted) return;
          isInterstitialReadyRef.current = false;
          lastInterstitialShownAtRef.current = Date.now();
          interstitialCountRef.current += 1;
        })
        .catch(() => {
          if (!isMounted) return;
          isShowingInterstitialRef.current = false;
          isInterstitialReadyRef.current = false;
          if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
          cooldownTimerRef.current = setTimeout(() => {
            if (isMounted) cooldownElapsedRef.current = true;
          }, FAILED_INTERSTITIAL_RETRY_MS);
        });
    };

    tryShowInterstitialRef.current = tryShowInterstitialOnTransition;

    const handleOnline = () => {
      if (!isMounted) return;
      bannerRetryAttemptRef.current = 0;
      ensureBannerVisible();
      if (!isInterstitialReadyRef.current && interstitialCountRef.current < MAX_INTERSTITIALS_PER_SESSION) {
        prepareInterstitialSafe();
      }
    };

    const handleEnsureBannerEvent = () => {
      ensureBannerVisible();
    };

    const handleTransitionOpportunityEvent = () => {
      setTimeout(() => {
        if (!isMounted) return;
        ensureBannerVisible();
        tryShowInterstitialOnTransition();
      }, 60);
    };

    const handleStoryChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ active?: boolean }>;
      isStoryOpenRef.current = Boolean(customEvent?.detail?.active);
      ensureBannerVisible();
    };

    const handleRatingChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ active?: boolean }>;
      isRatingOpenRef.current = Boolean(customEvent?.detail?.active);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener(AD_ENSURE_BANNER_EVENT, handleEnsureBannerEvent);
    window.addEventListener(AD_TRANSITION_EVENT, handleTransitionOpportunityEvent);
    window.addEventListener('story-fullscreen-change', handleStoryChange);
    window.addEventListener(APP_RATING_DIALOG_EVENT, handleRatingChange);

    const initAndShow = async () => {
      if (isAdMobInitializedRef.current || !isMounted) return;

      try {
        try {
          const consentInfo = await AdMob.requestConsentInfo();
          if (!isMounted) return;
          if (
            consentInfo.isConsentFormAvailable &&
            consentInfo.status === AdmobConsentStatus.REQUIRED
          ) {
            await AdMob.showConsentForm();
            if (!isMounted) return;
          }
        } catch {
          // Consent check is non-blocking (offline, non-EEA, or UMP message unconfigured)
        }

        await AdMob.initialize({
          initializeForTesting: IS_TESTING,
        });
        if (!isMounted) return;
        isAdMobInitializedRef.current = true;

        await registerListener(
          AdMob.addListener(BannerAdPluginEvents.SizeChanged, (info: { width: number; height: number }) => {
            if (!isMounted) return;
            const height = info?.height || 0;
            if (height > 0) {
              lastBannerHeightRef.current = height;
              bannerRetryAttemptRef.current = 0;
              if (bannerVerifyTimerRef.current) {
                clearTimeout(bannerVerifyTimerRef.current);
                bannerVerifyTimerRef.current = null;
              }
              if (bannerRecoverTimerRef.current) {
                clearTimeout(bannerRecoverTimerRef.current);
                bannerRecoverTimerRef.current = null;
              }
              if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
                bannerStatusRef.current = 'hidden';
                setBannerHeightVar(0);
                AdMob.hideBanner().catch(() => {});
              } else {
                bannerStatusRef.current = 'loaded';
                setBannerHeightVar(height);
              }
            } else if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
              setBannerHeightVar(0);
            }
          })
        );

        await registerListener(
          AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
            if (!isMounted) return;
            bannerRetryAttemptRef.current = 0;
            if (bannerVerifyTimerRef.current) {
              clearTimeout(bannerVerifyTimerRef.current);
              bannerVerifyTimerRef.current = null;
            }
            if (bannerRecoverTimerRef.current) {
              clearTimeout(bannerRecoverTimerRef.current);
              bannerRecoverTimerRef.current = null;
            }
            if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
              bannerStatusRef.current = 'hidden';
              setBannerHeightVar(0);
              AdMob.hideBanner().catch(() => {});
            } else {
              bannerStatusRef.current = 'loaded';
              if (lastBannerHeightRef.current > 0) {
                setBannerHeightVar(lastBannerHeightRef.current);
              }
            }
          })
        );

        await registerListener(
          AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => {
            if (!isMounted) return;
            // Native BannerExecutor destroys mAdView on load failure; mark destroyed and schedule recreation
            bannerStatusRef.current = 'destroyed';
            if (bannerVerifyTimerRef.current) {
              clearTimeout(bannerVerifyTimerRef.current);
              bannerVerifyTimerRef.current = null;
            }
            if (isKeyboardOpenRef.current || isStoryOpenRef.current) {
              setBannerHeightVar(0);
              return;
            }
            if (lastBannerHeightRef.current === 0) {
              setBannerHeightVar(0);
            }
            scheduleBannerRecovery();
          })
        );

        await registerListener(
          App.addListener('appStateChange', (state) => {
            isAppActiveRef.current = state.isActive;
            if (state.isActive) {
              ensureBannerVisible();
              syncBannerMarginIfChanged();
            }
          })
        );

        await registerListener(
          SafeArea.addListener('safeAreaChanged', (data) => {
            if (!isMounted) return;
            const nextBottom = Math.max(0, Math.ceil(data?.insets?.bottom || 0));
            document.documentElement.style.setProperty('--sab', `${nextBottom}px`);
            syncBannerMarginIfChanged(nextBottom);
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
            }, FAILED_INTERSTITIAL_RETRY_MS);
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
            if (!isMounted) return;
            isShowingInterstitialRef.current = false;
            isInterstitialReadyRef.current = false;
            lastInterstitialShownAtRef.current = Date.now();
            armCooldownTimer(INTERSTITIAL_COOLDOWN_MS);

            setTimeout(() => {
              if (isMounted) ensureBannerVisible();
            }, 150);

            if (interstitialCountRef.current < MAX_INTERSTITIALS_PER_SESSION) {
              prepareInterstitialSafe();
            }
          })
        );

        await registerListener(
          AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
            if (!isMounted) return;
            isShowingInterstitialRef.current = false;
            isInterstitialReadyRef.current = false;
            cooldownElapsedRef.current = true;
            ensureBannerVisible();
            if (interstitialCountRef.current < MAX_INTERSTITIALS_PER_SESSION) {
              prepareInterstitialSafe();
            }
          })
        );

        sessionStartAtRef.current = Date.now();
        // Wait briefly if initial bottom safe-area inset hasn't settled yet so banner never renders behind virtual nav buttons
        let initialBottomMargin = await resolveBottomMarginDp();
        if (initialBottomMargin === 0 && isMounted) {
          await new Promise((resolve) => setTimeout(resolve, 220));
          initialBottomMargin = await resolveBottomMarginDp();
        }
        appliedBannerMarginRef.current = initialBottomMargin;
        ensureBannerVisible();
        prepareInterstitialSafe();
        armCooldownTimer(INITIAL_INTERSTITIAL_DELAY_MS);

        setTimeout(() => {
          if (isMounted) syncBannerMarginIfChanged();
        }, 1000);

        bannerWatchdogIntervalRef.current = setInterval(() => {
          if (!isMounted) return;
          if (
            isAppActiveRef.current &&
            !isKeyboardOpenRef.current &&
            !isStoryOpenRef.current &&
            (bannerStatusRef.current === 'destroyed' || bannerStatusRef.current === 'idle')
          ) {
            showOrRecreateBanner();
          }
        }, 20000);
      } catch {
        // AdMob unavailable
      }
    };

    initAndShow();

    return () => {
      isMounted = false;
      isAdMobInitializedRef.current = false;
      clearAllTimers();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener(AD_ENSURE_BANNER_EVENT, handleEnsureBannerEvent);
      window.removeEventListener(AD_TRANSITION_EVENT, handleTransitionOpportunityEvent);
      window.removeEventListener('story-fullscreen-change', handleStoryChange);
      window.removeEventListener(APP_RATING_DIALOG_EVENT, handleRatingChange);
      listenerHandles.forEach((h) => h.remove().catch(() => {}));
      if (bannerStatusRef.current === 'loaded' || bannerStatusRef.current === 'loading') {
        AdMob.hideBanner().catch(() => {});
      }
      bannerStatusRef.current = 'idle';
      setBannerHeightVar(0);
    };
  }, []);

  // Ensure banner visibility whenever keyboard state changes
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    ensureBannerVisibleRef.current();
  }, [isKeyboardOpen]);

  // Trigger banner verification + transition interstitial check when switching screens/tabs
  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;

    if (!Capacitor.isNativePlatform()) return;
    const timer = setTimeout(() => {
      ensureBannerVisibleRef.current();
      tryShowInterstitialRef.current();
    }, 80);

    return () => clearTimeout(timer);
  }, [activeTab]);

  // Trigger banner check + transition opportunity when closing the module menu
  useEffect(() => {
    const wasOpen = prevMenuRef.current;
    prevMenuRef.current = showMenu;
    if (!Capacitor.isNativePlatform()) return;

    if (wasOpen && !showMenu) {
      const timer = setTimeout(() => {
        ensureBannerVisibleRef.current();
        tryShowInterstitialRef.current();
      }, 90);
      return () => clearTimeout(timer);
    }

    ensureBannerVisibleRef.current();
  }, [showMenu]);

  return null;
};

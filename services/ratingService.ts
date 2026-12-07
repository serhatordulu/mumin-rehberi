import { Capacitor } from '@capacitor/core';

const RATING_STORAGE_KEY = 'app_rating_state_v1';
const PLAY_STORE_PACKAGE_ID = 'com.mumin.rehberi';
const PLAY_STORE_MARKET_URL = `market://details?id=${PLAY_STORE_PACKAGE_ID}`;
const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_ID}`;

export type AppRatingStatus = 'pending' | 'snoozed' | 'rated' | 'dismissed';

export interface AppRatingState {
  launchCount: number;
  status: AppRatingStatus;
  nextPromptAtLaunch: number;
}

const DEFAULT_STATE: AppRatingState = {
  launchCount: 0,
  status: 'pending',
  nextPromptAtLaunch: 3,
};

let hasRecordedSessionLaunch = false;

export const loadAppRatingState = (): AppRatingState => {
  if (typeof window === 'undefined') return { ...DEFAULT_STATE };
  try {
    const raw = localStorage.getItem(RATING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_STATE };
    }
    const launchCount =
      typeof parsed.launchCount === 'number' && Number.isFinite(parsed.launchCount) && parsed.launchCount >= 0
        ? Math.floor(parsed.launchCount)
        : 0;
    const status: AppRatingStatus =
      parsed.status === 'pending' ||
      parsed.status === 'snoozed' ||
      parsed.status === 'rated' ||
      parsed.status === 'dismissed'
        ? parsed.status
        : 'pending';
    const nextPromptAtLaunch =
      typeof parsed.nextPromptAtLaunch === 'number' &&
      Number.isFinite(parsed.nextPromptAtLaunch) &&
      parsed.nextPromptAtLaunch >= 1
        ? Math.floor(parsed.nextPromptAtLaunch)
        : 3;
    return { launchCount, status, nextPromptAtLaunch };
  } catch {
    return { ...DEFAULT_STATE };
  }
};

const saveAppRatingState = (state: AppRatingState) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(RATING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable
  }
};

export const isEligibleForRatingPrompt = (state: AppRatingState): boolean => {
  if (state.status === 'rated' || state.status === 'dismissed') return false;
  if (state.status === 'pending') {
    return state.launchCount >= 3;
  }
  return state.launchCount >= state.nextPromptAtLaunch;
};

export const recordAppLaunchAndCheckEligibility = (): boolean => {
  const current = loadAppRatingState();
  if (hasRecordedSessionLaunch) {
    return isEligibleForRatingPrompt(current);
  }
  hasRecordedSessionLaunch = true;
  const updated: AppRatingState = {
    ...current,
    launchCount: current.launchCount + 1,
  };
  saveAppRatingState(updated);
  return isEligibleForRatingPrompt(updated);
};

export const markAppRated = () => {
  const current = loadAppRatingState();
  saveAppRatingState({
    ...current,
    status: 'rated',
  });
};

export const snoozeAppRating = (extraLaunches = 3) => {
  const current = loadAppRatingState();
  saveAppRatingState({
    ...current,
    status: 'snoozed',
    nextPromptAtLaunch: current.launchCount + extraLaunches,
  });
};

export const dismissAppRating = () => {
  const current = loadAppRatingState();
  saveAppRatingState({
    ...current,
    status: 'dismissed',
  });
};

export const launchExternalUri = (url: string, newTab = true): boolean => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const link = document.createElement('a');
    link.href = url;
    if (newTab) {
      link.target = '_blank';
    }
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
};

export const openPlayStoreListing = () => {
  if (typeof window === 'undefined') return;
  if (Capacitor.isNativePlatform()) {
    const launched = launchExternalUri(PLAY_STORE_MARKET_URL, false);
    if (launched) {
      setTimeout(() => {
        if (document.visibilityState === 'visible') {
          launchExternalUri(PLAY_STORE_WEB_URL, true);
        }
      }, 900);
      return;
    }
  }
  launchExternalUri(PLAY_STORE_WEB_URL, true);
};

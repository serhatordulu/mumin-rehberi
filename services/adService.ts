export const AD_TRANSITION_EVENT = 'admob-transition-opportunity';
export const AD_ENSURE_BANNER_EVENT = 'admob-ensure-banner';
export const APP_RATING_DIALOG_EVENT = 'app-rating-dialog-change';

export const notifyAdTransitionOpportunity = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AD_TRANSITION_EVENT));
};

export const notifyBannerEnsure = () => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AD_ENSURE_BANNER_EVENT));
};

export const notifyRatingDialogChange = (active: boolean) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(APP_RATING_DIALOG_EVENT, { detail: { active } }));
};

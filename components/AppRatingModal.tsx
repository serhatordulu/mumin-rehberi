import React, { useEffect } from 'react';
import { PortalDialog } from './PortalOverlay';
import { AppIcon, Mosque, Star } from './Icons';
import { useApp } from '../contexts/AppContext';
import { notifyRatingDialogChange } from '../services/adService';

interface AppRatingModalProps {
  isOpen: boolean;
  onRate: () => void;
  onSnooze: () => void;
  onDismiss: () => void;
}

export const AppRatingModal: React.FC<AppRatingModalProps> = ({
  isOpen,
  onRate,
  onSnooze,
  onDismiss,
}) => {
  const { registerBackHandler, vibrationEnabled } = useApp();

  useEffect(() => {
    notifyRatingDialogChange(isOpen);
    return () => notifyRatingDialogChange(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    return registerBackHandler('app-rating-modal', () => {
      onSnooze();
      return true;
    });
  }, [isOpen, registerBackHandler, onSnooze]);

  const handleAction = (fn: () => void) => {
    if (vibrationEnabled && navigator.vibrate) {
      navigator.vibrate(15);
    }
    fn();
  };

  return (
    <PortalDialog
      isOpen={isOpen}
      onClose={onSnooze}
      zIndexClass="z-[320]"
      maxWidthClass="max-w-[350px] sm:max-w-[400px]"
      panelClassName="limestone-surface bg-warm-50 dark:bg-slate-900 rounded-[14px] p-6 border border-slate-200/90 dark:border-slate-800 arch-soft-shadow text-center"
      ariaLabel="Uygulamayı Değerlendir"
    >
      <div className="flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/35 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400 mb-3.5">
          <AppIcon icon={Mosque} size={26} />
        </div>

        <div className="flex items-center justify-center gap-1.5 mb-3" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((idx) => (
            <AppIcon
              key={idx}
              icon={Star}
              size={16}
              fill="currentColor"
              className="text-gold-500 dark:text-gold-400"
            />
          ))}
        </div>

        <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 leading-snug tracking-tight [text-wrap:balance] mb-2.5">
          Hayırlara Vesile Olalım
        </h3>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-2">
          Rabbimiz ibadetlerinizi ve dualarınızı kabul eylesin. Mümin Rehberi’ni
          beğendiyseniz, Play Store’da bırakacağınız güzel bir değerlendirme bu
          hizmetin daha fazla kardeşimize ulaşmasına vesile olacaktır.
        </p>

        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-5">
          Dualarınızda bizi de unutmamanız dileğiyle.
        </p>

        <div className="w-full flex flex-col gap-2">
          <button
            type="button"
            onClick={() => handleAction(onRate)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap active:scale-[0.98] transition-all"
          >
            Play Store&apos;da Puanla
          </button>

          <button
            type="button"
            onClick={() => handleAction(onSnooze)}
            className="w-full min-h-[44px] px-4 py-2 rounded-[10px] bg-warm-100 hover:bg-warm-200/80 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-200 text-sm font-medium whitespace-nowrap active:scale-[0.98] transition-all"
          >
            Sonra Hatırlat
          </button>

          <button
            type="button"
            onClick={() => handleAction(onDismiss)}
            className="w-full min-h-[44px] px-4 py-2 rounded-[10px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 text-sm font-medium whitespace-nowrap active:scale-[0.98] transition-colors"
          >
            Kapat
          </button>
        </div>
      </div>
    </PortalDialog>
  );
};

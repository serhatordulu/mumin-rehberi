import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Smartphone, X } from './Icons';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PortalDialog } from './PortalOverlay';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'card' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (Capacitor.isNativePlatform() || isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleAction = () => {
    if (isInstallable) {
      install().catch(() => {});
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleAction}
          className="min-h-[44px] px-3 py-2 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors active:scale-95"
        >
          <Download size={14} />
          <span>Ana Ekrana Ekle</span>
        </button>
      ) : (
        <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[10px] p-4 border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[8px] flex items-center justify-center shrink-0">
              <Smartphone size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-medium text-sm text-slate-900 dark:text-slate-100">
                Uygulamayı Cihaza Kur (PWA)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                Ana ekranınıza ekleyerek çevrimdışı ve tam ekran kullanın.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="min-h-[44px] px-3.5 py-2 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-[0.98] transition-all"
          >
            <Download size={14} />
            <span>Ana Ekrana Ekle</span>
          </button>
        </div>
      )}

      <PortalDialog
        isOpen={showIOSGuide}
        onClose={() => setShowIOSGuide(false)}
        maxWidthClass="max-w-[340px] sm:max-w-[380px]"
        panelClassName="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10 dark:border-slate-800 relative"
        ariaLabel="iPhone / iPad Kurulum Rehberi"
      >
        <button
          type="button"
          onClick={() => setShowIOSGuide(false)}
          aria-label="Kapat"
          className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-800"
        >
          <X size={20} />
        </button>
        <div className="pt-1 space-y-3">
          <div className="w-11 h-11 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
            <Smartphone size={22} />
          </div>
          <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
            iPhone / iPad Ana Ekrana Ekle
          </h3>
          <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed list-decimal list-inside">
            <li>Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.</li>
            <li>Açılan menüden <strong>Ana Ekrana Ekle</strong> seçeneğini seçin.</li>
            <li>Sağ üstten <strong>Ekle</strong> diyerek çevrimdışı uygulamayı oluşturun.</li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full min-h-[44px] py-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm mt-2"
          >
            Anladım
          </button>
        </div>
      </PortalDialog>
    </>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { PortalSheet } from './PortalOverlay';
import {
  X,
  Share2,
  Copy,
  Check,
  ImageIcon,
  MessageCircle,
  Send,
  Loader2,
  AppIcon,
} from './Icons';
import {
  SharePayload,
  ShareResultStatus,
  ShareActionOutcome,
  registerShareSheetListener,
  clearPendingShareRequest,
  checkInstalledSocialApps,
  executeInstagramStoryShare,
  executeWhatsAppStatusShare,
  executeWhatsAppChatShare,
  executeTelegramShare,
  executeXShare,
  executeImageCardShare,
  executeSystemShare,
  copyPlainText,
} from '../services/shareService';
import { useApp } from '../contexts/AppContext';

const InstagramGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="2" y="2" width="20" height="20" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  </svg>
);

interface ActiveReq {
  payload: SharePayload;
  resolve: (result: ShareResultStatus) => void;
}

export const ShareSheetModal: React.FC = () => {
  const { vibrationEnabled, registerBackHandler } = useApp();
  const [activeReq, setActiveReq] = useState<ActiveReq | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedDone, setCopiedDone] = useState(false);
  const activeReqRef = useRef<ActiveReq | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, []);

  useEffect(() => {
    return registerShareSheetListener((req) => {
      clearCloseTimer();
      activeReqRef.current = req;
      setBusyAction(null);
      setNotice(null);
      setCopiedDone(false);
      setActiveReq(req);
      if (req) {
        checkInstalledSocialApps().catch(() => {});
      }
    });
  }, []);

  const closeSheet = (status: ShareResultStatus = 'cancelled') => {
    clearCloseTimer();
    const current = activeReqRef.current;
    if (!current) return;
    activeReqRef.current = null;
    clearPendingShareRequest();
    setActiveReq(null);
    setBusyAction(null);
    setNotice(null);
    current.resolve(status);
  };

  useEffect(() => {
    if (!activeReq) return;
    return registerBackHandler('global-share-sheet', () => {
      closeSheet('cancelled');
      return true;
    });
  }, [activeReq, registerBackHandler]);

  const handleAction = async (
    actionId: string,
    runner: (payload: SharePayload) => Promise<ShareActionOutcome>
  ) => {
    const reqAtStart = activeReqRef.current;
    if (!reqAtStart || busyAction) return;
    setBusyAction(actionId);
    setNotice(null);
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(15);

    let scheduledAutoClose = false;
    try {
      const outcome = await runner(reqAtStart.payload);
      if (activeReqRef.current !== reqAtStart) return;
      if (outcome.notice) {
        scheduledAutoClose = true;
        setNotice(outcome.notice);
        clearCloseTimer();
        closeTimerRef.current = window.setTimeout(() => {
          if (activeReqRef.current === reqAtStart) {
            closeSheet(outcome.status);
          }
        }, 1600);
        return;
      }
      if (outcome.status !== 'failed') {
        closeSheet(outcome.status);
      } else {
        setNotice('Paylaşım başlatılamadı, metin kopyalayabilirsiniz.');
      }
    } finally {
      if (!scheduledAutoClose && activeReqRef.current === reqAtStart) {
        setBusyAction(null);
      }
    }
  };

  const handleCopy = async () => {
    const reqAtStart = activeReqRef.current;
    if (!reqAtStart || busyAction) return;
    setBusyAction('copy');
    const ok = await copyPlainText(reqAtStart.payload.text);
    if (activeReqRef.current !== reqAtStart) return;
    if (ok) {
      setCopiedDone(true);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
      clearCloseTimer();
      closeTimerRef.current = window.setTimeout(() => {
        if (activeReqRef.current === reqAtStart) {
          closeSheet('copied');
        }
      }, 650);
    } else {
      setBusyAction(null);
      setNotice('Metin kopyalanamadı.');
    }
  };

  const payload = activeReq?.payload;

  return (
    <PortalSheet
      isOpen={Boolean(payload)}
      onClose={() => closeSheet('cancelled')}
      zIndexClass="z-[10050]"
      maxWidthClass="max-w-[480px] sm:max-w-[540px]"
      heightClass="h-auto max-h-[min(86dvh,calc(var(--vvh,100dvh)-20px))]"
      sheetClassName="bg-warm-50 dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 arch-soft-shadow"
      ariaLabel="Paylaşım Seçenekleri"
    >
      {payload && (
        <div className="flex flex-col max-h-full overflow-hidden">
          {/* Header */}
          <div className="px-4 sm:px-5 pt-2.5 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2.5 sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                  Paylaş
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Hikaye, durum veya mesaj olarak hemen gönderin
                </p>
              </div>
              <button
                type="button"
                onClick={() => closeSheet('cancelled')}
                aria-label="Kapat"
                className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-200/80 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
              >
                <AppIcon icon={X} sizeName="md" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4">
            {/* Compact Content Preview */}
            <div className="p-3.5 rounded-[12px] bg-warm-200/75 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                <span className="truncate">{payload.title}</span>
                {payload.subtitle && (
                  <span className="text-slate-500 dark:text-slate-400 font-normal shrink-0 truncate">
                    {payload.subtitle}
                  </span>
                )}
              </div>
              {payload.arabic && (
                <p dir="rtl" className="font-arabic text-base text-slate-800 dark:text-slate-200 truncate">
                  {payload.arabic}
                </p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {payload.text}
              </p>
            </div>

            {notice && (
              <div className="px-3.5 py-2.5 rounded-[10px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                {notice}
              </div>
            )}

            {/* Priority 1: Instagram Story & WhatsApp Status */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                Popüler Hikaye ve Durum Paylaşımları
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleAction('ig-story', executeInstagramStoryShare)}
                  className="min-h-[60px] px-4 py-2.5 rounded-[12px] bg-gradient-to-r from-[#833AB4] via-[#C13584] to-[#E1306C] text-white flex items-center gap-3 text-left active:scale-[0.99] transition-transform disabled:opacity-65"
                >
                  <div className="w-9 h-9 rounded-[9px] bg-white/15 flex items-center justify-center shrink-0">
                    {busyAction === 'ig-story' ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <InstagramGlyph className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight truncate">
                      Instagram Hikaye
                    </span>
                    <span className="block text-[11px] text-white/85 truncate mt-0.5">
                      9:16 görsel kartla hemen paylaş
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleAction('wa-status', executeWhatsAppStatusShare)}
                  className="min-h-[60px] px-4 py-2.5 rounded-[12px] bg-[#169C4E] hover:bg-[#148A45] text-white flex items-center gap-3 text-left active:scale-[0.99] transition-transform disabled:opacity-65"
                >
                  <div className="w-9 h-9 rounded-[9px] bg-white/15 flex items-center justify-center shrink-0">
                    {busyAction === 'wa-status' ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <WhatsAppGlyph className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight truncate">
                      WhatsApp Durumu
                    </span>
                    <span className="block text-[11px] text-white/85 truncate mt-0.5">
                      Durumluk görsel kartla gönder
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Priority 2: WhatsApp Chat & Telegram */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                Hızlı Mesaj ve Sosyal Medya
              </h4>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleAction('wa-chat', executeWhatsAppChatShare)}
                  className="min-h-[48px] px-3.5 py-2 rounded-[10px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform disabled:opacity-60"
                >
                  <div className="w-8 h-8 rounded-[8px] bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    {busyAction === 'wa-chat' ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <AppIcon icon={MessageCircle} size={16} />
                    )}
                  </div>
                  <span className="text-xs font-semibold truncate">WhatsApp Sohbet</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleAction('telegram', executeTelegramShare)}
                  className="min-h-[48px] px-3.5 py-2 rounded-[10px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 flex items-center gap-2.5 text-left active:scale-[0.98] transition-transform disabled:opacity-60"
                >
                  <div className="w-8 h-8 rounded-[8px] bg-sky-600/15 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
                    {busyAction === 'telegram' ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <AppIcon icon={Send} size={16} />
                    )}
                  </div>
                  <span className="text-xs font-semibold truncate">Telegram</span>
                </button>
              </div>
            </div>

            {/* Secondary Actions: Image Card, X, Copy */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleAction('image-card', executeImageCardShare)}
                className="min-h-[46px] px-2.5 py-2 rounded-[10px] bg-warm-200/60 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 text-xs font-medium active:scale-[0.98] transition-transform disabled:opacity-60"
              >
                {busyAction === 'image-card' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <AppIcon icon={ImageIcon} size={15} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
                )}
                <span className="truncate">Görsel Kart</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleAction('x-post', executeXShare)}
                className="min-h-[46px] px-2.5 py-2 rounded-[10px] bg-warm-200/60 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 text-xs font-medium active:scale-[0.98] transition-transform disabled:opacity-60"
              >
                {busyAction === 'x-post' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <span className="font-bold text-sm leading-none shrink-0">𝕏</span>
                )}
                <span className="truncate">X’te Paylaş</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handleCopy}
                className={`min-h-[46px] px-2.5 py-2 rounded-[10px] border flex items-center justify-center gap-1.5 text-xs font-medium active:scale-[0.98] transition-transform ${
                  copiedDone
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-warm-200/60 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                <AppIcon icon={copiedDone ? Check : Copy} size={15} className="shrink-0" />
                <span className="truncate">{copiedDone ? 'Kopyalandı' : 'Kopyala'}</span>
              </button>
            </div>

            {/* System Fallback */}
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => handleAction('system', executeSystemShare)}
              className="w-full min-h-[46px] px-4 rounded-[10px] border border-slate-200/90 dark:border-slate-700 bg-transparent hover:bg-warm-200/60 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              {busyAction === 'system' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <AppIcon icon={Share2} size={15} />
              )}
              <span>Diğer Uygulamalarla Paylaş</span>
            </button>
          </div>
        </div>
      )}
    </PortalSheet>
  );
};

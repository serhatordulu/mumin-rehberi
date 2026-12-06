import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../contexts/AppContext';

interface PortalSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  zIndexClass?: string;
  maxWidthClass?: string;
  heightClass?: string;
  sheetClassName?: string;
  alignDesktopCenter?: boolean;
  ariaLabel?: string;
}

export const PortalSheet: React.FC<PortalSheetProps> = ({
  isOpen,
  onClose,
  children,
  zIndexClass = 'z-[260]',
  maxWidthClass = 'max-w-[480px] sm:max-w-[560px] md:max-w-[640px]',
  heightClass = 'max-h-full',
  sheetClassName = 'limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border-t sm:border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow',
  alignDesktopCenter = false,
  ariaLabel,
}) => {
  const { isKeyboardOpen } = useApp();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="portal-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`fixed inset-x-0 ${zIndexClass} flex ${
            alignDesktopCenter ? 'items-end sm:items-center sm:px-4' : 'items-end'
          } justify-center bg-black/55 overflow-hidden`}
          style={{
            top: 'var(--vv-offset-top, 0px)',
            height: 'var(--vvh, 100dvh)',
            paddingTop: 'max(var(--sat, 0px), 16px)',
            paddingLeft: 'var(--sal, 0px)',
            paddingRight: 'var(--sar, 0px)',
            paddingBottom: isKeyboardOpen
              ? '0px'
              : 'calc(var(--sab, 0px) + var(--admob-banner-height, 0px))',
            willChange: 'opacity',
          }}
          onClick={onClose}
        >
          <motion.div
            key="portal-sheet-panel"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ willChange: 'transform' }}
            className={`w-full ${maxWidthClass} ${heightClass} max-h-full ${
              alignDesktopCenter ? 'rounded-t-[18px] sm:rounded-[16px]' : 'rounded-t-[18px]'
            } flex flex-col overflow-hidden ${sheetClassName}`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

interface PortalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  zIndexClass?: string;
  maxWidthClass?: string;
  panelClassName?: string;
  ariaLabel?: string;
}

export const PortalDialog: React.FC<PortalDialogProps> = ({
  isOpen,
  onClose,
  children,
  zIndexClass = 'z-[280]',
  maxWidthClass = 'max-w-[340px] sm:max-w-[400px]',
  panelClassName = 'limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-5 sm:p-6 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow',
  ariaLabel,
}) => {
  const { isKeyboardOpen } = useApp();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="portal-dialog-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`fixed inset-x-0 ${zIndexClass} flex items-center justify-center px-4 sm:px-6 bg-black/60`}
          style={{
            top: 'var(--vv-offset-top, 0px)',
            height: 'var(--vvh, 100dvh)',
            paddingTop: 'max(var(--sat, 0px), 12px)',
            paddingLeft: 'max(var(--sal, 0px), 16px)',
            paddingRight: 'max(var(--sar, 0px), 16px)',
            paddingBottom: isKeyboardOpen
              ? '12px'
              : 'calc(max(var(--sab, 0px), 12px) + var(--admob-banner-height, 0px))',
            willChange: 'opacity',
          }}
          onClick={onClose}
        >
          <motion.div
            key="portal-dialog-panel"
            initial={{ scale: 0.96, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            style={{ willChange: 'transform, opacity' }}
            className={`w-full ${maxWidthClass} max-h-full overflow-y-auto no-scrollbar ${panelClassName}`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

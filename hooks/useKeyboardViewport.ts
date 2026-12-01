import { useEffect, useState } from 'react';

const EDITABLE_SELECTOR =
  'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]';

const isEditableElement = (el: Element | null): el is HTMLElement => {
  if (!el || !(el instanceof HTMLElement)) return false;
  return el.matches(EDITABLE_SELECTOR) || el.isContentEditable;
};

export const useKeyboardViewport = (): boolean => {
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const root = document.documentElement;
    let baselineHeight = window.visualViewport?.height || window.innerHeight;
    let lastWidth = window.visualViewport?.width || window.innerWidth;
    let sawViewportShrink = false;
    let blurTimer: ReturnType<typeof setTimeout> | null = null;
    let scrollTimer1: ReturnType<typeof setTimeout> | null = null;
    let scrollTimer2: ReturnType<typeof setTimeout> | null = null;

    let pointerStart: { x: number; y: number; target: EventTarget | null } | null = null;

    const clearScrollTimers = () => {
      if (scrollTimer1) clearTimeout(scrollTimer1);
      if (scrollTimer2) clearTimeout(scrollTimer2);
      scrollTimer1 = null;
      scrollTimer2 = null;
    };

    const scrollActiveIntoView = () => {
      const active = document.activeElement;
      if (!isEditableElement(active)) return;

      clearScrollTimers();
      scrollTimer1 = setTimeout(() => {
        if (document.activeElement === active) {
          active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
      }, 110);

      scrollTimer2 = setTimeout(() => {
        if (document.activeElement === active) {
          active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
      }, 320);
    };

    const syncViewportMetrics = () => {
      const vv = window.visualViewport;
      const currentHeight = vv ? vv.height : window.innerHeight;
      const currentWidth = vv ? vv.width : window.innerWidth;
      const offsetTop = vv ? vv.offsetTop : 0;

      if (Math.abs(currentWidth - lastWidth) > 40) {
        lastWidth = currentWidth;
        baselineHeight = currentHeight;
        sawViewportShrink = false;
      } else if (!isEditableElement(document.activeElement) && currentHeight > baselineHeight) {
        baselineHeight = currentHeight;
      }

      root.style.setProperty('--vvh', `${Math.round(currentHeight)}px`);
      root.style.setProperty('--vv-offset-top', `${Math.round(offsetTop)}px`);

      const heightDiff = baselineHeight - currentHeight;
      const activeIsEditable = isEditableElement(document.activeElement);
      const viewportShrunk = heightDiff > 120 && (activeIsEditable || sawViewportShrink);

      if (viewportShrunk) {
        sawViewportShrink = true;
      } else if (sawViewportShrink && heightDiff <= 60) {
        sawViewportShrink = false;
        // Android hardware back button dismissed keyboard without blurring active input
        if (activeIsEditable && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }

      const nextOpen = isEditableElement(document.activeElement) || viewportShrunk;

      setIsKeyboardOpen(nextOpen);
      root.classList.toggle('keyboard-open', nextOpen);

      if (nextOpen && isEditableElement(document.activeElement)) {
        scrollActiveIntoView();
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (!isEditableElement(target)) return;

      if (blurTimer) {
        clearTimeout(blurTimer);
        blurTimer = null;
      }

      setIsKeyboardOpen(true);
      root.classList.add('keyboard-open');
      syncViewportMetrics();
      scrollActiveIntoView();
    };

    const handleFocusOut = () => {
      if (blurTimer) clearTimeout(blurTimer);
      // Debounce slightly so switching directly between two inputs does not flicker bottom nav
      blurTimer = setTimeout(() => {
        const vv = window.visualViewport;
        const currentHeight = vv ? vv.height : window.innerHeight;
        const activeIsEditable = isEditableElement(document.activeElement);
        const viewportShrunk = baselineHeight - currentHeight > 120 && (activeIsEditable || sawViewportShrink);
        if (!activeIsEditable && !viewportShrunk) {
          sawViewportShrink = false;
        }
        const nextOpen = activeIsEditable || viewportShrunk;
        setIsKeyboardOpen(nextOpen);
        root.classList.toggle('keyboard-open', nextOpen);
      }, 90);
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerStart = { x: e.clientX, y: e.clientY, target: e.target };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerStart) return;
      const dx = Math.abs(e.clientX - pointerStart.x);
      const dy = Math.abs(e.clientY - pointerStart.y);
      const targetEl = (pointerStart.target instanceof Element ? pointerStart.target : null);
      pointerStart = null;

      // Ignore drag/scroll gestures
      if (dx > 12 || dy > 12 || !targetEl) return;

      const active = document.activeElement;
      if (!isEditableElement(active)) return;

      // Keep keyboard open if user tapped an editable control or marked keep-keyboard control (e.g. Clear X / Send)
      if (
        targetEl.closest(EDITABLE_SELECTOR) ||
        targetEl.closest('[data-keep-keyboard="true"]')
      ) {
        return;
      }

      // If user tapped a button or link, defer blur one tick so click fires on stable coordinates first
      if (targetEl.closest('button, a, [role="button"], label')) {
        setTimeout(() => {
          if (isEditableElement(document.activeElement)) {
            document.activeElement.blur();
          }
        }, 0);
      } else {
        active.blur();
      }
    };

    syncViewportMetrics();

    window.visualViewport?.addEventListener('resize', syncViewportMetrics);
    window.visualViewport?.addEventListener('scroll', syncViewportMetrics);
    window.addEventListener('resize', syncViewportMetrics);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('pointerup', handlePointerUp, true);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      clearScrollTimers();
      window.visualViewport?.removeEventListener('resize', syncViewportMetrics);
      window.visualViewport?.removeEventListener('scroll', syncViewportMetrics);
      window.removeEventListener('resize', syncViewportMetrics);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('focusout', handleFocusOut, true);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointerup', handlePointerUp, true);
      root.classList.remove('keyboard-open');
    };
  }, []);

  return isKeyboardOpen;
};

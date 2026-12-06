import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Share2, AppIcon, X, ChevronRight, Check, Copy } from './Icons';
import { Share } from '@capacitor/share';
import { useApp } from '../contexts/AppContext';
import { AppTab } from '../types';
import suleymaniyeBgImg from '../src/assets/images/istanbul_suleymaniye_mosque_1795959340591.jpg';
import sultanahmetBgImg from '../src/assets/images/istanbul_sultanahmet_mosque_1795959339815.jpg';
import edirneSelimiyeBgImg from '../src/assets/images/edirne_selimiye_mosque_1796118470155.jpg';

const STORY_MOSQUE_BACKDROPS = [
  { src: suleymaniyeBgImg, alt: 'Süleymaniye Camii' },
  { src: sultanahmetBgImg, alt: 'Sultanahmet Camii' },
  { src: edirneSelimiyeBgImg, alt: 'Edirne Selimiye Camii' },
];

const DAILY_INFO = [
  { type: "Günün Ayeti", text: "Şüphesiz güçlükle beraber bir kolaylık vardır.", source: "İnşirah Suresi, 5. Ayet" },
  { type: "Günün Hadisi", text: "İki günü eşit olan ziyandadır.", source: "Hz. Muhammed (s.a.v.)" },
  { type: "Günün Duası", text: "Allah'ım! Fayda vermeyen ilimden, ürpermeyen kalpten, doymayan nefisten ve kabul olunmayan duadan sana sığınırım.", source: "Müslim, Zikir, 73" },
  { type: "İlmihal Notu", text: "Zekât, İslam'ın beş şartından biridir. Kelime anlamı olarak temizlenme ve çoğalma demektir; malı arındırır ve bereketlendirir.", source: "İslam İlmihali" },
  { type: "Esma-ül Hüsna", text: "Er-Rahmân: Dünyada bütün mahlûkata merhamet eden, şefkat gösteren, ihsan eden.", source: "Esmâü'l-Hüsnâ" },
  { type: "Günün Ayeti", text: "Allah sabredenlerle beraberdir.", source: "Bakara Suresi, 153. Ayet" },
  { type: "Günün Hadisi", text: "Merhamet etmeyene merhamet olunmaz.", source: "Buhârî, Edeb, 18; Müslim, Fedâil, 66" },
  { type: "Sünnet-i Seniyye", text: "Suyu üç yudumda, oturarak ve besmele çekerek içmek Peygamberimizin (s.a.v.) güzel sünnetlerindendir.", source: "Âdâb-ı Muaşeret" },
  { type: "Günün Duası", text: "Rabbimiz! Bize dünyada da iyilik ver, ahirette de iyilik ver ve bizi ateş azabından koru.", source: "Bakara Suresi, 201. Ayet" },
  { type: "İlmihal Notu", text: "Sadaka-i Cariye: İnsanın vefatından sonra da sevabı devam eden hayırdır; faydalı ilim bırakmak ve hayır eserleri inşa etmek gibi.", source: "İslam İlmihali" },
  { type: "Günün Ayeti", text: "Rabbinin nimetini durmadan anlat.", source: "Duhâ Suresi, 11. Ayet" },
  { type: "Günün Hadisi", text: "Güzel söz sadakadır.", source: "Buhârî, Edeb, 34; Müslim, Zekât, 56" },
  { type: "Esma-ül Hüsna", text: "El-Kuddûs: Her türlü eksiklikten uzak, bütün kemal sıfatlarla muttasıf olan.", source: "Esmâü'l-Hüsnâ" },
  { type: "Günün Hadisi", text: "Namaz, müminin miracıdır.", source: "Hz. Muhammed (s.a.v.)" },
  { type: "İlmihal Notu", text: "Teyemmüm: Su bulunmadığı veya suyu kullanmanın sakıncalı olduğu durumlarda temiz toprak ile alınan abdesttir.", source: "İslam İlmihali" },
  { type: "Günün Ayeti", text: "Beni anın ki, ben de sizi anayım. Bana şükredin, nankörlük etmeyin.", source: "Bakara Suresi, 152. Ayet" },
  { type: "Günün Hadisi", text: "Veren el, alan elden üstündür.", source: "Buhârî, Zekât, 18; Müslim, Zekât, 94" },
  { type: "Günün Duası", text: "Ey kalpleri halden hale çeviren Allah'ım! Kalbimi dinin üzere sabit kıl.", source: "Tirmizî, Kader, 7" },
  { type: "Sünnet-i Seniyye", text: "Eve girerken ve evden çıkarken selam vermek, hanenin huzur ve bereketini artırır.", source: "Âdâb-ı Muaşeret" },
  { type: "Günün Hadisi", text: "Kolaylaştırınız, zorlaştırmayınız; müjdeleyiniz, nefret ettirmeyiniz.", source: "Buhârî, İlim, 11; Müslim, Cihâd, 6" }
];

const STORY_DURATION_MS = 3500;

interface DailyWidgetProps {
  officialHijriDate?: string | null;
  currentDateKey?: string;
}

export const DailyWidget: React.FC<DailyWidgetProps> = ({ officialHijriDate, currentDateKey }) => {
  const { vibrationEnabled, registerBackHandler, setActiveTab, setShowMenu } = useApp();
  const [hijriDate, setHijriDate] = useState("");
  const [storyItems, setStoryItems] = useState<typeof DAILY_INFO>([]);
  const [showStory, setShowStory] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isChromeHidden, setIsChromeHidden] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [copied, setCopied] = useState(false);

  const progressRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongHoldRef = useRef(false);
  const isDraggingDownRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const storyContainerRef = useRef<HTMLDivElement>(null);
  const ghostClickCleanupRef = useRef<(() => void) | null>(null);

  const installGhostClickShield = useCallback((durationMs = 320) => {
    ghostClickCleanupRef.current?.();

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.removeEventListener('click', blockGhostClick, true);
      window.clearTimeout(timerId);
      if (ghostClickCleanupRef.current === cleanup) {
        ghostClickCleanupRef.current = null;
      }
    };

    const blockGhostClick = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      cleanup();
    };

    window.addEventListener('click', blockGhostClick, true);
    const timerId = window.setTimeout(cleanup, durationMs);
    ghostClickCleanupRef.current = cleanup;
  }, []);

  useEffect(() => {
    return () => {
      ghostClickCleanupRef.current?.();
    };
  }, []);

  const closeStory = useCallback((options?: { swallowNextClick?: boolean; shieldDurationMs?: number }) => {
    const hadActivePointer = pointerStartRef.current !== null;
    if (options?.swallowNextClick || hadActivePointer) {
      installGhostClickShield(options?.shieldDurationMs ?? 320);
    }
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    pointerStartRef.current = null;
    isLongHoldRef.current = false;
    isDraggingDownRef.current = false;
    setShowStory(false);
    setActiveStoryIndex(0);
    setIsPaused(false);
    setIsChromeHidden(false);
    setDragY(0);
    setProgress(0);
    progressRef.current = 0;
    setShowMenu(false);
    setActiveTab(AppTab.HOME);
    window.dispatchEvent(new CustomEvent('scroll-home-top'));
  }, [installGhostClickShield, setActiveTab, setShowMenu]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('story-fullscreen-change', { detail: { active: showStory } }));
    return () => {
      window.dispatchEvent(new CustomEvent('story-fullscreen-change', { detail: { active: false } }));
    };
  }, [showStory]);

  useEffect(() => {
    return registerBackHandler('daily-widget-story', () => {
      if (showStory) {
        closeStory();
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showStory, closeStory]);

  const handleOpenStory = () => {
    setActiveStoryIndex(0);
    progressRef.current = 0;
    setProgress(0);
    setIsPaused(false);
    setIsChromeHidden(false);
    setDragY(0);
    setShowStory(true);
  };

  useEffect(() => {
    const updateHijriDate = () => {
      if (officialHijriDate) {
        setHijriDate(officialHijriDate.trim());
        return;
      }

      try {
        const date = new Date();
        const formatter = new Intl.DateTimeFormat('tr-TR-u-ca-islamic-umalqura', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        });
        let formattedDate = formatter.format(date);

        const miladiAylar = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
        const isInvalid = miladiAylar.some(ay => formattedDate.includes(ay));

        if (isInvalid) {
          const numericFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
            day: 'numeric', month: 'numeric', year: 'numeric'
          });
          const parts = numericFormatter.formatToParts(date);
          const d = parts.find(p => p.type === 'day')?.value;
          const m = parts.find(p => p.type === 'month')?.value;
          const y = parts.find(p => p.type === 'year')?.value;

          const hicriAylar = [
            "Muharrem", "Safer", "Rebiülevvel", "Rebiülahir",
            "Cemaziyelevvel", "Cemaziyelahir", "Recep", "Şaban",
            "Ramazan", "Şevval", "Zilkade", "Zilhicce"
          ];
          if (d && m && y) {
            formattedDate = `${d} ${hicriAylar[parseInt(m, 10) - 1]} ${y}`;
          }
        }
        setHijriDate(formattedDate.replace(/AH|Hicri|MÖ|MS/gi, '').trim());
      } catch {
        setHijriDate("");
      }
    };
    updateHijriDate();

    const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
    setStoryItems([
      DAILY_INFO[dayOfYear % DAILY_INFO.length],
      DAILY_INFO[(dayOfYear + 5) % DAILY_INFO.length],
      DAILY_INFO[(dayOfYear + 11) % DAILY_INFO.length]
    ]);
  }, [officialHijriDate, currentDateKey]);

  const goNextStory = useCallback((fromPointerTap = false) => {
    progressRef.current = 0;
    setProgress(0);
    if (activeStoryIndex < storyItems.length - 1) {
      setActiveStoryIndex(prev => prev + 1);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
    } else {
      closeStory({ swallowNextClick: fromPointerTap, shieldDurationMs: 320 });
    }
  }, [activeStoryIndex, storyItems.length, vibrationEnabled, closeStory]);

  const goPrevStory = useCallback(() => {
    progressRef.current = 0;
    setProgress(0);
    if (activeStoryIndex > 0) {
      setActiveStoryIndex(prev => prev - 1);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
    }
  }, [activeStoryIndex, vibrationEnabled]);

  useEffect(() => {
    if (!showStory || isPaused || storyItems.length === 0) {
      lastTickRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (now: number) => {
      if (lastTickRef.current !== null) {
        const delta = now - lastTickRef.current;
        const nextProgress = Math.min(100, progressRef.current + (delta / STORY_DURATION_MS) * 100);
        progressRef.current = nextProgress;
        setProgress(nextProgress);

        if (nextProgress >= 100) {
          goNextStory();
          return;
        }
      }
      lastTickRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    lastTickRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTickRef.current = null;
    };
  }, [showStory, isPaused, activeStoryIndex, storyItems.length, goNextStory]);

  useEffect(() => {
    if (!showStory) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeStory();
      else if (e.key === 'ArrowRight') goNextStory();
      else if (e.key === 'ArrowLeft') goPrevStory();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showStory, closeStory, goNextStory, goPrevStory]);

  const getShareText = () => {
    const info = storyItems[activeStoryIndex];
    if (!info) return '';
    return `${info.type}\n"${info.text}"\n— ${info.source}\n\nMümin Rehberi`;
  };

  const handleCopy = async (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    const text = getShareText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleShare = async (e?: React.MouseEvent | React.PointerEvent) => {
    if (e) e.stopPropagation();
    const info = storyItems[activeStoryIndex];
    if (!info) return;
    const text = getShareText();

    setIsPaused(true);
    try {
      await Share.share({ title: info.type, text, dialogTitle: 'Paylaş' });
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(30);
      } catch {
        // Clipboard unavailable
      }
    } finally {
      setIsPaused(false);
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
    isLongHoldRef.current = false;
    isDraggingDownRef.current = false;

    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    holdTimeoutRef.current = setTimeout(() => {
      if (!isDraggingDownRef.current) {
        isLongHoldRef.current = true;
        setIsPaused(true);
        setIsChromeHidden(true);
      }
    }, 180);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current) return;
    const deltaX = e.clientX - pointerStartRef.current.x;
    const deltaY = e.clientY - pointerStartRef.current.y;

    if (deltaY > 28 && Math.abs(deltaY) > Math.abs(deltaX) * 1.25) {
      isDraggingDownRef.current = true;
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      setIsPaused(true);
      setIsChromeHidden(false);
      setDragY(Math.min(deltaY, 220));
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);

    const start = pointerStartRef.current;
    pointerStartRef.current = null;

    if (isDraggingDownRef.current) {
      const deltaY = start ? e.clientY - start.y : 0;
      isDraggingDownRef.current = false;
      if (deltaY > 85) {
        closeStory({ swallowNextClick: true, shieldDurationMs: 140 });
        return;
      }
      setDragY(0);
      setIsPaused(false);
      return;
    }

    if (isLongHoldRef.current) {
      isLongHoldRef.current = false;
      setIsPaused(false);
      setIsChromeHidden(false);
      return;
    }

    if (!start) return;
    const movedDist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (movedDist > 18) return;

    const rect = storyContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = (e.clientX - rect.left) / rect.width;

    if (relX < 0.3) {
      goPrevStory();
    } else {
      goNextStory(true);
    }
  };

  const handleCanvasPointerCancel = () => {
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    pointerStartRef.current = null;
    isLongHoldRef.current = false;
    isDraggingDownRef.current = false;
    setDragY(0);
    setIsPaused(false);
    setIsChromeHidden(false);
  };

  const todayGregorian = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
  const leadQuote = storyItems[0];
  const currentStory = storyItems[activeStoryIndex];
  const currentBackdrop = STORY_MOSQUE_BACKDROPS[activeStoryIndex % STORY_MOSQUE_BACKDROPS.length];

  return (
    <>
      <button
        type="button"
        onClick={handleOpenStory}
        disabled={showStory}
        className="w-full text-left limestone-surface bg-warm-50/90 dark:bg-slate-900/90 backdrop-blur-[12px] border border-limestone-200/10 rounded-[10px] p-3.5 flex items-center gap-3.5 arch-soft-shadow active:scale-[0.99] transition-all hover:border-emerald-500/45"
      >
        <div className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-emerald-500 via-teal-400 to-amber-400 shrink-0">
          <div className="w-full h-full rounded-full overflow-hidden border-2 border-white dark:border-slate-900 bg-warm-100 dark:bg-slate-800">
            <img
              src={STORY_MOSQUE_BACKDROPS[0].src}
              alt="Günün Hikmeti"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1 truncate">
            <span className="font-medium text-emerald-700 dark:text-emerald-400">Günün Hikmeti</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{hijriDate || todayGregorian}</span>
          </div>

          <p className="font-display text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
            {leadQuote ? `“${leadQuote.text}”` : 'Günün ayet, hadis ve duasını okuyun'}
          </p>
        </div>

        <div className="w-9 h-9 rounded-[6px] bg-warm-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
          <AppIcon icon={ChevronRight} sizeName="sm" />
        </div>
      </button>

      {/* Instagram-style Fullscreen Story Viewer (Portaled to document.body to bypass parent transforms/overflow) */}
      {showStory && currentStory && typeof document !== 'undefined' && createPortal(
        <div
          ref={storyContainerRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerCancel}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed inset-x-0 z-[9999] bg-[#0D1311] text-white flex flex-col justify-between select-none w-full overflow-hidden"
          style={{
            top: 'var(--vv-offset-top, 0px)',
            height: 'var(--vvh, 100dvh)',
            touchAction: 'none',
            paddingTop: 'calc(max(var(--sat, 0px), 12px))',
            paddingBottom: 'calc(max(var(--sab, 0px), 16px) + var(--admob-banner-height, 0px))',
            transform: dragY > 0 ? `translateY(${dragY}px) scale(${Math.max(0.92, 1 - dragY / 1600)})` : undefined,
            transition: dragY > 0 ? 'none' : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            borderRadius: dragY > 0 ? '20px' : undefined,
          }}
        >
          {/* Edge-to-Edge Serene Mosque Backdrop */}
          <img
            key={currentBackdrop.alt}
            src={currentBackdrop.src}
            alt={currentBackdrop.alt}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.03] opacity-65 pointer-events-none"
          />
          {/* Measured Multi-Stop Scrim for Legible Typography */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#090E0C]/80 via-[#090E0C]/45 to-[#090E0C]/90 pointer-events-none" />

          {/* Top Instagram Progress Segments + Story Header */}
          <div
            className={`relative z-30 w-full max-w-[480px] mx-auto px-3 pt-1 transition-opacity duration-200 ${
              isChromeHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {/* Segmented Progress Bars */}
            <div
              className="flex items-center gap-1.5 pb-2.5"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
            >
              {storyItems.map((_, idx) => {
                const widthPercent =
                  idx < activeStoryIndex ? 100 : idx === activeStoryIndex ? progress : 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Hikaye ${idx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      progressRef.current = 0;
                      setProgress(0);
                      setActiveStoryIndex(idx);
                    }}
                    className="flex-1 py-2 -my-1.5 flex items-center cursor-pointer"
                  >
                    <span className="block w-full h-[2.5px] bg-white/30 rounded-full overflow-hidden">
                      <span
                        className="block h-full bg-white rounded-full"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Story Header: Avatar + Title/Timestamp + Close */}
            <div className="flex items-center justify-between gap-2 py-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full p-[1.5px] bg-gradient-to-tr from-emerald-500 via-teal-400 to-amber-400 shrink-0">
                  <div className="w-full h-full rounded-full overflow-hidden bg-slate-900">
                    <img
                      src={currentBackdrop.src}
                      alt={currentBackdrop.alt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-white truncate drop-shadow-sm">
                      Günün Hikmeti
                    </span>
                    <span className="text-[12px] text-white/75 shrink-0">
                      {activeStoryIndex + 1}/{storyItems.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/75 truncate drop-shadow-sm">
                    {currentStory.type} · {hijriDate || todayGregorian}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  closeStory();
                }}
                aria-label="Hikayeyi Kapat"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-white/95 hover:text-white active:scale-90 transition-transform shrink-0"
              >
                <AppIcon icon={X} size={24} />
              </button>
            </div>
          </div>

          {/* Center Fullscreen Story Quote on Frosted Reading Surface */}
          <div className="relative z-20 flex-1 w-full max-w-[480px] mx-auto flex flex-col justify-center px-5 py-6 pointer-events-none">
            <div className="rounded-[16px] bg-[#0B110F]/62 backdrop-blur-[10px] border border-white/15 px-6 py-7 shadow-[0_16px_44px_rgba(0,0,0,0.42)] space-y-5">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E6C98C]">
                {currentStory.type}
              </span>

              <p className="font-display text-[23px] sm:text-[27px] font-medium text-[#FAF8F4] leading-[1.45] tracking-[-0.01em]">
                “{currentStory.text}”
              </p>

              <div className="flex items-center gap-2.5 pt-1">
                <span className="w-6 h-[1.5px] bg-[#CEB57E]/80 rounded-full" />
                <p className="text-sm font-medium text-[#E7E2D8]">
                  {currentStory.source}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Story Action Bar */}
          <div
            className={`relative z-30 w-full max-w-[480px] mx-auto px-4 pt-2 flex items-center gap-2.5 transition-opacity duration-200 ${
              isChromeHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleShare}
              className="flex-1 min-h-[46px] px-5 rounded-full border border-white/25 bg-black/35 backdrop-blur-md text-white text-sm font-medium flex items-center justify-between active:scale-[0.98] transition-all"
            >
              <span>{copied ? 'Panoya Kopyalandı' : 'Hikayeyi Paylaş'}</span>
              <AppIcon icon={copied ? Check : Share2} sizeName="sm" />
            </button>

            <button
              type="button"
              onClick={handleCopy}
              aria-label="Metni Kopyala"
              className="min-w-[46px] min-h-[46px] rounded-full border border-white/25 bg-black/35 backdrop-blur-md text-white flex items-center justify-center active:scale-90 transition-all shrink-0"
            >
              <AppIcon icon={copied ? Check : Copy} sizeName="sm" />
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

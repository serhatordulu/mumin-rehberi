import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Share2, AppIcon, X, ChevronRight, Check, Copy, Bookmark, ArrowRight } from './Icons';
import { useApp } from '../contexts/AppContext';
import { AppTab } from '../types';
import { PortalSheet } from './PortalOverlay';
import { copyTextToClipboard } from '../utils/appHelpers';
import { openShareSheet } from '../services/shareService';
import suleymaniyeBgImg from '../src/assets/images/istanbul_suleymaniye_mosque_1795959340591.jpg';
import sultanahmetBgImg from '../src/assets/images/istanbul_sultanahmet_mosque_1795959339815.jpg';
import edirneSelimiyeBgImg from '../src/assets/images/edirne_selimiye_mosque_1796118470155.jpg';

const STORY_MOSQUE_BACKDROPS = [
  { src: suleymaniyeBgImg, alt: 'Süleymaniye Camii' },
  { src: sultanahmetBgImg, alt: 'Sultanahmet Camii' },
  { src: edirneSelimiyeBgImg, alt: 'Edirne Selimiye Camii' },
];

interface WisdomEntry {
  type: string;
  text: string;
  source: string;
  targetTab?: AppTab;
}

const DAILY_INFO: WisdomEntry[] = [
  { type: "Günün Ayeti", text: "Şüphesiz güçlükle beraber bir kolaylık vardır.", source: "İnşirah Suresi, 5. Ayet", targetTab: AppTab.QURAN },
  { type: "Günün Hadisi", text: "İki günü eşit olan ziyandadır.", source: "Hz. Muhammed (s.a.v.)", targetTab: AppTab.HADITH },
  { type: "Günün Duası", text: "Allah'ım! Fayda vermeyen ilimden, ürpermeyen kalpten, doymayan nefisten ve kabul olunmayan duadan sana sığınırım.", source: "Müslim, Zikir, 73", targetTab: AppTab.DUA },
  { type: "İlmihal Notu", text: "Zekât, İslam'ın beş şartından biridir. Kelime anlamı olarak temizlenme ve çoğalma demektir; malı arındırır ve bereketlendirir.", source: "İslam İlmihali", targetTab: AppTab.ZAKAT },
  { type: "Esma-ül Hüsna", text: "Er-Rahmân: Dünyada bütün mahlûkata merhamet eden, şefkat gösteren, ihsan eden.", source: "Esmâü'l-Hüsnâ", targetTab: AppTab.ESMA_HUSNA },
  { type: "Günün Ayeti", text: "Allah sabredenlerle beraberdir.", source: "Bakara Suresi, 153. Ayet", targetTab: AppTab.QURAN },
  { type: "Günün Hadisi", text: "Merhamet etmeyene merhamet olunmaz.", source: "Buhârî, Edeb, 18; Müslim, Fedâil, 66", targetTab: AppTab.HADITH },
  { type: "Sünnet-i Seniyye", text: "Suyu üç yudumda, oturarak ve besmele çekerek içmek Peygamberimizin (s.a.v.) güzel sünnetlerindendir.", source: "Âdâb-ı Muaşeret", targetTab: AppTab.LIBRARY },
  { type: "Günün Duası", text: "Rabbimiz! Bize dünyada da iyilik ver, ahirette de iyilik ver ve bizi ateş azabından koru.", source: "Bakara Suresi, 201. Ayet", targetTab: AppTab.DUA },
  { type: "İlmihal Notu", text: "Sadaka-i Cariye: İnsanın vefatından sonra da sevabı devam eden hayırdır; faydalı ilim bırakmak ve hayır eserleri inşa etmek gibi.", source: "İslam İlmihali", targetTab: AppTab.LIBRARY },
  { type: "Günün Ayeti", text: "Rabbinin nimetini durmadan anlat.", source: "Duhâ Suresi, 11. Ayet", targetTab: AppTab.QURAN },
  { type: "Günün Hadisi", text: "Güzel söz sadakadır.", source: "Buhârî, Edeb, 34; Müslim, Zekât, 56", targetTab: AppTab.HADITH },
  { type: "Esma-ül Hüsna", text: "El-Kuddûs: Her türlü eksiklikten uzak, bütün kemal sıfatlarla muttasıf olan.", source: "Esmâü'l-Hüsnâ", targetTab: AppTab.ESMA_HUSNA },
  { type: "Günün Hadisi", text: "Namaz, müminin miracıdır.", source: "Hz. Muhammed (s.a.v.)", targetTab: AppTab.HADITH },
  { type: "İlmihal Notu", text: "Teyemmüm: Su bulunmadığı veya suyu kullanmanın sakıncalı olduğu durumlarda temiz toprak ile alınan abdesttir.", source: "İslam İlmihali", targetTab: AppTab.LIBRARY },
  { type: "Günün Ayeti", text: "Beni anın ki, ben de sizi anayım. Bana şükredin, nankörlük etmeyin.", source: "Bakara Suresi, 152. Ayet", targetTab: AppTab.ZIKIR },
  { type: "Günün Hadisi", text: "Veren el, alan elden üstündür.", source: "Buhârî, Zekât, 18; Müslim, Zekât, 94", targetTab: AppTab.HADITH },
  { type: "Günün Duası", text: "Ey kalpleri halden hale çeviren Allah'ım! Kalbimi dinin üzere sabit kıl.", source: "Tirmizî, Kader, 7", targetTab: AppTab.DUA },
  { type: "Sünnet-i Seniyye", text: "Eve girerken ve evden çıkarken selam vermek, hanenin huzur ve bereketini artırır.", source: "Âdâb-ı Muaşeret", targetTab: AppTab.LIBRARY },
  { type: "Günün Hadisi", text: "Kolaylaştırınız, zorlaştırmayınız; müjdeleyiniz, nefret ettirmeyiniz.", source: "Buhârî, İlim, 11; Müslim, Cihâd, 6", targetTab: AppTab.HADITH },
  { type: "Günün Ayeti", text: "Kalpler ancak Allah'ı anmakla huzur bulur.", source: "Ra'd Suresi, 28. Ayet", targetTab: AppTab.ZIKIR },
  { type: "Günün Hadisi", text: "Temizlik imanın yarısıdır.", source: "Müslim, Tahâret, 1", targetTab: AppTab.HADITH },
  { type: "Esma-ül Hüsna", text: "El-Vedûd: Kullarını çok seven ve sevilmeye en layık olan.", source: "Esmâü'l-Hüsnâ", targetTab: AppTab.ESMA_HUSNA },
  { type: "Günün Duası", text: "Rabbim! İlmimi artır, beni salih kullarının arasına kat.", source: "Tâhâ, 114 / Şuarâ, 83", targetTab: AppTab.DUA },
  { type: "Günün Ayeti", text: "Her kim Allah'a tevekkül ederse, O kendisine yeter.", source: "Talâk Suresi, 3. Ayet", targetTab: AppTab.QURAN },
  { type: "Günün Hadisi", text: "Sizin en hayırlınız Kur'an'ı öğrenen ve öğretendir.", source: "Buhârî, Fezâilü'l-Kur'ân, 21", targetTab: AppTab.QURAN },
  { type: "Esma-ül Hüsna", text: "El-Fettâh: Her türlü müşkülleri açan, hayır kapılarını aralayan.", source: "Esmâü'l-Hüsnâ", targetTab: AppTab.ESMA_HUSNA },
  { type: "Günün Hadisi", text: "Kim bir müminin dünya sıkıntılarından birini giderirse, Allah da onun kıyamet sıkıntılarından birini giderir.", source: "Müslim, Zikir, 38", targetTab: AppTab.HADITH },
];

const WISDOM_FAVORITES_KEY = 'wisdom_favorites_v1';
const STORY_DURATION_MS = 3800;

interface DailyWidgetProps {
  currentDateKey?: string;
}

export const DailyWidget: React.FC<DailyWidgetProps> = ({ currentDateKey }) => {
  const { vibrationEnabled, registerBackHandler, setActiveTab, setShowMenu } = useApp();
  const [storyItems, setStoryItems] = useState<WisdomEntry[]>([]);
  const [showStory, setShowStory] = useState(false);
  const [showFavoritesSheet, setShowFavoritesSheet] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isChromeHidden, setIsChromeHidden] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isStoryWatched, setIsStoryWatched] = useState(false);

  const [favoriteWisdoms, setFavoriteWisdoms] = useState<WisdomEntry[]>(() => {
    try {
      const raw = localStorage.getItem(WISDOM_FAVORITES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const storyDayKey = currentDateKey || new Date().toLocaleDateString('en-CA');

  const progressRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongHoldRef = useRef(false);
  const isDraggingDownRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const storyContainerRef = useRef<HTMLDivElement>(null);
  const ghostClickCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WISDOM_FAVORITES_KEY, JSON.stringify(favoriteWisdoms));
    } catch {}
  }, [favoriteWisdoms]);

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

  const closeStory = useCallback((options?: { swallowNextClick?: boolean; shieldDurationMs?: number; targetTab?: AppTab }) => {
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
    if (options?.targetTab) {
      setActiveTab(options.targetTab);
    } else {
      setActiveTab(AppTab.HOME);
      window.dispatchEvent(new CustomEvent('scroll-home-top'));
    }
  }, [installGhostClickShield, setActiveTab, setShowMenu]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('story-fullscreen-change', { detail: { active: showStory } }));
    return () => {
      window.dispatchEvent(new CustomEvent('story-fullscreen-change', { detail: { active: false } }));
    };
  }, [showStory]);

  useEffect(() => {
    return registerBackHandler('daily-widget-story', () => {
      if (showFavoritesSheet) {
        setShowFavoritesSheet(false);
        return true;
      }
      if (showStory) {
        closeStory();
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showStory, showFavoritesSheet, closeStory]);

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
    const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
    setStoryItems([
      DAILY_INFO[dayOfYear % DAILY_INFO.length],
      DAILY_INFO[(dayOfYear + 7) % DAILY_INFO.length],
      DAILY_INFO[(dayOfYear + 15) % DAILY_INFO.length]
    ]);
    try {
      setIsStoryWatched(localStorage.getItem('daily_story_watched') === storyDayKey);
    } catch {
      setIsStoryWatched(false);
    }
  }, [currentDateKey, storyDayKey]);

  useEffect(() => {
    if (!showStory || storyItems.length === 0) return;
    if (activeStoryIndex >= storyItems.length - 1) {
      setIsStoryWatched(true);
      try {
        localStorage.setItem('daily_story_watched', storyDayKey);
      } catch {}
    }
  }, [showStory, activeStoryIndex, storyItems.length, storyDayKey]);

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
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
    }
  };

  const handleShare = async (e?: React.MouseEvent | React.PointerEvent) => {
    if (e) e.stopPropagation();
    const info = storyItems[activeStoryIndex];
    if (!info) return;
    const text = getShareText();

    setIsPaused(true);
    try {
      const status = await openShareSheet({
        title: info.type,
        text,
        subtitle: info.source,
      });
      if (status === 'copied') {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } finally {
      setIsPaused(false);
    }
  };

  const toggleFavoriteWisdom = (entry: WisdomEntry, e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
    setFavoriteWisdoms((prev) => {
      const exists = prev.some((w) => w.text === entry.text);
      return exists ? prev.filter((w) => w.text !== entry.text) : [entry, ...prev];
    });
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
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
  const isCurrentStoryFav = currentStory ? favoriteWisdoms.some((w) => w.text === currentStory.text) : false;

  return (
    <>
      <div className="w-full limestone-surface bg-warm-50/90 dark:bg-slate-900/90 backdrop-blur-[12px] border border-limestone-200/10 rounded-[10px] p-3.5 flex items-center gap-3 arch-soft-shadow">
        <button
          type="button"
          onClick={handleOpenStory}
          disabled={showStory}
          className="flex-1 min-w-0 flex items-center gap-3.5 text-left active:scale-[0.99] transition-all"
        >
          <div
            className={`w-16 h-16 rounded-full p-[2px] shrink-0 transition-all duration-300 ${
              isStoryWatched
                ? 'bg-slate-300/85 dark:bg-slate-700/85 opacity-80'
                : 'bg-gradient-to-tr from-emerald-500 via-teal-400 to-amber-400'
            }`}
          >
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
            </div>

            <p className="font-display text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
              {leadQuote ? `“${leadQuote.text}”` : 'Günün ayet, hadis ve duasını okuyun'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {favoriteWisdoms.length > 0 && (
            <button
              type="button"
              onClick={() => setShowFavoritesSheet(true)}
              aria-label="Kaydedilen hikmetler"
              className="w-9 h-9 rounded-[6px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 relative"
            >
              <AppIcon icon={Bookmark} size={15} fill="currentColor" />
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenStory}
            aria-label="Hikayeyi aç"
            className="w-9 h-9 rounded-[6px] bg-warm-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <AppIcon icon={ChevronRight} sizeName="sm" />
          </button>
        </div>
      </div>

      {/* Saved Wisdoms Sheet */}
      <PortalSheet
        isOpen={showFavoritesSheet}
        onClose={() => setShowFavoritesSheet(false)}
        maxWidthClass="max-w-[480px]"
        heightClass="h-[min(75dvh,calc(var(--vvh,100dvh)-20px))]"
        ariaLabel="Kaydedilen Hikmetler"
      >
        <div className="px-4 pt-3.5 pb-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
              Kaydedilen Hikmetler
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {favoriteWisdoms.length} kayıtlı ayet, hadis ve dua
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFavoritesSheet(false)}
            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 space-y-2.5">
          {favoriteWisdoms.map((item, idx) => (
            <div
              key={`${item.text.slice(0, 20)}-${idx}`}
              className="p-3.5 rounded-[10px] bg-warm-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {item.type}
                </span>
                <button
                  type="button"
                  onClick={(e) => toggleFavoriteWisdom(item, e)}
                  className="text-xs text-rose-500 hover:underline"
                >
                  Kaldır
                </button>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                “{item.text}”
              </p>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">{item.source}</span>
                {item.targetTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowFavoritesSheet(false);
                      setActiveTab(item.targetTab!);
                    }}
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"
                  >
                    Modüle Git <ArrowRight size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </PortalSheet>

      {/* Fullscreen Story Viewer */}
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
            paddingBottom: 'calc(max(var(--sab, 0px), 16px))',
            paddingLeft: 'var(--sal, 0px)',
            paddingRight: 'var(--sar, 0px)',
            transform: dragY > 0 ? `translateY(${dragY}px) scale(${Math.max(0.92, 1 - dragY / 1600)})` : undefined,
            transition: dragY > 0 ? 'none' : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            borderRadius: dragY > 0 ? '20px' : undefined,
          }}
        >
          <img
            key={currentBackdrop.alt}
            src={currentBackdrop.src}
            alt={currentBackdrop.alt}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.03] opacity-65 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#090E0C]/80 via-[#090E0C]/45 to-[#090E0C]/90 pointer-events-none" />

          {/* Top Progress + Header */}
          <div
            className={`relative z-30 w-full max-w-[480px] mx-auto px-3 pt-1 transition-opacity duration-200 ${
              isChromeHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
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
                    {currentStory.type} · {todayGregorian}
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

          {/* Center Card */}
          <div className="relative z-20 flex-1 w-full max-w-[480px] mx-auto flex flex-col justify-center px-5 py-6 pointer-events-none">
            <div className="rounded-[16px] bg-[#0B110F]/62 backdrop-blur-[10px] border border-white/15 px-6 py-7 shadow-[0_16px_44px_rgba(0,0,0,0.42)] space-y-5">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E6C98C]">
                {currentStory.type}
              </span>

              <p className="font-display text-[23px] sm:text-[27px] font-medium text-[#FAF8F4] leading-[1.45] tracking-[-0.01em]">
                “{currentStory.text}”
              </p>

              <div className="flex items-center justify-between gap-2.5 pt-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-[1.5px] bg-[#CEB57E]/80 rounded-full shrink-0" />
                  <p className="text-sm font-medium text-[#E7E2D8] truncate">
                    {currentStory.source}
                  </p>
                </div>
                {currentStory.targetTab && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerUp={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeStory({ targetTab: currentStory.targetTab });
                    }}
                    className="pointer-events-auto min-h-[34px] px-3 rounded-full bg-white/15 border border-white/20 text-xs font-medium text-white inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Aç</span>
                    <ArrowRight size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Story Action Bar */}
          <div
            className={`relative z-30 w-full max-w-[480px] mx-auto px-4 pt-2 flex items-center gap-2 transition-opacity duration-200 ${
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
              onClick={(e) => toggleFavoriteWisdom(currentStory, e)}
              aria-label="Hikmeti Kaydet"
              className={`min-w-[46px] min-h-[46px] rounded-full border backdrop-blur-md flex items-center justify-center active:scale-90 transition-all shrink-0 ${
                isCurrentStoryFav
                  ? 'border-emerald-400/60 bg-emerald-600/80 text-white'
                  : 'border-white/25 bg-black/35 text-white'
              }`}
            >
              <AppIcon icon={Bookmark} sizeName="sm" fill={isCurrentStoryFav ? 'currentColor' : 'none'} />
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

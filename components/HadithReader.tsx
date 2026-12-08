import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  ChevronRight,
  ChevronLeft,
  Share2,
  Copy,
  AlertTriangle,
  Loader2,
  Check,
  Download,
  WifiOff,
  Trash2,
  X,
  Bookmark,
  Heart,
  Type,
  PenLine,
  BookOpen,
} from './Icons';
import {
  checkHadithDataExists,
  saveHadithsToDB,
  getHadithsByPage,
  searchHadiths,
  clearHadithDB,
} from '../services/db';
import { KIRK_HADIS_DATA, RIYAZ_DATA, CuratedHadithItem } from '../data/hadith_collections';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { openShareSheet } from '../services/shareService';
import { useApp } from '../contexts/AppContext';
import { PortalDialog, PortalSheet } from './PortalOverlay';
import { recordReadingActivity } from '../services/statsService';
import { copyTextToClipboard } from '../utils/appHelpers';

const API_URL = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/tur-bukhari.json';

const FAVORITES_KEY = 'hadith_favorites_v1';
const NOTES_KEY = 'hadith_notes_v1';
const LAST_PAGE_KEY = 'hadith_last_page_v1';
const FONT_SIZE_KEY = 'hadith_font_size_v1';

type CollectionTab = 'kirk_hadis' | 'riyaz' | 'bukhari' | 'favorites';

interface FavoriteHadithRecord {
  id: string;
  title?: string;
  text: string;
  arabic?: string;
  source: string;
  collectionLabel: string;
  savedAt: number;
}

const loadFavorites = (): FavoriteHadithRecord[] => {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
};

const loadNotes = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return {};
};

const HadithListSkeleton = () => (
  <div className="space-y-3 animate-pulse p-4">
    {[1, 2, 3, 4, 5].map((i) => (
      <div
        key={i}
        className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow"
      >
        <div className="flex justify-between items-center mb-3">
          <div className="h-4 w-24 bg-warm-100 dark:bg-slate-800 rounded" />
          <div className="flex gap-2">
            <div className="w-9 h-9 bg-warm-100 dark:bg-slate-800 rounded-[7px]" />
            <div className="w-9 h-9 bg-warm-100 dark:bg-slate-800 rounded-[7px]" />
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-3.5 bg-warm-100 dark:bg-slate-800 rounded w-full" />
          <div className="h-3.5 bg-warm-100 dark:bg-slate-800 rounded w-5/6" />
          <div className="h-3.5 bg-warm-100 dark:bg-slate-800 rounded w-4/6" />
        </div>
      </div>
    ))}
  </div>
);

export const HadithReader: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { vibrationEnabled, registerBackHandler, isKeyboardOpen } = useApp();

  const [activeCollection, setActiveCollection] = useState<CollectionTab>('kirk_hadis');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tümü');

  // Bukhari DB state
  const [bukhariStatus, setBukhariStatus] = useState<'loading' | 'download' | 'ready'>('loading');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadStep, setDownloadStep] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);

  const [currentPage, setCurrentPage] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem(LAST_PAGE_KEY) || '1', 10);
      return Number.isFinite(saved) && saved >= 1 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [bukhariHadiths, setBukhariHadiths] = useState<any[]>([]);
  const [loadingPage, setLoadingPage] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [bukhariSearchResults, setBukhariSearchResults] = useState<any[]>([]);
  const [isSearchingBukhari, setIsSearchingBukhari] = useState(false);

  // Shared features: favorites, personal notes, font size
  const [favorites, setFavorites] = useState<FavoriteHadithRecord[]>(() => loadFavorites());
  const [notes, setNotes] = useState<Record<string, string>>(() => loadNotes());
  const [fontScale, setFontScale] = useState<number>(() => {
    try {
      const saved = parseFloat(localStorage.getItem(FONT_SIZE_KEY) || '15');
      return Number.isFinite(saved) && saved >= 13 && saved <= 22 ? saved : 15;
    } catch {
      return 15;
    }
  });
  const [showFontBar, setShowFontBar] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Note Modal
  const [noteTarget, setNoteTarget] = useState<{ id: string; title: string } | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const downloadAbortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const pageLoadSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const wasSearchingBukhariRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    checkBukhariStatus();
    recordReadingActivity('hadith');
    return () => {
      isMountedRef.current = false;
      downloadAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    return registerBackHandler('hadith-modals', () => {
      if (noteTarget) {
        setNoteTarget(null);
        return true;
      }
      if (showResetModal) {
        setShowResetModal(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showResetModal, noteTarget]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_PAGE_KEY, String(currentPage));
    } catch {
      // ignore
    }
  }, [currentPage]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_KEY, String(fontScale));
    } catch {
      // ignore
    }
  }, [fontScale]);

  useEffect(() => {
    if (activeCollection !== 'bukhari' || bukhariStatus !== 'ready') return;
    if (searchQuery.trim().length > 2) return;
    loadBukhariPage(currentPage);
  }, [activeCollection, bukhariStatus, currentPage]);

  useEffect(() => {
    if (activeCollection !== 'bukhari' || bukhariStatus !== 'ready') return;
    const trimmed = searchQuery.trim();
    if (trimmed.length <= 2) {
      if (wasSearchingBukhariRef.current) {
        wasSearchingBukhariRef.current = false;
        searchSeqRef.current++;
        setIsSearchingBukhari(false);
        setBukhariSearchResults([]);
        loadBukhariPage(currentPage);
      }
      return;
    }
    const timeoutId = setTimeout(() => {
      wasSearchingBukhariRef.current = true;
      performBukhariSearch(trimmed);
    }, 450);
    return () => clearTimeout(timeoutId);
  }, [searchQuery, activeCollection, bukhariStatus]);

  const checkBukhariStatus = async () => {
    const exists = await checkHadithDataExists();
    if (!isMountedRef.current) return;
    setBukhariStatus(exists ? 'ready' : 'download');
  };

  const loadBukhariPage = async (page: number) => {
    const seq = ++pageLoadSeqRef.current;
    setLoadingPage(true);
    try {
      const data = await getHadithsByPage(page);
      if (!isMountedRef.current || seq !== pageLoadSeqRef.current) return;
      data.sort((a, b) => (parseFloat(a.hadithNumber) || 0) - (parseFloat(b.hadithNumber) || 0));
      setBukhariHadiths(data);
      if (data.length > 0) {
        recordReadingActivity('hadith');
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (isMountedRef.current && seq === pageLoadSeqRef.current) {
        setLoadingPage(false);
      }
    }
  };

  const performBukhariSearch = async (query: string) => {
    const seq = ++searchSeqRef.current;
    setIsSearchingBukhari(true);
    setLoadingPage(true);
    try {
      const results = await searchHadiths(query);
      if (!isMountedRef.current || seq !== searchSeqRef.current) return;
      setBukhariSearchResults(results);
    } catch (e) {
      console.error(e);
    } finally {
      if (isMountedRef.current && seq === searchSeqRef.current) {
        setLoadingPage(false);
      }
    }
  };

  const handleDownloadBukhari = async () => {
    downloadAbortRef.current?.abort();
    const controller = new AbortController();
    downloadAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    setIsDownloading(true);
    setError(null);
    setDownloadProgress(0);

    try {
      setDownloadStep('Veri sunucusuna bağlanılıyor...');
      setDownloadProgress(10);

      const response = await fetch(API_URL, { signal: controller.signal });
      if (!response.ok) throw new Error('Hadis verisi indirilemedi.');

      setDownloadStep('Hadisler indiriliyor...');
      setDownloadProgress(40);

      const json = await response.json();

      if (!json || typeof json !== 'object' || Array.isArray(json) || !Array.isArray(json.hadiths)) {
        throw new Error('Veri formatı hatalı.');
      }

      const validHadiths = json.hadiths.filter(
        (item: any) =>
          item &&
          typeof item === 'object' &&
          !Array.isArray(item) &&
          (typeof item.hadithnumber === 'number' ||
            (typeof item.hadithnumber === 'string' && item.hadithnumber.trim() !== '')) &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
      );

      if (validHadiths.length === 0) {
        throw new Error('Geçerli hadis verisi bulunamadı.');
      }

      setDownloadStep(`Veritabanına işleniyor (${validHadiths.length} hadis)...`);
      setDownloadProgress(70);

      await saveHadithsToDB(validHadiths);
      if (!isMountedRef.current) return;

      setDownloadProgress(100);
      setDownloadStep('Tamamlandı');

      if (vibrationEnabled && navigator.vibrate) navigator.vibrate([100, 50, 100]);

      setTimeout(() => {
        if (!isMountedRef.current) return;
        setIsDownloading(false);
        setBukhariStatus('ready');
      }, 700);
    } catch (err) {
      if (!isMountedRef.current) return;
      if (err instanceof Error && err.name === 'AbortError') {
        setError('İndirme zaman aşımına uğradı veya iptal edildi. Lütfen tekrar deneyin.');
      } else {
        setError('İndirme sırasında bir hata oluştu. İnternet bağlantınızı kontrol edip tekrar deneyin.');
      }
      setIsDownloading(false);
    } finally {
      clearTimeout(timeoutId);
      if (downloadAbortRef.current === controller) {
        downloadAbortRef.current = null;
      }
    }
  };

  const confirmResetData = async () => {
    await clearHadithDB();
    setShowResetModal(false);
    setBukhariHadiths([]);
    setBukhariSearchResults([]);
    setSearchQuery('');
    setCurrentPage(1);
    setBukhariStatus('download');
  };

  const isFavorite = (id: string) => favorites.some((f) => f.id === id);

  const toggleFavorite = (record: Omit<FavoriteHadithRecord, 'savedAt'>) => {
    setFavorites((prev) => {
      if (prev.some((f) => f.id === record.id)) {
        return prev.filter((f) => f.id !== record.id);
      }
      return [{ ...record, savedAt: Date.now() }, ...prev];
    });
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
  };

  const openNoteEditor = (id: string, title: string) => {
    setNoteTarget({ id, title });
    setNoteDraft(notes[id] || '');
  };

  const saveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTarget) return;
    const trimmed = noteDraft.trim();
    setNotes((prev) => {
      const next = { ...prev };
      if (trimmed) {
        next[noteTarget.id] = trimmed;
      } else {
        delete next[noteTarget.id];
      }
      return next;
    });
    setNoteTarget(null);
  };

  const handleCopy = async (id: string, text: string, source: string, title?: string) => {
    const formatted = title ? `${title}\n\n"${text}"\n\n— ${source}` : `"${text}"\n\n— ${source}`;
    const ok = await copyTextToClipboard(formatted);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(40);
    }
  };

  const handleShare = async (id: string, text: string, source: string, title?: string) => {
    const shareText = title
      ? `${title}\n\n"${text}"\n\n— ${source}\n\nMümin Rehberi`
      : `"${text}"\n\n— ${source}\n\nMümin Rehberi`;
    const status = await openShareSheet({
      title: title || 'Hadis-i Şerif',
      text: shareText,
      subtitle: source,
    });
    if (status === 'copied') {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(40);
    }
  };

  const curatedList: CuratedHadithItem[] = useMemo(() => {
    const base = activeCollection === 'kirk_hadis' ? KIRK_HADIS_DATA : RIYAZ_DATA;
    const q = normalizeTurkishSearch(searchQuery);
    return base.filter((item) => {
      const catOk = selectedCategory === 'Tümü' || item.category === selectedCategory;
      const searchOk =
        !q ||
        normalizeTurkishSearch(item.title).includes(q) ||
        normalizeTurkishSearch(item.text).includes(q) ||
        normalizeTurkishSearch(item.source).includes(q);
      return catOk && searchOk;
    });
  }, [activeCollection, selectedCategory, searchQuery]);

  const curatedCategories = useMemo(() => {
    if (activeCollection !== 'kirk_hadis' && activeCollection !== 'riyaz') return [];
    const base = activeCollection === 'kirk_hadis' ? KIRK_HADIS_DATA : RIYAZ_DATA;
    const cats = Array.from(new Set(base.map((i) => i.category)));
    return ['Tümü', ...cats];
  }, [activeCollection]);

  const filteredFavorites = useMemo(() => {
    const q = normalizeTurkishSearch(searchQuery);
    if (!q) return favorites;
    return favorites.filter(
      (f) =>
        normalizeTurkishSearch(f.title || '').includes(q) ||
        normalizeTurkishSearch(f.text).includes(q) ||
        normalizeTurkishSearch(f.source).includes(q)
    );
  }, [favorites, searchQuery]);

  const activeBukhariList = isSearchingBukhari ? bukhariSearchResults : bukhariHadiths;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950 no-scrollbar">
      {/* Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <button
          onClick={onBack}
          aria-label="Geri"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="text-center truncate flex-1 px-2">
          <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
            Hadis Külliyatı
          </h2>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {activeCollection === 'kirk_hadis'
              ? `İmam Nevevî · Kırk Hadis (${curatedList.length})`
              : activeCollection === 'riyaz'
                ? `Riyâzü’s-Sâlihîn Seçmeleri (${curatedList.length})`
                : activeCollection === 'favorites'
                  ? `Kaydedilenler (${favorites.length})`
                  : isSearchingBukhari
                    ? `Sahih-i Buhârî · ${bukhariSearchResults.length} Sonuç`
                    : `Sahih-i Buhârî · Sayfa ${currentPage}`}
          </p>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowFontBar((v) => !v)}
            aria-label="Yazı boyutu"
            className={`min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center transition-colors ${
              showFontBar ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Type size={18} />
          </button>

          {activeCollection === 'bukhari' && bukhariStatus === 'ready' && (
            <button
              onClick={() => setShowResetModal(true)}
              aria-label="İndirilen veriyi sil"
              className="min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Collection Tabs */}
      <div className="px-4 pt-2.5 pb-1 shrink-0 space-y-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'kirk_hadis', label: 'Kırk Hadis' },
            { id: 'riyaz', label: "Riyâzü's-Sâlihîn" },
            { id: 'bukhari', label: 'Sahih-i Buhârî' },
            { id: 'favorites', label: `Favoriler (${favorites.length})` },
          ].map((tab) => {
            const active = activeCollection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveCollection(tab.id as CollectionTab);
                  setSelectedCategory('Tümü');
                  setSearchQuery('');
                  setIsSearchingBukhari(false);
                }}
                className={`min-h-[38px] px-3.5 rounded-[8px] text-xs font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-warm-50/90 dark:bg-slate-900/90 limestone-surface text-slate-700 dark:text-slate-300 border-limestone-200/10 dark:border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Optional Font Size Control Strip */}
        {showFontBar && (
          <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[10px] border border-limestone-200/10 px-3.5 py-2 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Yazı Boyutu</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(13, s - 1))}
                className="min-w-[36px] min-h-[36px] rounded-[7px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm"
              >
                A-
              </button>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 w-8 text-center tabular-nums">
                {fontScale}
              </span>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(22, s + 1))}
                className="min-w-[36px] min-h-[36px] rounded-[7px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm"
              >
                A+
              </button>
            </div>
          </div>
        )}

        {/* Subject Category Filter for Curated Tabs */}
        {(activeCollection === 'kirk_hadis' || activeCollection === 'riyaz') && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {curatedCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[32px] px-2.5 rounded-[7px] text-[11px] font-medium whitespace-nowrap border transition-colors ${
                  selectedCategory === cat
                    ? 'bg-gold-500/15 text-gold-600 dark:text-gold-400 border-gold-500/40'
                    : 'bg-warm-100/70 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200/70 dark:border-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Search Bar */}
        {(activeCollection !== 'bukhari' || bukhariStatus === 'ready') && (
          <div className="relative pt-0.5">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              size={17}
            />
            <input
              type="text"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              value={searchQuery}
              onFocus={(e) => {
                const t = e.currentTarget;
                setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
              }}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeCollection === 'bukhari'
                  ? 'Buhârî hadislerinde ara (en az 3 harf)...'
                  : 'Başlık, metin veya kaynak ara...'
              }
              className="w-full min-h-[42px] pl-10 pr-10 py-2 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            {searchQuery && (
              <button
                type="button"
                data-keep-keyboard="true"
                onClick={() => setSearchQuery('')}
                aria-label="Temizle"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar">
        {/* Curated Tabs: Kırk Hadis & Riyaz */}
        {(activeCollection === 'kirk_hadis' || activeCollection === 'riyaz') && (
          <div className="p-4 pt-2 space-y-3 pb-10">
            {curatedList.length === 0 ? (
              <div className="text-center py-16 text-sm text-slate-500 dark:text-slate-400">
                Seçilen filtreyle eşleşen hadis bulunamadı.
              </div>
            ) : (
              curatedList.map((item) => {
                const fav = isFavorite(item.id);
                const userNote = notes[item.id];
                const collLabel =
                  item.collection === 'kirk_hadis' ? 'Kırk Hadis' : "Riyâzü's-Sâlihîn";

                return (
                  <div
                    key={item.id}
                    className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow space-y-3"
                  >
                    <div className="flex justify-between items-start gap-2 pb-2.5 border-b border-slate-200/60 dark:border-slate-800">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums block">
                          {collLabel} · #{item.number} · {item.category}
                        </span>
                        <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-50 mt-0.5">
                          {item.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-0.5 -mr-2 -mt-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            toggleFavorite({
                              id: item.id,
                              title: item.title,
                              text: item.text,
                              arabic: item.arabic,
                              source: item.source,
                              collectionLabel: collLabel,
                            })
                          }
                          aria-label={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                          className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center transition-colors ${
                            fav
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-400 dark:text-slate-500 hover:text-rose-600'
                          }`}
                        >
                          <Heart size={16} fill={fav ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openNoteEditor(item.id, item.title)}
                          aria-label="Kişisel not ekle"
                          className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center transition-colors ${
                            userNote
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500 hover:text-emerald-600'
                          }`}
                        >
                          <PenLine size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, item.text, item.source, item.title)}
                          aria-label="Kopyala"
                          className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-emerald-600"
                        >
                          {copiedId === item.id ? (
                            <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy size={16} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShare(item.id, item.text, item.source, item.title)}
                          aria-label="Paylaş"
                          className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-emerald-600"
                        >
                          <Share2 size={16} />
                        </button>
                      </div>
                    </div>

                    {item.arabic && (
                      <p
                        dir="rtl"
                        className="font-arabic text-right text-slate-900 dark:text-slate-50 leading-[2]"
                        style={{ fontSize: `${Math.round(fontScale * 1.4)}px` }}
                      >
                        {item.arabic}
                      </p>
                    )}

                    <p
                      className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line"
                      style={{ fontSize: `${fontScale}px` }}
                    >
                      {item.text}
                    </p>

                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Kaynak: {item.source}
                    </p>

                    {userNote && (
                      <div className="p-3 rounded-[8px] bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-xs text-emerald-950 dark:text-emerald-100">
                        <span className="font-semibold block mb-0.5 text-emerald-700 dark:text-emerald-400">
                          Notum:
                        </span>
                        {userNote}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Favorites Tab */}
        {activeCollection === 'favorites' && (
          <div className="p-4 pt-2 space-y-3 pb-10">
            {filteredFavorites.length === 0 ? (
              <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 p-8 text-center space-y-3 mt-2">
                <div className="w-12 h-12 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <Bookmark size={22} />
                </div>
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                  Henüz Kaydedilen Hadis Yok
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  Okuduğunuz hadislerin kalp simgesine dokunarak kişisel favori defterinizi oluşturabilirsiniz.
                </p>
              </div>
            ) : (
              filteredFavorites.map((item) => {
                const userNote = notes[item.id];
                return (
                  <div
                    key={item.id}
                    className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow space-y-3"
                  >
                    <div className="flex justify-between items-start gap-2 pb-2.5 border-b border-slate-200/60 dark:border-slate-800">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 block">
                          {item.collectionLabel}
                        </span>
                        {item.title && (
                          <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-50 mt-0.5">
                            {item.title}
                          </h3>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 -mr-2 -mt-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(item)}
                          aria-label="Favorilerden çıkar"
                          className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-rose-600 dark:text-rose-400"
                        >
                          <Heart size={16} fill="currentColor" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openNoteEditor(item.id, item.title || item.source)}
                          aria-label="Not düzenle"
                          className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                        >
                          <PenLine size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShare(item.id, item.text, item.source, item.title)}
                          aria-label="Paylaş"
                          className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                        >
                          <Share2 size={16} />
                        </button>
                      </div>
                    </div>

                    {item.arabic && (
                      <p
                        dir="rtl"
                        className="font-arabic text-right text-slate-900 dark:text-slate-50 leading-[2]"
                        style={{ fontSize: `${Math.round(fontScale * 1.4)}px` }}
                      >
                        {item.arabic}
                      </p>
                    )}

                    <p
                      className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line"
                      style={{ fontSize: `${fontScale}px` }}
                    >
                      {item.text}
                    </p>

                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.source}</p>

                    {userNote && (
                      <div className="p-3 rounded-[8px] bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-xs text-emerald-950 dark:text-emerald-100">
                        <span className="font-semibold block mb-0.5 text-emerald-700 dark:text-emerald-400">
                          Notum:
                        </span>
                        {userNote}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Sahih-i Bukhari Tab */}
        {activeCollection === 'bukhari' && (
          <>
            {bukhariStatus === 'loading' ? (
              <div className="py-20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Loader2 className="animate-spin" size={28} />
              </div>
            ) : bukhariStatus === 'download' ? (
              <div className="flex flex-col items-center p-6 text-center">
                <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[12px] flex items-center justify-center mb-4 border border-emerald-600/15">
                  {error ? <WifiOff size={32} /> : <Download size={32} />}
                </div>
                <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 mb-2">
                  Sahih-i Buhârî Arşivini İndir
                </h3>
                <p className="text-slate-600 dark:text-slate-400 mb-5 max-w-xs text-sm leading-relaxed">
                  7.000&apos;den fazla Sahih-i Buhârî hadisini cihazınıza indirerek çevrimdışı arayabilir ve not alabilirsiniz.
                </p>

                <div className="w-full max-w-xs space-y-3.5">
                  <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 rounded-[10px] px-4 py-3 flex justify-between items-center text-sm">
                    <span className="font-medium text-slate-600 dark:text-slate-400">İndirme Boyutu</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      ~12 MB
                    </span>
                  </div>

                  {!isDownloading ? (
                    <button
                      onClick={handleDownloadBukhari}
                      className="w-full min-h-[48px] py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-sm active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                    >
                      <Download size={18} />
                      <span>Arşivi İndir</span>
                    </button>
                  ) : (
                    <div className="w-full limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10">
                      <div className="flex justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-2 tabular-nums">
                        <span className="truncate pr-2">{downloadStep}</span>
                        <span>%{downloadProgress}</span>
                      </div>
                      <div className="w-full h-2.5 bg-warm-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300 ease-out"
                          style={{ width: `${downloadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="text-rose-600 dark:text-rose-400 text-xs font-medium bg-rose-50 dark:bg-rose-950/30 p-3 rounded-[10px] border border-rose-200/60 flex items-center gap-2 text-left">
                      <AlertTriangle size={18} className="shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : loadingPage ? (
              <HadithListSkeleton />
            ) : activeBukhariList.length > 0 ? (
              <>
                <div className="p-4 pt-2 space-y-3 pb-6">
                  {activeBukhariList.map((h) => {
                    const hid = `bukhari_${h.hadithNumber}`;
                    const fav = isFavorite(hid);
                    const userNote = notes[hid];
                    const sourceLabel = `Sahih-i Buhârî, No: ${h.hadithNumber}`;

                    return (
                      <div
                        key={h.hadithNumber}
                        className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow space-y-3"
                      >
                        <div className="flex justify-between items-center pb-2.5 border-b border-slate-200/60 dark:border-slate-800">
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums flex items-center gap-1.5">
                            <BookOpen size={13} />
                            Hadis · {h.hadithNumber}
                          </span>
                          <div className="flex items-center gap-0.5 -mr-2">
                            <button
                              onClick={() =>
                                toggleFavorite({
                                  id: hid,
                                  title: `Buhârî #${h.hadithNumber}`,
                                  text: h.text,
                                  source: sourceLabel,
                                  collectionLabel: 'Sahih-i Buhârî',
                                })
                              }
                              aria-label="Favori"
                              className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center ${
                                fav
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-400 hover:text-rose-600'
                              }`}
                            >
                              <Heart size={16} fill={fav ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              onClick={() => openNoteEditor(hid, `Sahih-i Buhârî #${h.hadithNumber}`)}
                              aria-label="Not ekle"
                              className={`min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center ${
                                userNote
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 hover:text-emerald-600'
                              }`}
                            >
                              <PenLine size={16} />
                            </button>
                            <button
                              onClick={() => handleCopy(hid, h.text, sourceLabel)}
                              aria-label="Kopyala"
                              className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                            >
                              {copiedId === hid ? (
                                <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy size={16} />
                              )}
                            </button>
                            <button
                              onClick={() => handleShare(hid, h.text, sourceLabel)}
                              aria-label="Paylaş"
                              className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                            >
                              <Share2 size={16} />
                            </button>
                          </div>
                        </div>

                        <p
                          className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line"
                          style={{ fontSize: `${fontScale}px` }}
                        >
                          {h.text}
                        </p>

                        {userNote && (
                          <div className="p-3 rounded-[8px] bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 text-xs text-emerald-950 dark:text-emerald-100">
                            <span className="font-semibold block mb-0.5 text-emerald-700 dark:text-emerald-400">
                              Notum:
                            </span>
                            {userNote}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!isSearchingBukhari && (
                  <div className="flex justify-center items-center gap-3 px-4 pt-1 pb-10">
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="min-h-[44px] px-4 py-2 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[8px] disabled:opacity-40 text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1"
                    >
                      <ChevronLeft size={16} />
                      <span>Önceki</span>
                    </button>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 tabular-nums">
                      Sayfa {currentPage}
                    </span>
                    <button
                      onClick={() => setCurrentPage((p) => p + 1)}
                      disabled={bukhariHadiths.length < 50}
                      className="min-h-[44px] px-4 py-2 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[8px] disabled:opacity-40 text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1"
                    >
                      <span>Sonraki</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-20 text-sm text-slate-500 dark:text-slate-400">
                {isSearchingBukhari ? 'Sonuç bulunamadı.' : 'Hadis bulunamadı.'}
              </div>
            )}
          </>
        )}
      </div>

      {/* Personal Note Sheet */}
      <PortalSheet
        isOpen={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        maxWidthClass="max-w-[440px]"
        heightClass="max-h-[min(76dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="Hadis Notu"
      >
        <form onSubmit={saveNote} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                  Kişisel Not
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{noteTarget?.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setNoteTarget(null)}
                className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 overflow-y-auto">
            <textarea
              rows={5}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Bu hadis hakkında kişisel tefekkür veya hatırlatma notunuz..."
              className="w-full p-3.5 rounded-[10px] bg-warm-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 leading-relaxed outline-none focus:border-emerald-600 resize-none"
            />
          </div>

          {!isKeyboardOpen && (
            <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 shrink-0 flex gap-2.5">
              {noteTarget && notes[noteTarget.id] && (
                <button
                  type="button"
                  onClick={() => {
                    setNotes((prev) => {
                      const next = { ...prev };
                      delete next[noteTarget.id];
                      return next;
                    });
                    setNoteTarget(null);
                  }}
                  className="min-h-[46px] px-4 rounded-[9px] bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 text-sm font-semibold"
                >
                  Sil
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[46px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Check size={17} />
                <span>Notu Kaydet</span>
              </button>
            </div>
          )}
        </form>
      </PortalSheet>

      {/* Reset Confirmation Modal */}
      <PortalDialog
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        maxWidthClass="max-w-[340px] sm:max-w-[380px]"
        panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10"
        ariaLabel="Arşiv Silinsin mi?"
      >
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-[10px] flex items-center justify-center mb-4">
            <AlertTriangle size={26} />
          </div>
          <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
            Arşiv Silinsin mi?
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Cihazınıza indirilen Buhârî veritabanı kaldırılacak. Kişisel not ve favorileriniz korunur.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setShowResetModal(false)}
            className="min-h-[44px] py-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-sm"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={confirmResetData}
            className="min-h-[44px] py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm"
          >
            Evet, Sil
          </button>
        </div>
      </PortalDialog>
    </div>
  );
};

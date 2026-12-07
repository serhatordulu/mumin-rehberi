import React, { useState, useEffect, useRef } from 'react';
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
    X
} from './Icons';
import { checkHadithDataExists, saveHadithsToDB, getHadithsByPage, searchHadiths, clearHadithDB } from '../services/db';
import { Share } from '@capacitor/share';
import { useApp } from '../contexts/AppContext';
import { PortalDialog } from './PortalOverlay';
import { recordReadingActivity } from '../services/statsService';

const API_URL = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/tur-bukhari.json";

const HadithListSkeleton = () => (
    <div className="space-y-3 animate-pulse p-4">
        {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow">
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
    const { vibrationEnabled, registerBackHandler } = useApp();
    const [view, setView] = useState<'loading' | 'download' | 'list'>('loading');
    const [downloadProgress, setDownloadProgress] = useState(0);
    const [downloadStep, setDownloadStep] = useState<string>("");
    const [isDownloading, setIsDownloading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showResetModal, setShowResetModal] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const [hadiths, setHadiths] = useState<any[]>([]);
    const [loadingPage, setLoadingPage] = useState(false);
    const [copiedId, setCopiedId] = useState<string | number | null>(null);

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const downloadAbortRef = useRef<AbortController | null>(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        checkStatus();
        return () => {
            isMountedRef.current = false;
            downloadAbortRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        return registerBackHandler('hadith-modals', () => {
            if (showResetModal) {
                setShowResetModal(false);
                return true;
            }
            return false;
        });
    }, [registerBackHandler, showResetModal]);

    useEffect(() => {
        if (view === 'list' && !searchQuery) {
            loadPage(currentPage);
        }
    }, [currentPage, view, searchQuery]);

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            if (searchQuery.trim().length > 2) {
                performSearch(searchQuery);
            } else if (searchQuery.trim().length === 0 && isSearching) {
                setIsSearching(false);
                loadPage(currentPage);
            }
        }, 450);
        return () => clearTimeout(timeoutId);
    }, [searchQuery]);

    const checkStatus = async () => {
        const exists = await checkHadithDataExists();
        if (exists) {
            setView('list');
        } else {
            setView('download');
        }
    };

    const loadPage = async (page: number) => {
        setLoadingPage(true);
        try {
            const data = await getHadithsByPage(page);
            data.sort((a, b) => (parseFloat(a.hadithNumber) || 0) - (parseFloat(b.hadithNumber) || 0));
            setHadiths(data);
            if (data.length > 0) {
                recordReadingActivity('hadith');
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoadingPage(false);
        }
    };

    const performSearch = async (query: string) => {
        setIsSearching(true);
        setLoadingPage(true);
        try {
            const results = await searchHadiths(query);
            setSearchResults(results);
        } catch (e) {
            console.error(e);
        } finally {
            setLoadingPage(false);
        }
    };

    const handleDownload = async () => {
        downloadAbortRef.current?.abort();
        const controller = new AbortController();
        downloadAbortRef.current = controller;
        const timeoutId = setTimeout(() => controller.abort(), 25000);

        setIsDownloading(true);
        setError(null);
        setDownloadProgress(0);

        try {
            setDownloadStep("Veri sunucusuna bağlanılıyor...");
            setDownloadProgress(10);

            const response = await fetch(API_URL, { signal: controller.signal });
            if (!response.ok) throw new Error("Hadis verisi indirilemedi.");

            setDownloadStep("Hadisler indiriliyor...");
            setDownloadProgress(40);

            const json = await response.json();

            if (!json || typeof json !== 'object' || Array.isArray(json) || !Array.isArray(json.hadiths)) {
                throw new Error("Veri formatı hatalı.");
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
                throw new Error("Geçerli hadis verisi bulunamadı.");
            }

            setDownloadStep(`Veritabanına işleniyor (${validHadiths.length} hadis)...`);
            setDownloadProgress(70);

            await saveHadithsToDB(validHadiths);
            if (!isMountedRef.current) return;

            setDownloadProgress(100);
            setDownloadStep("Tamamlandı");

            if (vibrationEnabled && navigator.vibrate) navigator.vibrate([100, 50, 100]);

            setTimeout(() => {
                if (!isMountedRef.current) return;
                setIsDownloading(false);
                setView('list');
            }, 800);
        } catch (err) {
            if (!isMountedRef.current) return;
            if (err instanceof Error && err.name === 'AbortError') {
                setError("İndirme zaman aşımına uğradı veya iptal edildi. Lütfen tekrar deneyin.");
            } else {
                setError("İndirme sırasında bir hata oluştu. İnternet bağlantınızı kontrol edip tekrar deneyin.");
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
        setHadiths([]);
        setSearchResults([]);
        setSearchQuery("");
        setCurrentPage(1);
        setView('download');
    };

    const handleCopy = async (text: string, id: string | number) => {
        try {
            await navigator.clipboard.writeText(`${text}\n\n(Sahih-i Buhârî, Hadis No: ${id})`);
            setCopiedId(id);
            setTimeout(() => setCopiedId(null), 2000);
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
        } catch {
            // Clipboard permission denied or unavailable
        }
    };

    const handleShare = async (text: string, id: string | number) => {
        const shareText = `"${text}"\n\n— Sahih-i Buhârî, No: ${id}\n\nMümin Rehberi`;
        try {
            await Share.share({
                title: 'Hadis-i Şerif',
                text: shareText
            });
        } catch (e) {
            handleCopy(text, id);
        }
    };

    if (view === 'loading') {
        return (
            <div className="h-full flex items-center justify-center bg-warm-200 dark:bg-slate-950 text-emerald-600 dark:text-emerald-400">
                <Loader2 className="animate-spin" size={28} />
            </div>
        );
    }

    if (view === 'download') {
        return (
            <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
                <header
                    className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0"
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
                            Sahih-i Buhârî
                        </h2>
                    </div>
                    <div className="w-11 shrink-0" />
                </header>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar flex flex-col items-center p-6 text-center">
                    <div className="my-auto flex flex-col items-center">
                    <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[12px] flex items-center justify-center mb-6 border border-emerald-600/15 dark:border-emerald-500/20">
                        {error ? <WifiOff size={36} /> : <Download size={36} />}
                    </div>

                    <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-2">
                        Hadis Arşivini İndir
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 mb-6 max-w-xs text-sm leading-relaxed">
                        7.000&apos;den fazla Sahih-i Buhârî hadisini cihazınıza indirerek çevrimdışı okuyabilirsiniz.
                    </p>

                    <div className="w-full max-w-xs space-y-4">
                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] px-4 py-3.5 flex justify-between items-center text-sm">
                            <span className="font-medium text-slate-600 dark:text-slate-400">İndirme Boyutu</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">~12 MB</span>
                        </div>

                        {!isDownloading ? (
                            <button
                                onClick={handleDownload}
                                className="w-full min-h-[48px] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[10px] font-semibold text-base active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                            >
                                <Download size={19} />
                                <span>Arşivi İndir</span>
                            </button>
                        ) : (
                            <div className="w-full limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow">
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
                            <div className="text-rose-600 dark:text-rose-400 text-xs font-medium bg-rose-50 dark:bg-rose-950/30 p-3.5 rounded-[10px] border border-rose-200/60 dark:border-rose-900/40 flex items-center gap-2.5 text-left">
                                <AlertTriangle size={20} className="shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </div>
                    </div>
                </div>
            </div>
        );
    }

    const activeList = isSearching ? searchResults : hadiths;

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
                        Sahih-i Buhârî
                    </h2>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        {isSearching ? `${searchResults.length} Sonuç` : `Sayfa ${currentPage}`}
                    </p>
                </div>
                <button
                    onClick={() => setShowResetModal(true)}
                    aria-label="İndirilen veriyi sil"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <Trash2 size={18} />
                </button>
            </header>

            {/* Search Bar */}
            <div className="px-4 pt-3 pb-2 shrink-0">
                <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={17} />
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
                        placeholder="Hadislerde ara..."
                        className="w-full min-h-[44px] pl-10 pr-10 py-2 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            data-keep-keyboard="true"
                            onClick={() => setSearchQuery("")}
                            aria-label="Temizle"
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar">
                {loadingPage ? (
                    <HadithListSkeleton />
                ) : activeList.length > 0 ? (
                    <div className="p-4 pt-2 space-y-3 pb-10">
                        {activeList.map((h) => (
                            <div
                                key={h.hadithNumber}
                                className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow"
                            >
                                <div className="flex justify-between items-center mb-3 pb-2.5 border-b border-slate-200/60 dark:border-slate-800">
                                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                        Hadis · {h.hadithNumber}
                                    </span>
                                    <div className="flex items-center gap-0.5 -mr-2">
                                        <button
                                            onClick={() => handleCopy(h.text, h.hadithNumber)}
                                            aria-label="Kopyala"
                                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-800 transition-colors"
                                        >
                                            {copiedId === h.hadithNumber ? (
                                                <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                                            ) : (
                                                <Copy size={16} />
                                            )}
                                        </button>
                                        <button
                                            onClick={() => handleShare(h.text, h.hadithNumber)}
                                            aria-label="Paylaş"
                                            className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-800 transition-colors"
                                        >
                                            <Share2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed whitespace-pre-line">
                                    {h.text}
                                </p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-20 text-sm text-slate-500 dark:text-slate-400">
                        {isSearching ? "Sonuç bulunamadı." : "Hadis bulunamadı."}
                    </div>
                )}

                {!isSearching && !loadingPage && (
                    <div className="flex justify-center items-center gap-3 px-4 pt-1 pb-10">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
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
                            onClick={() => setCurrentPage(p => p + 1)}
                            disabled={hadiths.length < 50}
                            className="min-h-[44px] px-4 py-2 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[8px] disabled:opacity-40 text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1"
                        >
                            <span>Sonraki</span>
                            <ChevronRight size={16} />
                        </button>
                    </div>
                )}
            </div>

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
                        Cihazınıza indirilen hadis veritabanı kaldırılacak. İstediğiniz zaman tekrar indirebilirsiniz.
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

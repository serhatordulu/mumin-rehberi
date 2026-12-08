import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    ChevronLeft,
    Info,
    TrendingUp,
    Globe,
    RefreshCcw,
    AlertTriangle,
    Check,
    X,
    RotateCcw,
    History,
    Coins,
    Bookmark,
    Trash2,
    ChevronDown
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { PortalDialog, PortalSheet } from './PortalOverlay';
import { buildApiUrl, isApiEndpointAvailable } from '../services/apiClient';

const GoldIngotIcon = ({ size = 24, className = '' }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="M4 8l2.5-3h11L20 8M4 8v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M4 8l16 0" />
        <path d="M8 14h8" />
    </svg>
);

const TurkishLiraIcon = ({ size = 24, className = '' }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="M10 5v14" />
        <path d="M8 8h8" />
        <path d="M8 12h8" />
        <path d="M10 19a4 4 0 0 0 4-4" />
    </svg>
);

const GOLD_CACHE_KEY = 'zakat_last_gold_price';
const RATES_CACHE_KEY = 'zakat_last_rates_v1';
const ZAKAT_HISTORY_KEY = 'zakat_history_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

interface MarketRates {
    goldGram24: number;
    silverGram: number;
    usd: number;
    eur: number;
    gbp: number;
    sar: number;
    ts: number | null;
}

interface ZakatHistoryRecord {
    id: string;
    createdAt: number;
    gregorianDate: string;
    hijriDate: string;
    nextHijriYearLabel: string;
    nisapType: 'gold' | 'silver';
    netAssets: number;
    zakatAmount: number;
}

const DEFAULT_RATES: MarketRates = {
    goldGram24: 0,
    silverGram: 0,
    usd: 0,
    eur: 0,
    gbp: 0,
    sar: 0,
    ts: null
};

const readCachedRates = (): MarketRates => {
    if (typeof window === 'undefined') return { ...DEFAULT_RATES };
    try {
        const ratesRaw = localStorage.getItem(RATES_CACHE_KEY);
        if (ratesRaw) {
            const parsed = JSON.parse(ratesRaw) as Partial<MarketRates>;
            if (parsed && typeof parsed === 'object') {
                return {
                    goldGram24: Number(parsed.goldGram24) || 0,
                    silverGram: Number(parsed.silverGram) || 0,
                    usd: Number(parsed.usd) || 0,
                    eur: Number(parsed.eur) || 0,
                    gbp: Number(parsed.gbp) || 0,
                    sar: Number(parsed.sar) || 0,
                    ts: typeof parsed.ts === 'number' && Number.isFinite(parsed.ts) ? parsed.ts : null
                };
            }
        }
        const legacy = localStorage.getItem(GOLD_CACHE_KEY);
        if (legacy) {
            const trimmed = legacy.trim();
            if (trimmed.startsWith('{')) {
                const parsed = JSON.parse(trimmed) as { price?: unknown; ts?: unknown };
                const p = Number(parsed?.price) || 0;
                const ts = typeof parsed?.ts === 'number' && Number.isFinite(parsed.ts) ? parsed.ts : null;
                return { ...DEFAULT_RATES, goldGram24: p, ts };
            }
            const p = parseFloat(trimmed);
            if (!Number.isNaN(p) && p > 0) {
                return { ...DEFAULT_RATES, goldGram24: p, ts: null };
            }
        }
    } catch {
        // Ignore malformed cache
    }
    return { ...DEFAULT_RATES };
};

const readZakatHistory = (): ZakatHistoryRecord[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(ZAKAT_HISTORY_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (r): r is ZakatHistoryRecord =>
                r && typeof r.id === 'string' && typeof r.zakatAmount === 'number' && typeof r.hijriDate === 'string'
        );
    } catch {
        return [];
    }
};

const formatPriceAge = (ts: number | null): string | null => {
    if (!ts) return null;
    const diffMs = Math.max(0, Date.now() - ts);
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    if (hours < 1) return 'Kurlar 1 saatten kısa süre önce alındı';
    if (hours < 24) return `Kurlar ${hours} saat önce alındı`;
    const days = Math.floor(hours / 24);
    return `Kurlar ${days} gün önce alındı`;
};

const getHijriInfo = (date: Date): { hijriDate: string; nextHijriYearLabel: string } => {
    try {
        const fullFmt = new Intl.DateTimeFormat('tr-TR-u-ca-islamic-umalqura', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
        const hijriDate = fullFmt.format(date);

        const nextYearDate = new Date(date.getTime() + 354 * 24 * 60 * 60 * 1000);
        const nextHijriYearLabel = fullFmt.format(nextYearDate);
        return { hijriDate, nextHijriYearLabel };
    } catch {
        return {
            hijriDate: date.toLocaleDateString('tr-TR'),
            nextHijriYearLabel: new Date(date.getTime() + 354 * 24 * 60 * 60 * 1000).toLocaleDateString('tr-TR')
        };
    }
};

export const ZakatCalculator: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { vibrationEnabled, registerBackHandler } = useApp();

    const [activeSection, setActiveSection] = useState<'zakat' | 'fitre'>('zakat');
    const [nisapBasis, setNisapBasis] = useState<'gold' | 'silver'>('gold');

    // Zekat assets
    const [cash, setCash] = useState<number>(0);
    const [gold24, setGold24] = useState<number>(0);
    const [gold22, setGold22] = useState<number>(0);
    const [gold18, setGold18] = useState<number>(0);
    const [gold14, setGold14] = useState<number>(0);
    const [showKarats, setShowKarats] = useState<boolean>(false);

    const [silverGramInput, setSilverGramInput] = useState<number>(0);
    const [usdAmount, setUsdAmount] = useState<number>(0);
    const [eurAmount, setEurAmount] = useState<number>(0);
    const [gbpAmount, setGbpAmount] = useState<number>(0);
    const [sarAmount, setSarAmount] = useState<number>(0);
    const [showFxInputs, setShowFxInputs] = useState<boolean>(false);
    const [tradeGoods, setTradeGoods] = useState<number>(0);
    const [debts, setDebts] = useState<number>(0);

    // Fitre & Fidye state
    const [dailyFitre, setDailyFitre] = useState<number>(240);
    const [personCount, setPersonCount] = useState<number>(1);
    const [fidyeDays, setFidyeDays] = useState<number>(0);

    // Market rates state
    const initialRates = useMemo(() => readCachedRates(), []);
    const [rates, setRates] = useState<MarketRates>(initialRates);
    const [priceSource, setPriceSource] = useState<'live' | 'cached' | 'manual' | 'error'>(
        initialRates.goldGram24 > 0 ? 'cached' : 'error'
    );
    const [loadingRates, setLoadingRates] = useState(false);

    // History & Modals
    const [history, setHistory] = useState<ZakatHistoryRecord[]>(() => readZakatHistory());
    const [savedFeedback, setSavedFeedback] = useState(false);
    const [showInfo, setShowInfo] = useState(false);
    const [showResetModal, setShowResetModal] = useState(false);
    const [showHistorySheet, setShowHistorySheet] = useState(false);

    const isMountedRef = useRef(true);
    const activeFetchAbortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        return registerBackHandler('zakat-modals', () => {
            if (showResetModal) {
                setShowResetModal(false);
                return true;
            }
            if (showInfo) {
                setShowInfo(false);
                return true;
            }
            if (showHistorySheet) {
                setShowHistorySheet(false);
                return true;
            }
            return false;
        });
    }, [registerBackHandler, showResetModal, showInfo, showHistorySheet]);

    useEffect(() => {
        try {
            localStorage.setItem(ZAKAT_HISTORY_KEY, JSON.stringify(history.slice(0, 50)));
        } catch {
            // Storage unavailable
        }
    }, [history]);

    const parsePrice = (val: unknown): number => {
        if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
        if (typeof val !== 'string') return 0;
        let v = val.replace(/[^0-9.,]/g, '').trim();
        if (!v) return 0;
        if (v.includes('.') && v.includes(',')) {
            v = v.replace(/\./g, '').replace(',', '.');
        } else if (v.includes(',')) {
            v = v.replace(',', '.');
        }
        const parsed = parseFloat(v);
        return Number.isFinite(parsed) ? parsed : 0;
    };

    const persistRates = (next: MarketRates) => {
        try {
            localStorage.setItem(RATES_CACHE_KEY, JSON.stringify(next));
            if (next.goldGram24 > 0) {
                localStorage.setItem(GOLD_CACHE_KEY, JSON.stringify({ price: next.goldGram24, ts: next.ts ?? Date.now() }));
            }
        } catch {
            // Storage unavailable
        }
    };

    const fetchWithTimeout = async (url: string, timeoutMs: number, parentSignal: AbortSignal) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const onParentAbort = () => controller.abort();
        parentSignal.addEventListener('abort', onParentAbort, { once: true });
        try {
            return await fetch(url, { signal: controller.signal });
        } finally {
            clearTimeout(timer);
            parentSignal.removeEventListener('abort', onParentAbort);
        }
    };

    const fetchMarketRates = async () => {
        if (!isMountedRef.current) return;
        activeFetchAbortRef.current?.abort();
        const lifecycleController = new AbortController();
        activeFetchAbortRef.current = lifecycleController;
        setLoadingRates(true);

        const applyRates = (next: Partial<MarketRates>, ts = Date.now()) => {
            if (!isMountedRef.current) return;
            const hasFullLive =
                (next.goldGram24 || 0) >= 100 &&
                (next.silverGram || 0) > 0 &&
                (next.usd || 0) > 0;
            setRates((prev) => {
                const merged: MarketRates = {
                    goldGram24: Math.round((next.goldGram24 || prev.goldGram24 || 0) * 100) / 100,
                    silverGram: Math.round((next.silverGram || prev.silverGram || 0) * 100) / 100,
                    usd: Math.round((next.usd || prev.usd || 0) * 100) / 100,
                    eur: Math.round((next.eur || prev.eur || 0) * 100) / 100,
                    gbp: Math.round((next.gbp || prev.gbp || 0) * 100) / 100,
                    sar: Math.round((next.sar || prev.sar || 0) * 100) / 100,
                    ts: hasFullLive ? ts : (prev.ts || ts)
                };
                persistRates(merged);
                return merged;
            });
            setPriceSource(hasFullLive ? 'live' : 'cached');
        };

        try {
            if (isApiEndpointAvailable()) {
                try {
                    const serverRes = await fetchWithTimeout(
                        buildApiUrl('/api/market/rates'),
                        6500,
                        lifecycleController.signal
                    );
                    if (serverRes.ok) {
                        const payload = await serverRes.json();
                        if (payload && typeof payload === 'object' && Number(payload.goldGram24) >= 100) {
                            const updatedAt =
                                typeof payload.updatedAt === 'number' && Number.isFinite(payload.updatedAt)
                                    ? payload.updatedAt
                                    : Date.now();
                            applyRates(
                                {
                                    goldGram24: Number(payload.goldGram24) || 0,
                                    silverGram: Number(payload.silverGram) || 0,
                                    usd: Number(payload.usd) || 0,
                                    eur: Number(payload.eur) || 0,
                                    gbp: Number(payload.gbp) || 0,
                                    sar: Number(payload.sar) || 0
                                },
                                updatedAt
                            );
                            return;
                        }
                    }
                } catch {
                    if (lifecycleController.signal.aborted) return;
                }
            }

            let foundGold = 0;
            let foundSilver = 0;
            let foundUsd = 0;
            let foundEur = 0;
            let foundGbp = 0;
            let foundSar = 0;

            for (const url of [
                'https://finans.truncgil.com/v4/today.json',
                'https://finans.truncgil.com/today.json'
            ]) {
                if (lifecycleController.signal.aborted) return;
                try {
                    const res = await fetchWithTimeout(url, 5000, lifecycleController.signal);
                    if (res.ok) {
                        const data = await res.json();
                        if (data && typeof data === 'object' && !Array.isArray(data)) {
                            const extract = (keys: string[]) => {
                                for (const k of keys) {
                                    const entry = data[k];
                                    if (entry && typeof entry === 'object') {
                                        const val = parsePrice(
                                            entry.Selling ?? entry.Satış ?? entry.satis ?? entry.Buying ?? entry.Alış
                                        );
                                        if (val > 0) return val;
                                    }
                                }
                                return 0;
                            };
                            foundGold = extract(['GRA', 'gram-altin', 'Gram Altın', 'altin-gram', 'HAS']);
                            foundSilver = extract(['GUM', 'gumus', 'Gümüş', 'gram-gumus', 'Gram Gümüş']);
                            foundUsd = extract(['USD', 'usd']);
                            foundEur = extract(['EUR', 'eur']);
                            foundGbp = extract(['GBP', 'gbp']);
                            foundSar = extract(['SAR', 'sar']);
                            if (foundGold >= 100) break;
                        }
                    }
                } catch {
                    if (lifecycleController.signal.aborted) return;
                }
            }

            if (foundGold < 100 || !foundSilver || !foundUsd) {
                try {
                    const spotRes = await fetchWithTimeout(
                        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/try.json',
                        5000,
                        lifecycleController.signal
                    );
                    if (spotRes.ok) {
                        const spotData = await spotRes.json();
                        const r = spotData?.try;
                        if (r && typeof r === 'object') {
                            const inv = (k: string) => (Number(r[k]) > 0 ? 1 / Number(r[k]) : 0);
                            if (foundGold < 100) foundGold = inv('xau') / 31.1034768;
                            if (!foundSilver) foundSilver = inv('xag') / 31.1034768;
                            if (!foundUsd) foundUsd = inv('usd');
                            if (!foundEur) foundEur = inv('eur');
                            if (!foundGbp) foundGbp = inv('gbp');
                            if (!foundSar) foundSar = inv('sar');
                        }
                    }
                } catch {
                    if (lifecycleController.signal.aborted) return;
                }
            }

            if (foundGold >= 100 && foundGold <= 1000000) {
                applyRates({
                    goldGram24: foundGold,
                    silverGram: foundSilver,
                    usd: foundUsd,
                    eur: foundEur,
                    gbp: foundGbp,
                    sar: foundSar
                });
                return;
            }

            throw new Error('Piyasa kurları alınamadı');
        } catch {
            if (!isMountedRef.current || lifecycleController.signal.aborted) return;
            const cached = readCachedRates();
            if (cached.goldGram24 >= 100 && cached.goldGram24 <= 1000000) {
                setRates(cached);
                setPriceSource('cached');
            } else {
                setPriceSource('error');
            }
        } finally {
            if (activeFetchAbortRef.current === lifecycleController) {
                activeFetchAbortRef.current = null;
            }
            if (isMountedRef.current) {
                setLoadingRates(false);
            }
        }
    };

    useEffect(() => {
        isMountedRef.current = true;
        fetchMarketRates();
        return () => {
            isMountedRef.current = false;
            activeFetchAbortRef.current?.abort();
        };
    }, []);

    const equivalentGold24Grams = useMemo(
        () => gold24 + gold22 * 0.916 + gold18 * 0.75 + gold14 * 0.585,
        [gold24, gold22, gold18, gold14]
    );

    const fxTotalTry = useMemo(
        () =>
            usdAmount * (rates.usd || 0) +
            eurAmount * (rates.eur || 0) +
            gbpAmount * (rates.gbp || 0) +
            sarAmount * (rates.sar || 0),
        [usdAmount, eurAmount, gbpAmount, sarAmount, rates]
    );

    const calcResult = useMemo(() => {
        const goldVal = equivalentGold24Grams * (rates.goldGram24 || 0);
        const silverVal = silverGramInput * (rates.silverGram || 0);
        const totalAssets = cash + goldVal + silverVal + fxTotalTry + tradeGoods;
        const netAssets = totalAssets - debts;

        const unitPrice = nisapBasis === 'gold' ? rates.goldGram24 : rates.silverGram;
        const nisapGrams = nisapBasis === 'gold' ? 80.18 : 595;
        const nisapAmount = unitPrice > 0 ? nisapGrams * unitPrice : 0;

        const isEligible = unitPrice > 0 && netAssets > 0 && netAssets >= nisapAmount;
        const zakatAmount = isEligible ? netAssets * 0.025 : 0;

        return {
            netAssets,
            nisapAmount,
            zakatAmount,
            isEligible,
            nisapGrams
        };
    }, [cash, equivalentGold24Grams, silverGramInput, fxTotalTry, tradeGoods, debts, rates, nisapBasis]);

    const fitreTotal = Math.max(0, dailyFitre * personCount);
    const fidyeTotal = Math.max(0, dailyFitre * fidyeDays);
    const fitreCombinedTotal = fitreTotal + fidyeTotal;

    const hasAnyValue =
        cash > 0 ||
        gold24 > 0 ||
        gold22 > 0 ||
        gold18 > 0 ||
        gold14 > 0 ||
        silverGramInput > 0 ||
        usdAmount > 0 ||
        eurAmount > 0 ||
        gbpAmount > 0 ||
        sarAmount > 0 ||
        tradeGoods > 0 ||
        debts > 0;

    const handleReset = () => {
        setCash(0);
        setGold24(0);
        setGold22(0);
        setGold18(0);
        setGold14(0);
        setSilverGramInput(0);
        setUsdAmount(0);
        setEurAmount(0);
        setGbpAmount(0);
        setSarAmount(0);
        setTradeGoods(0);
        setDebts(0);
        setShowResetModal(false);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    };

    const handleSaveSnapshot = () => {
        const now = new Date();
        const { hijriDate, nextHijriYearLabel } = getHijriInfo(now);
        const record: ZakatHistoryRecord = {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: now.getTime(),
            gregorianDate: now.toLocaleDateString('tr-TR'),
            hijriDate,
            nextHijriYearLabel,
            nisapType: nisapBasis,
            netAssets: Math.round(calcResult.netAssets),
            zakatAmount: Math.round(calcResult.zakatAmount)
        };
        setHistory((prev) => [record, ...prev].slice(0, 50));
        setSavedFeedback(true);
        setTimeout(() => setSavedFeedback(false), 2000);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(40);
    };

    const formatCurrency = (amount: number) =>
        `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.max(0, amount))} TL`;

    const cachedAgeLabel = formatPriceAge(rates.ts);
    const isCachedPriceStale =
        priceSource === 'cached' &&
        rates.goldGram24 > 0 &&
        (!rates.ts || Date.now() - rates.ts > TWENTY_FOUR_HOURS_MS);

    const statusLabel =
        priceSource === 'live'
            ? 'Canlı piyasa kurları'
            : priceSource === 'cached'
                ? cachedAgeLabel || 'Son kayıtlı kurlar'
                : priceSource === 'error'
                    ? 'Fiyat alınamadı · Manuel girin'
                    : 'Manuel giriş';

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
                        Zekât &amp; Fitre
                    </h2>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                    <button
                        onClick={() => setShowHistorySheet(true)}
                        aria-label="Zekât geçmişi"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                    >
                        <History size={18} />
                    </button>
                    <button
                        onClick={() => setShowInfo(!showInfo)}
                        aria-label="Zekât bilgisi"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all"
                    >
                        <Info size={19} />
                    </button>
                </div>
            </header>

            {/* Section Toggle */}
            <div className="px-4 pt-3 pb-1 shrink-0">
                <div className="grid grid-cols-2 p-1 bg-warm-100 dark:bg-slate-900 rounded-[10px] border border-slate-200/80 dark:border-slate-800 max-w-md mx-auto">
                    <button
                        type="button"
                        onClick={() => setActiveSection('zakat')}
                        className={`min-h-[42px] rounded-[7px] text-xs font-semibold transition-all ${
                            activeSection === 'zakat'
                                ? 'bg-warm-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 arch-soft-shadow'
                                : 'text-slate-600 dark:text-slate-400'
                        }`}
                    >
                        Zekât Hesapla
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveSection('fitre')}
                        className={`min-h-[42px] rounded-[7px] text-xs font-semibold transition-all ${
                            activeSection === 'fitre'
                                ? 'bg-warm-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 arch-soft-shadow'
                                : 'text-slate-600 dark:text-slate-400'
                        }`}
                    >
                        Fitre &amp; Fidye
                    </button>
                </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4">
                {activeSection === 'zakat' ? (
                    <>
                        {/* Result Card */}
                        <div
                            className={`rounded-[12px] p-5 border transition-colors arch-soft-shadow ${
                                calcResult.isEligible
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 text-slate-900 dark:text-slate-100'
                            }`}
                        >
                            {/* Nisap Basis Switcher */}
                            <div className="flex items-center justify-center gap-1.5 mb-3">
                                <button
                                    type="button"
                                    onClick={() => setNisapBasis('gold')}
                                    className={`px-2.5 py-1 rounded-[7px] text-[11px] font-semibold transition-colors ${
                                        nisapBasis === 'gold'
                                            ? calcResult.isEligible
                                                ? 'bg-white text-emerald-800'
                                                : 'bg-emerald-600 text-white'
                                            : calcResult.isEligible
                                                ? 'bg-white/15 text-emerald-50'
                                                : 'bg-warm-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    Altın Nisabı (80.18 gr)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setNisapBasis('silver')}
                                    className={`px-2.5 py-1 rounded-[7px] text-[11px] font-semibold transition-colors ${
                                        nisapBasis === 'silver'
                                            ? calcResult.isEligible
                                                ? 'bg-white text-emerald-800'
                                                : 'bg-emerald-600 text-white'
                                            : calcResult.isEligible
                                                ? 'bg-white/15 text-emerald-50'
                                                : 'bg-warm-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    Gümüş Nisabı (595 gr)
                                </button>
                            </div>

                            <div className="text-center mb-4">
                                <p className={`text-xs font-medium ${calcResult.isEligible ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                                    Verilecek Zekât Miktarı
                                </p>
                                <div className="font-display text-3xl sm:text-4xl font-medium mt-1 tabular-nums">
                                    {formatCurrency(calcResult.zakatAmount)}
                                </div>
                            </div>

                            <div
                                className={`rounded-[8px] p-3.5 ${
                                    calcResult.isEligible ? 'bg-black/15' : 'bg-warm-100/80 dark:bg-slate-800/70'
                                }`}
                            >
                                <div className="flex justify-between text-[11px] font-medium mb-1 opacity-80">
                                    <span>Mevcut Net Varlık</span>
                                    <span>
                                        Nisap ({calcResult.nisapGrams} gr {nisapBasis === 'gold' ? 'Altın' : 'Gümüş'})
                                    </span>
                                </div>
                                <div className="flex justify-between items-baseline mb-2.5 tabular-nums">
                                    <span className="text-base font-semibold">
                                        {calcResult.netAssets < 0 ? 'Borç Fazlası (0 TL)' : formatCurrency(calcResult.netAssets)}
                                    </span>
                                    <span className="text-xs font-medium opacity-80">
                                        {calcResult.nisapAmount > 0 ? formatCurrency(calcResult.nisapAmount) : 'Birim fiyat gerekli'}
                                    </span>
                                </div>

                                <div className={`w-full h-1.5 rounded-full overflow-hidden ${calcResult.isEligible ? 'bg-white/25' : 'bg-slate-200 dark:bg-slate-700'}`}>
                                    <div
                                        className={`h-full transition-all duration-500 ${
                                            calcResult.isEligible ? 'bg-white' : 'bg-emerald-600 dark:bg-emerald-500'
                                        }`}
                                        style={{
                                            width: `${Math.min(100, Math.max(0, (calcResult.netAssets / (calcResult.nisapAmount || 1)) * 100))}%`
                                        }}
                                    />
                                </div>

                                <div className="mt-3 flex items-center justify-between gap-2 text-xs font-medium flex-wrap">
                                    <div className="flex items-center gap-1.5">
                                        {calcResult.isEligible ? (
                                            <>
                                                <Check size={14} className="text-emerald-200 shrink-0" />
                                                <span>Zekât vecibesi oluşmuştur.</span>
                                            </>
                                        ) : (
                                            <>
                                                <X size={14} className="text-slate-400 shrink-0" />
                                                <span className="text-slate-500 dark:text-slate-400">
                                                    {calcResult.netAssets < 0
                                                        ? 'Borçlarınız toplam varlığınızı aşıyor.'
                                                        : 'Nisap miktarına henüz ulaşılmadı.'}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    {calcResult.netAssets > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleSaveSnapshot}
                                            className={`px-2.5 py-1 rounded-[7px] text-[11px] font-semibold flex items-center gap-1 transition-all ${
                                                calcResult.isEligible
                                                    ? 'bg-white/20 hover:bg-white/30 text-white'
                                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                            }`}
                                        >
                                            <Bookmark size={12} />
                                            <span>{savedFeedback ? 'Kaydedildi' : 'Hesabı Kaydet'}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Live Rates Card */}
                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-3.5 rounded-[10px] border border-limestone-200/10 arch-soft-shadow space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div
                                        className={`w-9 h-9 rounded-[7px] flex items-center justify-center shrink-0 ${
                                            priceSource === 'error'
                                                ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                                                : 'bg-gold-500/15 text-gold-500 dark:text-gold-400'
                                        }`}
                                    >
                                        {priceSource === 'error' ? <AlertTriangle size={17} /> : <TrendingUp size={17} />}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                            {nisapBasis === 'gold' ? 'Gram Altın (24A)' : 'Gram Gümüş'}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                            {statusLabel}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        enterKeyHint="done"
                                        min="0"
                                        value={(nisapBasis === 'gold' ? rates.goldGram24 : rates.silverGram) || ''}
                                        onChange={(e) => {
                                            const val = Math.max(0, parseFloat(e.target.value) || 0);
                                            const next = {
                                                ...rates,
                                                ...(nisapBasis === 'gold' ? { goldGram24: val } : { silverGram: val }),
                                                ts: Date.now()
                                            };
                                            setRates(next);
                                            persistRates(next);
                                            setPriceSource('manual');
                                        }}
                                        className="w-24 min-h-[44px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-[8px] py-1.5 px-2.5 text-right font-mono font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600 tabular-nums"
                                        placeholder="TL"
                                    />
                                    <button
                                        onClick={fetchMarketRates}
                                        aria-label="Piyasa kurlarını güncelle"
                                        className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-transform"
                                    >
                                        <RefreshCcw size={15} className={loadingRates ? 'animate-spin' : ''} />
                                    </button>
                                </div>
                            </div>

                            {rates.usd > 0 && (
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                                    <span>USD: {rates.usd.toFixed(2)}₺</span>
                                    {rates.eur > 0 && <span>· EUR: {rates.eur.toFixed(2)}₺</span>}
                                    {rates.gbp > 0 && <span>· GBP: {rates.gbp.toFixed(2)}₺</span>}
                                    {rates.sar > 0 && <span>· SAR: {rates.sar.toFixed(2)}₺</span>}
                                    {rates.silverGram > 0 && <span>· Gümüş: {rates.silverGram.toFixed(2)}₺</span>}
                                </div>
                            )}

                            {isCachedPriceStale && (
                                <div className="flex items-start gap-2 px-2.5 py-2 rounded-[8px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                    <span>Kayıtlı kur 24 saatten eski olabilir. Güncel piyasa fiyatını yenileyin.</span>
                                </div>
                            )}
                        </div>

                        {/* Inputs */}
                        <div className="space-y-2.5">
                            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                                Hesaplama Kalemleri
                            </h3>

                            {/* Cash */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-center gap-3.5 focus-within:border-emerald-600 transition-colors">
                                <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <TurkishLiraIcon size={19} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                                        Nakit Para &amp; Banka (TL)
                                    </label>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        value={cash || ''}
                                        onChange={(e) => setCash(Math.max(0, parseFloat(e.target.value) || 0))}
                                        placeholder="0"
                                        className="w-full bg-transparent font-mono font-semibold text-lg text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 tabular-nums leading-tight"
                                    />
                                </div>
                            </div>

                            {/* Gold with Multi-karat */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow space-y-2.5">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-10 h-10 rounded-[7px] bg-gold-500/15 text-gold-500 dark:text-gold-400 flex items-center justify-center shrink-0">
                                        <GoldIngotIcon size={19} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                24 Ayar / Has Altın (Gram)
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setShowKarats((v) => !v)}
                                                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-0.5"
                                            >
                                                <span>Ayar Seçenekleri</span>
                                                <ChevronDown size={13} className={`transition-transform ${showKarats ? 'rotate-180' : ''}`} />
                                            </button>
                                        </div>
                                        <input
                                            type="number"
                                            inputMode="decimal"
                                            min="0"
                                            value={gold24 || ''}
                                            onChange={(e) => setGold24(Math.max(0, parseFloat(e.target.value) || 0))}
                                            placeholder="0"
                                            className="w-full bg-transparent font-mono font-semibold text-lg text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 tabular-nums leading-tight"
                                        />
                                    </div>
                                </div>

                                {showKarats && (
                                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                        {[
                                            { label: '22 Ayar (gr)', val: gold22, set: setGold22 },
                                            { label: '18 Ayar (gr)', val: gold18, set: setGold18 },
                                            { label: '14 Ayar (gr)', val: gold14, set: setGold14 }
                                        ].map((k) => (
                                            <label key={k.label} className="block bg-warm-100 dark:bg-slate-800 rounded-[8px] px-2.5 py-1.5">
                                                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">
                                                    {k.label}
                                                </span>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={k.val || ''}
                                                    placeholder="0"
                                                    onChange={(e) => k.set(Math.max(0, parseFloat(e.target.value) || 0))}
                                                    className="w-full bg-transparent font-mono font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none tabular-nums"
                                                />
                                            </label>
                                        ))}
                                    </div>
                                )}
                                {equivalentGold24Grams > 0 && (
                                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                        Has karşılığı: {equivalentGold24Grams.toFixed(2)} gr · {formatCurrency(equivalentGold24Grams * (rates.goldGram24 || 0))}
                                    </p>
                                )}
                            </div>

                            {/* Silver */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-center gap-3.5 focus-within:border-emerald-600 transition-colors">
                                <div className="w-10 h-10 rounded-[7px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                                    <Coins size={19} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                                        Gümüş (Gram)
                                    </label>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        value={silverGramInput || ''}
                                        onChange={(e) => setSilverGramInput(Math.max(0, parseFloat(e.target.value) || 0))}
                                        placeholder="0"
                                        className="w-full bg-transparent font-mono font-semibold text-lg text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 tabular-nums leading-tight"
                                    />
                                </div>
                            </div>

                            {/* Multi-Currency FX */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow space-y-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowFxInputs((v) => !v)}
                                    className="w-full flex items-center justify-between gap-3 text-left"
                                >
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                            <Globe size={19} />
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                                                Döviz Varlıkları (USD / EUR / GBP / SAR)
                                            </span>
                                            <span className="font-mono font-semibold text-base text-slate-900 dark:text-slate-100 tabular-nums">
                                                {formatCurrency(fxTotalTry)}
                                            </span>
                                        </div>
                                    </div>
                                    <ChevronDown
                                        size={18}
                                        className={`text-slate-400 shrink-0 transition-transform ${showFxInputs ? 'rotate-180' : ''}`}
                                    />
                                </button>

                                {showFxInputs && (
                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                        {[
                                            { label: 'Dolar (USD)', val: usdAmount, set: setUsdAmount, rate: rates.usd },
                                            { label: 'Euro (EUR)', val: eurAmount, set: setEurAmount, rate: rates.eur },
                                            { label: 'Sterlin (GBP)', val: gbpAmount, set: setGbpAmount, rate: rates.gbp },
                                            { label: 'Riyal (SAR)', val: sarAmount, set: setSarAmount, rate: rates.sar }
                                        ].map((fx) => (
                                            <label key={fx.label} className="block bg-warm-100 dark:bg-slate-800 rounded-[8px] px-2.5 py-2">
                                                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                                                    <span>{fx.label}</span>
                                                    {fx.rate > 0 && <span className="font-mono">{fx.rate.toFixed(1)}₺</span>}
                                                </div>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    min="0"
                                                    value={fx.val || ''}
                                                    placeholder="0"
                                                    onChange={(e) => fx.set(Math.max(0, parseFloat(e.target.value) || 0))}
                                                    className="w-full bg-transparent font-mono font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none tabular-nums"
                                                />
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Trade Goods & Receivables */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-center gap-3.5 focus-within:border-emerald-600 transition-colors">
                                <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <TrendingUp size={19} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                                        Ticaret Malı, Hisse ve Alacaklar (TL)
                                    </label>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        value={tradeGoods || ''}
                                        onChange={(e) => setTradeGoods(Math.max(0, parseFloat(e.target.value) || 0))}
                                        placeholder="0"
                                        className="w-full bg-transparent font-mono font-semibold text-lg text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 tabular-nums leading-tight"
                                    />
                                </div>
                            </div>

                            {/* Debts */}
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-center gap-3.5 focus-within:border-rose-600 transition-colors">
                                <div className="w-10 h-10 rounded-[7px] bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                    <TrendingUp size={19} className="rotate-180" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                                        Vadesi Gelmiş Borçlar (Düşülecek TL)
                                    </label>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        value={debts || ''}
                                        onChange={(e) => setDebts(Math.max(0, parseFloat(e.target.value) || 0))}
                                        placeholder="0"
                                        className="w-full bg-transparent font-mono font-semibold text-lg text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 tabular-nums leading-tight"
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={() => setShowResetModal(true)}
                            disabled={!hasAnyValue}
                            className="w-full min-h-[44px] py-3 rounded-[8px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                        >
                            <RotateCcw size={14} /> Bilgileri Sıfırla
                        </button>
                    </>
                ) : (
                    /* Fitre & Fidye Section */
                    <div className="space-y-4">
                        <div className="bg-emerald-700 rounded-[12px] p-5 text-white arch-soft-shadow text-center space-y-2">
                            <p className="text-xs font-medium text-emerald-100">Toplam Fitre &amp; Fidye Tutarı</p>
                            <div className="font-display text-3xl sm:text-4xl font-medium tabular-nums">
                                {formatCurrency(fitreCombinedTotal)}
                            </div>
                            <div className="flex items-center justify-center gap-4 text-xs text-emerald-100/90 pt-1">
                                <span>Fitre: <strong>{formatCurrency(fitreTotal)}</strong></span>
                                <span>·</span>
                                <span>Fidye: <strong>{formatCurrency(fidyeTotal)}</strong></span>
                            </div>
                        </div>

                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[12px] border border-limestone-200/10 arch-soft-shadow space-y-3.5">
                            <label className="block space-y-1">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                    Günlük Fitre / Fidye Birim Tutarı (TL)
                                </span>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    value={dailyFitre || ''}
                                    onChange={(e) => setDailyFitre(Math.max(0, parseFloat(e.target.value) || 0))}
                                    className="w-full min-h-[44px] px-3 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                                />
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    Bir kişinin bir günlük normal gıda ihtiyacına göre (Diyanet asgari tutarı) belirlenir; daha fazlası verilebilir.
                                </span>
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                <label className="block space-y-1">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                        Hane Kişi Sayısı (Fitre)
                                    </span>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        value={personCount}
                                        onChange={(e) => setPersonCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                        className="w-full min-h-[44px] px-3 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                                    />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                        Oruç Fidye Gün Sayısı
                                    </span>
                                    <input
                                        type="number"
                                        min="0"
                                        max="365"
                                        value={fidyeDays || ''}
                                        placeholder="0"
                                        onChange={(e) => setFidyeDays(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                        className="w-full min-h-[44px] px-3 rounded-[9px] bg-warm-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                                    />
                                </label>
                            </div>
                        </div>
                    </div>
                )}

                <p className="text-[11px] leading-relaxed text-center text-slate-500 dark:text-slate-400 px-2">
                    Bu hesap bilgilendirme amaçlıdır; kesin hüküm için bir âlime veya müftülüğe danışabilirsiniz.
                </p>
            </div>

            {/* Zakat History Sheet */}
            <PortalSheet
                isOpen={showHistorySheet}
                onClose={() => setShowHistorySheet(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[560px]"
                heightClass="max-h-[min(86dvh,calc(var(--vvh,100dvh)-16px))]"
                ariaLabel="Zekât Geçmişi ve Havle Takibi"
            >
                <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                    <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                            Zekât Geçmişi &amp; Hicrî Havle
                        </h3>
                        <button
                            type="button"
                            onClick={() => setShowHistorySheet(false)}
                            aria-label="Kapat"
                            className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-3">
                    {history.length === 0 ? (
                        <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
                            Henüz kaydedilmiş zekât hesabı yok. Hesaplama sonucundaki &quot;Hesabı Kaydet&quot; butonuyla Hicrî yıl dönümünü takip edebilirsiniz.
                        </div>
                    ) : (
                        history.map((item) => (
                            <div
                                key={item.id}
                                className="p-3.5 rounded-[10px] bg-warm-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-1.5"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-mono font-semibold text-base text-emerald-700 dark:text-emerald-400 tabular-nums">
                                            {formatCurrency(item.zakatAmount)}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            Net Varlık: {formatCurrency(item.netAssets)} ({item.nisapType === 'gold' ? 'Altın' : 'Gümüş'} nisabı)
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setHistory((prev) => prev.filter((x) => x.id !== item.id))}
                                        aria-label="Kaydı sil"
                                        className="min-w-[36px] min-h-[36px] rounded-[7px] flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                                <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                                    <p>Tarih: <strong>{item.hijriDate}</strong> ({item.gregorianDate})</p>
                                    <p className="text-emerald-700 dark:text-emerald-400">
                                        Bir sonraki Havle (1 Hicrî Yıl): <strong>{item.nextHijriYearLabel}</strong>
                                    </p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </PortalSheet>

            {/* Reset Modal */}
            <PortalDialog
                isOpen={showResetModal}
                onClose={() => setShowResetModal(false)}
                maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10"
                ariaLabel="Bilgileri Sıfırla"
            >
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-2">
                    Bilgileri Sıfırla
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
                    Girdiğiniz nakit, altın, döviz ve borç değerleri sıfırlanacaktır.
                </p>
                <div className="grid grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => setShowResetModal(false)}
                        className="min-h-[44px] py-2.5 bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-[8px] font-semibold text-sm"
                    >
                        Vazgeç
                    </button>
                    <button
                        type="button"
                        onClick={handleReset}
                        className="min-h-[44px] py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-[8px] font-semibold text-sm"
                    >
                        Sıfırla
                    </button>
                </div>
            </PortalDialog>

            {/* Info Modal */}
            <PortalDialog
                isOpen={showInfo}
                onClose={() => setShowInfo(false)}
                maxWidthClass="max-w-[340px] sm:max-w-[400px]"
                panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-6 arch-soft-shadow border border-limestone-200/10"
                ariaLabel="Zekât Hakkında"
            >
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-2">
                    Zekât Hakkında
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-5 leading-relaxed">
                    Zekât, hicrî yıl üzerinden bir yıl (havle-i havelân) geçmiş, nisap miktarına (Diyanet 80.18 gr altın veya Hanefi 595 gr gümüş) ulaşan ve borçlar düşüldükten sonra kalan malın %2,5&apos;inin ihtiyaç sahiplerine verilmesidir.
                </p>
                <button
                    type="button"
                    onClick={() => setShowInfo(false)}
                    className="w-full min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[8px] font-semibold text-sm"
                >
                    Anlaşıldı
                </button>
            </PortalDialog>
        </div>
    );
};

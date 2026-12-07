import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Info, TrendingUp, Globe, RefreshCcw, AlertTriangle, Check, X, RotateCcw } from './Icons';
import { useApp } from '../contexts/AppContext';
import { PortalDialog } from './PortalOverlay';
import { buildApiUrl, isApiEndpointAvailable } from '../services/apiClient';

const GoldIngotIcon = ({ size = 24, className = "" }) => (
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

const TurkishLiraIcon = ({ size = 24, className = "" }) => (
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
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

const readCachedGoldPrice = (): { price: number; ts: number | null } => {
    if (typeof window === 'undefined') return { price: 0, ts: null };
    try {
        const cached = localStorage.getItem(GOLD_CACHE_KEY);
        if (!cached) return { price: 0, ts: null };
        const trimmed = cached.trim();
        if (trimmed.startsWith('{')) {
            const parsed = JSON.parse(trimmed) as { price?: unknown; ts?: unknown };
            const p = typeof parsed?.price === 'number' ? parsed.price : parseFloat(String(parsed?.price ?? '0'));
            const ts = typeof parsed?.ts === 'number' && Number.isFinite(parsed.ts) ? parsed.ts : null;
            return !isNaN(p) && p > 0 ? { price: p, ts } : { price: 0, ts: null };
        }
        const parsed = parseFloat(trimmed);
        return !isNaN(parsed) && parsed > 0 ? { price: parsed, ts: null } : { price: 0, ts: null };
    } catch {
        return { price: 0, ts: null };
    }
};

const formatGoldPriceAge = (ts: number | null): string | null => {
    if (!ts) return null;
    const diffMs = Math.max(0, Date.now() - ts);
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    if (hours < 1) return 'Fiyat 1 saatten kısa süre önce alındı';
    if (hours < 24) return `Fiyat ${hours} saat önce alındı`;
    const days = Math.floor(hours / 24);
    return `Fiyat ${days} gün önce alındı`;
};

export const ZakatCalculator: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { vibrationEnabled, registerBackHandler } = useApp();
    const [cash, setCash] = useState<number>(0);
    const [goldGram, setGoldGram] = useState<number>(0);
    const [foreignCurrency, setForeignCurrency] = useState<number>(0);
    const [debts, setDebts] = useState<number>(0);

    const initialCache = readCachedGoldPrice();
    const [goldPrice, setGoldPrice] = useState<number>(initialCache.price);
    const [priceTimestamp, setPriceTimestamp] = useState<number | null>(initialCache.ts);
    const [priceSource, setPriceSource] = useState<'live' | 'cached' | 'manual' | 'error'>('cached');
    const [loadingGold, setLoadingGold] = useState(false);

    const [result, setResult] = useState<{ totalAssets: number; nisapAmount: number; zakatAmount: number; isEligible: boolean } | null>(null);
    const [showInfo, setShowInfo] = useState(false);
    const [showResetModal, setShowResetModal] = useState(false);
    const isMountedRef = useRef(true);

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
            return false;
        });
    }, [registerBackHandler, showResetModal, showInfo]);

    const parsePrice = (val: any): number => {
        if (!val) return 0;
        if (typeof val === 'number') return val;

        let v = val.toString();
        if (v.includes('.') && v.includes(',')) {
            v = v.replace(/\./g, '').replace(',', '.');
        } else if (v.includes(',')) {
            v = v.replace(',', '.');
        }

        const parsed = parseFloat(v);
        return isNaN(parsed) ? 0 : parsed;
    };

    const persistGoldPrice = (price: number, ts = Date.now()) => {
        try {
            localStorage.setItem(GOLD_CACHE_KEY, JSON.stringify({ price, ts }));
        } catch {
            // Storage unavailable
        }
        return ts;
    };

    const activeFetchAbortRef = useRef<AbortController | null>(null);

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

    const fetchGoldPrice = async () => {
        if (!isMountedRef.current) return;
        activeFetchAbortRef.current?.abort();
        const lifecycleController = new AbortController();
        activeFetchAbortRef.current = lifecycleController;
        setLoadingGold(true);

        const applyLivePrice = (price: number, ts = Date.now()) => {
            const rounded = Math.round(price * 100) / 100;
            const savedTs = persistGoldPrice(rounded, ts);
            if (isMountedRef.current) {
                setGoldPrice(rounded);
                setPriceTimestamp(savedTs);
                setPriceSource('live');
            }
        };

        try {
            if (isApiEndpointAvailable()) {
                try {
                    const serverRes = await fetchWithTimeout(
                        buildApiUrl('/api/market/gold'),
                        6500,
                        lifecycleController.signal
                    );
                    if (serverRes.ok) {
                        const payload = await serverRes.json();
                        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
                            const parsedPrice = typeof payload.price === 'number'
                                ? payload.price
                                : parsePrice(payload.price);
                            if (Number.isFinite(parsedPrice) && parsedPrice >= 100 && parsedPrice <= 1000000) {
                                const updatedAt =
                                    typeof payload.updatedAt === 'number' && Number.isFinite(payload.updatedAt)
                                        ? payload.updatedAt
                                        : Date.now();
                                applyLivePrice(parsedPrice, updatedAt);
                                return;
                            }
                        }
                    }
                } catch {
                    if (lifecycleController.signal.aborted) return;
                }
            }

            for (const url of [
                'https://finans.truncgil.com/v4/today.json',
                'https://finans.truncgil.com/today.json',
            ]) {
                if (lifecycleController.signal.aborted) return;
                try {
                    const response = await fetchWithTimeout(url, 5000, lifecycleController.signal);
                    if (response.ok) {
                        const data = await response.json();
                        if (data && typeof data === 'object' && !Array.isArray(data)) {
                            const gold =
                                data["GRA"] ||
                                data["gram-altin"] ||
                                data["Gram Altın"] ||
                                data["altin-gram"] ||
                                data["HAS"] ||
                                data["gram-has-altin"];
                            if (gold && typeof gold === 'object') {
                                const price = gold.Selling ?? gold.Satış ?? gold.satis ?? gold.Buying ?? gold.Alış;
                                const parsedPrice = parsePrice(price);
                                if (Number.isFinite(parsedPrice) && parsedPrice >= 100 && parsedPrice <= 1000000) {
                                    applyLivePrice(parsedPrice);
                                    return;
                                }
                            }
                        }
                    }
                } catch {
                    if (lifecycleController.signal.aborted) return;
                }
            }

            try {
                const spotRes = await fetchWithTimeout(
                    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
                    5000,
                    lifecycleController.signal
                );
                if (spotRes.ok) {
                    const spotData = await spotRes.json();
                    const xauTry = Number(spotData?.xau?.try);
                    if (Number.isFinite(xauTry) && xauTry > 0) {
                        const gramTry = xauTry / 31.1034768;
                        if (Number.isFinite(gramTry) && gramTry >= 100 && gramTry <= 1000000) {
                            applyLivePrice(gramTry);
                            return;
                        }
                    }
                }
            } catch {
                if (lifecycleController.signal.aborted) return;
            }

            throw new Error("Canlı altın kuru alınamadı");
        } catch {
            if (!isMountedRef.current || lifecycleController.signal.aborted) return;
            const cached = readCachedGoldPrice();
            if (cached.price >= 100 && cached.price <= 1000000) {
                setGoldPrice(cached.price);
                setPriceTimestamp(cached.ts);
                setPriceSource('cached');
            } else {
                setPriceSource('error');
            }
        } finally {
            if (activeFetchAbortRef.current === lifecycleController) {
                activeFetchAbortRef.current = null;
            }
            if (isMountedRef.current) {
                setLoadingGold(false);
            }
        }
    };

    useEffect(() => {
        isMountedRef.current = true;
        fetchGoldPrice();
        return () => {
            isMountedRef.current = false;
            activeFetchAbortRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        const currentGoldPrice = goldPrice;
        const safeCash = isNaN(cash) ? 0 : cash;
        const safeForeign = isNaN(foreignCurrency) ? 0 : foreignCurrency;
        const safeGoldGram = isNaN(goldGram) ? 0 : goldGram;
        const safeDebts = isNaN(debts) ? 0 : debts;

        const totalAssets = safeCash + safeForeign + (safeGoldGram * currentGoldPrice);
        const netAssets = totalAssets - safeDebts;
        const nisapAmount = 80.18 * currentGoldPrice; // Diyanet 80.18 gr has altın ölçütü

        const isEligible = currentGoldPrice > 0 && netAssets > 0 && netAssets >= nisapAmount;
        const zakatAmount = isEligible ? netAssets * 0.025 : 0;

        setResult({
            totalAssets: netAssets,
            nisapAmount,
            zakatAmount,
            isEligible
        });
    }, [cash, goldGram, foreignCurrency, debts, goldPrice]);

    const hasAnyValue = cash > 0 || goldGram > 0 || foreignCurrency > 0 || debts > 0;

    const handleReset = () => {
        setCash(0);
        setGoldGram(0);
        setForeignCurrency(0);
        setDebts(0);
        setShowResetModal(false);
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(amount) + " TL";
    };

    const cachedAgeLabel = formatGoldPriceAge(priceTimestamp);
    const isCachedPriceStale =
        priceSource === 'cached' &&
        goldPrice > 0 &&
        (!priceTimestamp || Date.now() - priceTimestamp > TWENTY_FOUR_HOURS_MS);

    const statusLabel =
        priceSource === 'live'
            ? 'Canlı piyasa fiyatı'
            : priceSource === 'cached'
                ? cachedAgeLabel || 'Son kayıtlı fiyat'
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
                        Zekât Hesapla
                    </h2>
                </div>
                <button
                    onClick={() => setShowInfo(!showInfo)}
                    aria-label="Zekât bilgisi"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <Info size={19} />
                </button>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4">
                {/* Result Card */}
                <div
                    className={`rounded-[10px] p-5 border transition-colors arch-soft-shadow ${
                        result?.isEligible
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 text-slate-900 dark:text-slate-100'
                    }`}
                >
                    <div className="text-center mb-4">
                        <p className={`text-xs font-medium ${result?.isEligible ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                            Verilecek Zekât Miktarı
                        </p>
                        <div className="font-display text-3xl sm:text-4xl font-medium mt-1 tabular-nums">
                            {formatCurrency(result?.zakatAmount || 0)}
                        </div>
                    </div>

                    <div
                        className={`rounded-[8px] p-3.5 ${
                            result?.isEligible
                                ? 'bg-black/15'
                                : 'bg-warm-100/80 dark:bg-slate-800/70'
                        }`}
                    >
                        <div className="flex justify-between text-[11px] font-medium mb-1 opacity-80">
                            <span>Mevcut Net Varlık</span>
                            <span>Nisap Sınırı (80.18 gr)</span>
                        </div>
                        <div className="flex justify-between items-baseline mb-2.5 tabular-nums">
                            <span className="text-base font-semibold">
                                {(result?.totalAssets || 0) < 0 ? 'Borç Fazlası (0 TL)' : formatCurrency(result?.totalAssets || 0)}
                            </span>
                            <span className="text-xs font-medium opacity-80">{formatCurrency(result?.nisapAmount || 0)}</span>
                        </div>

                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${result?.isEligible ? 'bg-white/25' : 'bg-slate-200 dark:bg-slate-700'}`}>
                            <div
                                className={`h-full transition-all duration-500 ${
                                    result?.isEligible ? 'bg-white' : 'bg-emerald-600 dark:bg-emerald-500'
                                }`}
                                style={{
                                    width: `${Math.min(100, Math.max(0, ((result?.totalAssets || 0) / (result?.nisapAmount || 1)) * 100))}%`
                                }}
                            />
                        </div>

                        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium">
                            {result?.isEligible ? (
                                <>
                                    <Check size={14} className="text-emerald-200 shrink-0" />
                                    <span>Zekât vecibesi oluşmuştur.</span>
                                </>
                            ) : (
                                <>
                                    <X size={14} className="text-slate-400 shrink-0" />
                                    <span className="text-slate-500 dark:text-slate-400">
                                        {(result?.totalAssets || 0) < 0
                                            ? 'Borçlarınız toplam varlığınızı aşıyor.'
                                            : 'Nisap miktarına henüz ulaşılmadı.'}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>

                    <p
                        className={`mt-3 text-[11px] leading-relaxed text-center ${
                            result?.isEligible ? 'text-emerald-100/90' : 'text-slate-500 dark:text-slate-400'
                        }`}
                    >
                        Bu hesap bilgilendirme amaçlıdır, kesin hüküm için bir âlime/müftülüğe danışın.
                    </p>
                </div>

                {/* Live Gold Price */}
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
                                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">Gram Altın</p>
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
                                value={goldPrice === 0 ? '' : goldPrice}
                                onFocus={(e) => {
                                    const t = e.currentTarget;
                                    setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                                }}
                                onChange={(e) => {
                                    const val = Math.max(0, parseFloat(e.target.value) || 0);
                                    setGoldPrice(val);
                                    if (val > 0) {
                                        const ts = persistGoldPrice(val);
                                        setPriceTimestamp(ts);
                                    }
                                    setPriceSource('manual');
                                }}
                                className="w-24 min-h-[44px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-[8px] py-1.5 px-2.5 text-right font-mono font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600 tabular-nums"
                                placeholder="Fiyat"
                            />
                            <button
                                onClick={fetchGoldPrice}
                                aria-label="Altın fiyatını güncelle"
                                className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition-transform"
                            >
                                <RefreshCcw size={15} className={loadingGold ? "animate-spin" : ""} />
                            </button>
                        </div>
                    </div>

                    {isCachedPriceStale && (
                        <div className="flex items-start gap-2 px-2.5 py-2 rounded-[8px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                            <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                            <span>
                                Kayıtlı altın fiyatı 24 saatten eski olabilir. Güncel piyasa fiyatını yenileyin veya manuel girin.
                            </span>
                        </div>
                    )}
                </div>

                {/* Inputs */}
                <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                        Hesaplama Kalemleri
                    </h3>

                    {[
                        {
                            label: 'Nakit Para (TL)',
                            value: cash,
                            setter: setCash,
                            icon: TurkishLiraIcon,
                            iconBoxClass: 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400',
                            isDebt: false
                        },
                        {
                            label: 'Halis Altın (Gram)',
                            value: goldGram,
                            setter: setGoldGram,
                            icon: GoldIngotIcon,
                            iconBoxClass: 'bg-gold-500/15 text-gold-500 dark:text-gold-400',
                            isDebt: false
                        },
                        {
                            label: 'Döviz ve Diğer (TL)',
                            value: foreignCurrency,
                            setter: setForeignCurrency,
                            icon: Globe,
                            iconBoxClass: 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400',
                            isDebt: false
                        },
                        {
                            label: 'Borçlar (Düşülecek)',
                            value: debts,
                            setter: setDebts,
                            icon: TrendingUp,
                            iconBoxClass: 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400',
                            isDebt: true
                        }
                    ].map((item, idx) => (
                        <div
                            key={idx}
                            className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 px-4 py-3 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-center gap-3.5 focus-within:border-emerald-600 dark:focus-within:border-emerald-500 transition-colors"
                        >
                            <div className={`w-10 h-10 rounded-[7px] flex items-center justify-center shrink-0 ${item.iconBoxClass}`}>
                                <item.icon size={19} className={item.isDebt ? 'rotate-180' : ''} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                                    {item.label}
                                </label>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    enterKeyHint="done"
                                    min="0"
                                    value={item.value || ''}
                                    onFocus={(e) => {
                                        const t = e.currentTarget;
                                        setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                                    }}
                                    onChange={(e) => item.setter(Math.max(0, parseFloat(e.target.value) || 0))}
                                    placeholder="0"
                                    className="w-full bg-transparent font-mono font-semibold text-lg text-slate-900 dark:text-slate-50 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600 tabular-nums leading-tight"
                                />
                            </div>
                        </div>
                    ))}
                </div>

                <button
                    onClick={() => setShowResetModal(true)}
                    disabled={!hasAnyValue}
                    className="w-full min-h-[44px] py-3 rounded-[8px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                    <RotateCcw size={14} /> Bilgileri Sıfırla
                </button>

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
                        Zekât, hicrî yıl üzerinden bir yıl geçmiş, nisap miktarına (Diyanet ölçütü 80.18 gr altın) ulaşan ve borçlar düşüldükten sonra kalan malın %2,5&apos;inin (kırkta bir) ihtiyaç sahiplerine verilmesidir.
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
        </div>
    );
};

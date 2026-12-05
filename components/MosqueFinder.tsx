import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navigation, RefreshCcw, AlertTriangle, ChevronLeft, ExternalLink, MapPin, Mosque as MosqueIcon } from './Icons';
import { useApp } from '../contexts/AppContext';
import { LocationIssueReason } from '../types';
import { TURKEY_CITIES, normalizeTurkishSearch } from '../data/turkey_data';

interface MosqueBase {
    id: string;
    name: string;
    lat: number;
    lon: number;
}

interface MosqueItem extends MosqueBase {
    distance: number;
}

interface MosqueGridCacheEntry {
    key: string;
    lat: number;
    lon: number;
    coveredRadius: number;
    fetchedAt: number;
    items: MosqueBase[];
}

const MOSQUE_CACHE_KEY = 'mosques_grid_cache_v1';
const MOSQUE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MOSQUE_CACHE_MAX_ENTRIES = 12;

const OVERPASS_MIRRORS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const RADIUS_OPTIONS = [
    { label: '2 km', meters: 2000 },
    { label: '5 km', meters: 5000 },
    { label: '10 km', meters: 10000 },
];

const MosqueListSkeleton = () => (
    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[12px] border border-limestone-200/10 arch-soft-shadow flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 w-full">
                    <div className="w-10 h-10 rounded-[8px] bg-warm-100 dark:bg-slate-800 shrink-0" />
                    <div className="flex-1 space-y-2">
                        <div className="h-4 bg-warm-100 dark:bg-slate-800 rounded w-2/3" />
                        <div className="h-3 bg-warm-100 dark:bg-slate-800 rounded w-1/3" />
                    </div>
                </div>
                <div className="w-16 h-10 bg-warm-100 dark:bg-slate-800 rounded-[8px] shrink-0" />
            </div>
        ))}
    </div>
);

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3;
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const dPhi = ((lat2 - lat1) * Math.PI) / 180;
    const dLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
        Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
};

const getGridCacheKey = (lat: number, lon: number) => `${lat.toFixed(2)}_${lon.toFixed(2)}`;

const readCacheEntries = (): MosqueGridCacheEntry[] => {
    try {
        const raw = localStorage.getItem(MOSQUE_CACHE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const now = Date.now();
        return parsed.filter(
            (e): e is MosqueGridCacheEntry =>
                e &&
                typeof e.key === 'string' &&
                typeof e.fetchedAt === 'number' &&
                now - e.fetchedAt < MOSQUE_CACHE_TTL_MS &&
                Array.isArray(e.items)
        );
    } catch {
        return [];
    }
};

const readCachedMosques = (lat: number, lon: number, requestedRadius: number): MosqueBase[] | null => {
    const key = getGridCacheKey(lat, lon);
    const entries = readCacheEntries();
    const match = entries.find((e) => e.key === key && e.coveredRadius >= requestedRadius);
    if (!match) return null;
    if (calculateDistance(lat, lon, match.lat, match.lon) > 650) return null;
    return match.items;
};

const writeCachedMosques = (lat: number, lon: number, coveredRadius: number, items: MosqueBase[]) => {
    try {
        const key = getGridCacheKey(lat, lon);
        const existing = readCacheEntries().filter((e) => e.key !== key);
        const prev = readCacheEntries().find((e) => e.key === key);
        const bestItems =
            prev && prev.coveredRadius > coveredRadius && prev.items.length >= items.length
                ? prev.items
                : items;
        const bestRadius =
            prev && prev.coveredRadius > coveredRadius ? prev.coveredRadius : coveredRadius;

        const nextEntry: MosqueGridCacheEntry = {
            key,
            lat,
            lon,
            coveredRadius: bestRadius,
            fetchedAt: Date.now(),
            items: bestItems.slice(0, 120),
        };
        const nextList = [nextEntry, ...existing].slice(0, MOSQUE_CACHE_MAX_ENTRIES);
        localStorage.setItem(MOSQUE_CACHE_KEY, JSON.stringify(nextList));
    } catch {
        // Storage quota exceeded or unavailable
    }
};

const withDistances = (items: MosqueBase[], originLat: number, originLon: number, maxRadiusMeters: number): MosqueItem[] => {
    const mapped: MosqueItem[] = items.map((m) => ({
        ...m,
        distance: Math.round(calculateDistance(originLat, originLon, m.lat, m.lon)),
    }));
    const filtered = mapped.filter((m) => m.distance <= maxRadiusMeters);
    filtered.sort((a, b) => a.distance - b.distance);
    return filtered;
};

const queryOverpassFast = async (
    url: string,
    query: string,
    controller: AbortController
): Promise<any[]> => {
    const body = `data=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        },
        body,
        signal: controller.signal,
    });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.elements)) {
        throw new Error('Malformed Overpass response');
    }
    return data.elements;
};

const raceOverpassMirrors = async (query: string, timeoutMs = 6000): Promise<any[]> => {
    const controllers = OVERPASS_MIRRORS.map(() => new AbortController());
    const timer = setTimeout(() => {
        controllers.forEach((c) => c.abort());
    }, timeoutMs);

    try {
        const winner = await Promise.any(
            OVERPASS_MIRRORS.map(async (mirror, index) => {
                const elements = await queryOverpassFast(mirror, query, controllers[index]);
                return { index, elements };
            })
        );
        controllers.forEach((c, idx) => {
            if (idx !== winner.index) c.abort();
        });
        return winner.elements;
    } finally {
        clearTimeout(timer);
    }
};

const queryNominatimMosques = async (lat: number, lon: number, radiusMeters: number): Promise<MosqueBase[]> => {
    const latDelta = radiusMeters / 111000;
    const lonDelta = radiusMeters / (111000 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
    const left = (lon - lonDelta).toFixed(5);
    const top = (lat + latDelta).toFixed(5);
    const right = (lon + lonDelta).toFixed(5);
    const bottom = (lat - latDelta).toFixed(5);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
        const params = new URLSearchParams({
            format: 'jsonv2',
            q: 'cami',
            bounded: '1',
            viewbox: `${left},${top},${right},${bottom}`,
            limit: '45',
            'accept-language': 'tr',
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
            signal: controller.signal,
        });
        if (!response.ok) throw new Error('Nominatim error');
        const items = await response.json();
        if (!Array.isArray(items)) return [];

        const seen = new Set<string>();
        const parsed: MosqueBase[] = [];
        for (const item of items) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            const mLat = Number(item.lat);
            const mLon = Number(item.lon);
            if (
                !Number.isFinite(mLat) ||
                !Number.isFinite(mLon) ||
                mLat < -90 ||
                mLat > 90 ||
                mLon < -180 ||
                mLon > 180
            ) {
                continue;
            }
            const dist = calculateDistance(lat, lon, mLat, mLon);
            if (dist > radiusMeters * 1.15) continue;

            const rawName = typeof item.name === 'string' && item.name.trim()
                ? item.name.trim()
                : typeof item.display_name === 'string'
                    ? item.display_name.split(',')[0].trim()
                    : 'Cami';
            const dedupeKey = `${mLat.toFixed(4)}_${mLon.toFixed(4)}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);

            parsed.push({
                id: `nom_${item.place_id || dedupeKey}`,
                name: rawName || 'Cami',
                lat: mLat,
                lon: mLon,
            });
        }
        return parsed;
    } finally {
        clearTimeout(timer);
    }
};

export const MosqueFinder: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { location, openLocationPicker } = useApp();
    const [mosques, setMosques] = useState<MosqueItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorType, setErrorType] = useState<'empty' | 'network' | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [gpsIssue, setGpsIssue] = useState<LocationIssueReason | null>(null);
    const [radiusMeters, setRadiusMeters] = useState<number>(2000);
    const [searchCoords, setSearchCoords] = useState<{ latitude: number; longitude: number } | null>(null);
    const searchSeqRef = useRef(0);

    const resolveFallbackCoords = useCallback(() => {
        if (
            location.coords &&
            Number.isFinite(location.coords.latitude) &&
            Number.isFinite(location.coords.longitude)
        ) {
            return location.coords;
        }
        const cityNorm = normalizeTurkishSearch(location.city || location.name || '');
        const matchedCity = TURKEY_CITIES.find((c) => normalizeTurkishSearch(c.name) === cityNorm);
        if (matchedCity) {
            return { latitude: matchedCity.latitude, longitude: matchedCity.longitude };
        }
        return { latitude: 41.0082, longitude: 28.9784 };
    }, [location.coords?.latitude, location.coords?.longitude, location.city, location.name]);

    const parseOverpassElements = (elements: any[]): MosqueBase[] => {
        const seen = new Set<string>();
        const list: MosqueBase[] = [];

        for (const el of elements) {
            if (!el || typeof el !== 'object' || Array.isArray(el)) continue;
            const mLat = el.lat ?? el.center?.lat;
            const mLon = el.lon ?? el.center?.lon;
            if (
                typeof mLat !== 'number' ||
                typeof mLon !== 'number' ||
                !Number.isFinite(mLat) ||
                !Number.isFinite(mLon) ||
                mLat < -90 ||
                mLat > 90 ||
                mLon < -180 ||
                mLon > 180
            ) {
                continue;
            }

            const dedupeKey = `${mLat.toFixed(4)}_${mLon.toFixed(4)}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);

            const rawName = el.tags?.['name:tr'] || el.tags?.name || el.tags?.alt_name || 'Cami';

            list.push({
                id: `${el.type || 'el'}_${el.id}`,
                name: rawName,
                lat: mLat,
                lon: mLon,
            });
        }

        return list;
    };

    const applyMosqueResults = useCallback(
        (
            baseItems: MosqueBase[],
            lat: number,
            lon: number,
            targetRadius: number,
            allowAutoWiden: boolean,
            coveredRadius: number
        ) => {
            let activeRadius = targetRadius;
            let filtered = withDistances(baseItems, lat, lon, activeRadius);

            if (filtered.length === 0 && allowAutoWiden && activeRadius < 5000 && coveredRadius >= 5000) {
                const widened = withDistances(baseItems, lat, lon, 5000);
                if (widened.length > 0) {
                    activeRadius = 5000;
                    filtered = widened;
                    setRadiusMeters(5000);
                }
            }

            setMosques(filtered);
            if (filtered.length === 0) {
                setErrorType('empty');
                setErrorMessage(
                    `${(activeRadius / 1000).toFixed(0)} km yarıçap içinde kayıtlı cami bulunamadı. Arama alanını genişletebilir veya başka bir şehir seçebilirsiniz.`
                );
            } else {
                setErrorType(null);
                setErrorMessage(null);
            }
        },
        []
    );

    const fetchMosques = useCallback(
        async (
            lat: number,
            lon: number,
            targetRadius: number,
            allowAutoWiden: boolean,
            forceRefresh = false
        ) => {
            const seq = ++searchSeqRef.current;
            setErrorType(null);
            setErrorMessage(null);
            setSearchCoords({ latitude: lat, longitude: lon });

            if (!forceRefresh) {
                const cached = readCachedMosques(lat, lon, targetRadius);
                if (cached) {
                    applyMosqueResults(cached, lat, lon, targetRadius, allowAutoWiden, Math.max(targetRadius, 5000));
                    setLoading(false);
                    return;
                }
            }

            setLoading(true);
            const fetchRadius = Math.max(targetRadius, 5000);
            const query = `[out:json][timeout:8];
(
  nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${fetchRadius},${lat},${lon});
  nwr["building"="mosque"](around:${fetchRadius},${lat},${lon});
);
out center qt 100;`;

            try {
                const elements = await raceOverpassMirrors(query, 6000);
                if (seq !== searchSeqRef.current) return;
                const parsed = parseOverpassElements(elements);
                writeCachedMosques(lat, lon, fetchRadius, parsed);
                applyMosqueResults(parsed, lat, lon, targetRadius, allowAutoWiden, fetchRadius);
            } catch {
                if (seq !== searchSeqRef.current) return;
                try {
                    const fallbackItems = await queryNominatimMosques(lat, lon, fetchRadius);
                    if (seq !== searchSeqRef.current) return;
                    if (fallbackItems.length > 0) {
                        writeCachedMosques(lat, lon, fetchRadius, fallbackItems);
                        applyMosqueResults(fallbackItems, lat, lon, targetRadius, allowAutoWiden, fetchRadius);
                    } else {
                        setMosques([]);
                        setErrorType('network');
                        setErrorMessage(
                            'Harita sunucularına şu an ulaşılamıyor veya yakında kayıtlı cami bulunamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.'
                        );
                    }
                } catch {
                    if (seq !== searchSeqRef.current) return;
                    setMosques([]);
                    setErrorType('network');
                    setErrorMessage(
                        'Camiler listelenirken bağlantı kurulamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.'
                    );
                }
            } finally {
                if (seq === searchSeqRef.current) {
                    setLoading(false);
                }
            }
        },
        [applyMosqueResults]
    );

    const findLocationAndMosques = useCallback(
        (requestedRadius = radiusMeters, forceRefresh = false) => {
            setErrorType(null);
            setErrorMessage(null);
            setGpsIssue(null);
            const fallbackCoords = resolveFallbackCoords();
            const hasSavedCoords = Boolean(
                location.coords &&
                    Number.isFinite(location.coords.latitude) &&
                    Number.isFinite(location.coords.longitude)
            );

            // Start immediately when we already have user coords or cache so search never stalls on GPS
            if (hasSavedCoords) {
                fetchMosques(fallbackCoords.latitude, fallbackCoords.longitude, requestedRadius, true, forceRefresh);
            } else {
                setLoading(true);
            }

            if (!navigator.geolocation) {
                setGpsIssue('unsupported');
                if (!hasSavedCoords) {
                    fetchMosques(fallbackCoords.latitude, fallbackCoords.longitude, requestedRadius, true, forceRefresh);
                }
                return;
            }

            let settled = false;
            const gpsGuard = !hasSavedCoords
                ? setTimeout(() => {
                      if (settled) return;
                      settled = true;
                      setGpsIssue('timeout');
                      fetchMosques(fallbackCoords.latitude, fallbackCoords.longitude, requestedRadius, true, forceRefresh);
                  }, 1800)
                : null;

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    if (gpsGuard) clearTimeout(gpsGuard);
                    setGpsIssue(null);
                    const { latitude, longitude } = position.coords;

                    if (hasSavedCoords) {
                        const moved = calculateDistance(
                            fallbackCoords.latitude,
                            fallbackCoords.longitude,
                            latitude,
                            longitude
                        );
                        if (moved > 400) {
                            fetchMosques(latitude, longitude, requestedRadius, true, forceRefresh);
                        }
                        return;
                    }

                    if (!settled) {
                        settled = true;
                        fetchMosques(latitude, longitude, requestedRadius, true, forceRefresh);
                    }
                },
                (err) => {
                    if (gpsGuard) clearTimeout(gpsGuard);
                    const reason: LocationIssueReason =
                        err.code === 1
                            ? 'permission_denied'
                            : err.code === 3
                                ? 'timeout'
                                : 'position_unavailable';
                    setGpsIssue(reason);
                    if (!hasSavedCoords && !settled) {
                        settled = true;
                        fetchMosques(fallbackCoords.latitude, fallbackCoords.longitude, requestedRadius, true, forceRefresh);
                    }
                },
                { enableHighAccuracy: false, timeout: 1800, maximumAge: 300000 }
            );
        },
        [fetchMosques, location.coords, radiusMeters, resolveFallbackCoords]
    );

    useEffect(() => {
        findLocationAndMosques(radiusMeters, false);
    }, [location.city, location.district, location.coords?.latitude, location.coords?.longitude]);

    const handleRadiusChange = (nextMeters: number) => {
        setRadiusMeters(nextMeters);
        const coords = searchCoords ?? resolveFallbackCoords();
        fetchMosques(coords.latitude, coords.longitude, nextMeters, false, false);
    };

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
            {/* Header */}
            <header
                className="flex items-center justify-between px-3 sm:px-5 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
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
                        Yakınlardaki Camiler
                    </h2>
                </div>
                <button
                    onClick={() => findLocationAndMosques(radiusMeters, true)}
                    disabled={loading}
                    aria-label="Yenile"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <RefreshCcw size={18} className={loading ? 'animate-spin' : ''} />
                </button>
            </header>

            {/* Radius Selector Bar */}
            <div className="px-4 sm:px-5 pt-3 pb-1 shrink-0">
                <div className="grid grid-cols-3 p-1 bg-warm-100 dark:bg-slate-900 rounded-[10px] border border-slate-200/80 dark:border-slate-800 max-w-md mx-auto">
                    {RADIUS_OPTIONS.map((opt) => {
                        const active = radiusMeters === opt.meters;
                        return (
                            <button
                                key={opt.meters}
                                type="button"
                                disabled={loading}
                                onClick={() => handleRadiusChange(opt.meters)}
                                className={`min-h-[44px] rounded-[7px] text-xs font-semibold transition-all ${
                                    active
                                        ? 'bg-warm-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 arch-soft-shadow'
                                        : 'text-slate-600 dark:text-slate-400'
                                }`}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-8">
                {loading ? (
                    <MosqueListSkeleton />
                ) : errorMessage ? (
                    <div className="flex flex-col items-center justify-center text-center px-6 py-12">
                        <div className="w-14 h-14 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 rounded-[10px] flex items-center justify-center mb-4">
                            <AlertTriangle size={26} />
                        </div>
                        <h3 className="font-semibold text-slate-900 dark:text-slate-50 mb-1.5">
                            {errorType === 'empty' ? 'Yakınlarda Cami Bulunamadı' : 'Camiler Listelenemedi'}
                        </h3>
                        <p className="text-slate-500 dark:text-slate-400 text-sm mb-5 max-w-md leading-relaxed">
                            {errorMessage}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2.5">
                            {radiusMeters < 10000 && (
                                <button
                                    type="button"
                                    onClick={() => handleRadiusChange(10000)}
                                    className="min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[8px] font-semibold text-sm active:scale-95 transition-transform"
                                >
                                    10 km Alanında Ara
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => findLocationAndMosques(radiusMeters, true)}
                                className="min-h-[44px] px-5 py-2.5 bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-[8px] font-semibold text-sm active:scale-95 transition-transform"
                            >
                                Tekrar Dene
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    openLocationPicker({
                                        reason: gpsIssue ?? undefined,
                                        subtitle: 'Yakındaki camiler için il ve ilçe seçin',
                                        highlightSearch: true,
                                    })
                                }
                                className="min-h-[44px] px-5 py-2.5 bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-[8px] font-semibold text-sm active:scale-95 transition-transform"
                            >
                                Şehir Seç
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 sm:p-5 space-y-3.5">
                        {gpsIssue && (
                            <div className="p-3 rounded-[10px] bg-amber-50/95 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 flex items-center justify-between gap-3">
                                <div className="flex items-start gap-2 min-w-0">
                                    <MapPin size={15} className="text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                                    <p className="text-xs text-amber-950 dark:text-amber-100 leading-snug">
                                        {gpsIssue === 'permission_denied' ? 'Konum izni kapalı.' : 'Cihaz konumu alınamadı.'}{' '}
                                        <span className="font-semibold">{location.name}</span> merkezine göre listeleniyor.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        openLocationPicker({
                                            reason: gpsIssue,
                                            subtitle: 'Yakındaki camiler için il ve ilçe seçin',
                                            highlightSearch: true,
                                        })
                                    }
                                    className="min-h-[44px] px-3.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all"
                                >
                                    Şehir Seç
                                </button>
                            </div>
                        )}
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1 tabular-nums">
                            {mosques.length} cami listelendi · {(radiusMeters / 1000).toFixed(0)} km yarıçap
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                            {mosques.map((mosque) => {
                                const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mosque.lat},${mosque.lon}&travelmode=walking`;
                                return (
                                    <div
                                        key={mosque.id}
                                        className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow px-3.5 py-3 flex items-center justify-between gap-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-10 h-10 rounded-[8px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                <MosqueIcon size={20} />
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                                    {mosque.name}
                                                </h4>
                                                <div className="flex items-center gap-1 mt-0.5 text-slate-500 dark:text-slate-400 text-xs font-medium tabular-nums">
                                                    <Navigation size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                    <span>
                                                        {mosque.distance < 1000
                                                            ? `${mosque.distance} m`
                                                            : `${(mosque.distance / 1000).toFixed(1)} km`}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <a
                                            href={mapsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={`${mosque.name} yol tarifi`}
                                            className="min-h-[44px] px-3.5 py-2 bg-warm-100 dark:bg-slate-800 rounded-[8px] text-slate-800 dark:text-slate-200 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 transition-colors flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                                        >
                                            <span>Tarif</span>
                                            <ExternalLink size={14} />
                                        </a>
                                    </div>
                                );
                            })}
                        </div>

                        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                            Veriler OpenStreetMap üzerinden sağlanmaktadır.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

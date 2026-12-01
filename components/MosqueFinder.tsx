import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navigation, RefreshCcw, AlertTriangle, ChevronLeft, ExternalLink, MapPin, Mosque as MosqueIcon } from './Icons';
import { useApp } from '../contexts/AppContext';
import { LocationIssueReason } from '../types';
import { TURKEY_CITIES, normalizeTurkishSearch } from '../data/turkey_data';

interface MosqueItem {
    id: string;
    name: string;
    lat: number;
    lon: number;
    distance: number;
}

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
    <div className="space-y-3 p-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
            <div key={i} className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-center justify-between">
                <div className="flex items-center gap-3.5 w-full">
                    <div className="w-11 h-11 rounded-[7px] bg-warm-100 dark:bg-slate-800 shrink-0" />
                    <div className="flex-1 space-y-2">
                        <div className="h-4 bg-warm-100 dark:bg-slate-800 rounded w-2/3" />
                        <div className="h-3 bg-warm-100 dark:bg-slate-800 rounded w-1/3" />
                    </div>
                </div>
                <div className="w-14 h-10 bg-warm-100 dark:bg-slate-800 rounded-[7px] shrink-0" />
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

const queryOverpassWithTimeout = async (url: string, query: string, timeoutMs = 9000): Promise<any[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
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
        return Array.isArray(data?.elements) ? data.elements : [];
    } finally {
        clearTimeout(timer);
    }
};

const queryNominatimMosques = async (lat: number, lon: number, radiusMeters: number): Promise<MosqueItem[]> => {
    const latDelta = radiusMeters / 111000;
    const lonDelta = radiusMeters / (111000 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
    const left = (lon - lonDelta).toFixed(5);
    const top = (lat + latDelta).toFixed(5);
    const right = (lon + lonDelta).toFixed(5);
    const bottom = (lat - latDelta).toFixed(5);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
        const params = new URLSearchParams({
            format: 'jsonv2',
            q: 'cami',
            bounded: '1',
            viewbox: `${left},${top},${right},${bottom}`,
            limit: '35',
            'accept-language': 'tr',
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
            signal: controller.signal,
        });
        if (!response.ok) throw new Error('Nominatim error');
        const items = await response.json();
        if (!Array.isArray(items)) return [];

        const seen = new Set<string>();
        const parsed: MosqueItem[] = [];
        for (const item of items) {
            const mLat = Number(item.lat);
            const mLon = Number(item.lon);
            if (!Number.isFinite(mLat) || !Number.isFinite(mLon)) continue;
            const dist = Math.round(calculateDistance(lat, lon, mLat, mLon));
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
                distance: dist,
            });
        }
        parsed.sort((a, b) => a.distance - b.distance);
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
    const [radiusMeters, setRadiusMeters] = useState<number>(3000);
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

    const parseOverpassElements = (elements: any[], originLat: number, originLon: number): MosqueItem[] => {
        const seen = new Set<string>();
        const list: MosqueItem[] = [];

        for (const el of elements) {
            const mLat = el.lat ?? el.center?.lat;
            const mLon = el.lon ?? el.center?.lon;
            if (
                typeof mLat !== 'number' ||
                typeof mLon !== 'number' ||
                Number.isNaN(mLat) ||
                Number.isNaN(mLon)
            ) {
                continue;
            }

            const dedupeKey = `${mLat.toFixed(4)}_${mLon.toFixed(4)}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);

            const dist = Math.round(calculateDistance(originLat, originLon, mLat, mLon));
            const rawName = el.tags?.['name:tr'] || el.tags?.name || el.tags?.alt_name || 'Cami';

            list.push({
                id: `${el.type || 'el'}_${el.id}`,
                name: rawName,
                lat: mLat,
                lon: mLon,
                distance: dist,
            });
        }

        list.sort((a, b) => a.distance - b.distance);
        return list;
    };

    const fetchMosques = useCallback(async (lat: number, lon: number, targetRadius: number, allowAutoWiden: boolean) => {
        const seq = ++searchSeqRef.current;
        setLoading(true);
        setErrorType(null);
        setErrorMessage(null);
        setSearchCoords({ latitude: lat, longitude: lon });

        const buildOverpassQuery = (radius: number) => `[out:json][timeout:15];
(
  nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lon});
  nwr["building"="mosque"](around:${radius},${lat},${lon});
);
out center 80;`;

        const runMirrorSearch = async (radius: number): Promise<{ items: MosqueItem[]; anySucceeded: boolean }> => {
            const query = buildOverpassQuery(radius);
            for (const mirror of OVERPASS_MIRRORS) {
                try {
                    const elements = await queryOverpassWithTimeout(mirror, query, 9000);
                    return { items: parseOverpassElements(elements, lat, lon), anySucceeded: true };
                } catch {
                    // Try next mirror
                }
            }
            return { items: [], anySucceeded: false };
        };

        try {
            let activeRadius = targetRadius;
            let result = await runMirrorSearch(activeRadius);

            if (seq !== searchSeqRef.current) return;

            if (result.anySucceeded && result.items.length === 0 && allowAutoWiden && activeRadius < 5000) {
                activeRadius = 5000;
                const widened = await runMirrorSearch(activeRadius);
                if (seq !== searchSeqRef.current) return;
                if (widened.anySucceeded) {
                    result = widened;
                    setRadiusMeters(activeRadius);
                }
            }

            if (result.anySucceeded) {
                setMosques(result.items);
                if (result.items.length === 0) {
                    setErrorType('empty');
                    setErrorMessage(`${(activeRadius / 1000).toFixed(0)} km yarıçap içinde kayıtlı cami bulunamadı. Arama alanını genişletebilir veya başka bir şehir seçebilirsiniz.`);
                }
                return;
            }

            // Overpass mirrors unavailable: try Nominatim fallback
            const fallbackItems = await queryNominatimMosques(lat, lon, Math.max(activeRadius, 5000));
            if (seq !== searchSeqRef.current) return;

            setMosques(fallbackItems);
            if (fallbackItems.length === 0) {
                setErrorType('network');
                setErrorMessage('Harita sunucularına şu an ulaşılamıyor veya yakında kayıtlı cami bulunamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.');
            }
        } catch {
            if (seq !== searchSeqRef.current) return;
            setErrorType('network');
            setErrorMessage('Camiler listelenirken bağlantı kurulamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.');
        } finally {
            if (seq === searchSeqRef.current) {
                setLoading(false);
            }
        }
    }, []);

    const findLocationAndMosques = useCallback((requestedRadius = radiusMeters) => {
        setLoading(true);
        setErrorType(null);
        setErrorMessage(null);
        setGpsIssue(null);
        const fallbackCoords = resolveFallbackCoords();

        if (!navigator.geolocation) {
            setGpsIssue('unsupported');
            fetchMosques(fallbackCoords.latitude, fallbackCoords.longitude, requestedRadius, true);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setGpsIssue(null);
                const { latitude, longitude } = position.coords;
                fetchMosques(latitude, longitude, requestedRadius, true);
            },
            (err) => {
                const reason: LocationIssueReason =
                    err.code === 1
                        ? 'permission_denied'
                        : err.code === 3
                            ? 'timeout'
                            : 'position_unavailable';
                setGpsIssue(reason);
                fetchMosques(fallbackCoords.latitude, fallbackCoords.longitude, requestedRadius, true);
            },
            { enableHighAccuracy: false, timeout: 5000, maximumAge: 180000 }
        );
    }, [fetchMosques, radiusMeters, resolveFallbackCoords]);

    useEffect(() => {
        findLocationAndMosques(radiusMeters);
    }, [location.city, location.district, location.coords?.latitude, location.coords?.longitude]);

    const handleRadiusChange = (nextMeters: number) => {
        setRadiusMeters(nextMeters);
        const coords = searchCoords ?? resolveFallbackCoords();
        fetchMosques(coords.latitude, coords.longitude, nextMeters, false);
    };

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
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
                        Yakınlardaki Camiler
                    </h2>
                </div>
                <button
                    onClick={() => findLocationAndMosques(radiusMeters)}
                    disabled={loading}
                    aria-label="Yenile"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <RefreshCcw size={18} className={loading ? 'animate-spin' : ''} />
                </button>
            </header>

            {/* Radius Selector Bar */}
            <div className="px-4 pt-3 pb-1 shrink-0">
                <div className="grid grid-cols-3 p-1 bg-warm-100 dark:bg-slate-900 rounded-[10px] border border-slate-200/80 dark:border-slate-800">
                    {RADIUS_OPTIONS.map((opt) => {
                        const active = radiusMeters === opt.meters;
                        return (
                            <button
                                key={opt.meters}
                                type="button"
                                disabled={loading}
                                onClick={() => handleRadiusChange(opt.meters)}
                                className={`min-h-[38px] rounded-[7px] text-xs font-semibold transition-all ${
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
                        <p className="text-slate-500 dark:text-slate-400 text-sm mb-5 max-w-xs leading-relaxed">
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
                                onClick={() => findLocationAndMosques(radiusMeters)}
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
                    <div className="p-4 space-y-3.5">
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
                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                            {mosques.map((mosque) => {
                                const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mosque.lat},${mosque.lon}&travelmode=walking`;
                                return (
                                    <div
                                        key={mosque.id}
                                        className="px-4 py-3.5 flex items-center justify-between gap-3"
                                    >
                                        <div className="flex items-center gap-3.5 min-w-0">
                                            <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                                <MosqueIcon size={20} />
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                                    {mosque.name}
                                                </h4>
                                                <div className="flex items-center gap-1 mt-0.5 text-slate-500 dark:text-slate-400 text-xs font-medium tabular-nums">
                                                    <Navigation size={12} className="text-emerald-600 dark:text-emerald-400" />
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

                        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                            Veriler OpenStreetMap üzerinden sağlanmaktadır.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

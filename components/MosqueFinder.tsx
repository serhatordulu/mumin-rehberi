import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
    Navigation,
    RefreshCcw,
    AlertTriangle,
    ChevronLeft,
    ExternalLink,
    MapPin,
    Mosque as MosqueIcon,
    Search,
    Heart,
    Map as MapIcon,
    X
} from './Icons';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { useApp } from '../contexts/AppContext';
import { LocationIssueReason } from '../types';
import { TURKEY_CITIES, normalizeTurkishSearch } from '../data/turkey_data';
import { launchExternalUri } from '../services/ratingService';
import { openAppPermissionsSettings, openDeviceLocationSettings } from '../services/appSettingsBridge';

interface MosqueAmenities {
    ablution?: boolean;
    women?: boolean;
    wheelchair?: boolean;
    parking?: boolean;
}

interface MosqueBase {
    id: string;
    name: string;
    lat: number;
    lon: number;
    amenities?: MosqueAmenities;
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
const MOSQUE_FAVORITES_KEY = 'mosque_favorites_v1';
const MOSQUE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MOSQUE_CACHE_MAX_ENTRIES = 12;

const OVERPASS_MIRRORS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

const RADIUS_OPTIONS = [
    { label: '2 km', meters: 2000 },
    { label: '5 km', meters: 5000 },
    { label: '10 km', meters: 10000 }
];

const MosqueListSkeleton = () => (
    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
                key={i}
                className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[12px] border border-limestone-200/10 arch-soft-shadow flex items-center justify-between gap-3"
            >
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

const readFavoriteMosques = (): MosqueBase[] => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(MOSQUE_FAVORITES_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (m): m is MosqueBase =>
                m && typeof m.id === 'string' && typeof m.name === 'string' && typeof m.lat === 'number' && typeof m.lon === 'number'
        );
    } catch {
        return [];
    }
};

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
            prev && prev.coveredRadius > coveredRadius && prev.items.length >= items.length ? prev.items : items;
        const bestRadius = prev && prev.coveredRadius > coveredRadius ? prev.coveredRadius : coveredRadius;

        const nextEntry: MosqueGridCacheEntry = {
            key,
            lat,
            lon,
            coveredRadius: bestRadius,
            fetchedAt: Date.now(),
            items: bestItems.slice(0, 120)
        };
        const nextList = [nextEntry, ...existing].slice(0, MOSQUE_CACHE_MAX_ENTRIES);
        localStorage.setItem(MOSQUE_CACHE_KEY, JSON.stringify(nextList));
    } catch {
        // Storage quota exceeded or unavailable
    }
};

const withDistances = (
    items: MosqueBase[],
    originLat: number,
    originLon: number,
    maxRadiusMeters: number
): MosqueItem[] => {
    const mapped: MosqueItem[] = items.map((m) => ({
        ...m,
        distance: Math.round(calculateDistance(originLat, originLon, m.lat, m.lon))
    }));
    const filtered = mapped.filter((m) => m.distance <= maxRadiusMeters);
    filtered.sort((a, b) => a.distance - b.distance);
    return filtered;
};

const queryOverpassFast = async (url: string, query: string, controller: AbortController): Promise<any[]> => {
    const body = `data=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
        },
        body,
        signal: controller.signal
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
            'accept-language': 'tr'
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
            signal: controller.signal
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

            const rawName =
                typeof item.name === 'string' && item.name.trim()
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
                lon: mLon
            });
        }
        return parsed;
    } finally {
        clearTimeout(timer);
    }
};

export const MosqueFinder: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { location, openLocationPicker, vibrationEnabled } = useApp();
    const [mosques, setMosques] = useState<MosqueItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorType, setErrorType] = useState<'empty' | 'network' | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [gpsIssue, setGpsIssue] = useState<LocationIssueReason | null>(null);
    const [radiusMeters, setRadiusMeters] = useState<number>(2000);
    const [searchCoords, setSearchCoords] = useState<{ latitude: number; longitude: number } | null>(null);

    const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
    const [searchQuery, setSearchQuery] = useState('');
    const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
    const [favorites, setFavorites] = useState<MosqueBase[]>(() => readFavoriteMosques());

    const searchSeqRef = useRef(0);
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const leafletMapRef = useRef<L.Map | null>(null);

    useEffect(() => {
        try {
            localStorage.setItem(MOSQUE_FAVORITES_KEY, JSON.stringify(favorites.slice(0, 100)));
        } catch {
            // Storage unavailable
        }
    }, [favorites]);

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

            const tags = el.tags || {};
            const rawName = tags['name:tr'] || tags.name || tags.alt_name || 'Cami';

            const amenities: MosqueAmenities = {};
            if (
                tags.toilets === 'yes' ||
                tags.ablution === 'yes' ||
                tags['amenity:ablution'] === 'yes' ||
                tags['toilets:access'] === 'yes'
            ) {
                amenities.ablution = true;
            }
            if (tags.female === 'yes' || tags.women === 'yes' || tags['mosque:women_section'] === 'yes') {
                amenities.women = true;
            }
            if (tags.wheelchair === 'yes' || tags.wheelchair === 'limited') {
                amenities.wheelchair = true;
            }
            if (tags.parking && tags.parking !== 'no') {
                amenities.parking = true;
            }

            list.push({
                id: `${el.type || 'el'}_${el.id}`,
                name: rawName,
                lat: mLat,
                lon: mLon,
                amenities: Object.keys(amenities).length > 0 ? amenities : undefined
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
                  }, 5500)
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
                { enableHighAccuracy: false, timeout: 5500, maximumAge: 300000 }
            );
        },
        [fetchMosques, location.coords, radiusMeters, resolveFallbackCoords]
    );

    const pendingSettingsRefreshRef = useRef(false);

    const handleOpenLocationSettings = useCallback((issue?: LocationIssueReason | null) => {
        pendingSettingsRefreshRef.current = true;
        if (issue === 'permission_denied') {
            void openAppPermissionsSettings();
        } else {
            void openDeviceLocationSettings();
        }
    }, []);

    useEffect(() => {
        findLocationAndMosques(radiusMeters, false);
    }, [location.city, location.district, location.coords?.latitude, location.coords?.longitude]);

    useEffect(() => {
        const triggerResumeRefresh = () => {
            if (!pendingSettingsRefreshRef.current) return;
            pendingSettingsRefreshRef.current = false;
            findLocationAndMosques(radiusMeters, true);
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                triggerResumeRefresh();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', triggerResumeRefresh);

        let cancelled = false;
        let listenerHandle: { remove: () => Promise<void> } | null = null;
        if (Capacitor.isNativePlatform()) {
            CapacitorApp.addListener('appStateChange', ({ isActive }) => {
                if (isActive) {
                    triggerResumeRefresh();
                }
            })
                .then((handle) => {
                    if (cancelled) {
                        void handle.remove();
                    } else {
                        listenerHandle = handle;
                    }
                })
                .catch(() => {});
        }

        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', triggerResumeRefresh);
            if (listenerHandle) {
                void listenerHandle.remove();
            }
        };
    }, [findLocationAndMosques, radiusMeters]);

    const handleRadiusChange = (nextMeters: number) => {
        setRadiusMeters(nextMeters);
        const coords = searchCoords ?? resolveFallbackCoords();
        fetchMosques(coords.latitude, coords.longitude, nextMeters, false, false);
    };

    const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

    const toggleFavorite = (mosque: MosqueBase) => {
        setFavorites((prev) => {
            if (prev.some((f) => f.id === mosque.id)) {
                return prev.filter((f) => f.id !== mosque.id);
            }
            const clean: MosqueBase = {
                id: mosque.id,
                name: mosque.name,
                lat: mosque.lat,
                lon: mosque.lon,
                amenities: mosque.amenities
            };
            return [clean, ...prev];
        });
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
    };

    const centerCoords = searchCoords ?? resolveFallbackCoords();

    const displayedMosques = useMemo<MosqueItem[]>(() => {
        const baseList: MosqueItem[] = showFavoritesOnly
            ? favorites
                  .map((f) => ({
                      ...f,
                      distance: Math.round(calculateDistance(centerCoords.latitude, centerCoords.longitude, f.lat, f.lon))
                  }))
                  .sort((a, b) => a.distance - b.distance)
            : mosques;

        const qNorm = normalizeTurkishSearch(searchQuery.trim());
        if (!qNorm) return baseList;
        return baseList.filter((m) => normalizeTurkishSearch(m.name).includes(qNorm));
    }, [showFavoritesOnly, favorites, mosques, searchQuery, centerCoords.latitude, centerCoords.longitude]);

    // Leaflet Map lifecycle
    useEffect(() => {
        if (viewMode !== 'map' || !mapContainerRef.current) return;

        const map = L.map(mapContainerRef.current, {
            center: [centerCoords.latitude, centerCoords.longitude],
            zoom: radiusMeters >= 10000 ? 12 : radiusMeters >= 5000 ? 13 : 14,
            zoomControl: false,
            attributionControl: false
        });
        leafletMapRef.current = map;

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

        L.circle([centerCoords.latitude, centerCoords.longitude], {
            radius: radiusMeters,
            color: '#10b981',
            weight: 1.5,
            fillColor: '#10b981',
            fillOpacity: 0.08
        }).addTo(map);

        const userIcon = L.divIcon({
            className: '',
            iconSize: [26, 26],
            iconAnchor: [13, 13],
            html: `<div style="width:26px;height:26px;border-radius:999px;background:rgba(16,185,129,0.22);display:flex;align-items:center;justify-content:center;"><div style="width:12px;height:12px;border-radius:999px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div></div>`
        });
        L.marker([centerCoords.latitude, centerCoords.longitude], { icon: userIcon }).addTo(map);

        const mosquePinIcon = L.divIcon({
            className: '',
            iconSize: [30, 30],
            iconAnchor: [15, 15],
            html: `<div style="width:30px;height:30px;border-radius:9px;background:#0f172a;border:2px solid #CEB57E;color:#CEB57E;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 3px 10px rgba(0,0,0,0.35);">🕌</div>`
        });

        displayedMosques.forEach((m) => {
            const distText = m.distance < 1000 ? `${m.distance} m` : `${(m.distance / 1000).toFixed(1)} km`;
            const safeName = m.name.replace(/[<>&"']/g, '');
            const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lon}&travelmode=walking`;
            const popupHtml = `<div style="font-family:sans-serif;min-width:140px;">
                <strong style="font-size:13px;color:#0f172a;display:block;margin-bottom:3px;">${safeName}</strong>
                <span style="font-size:11px;color:#475569;display:block;margin-bottom:6px;">Mesafe: ${distText}</span>
                <a href="${mapsUrl}" class="mosque-directions-link" data-maps-url="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:5px 10px;background:#059669;color:#fff;border-radius:6px;text-decoration:none;font-size:11px;font-weight:600;">Yol Tarifi</a>
            </div>`;
            L.marker([m.lat, m.lon], { icon: mosquePinIcon }).addTo(map).bindPopup(popupHtml);
        });

        const handlePopupOpen = (ev: L.PopupEvent) => {
            const popupEl = ev.popup.getElement();
            const link = popupEl?.querySelector<HTMLAnchorElement>('.mosque-directions-link');
            if (!link) return;
            link.onclick = (clickEv) => {
                clickEv.preventDefault();
                const url = link.getAttribute('data-maps-url') || link.href;
                if (url) {
                    launchExternalUri(url);
                }
            };
        };
        map.on('popupopen', handlePopupOpen);

        const t = setTimeout(() => map.invalidateSize(), 120);

        return () => {
            clearTimeout(t);
            map.off('popupopen', handlePopupOpen);
            map.remove();
            leafletMapRef.current = null;
        };
    }, [viewMode, displayedMosques, centerCoords.latitude, centerCoords.longitude, radiusMeters]);

    const renderAmenityChips = (amenities?: MosqueAmenities) => {
        if (!amenities) return null;
        const chips: string[] = [];
        if (amenities.ablution) chips.push('Abdesthane');
        if (amenities.women) chips.push('Kadınlar Bölümü');
        if (amenities.wheelchair) chips.push('Engelli Erişimi');
        if (amenities.parking) chips.push('Otopark');
        if (chips.length === 0) return null;
        return (
            <div className="flex flex-wrap gap-1 mt-1.5">
                {chips.map((c) => (
                    <span
                        key={c}
                        className="px-1.5 py-0.5 rounded-[5px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium border border-emerald-200/70 dark:border-emerald-900/50"
                    >
                        {c}
                    </span>
                ))}
            </div>
        );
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

            {/* Controls: Radius + List/Map + Search + Favorites */}
            <div className="px-4 sm:px-5 pt-3 pb-2 shrink-0 space-y-2">
                <div className="flex items-center gap-2 max-w-2xl mx-auto">
                    <div className="grid grid-cols-3 p-1 bg-warm-100 dark:bg-slate-900 rounded-[10px] border border-slate-200/80 dark:border-slate-800 flex-1">
                        {RADIUS_OPTIONS.map((opt) => {
                            const active = radiusMeters === opt.meters;
                            return (
                                <button
                                    key={opt.meters}
                                    type="button"
                                    disabled={loading || showFavoritesOnly}
                                    onClick={() => handleRadiusChange(opt.meters)}
                                    className={`min-h-[40px] rounded-[7px] text-xs font-semibold transition-all disabled:opacity-50 ${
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

                    <button
                        type="button"
                        onClick={() => setViewMode((v) => (v === 'list' ? 'map' : 'list'))}
                        className={`min-h-[48px] px-3.5 rounded-[10px] border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
                            viewMode === 'map'
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-warm-100 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                    >
                        <MapIcon size={15} />
                        <span>{viewMode === 'map' ? 'Liste' : 'Harita'}</span>
                    </button>
                </div>

                <div className="flex items-center gap-2 max-w-2xl mx-auto">
                    <div className="flex-1 flex items-center gap-2 px-3 min-h-[42px] rounded-[10px] bg-warm-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                        <Search size={15} className="text-slate-400 shrink-0" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cami adıyla ara..."
                            className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Aramayı temizle"
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowFavoritesOnly((v) => !v)}
                        className={`min-h-[42px] px-3 rounded-[10px] border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
                            showFavoritesOnly
                                ? 'bg-rose-600 border-rose-600 text-white'
                                : 'bg-warm-100 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                    >
                        <Heart size={14} className={showFavoritesOnly ? 'fill-current' : ''} />
                        <span>Favori ({favorites.length})</span>
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-8 flex flex-col">
                {loading && !showFavoritesOnly ? (
                    <MosqueListSkeleton />
                ) : errorMessage && !showFavoritesOnly ? (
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
                            {(gpsIssue === 'permission_denied' || gpsIssue === 'position_unavailable') && (
                                <button
                                    type="button"
                                    onClick={() => handleOpenLocationSettings(gpsIssue)}
                                    className="min-h-[44px] px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-[8px] font-semibold text-sm active:scale-95 transition-transform"
                                >
                                    {gpsIssue === 'permission_denied' ? 'İzin Ayarlarını Aç' : 'Konum Ayarlarını Aç'}
                                </button>
                            )}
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
                                        highlightSearch: true
                                    })
                                }
                                className="min-h-[44px] px-5 py-2.5 bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-[8px] font-semibold text-sm active:scale-95 transition-transform"
                            >
                                Şehir Seç
                            </button>
                        </div>
                    </div>
                ) : viewMode === 'map' ? (
                    <div className="flex-1 flex flex-col p-4 sm:p-5 gap-3 min-h-[340px]">
                        <div className="relative flex-1 min-h-[300px] rounded-[14px] overflow-hidden border border-slate-300/80 dark:border-slate-800 bg-slate-900 arch-soft-shadow">
                            <div ref={mapContainerRef} className="w-full h-full touch-none z-10" />
                            <div className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-[8px] bg-slate-950/80 backdrop-blur-md text-white text-[11px] font-medium">
                                {displayedMosques.length} cami haritada gösteriliyor
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 sm:p-5 space-y-3.5">
                        {gpsIssue && (
                            <div className="p-3 rounded-[10px] bg-amber-50/95 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2.5">
                                <div className="flex items-start gap-2 min-w-[180px] flex-1">
                                    <MapPin size={15} className="text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                                    <p className="text-xs text-amber-950 dark:text-amber-100 leading-snug">
                                        {gpsIssue === 'permission_denied'
                                            ? 'Konum izni kapalı. Telefon uygulama ayarlarından açabilirsiniz;'
                                            : 'Telefon konumu alınamadı.'}{' '}
                                        şu an <span className="font-semibold">{location.name}</span> merkezine göre listeleniyor.
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    {(gpsIssue === 'permission_denied' || gpsIssue === 'position_unavailable') && (
                                        <button
                                            type="button"
                                            onClick={() => handleOpenLocationSettings(gpsIssue)}
                                            className="min-h-[40px] px-3 rounded-[8px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all"
                                        >
                                            {gpsIssue === 'permission_denied' ? 'İzin Ayarları' : 'Konum Ayarları'}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openLocationPicker({
                                                reason: gpsIssue,
                                                subtitle: 'Yakındaki camiler için il ve ilçe seçin',
                                                highlightSearch: true
                                            })
                                        }
                                        className="min-h-[40px] px-3 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all"
                                    >
                                        Şehir Seç
                                    </button>
                                </div>
                            </div>
                        )}

                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1 tabular-nums">
                            {showFavoritesOnly
                                ? `${displayedMosques.length} favori cami`
                                : `${displayedMosques.length} cami listelendi · ${(radiusMeters / 1000).toFixed(0)} km yarıçap`}
                        </p>

                        {displayedMosques.length === 0 ? (
                            <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
                                {showFavoritesOnly
                                    ? 'Henüz favorilere eklenen bir cami bulunmuyor.'
                                    : 'Aramanıza uygun cami bulunamadı.'}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                                {displayedMosques.map((mosque) => {
                                    const isFav = favoriteIds.has(mosque.id);
                                    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mosque.lat},${mosque.lon}&travelmode=walking`;
                                    return (
                                        <div
                                            key={mosque.id}
                                            className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow px-3.5 py-3 flex items-center justify-between gap-2.5"
                                        >
                                            <div className="flex items-start gap-3 min-w-0 flex-1">
                                                <div className="w-10 h-10 rounded-[8px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                                    <MosqueIcon size={20} />
                                                </div>
                                                <div className="min-w-0 flex-1">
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
                                                    {renderAmenityChips(mosque.amenities)}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => toggleFavorite(mosque)}
                                                    aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                                                    className={`min-w-[40px] min-h-[44px] rounded-[8px] flex items-center justify-center transition-colors ${
                                                        isFav
                                                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                                                            : 'bg-warm-100 dark:bg-slate-800 text-slate-400 hover:text-rose-500'
                                                    }`}
                                                >
                                                    <Heart size={16} className={isFav ? 'fill-current' : ''} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => launchExternalUri(mapsUrl)}
                                                    aria-label={`${mosque.name} yol tarifi`}
                                                    className="min-h-[44px] px-3 py-2 bg-warm-100 dark:bg-slate-800 rounded-[8px] text-slate-800 dark:text-slate-200 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 transition-colors flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
                                                >
                                                    <span>Tarif</span>
                                                    <ExternalLink size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                            Veriler OpenStreetMap üzerinden sağlanmaktadır.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

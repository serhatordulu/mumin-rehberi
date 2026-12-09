import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { AppTab, ThemeMode, Coordinates, LocationState, SavedLocationEntry, LocationIssueReason } from '../types';
import { TURKEY_CITIES, City, normalizeTurkishSearch, findNearestCity } from '../data/turkey_data';
import { fetchDiyanetDistricts } from '../services/prayerService';
import { requestNativeLocationPermission } from '../services/appSettingsBridge';
import { useKeyboardViewport } from '../hooks/useKeyboardViewport';

export interface OpenLocationPickerOptions {
    reason?: LocationIssueReason | null;
    subtitle?: string;
    highlightSearch?: boolean;
}

interface AppContextType {
    activeTab: AppTab;
    setActiveTab: (tab: AppTab) => void;
    showMenu: boolean;
    setShowMenu: React.Dispatch<React.SetStateAction<boolean>>;
    themeMode: ThemeMode;
    setThemeMode: (mode: ThemeMode) => void;
    isOnline: boolean;
    isKeyboardOpen: boolean;
    location: LocationState;
    recentLocations: SavedLocationEntry[];
    refreshLocation: () => void;
    requestLocationPermission: (options?: { maxCoordWaitMs?: number }) => Promise<{ status: 'granted' | LocationIssueReason; locationName?: string; permissionGranted?: boolean }>;
    setManualLocation: (city: City, district: string, diyanetDistrictId?: string) => Promise<boolean>;
    selectRecentLocation: (entry: SavedLocationEntry) => void;
    locationPickerOpen: boolean;
    locationIssueReason: LocationIssueReason | null;
    locationPickerSubtitle: string;
    locationPickerHighlightSearch: boolean;
    openLocationPicker: (options?: OpenLocationPickerOptions) => void;
    closeLocationPicker: () => void;
    vibrationEnabled: boolean;
    setVibrationEnabled: (enabled: boolean) => void;
    registerBackHandler: (id: string, handler: () => boolean) => () => void;
    triggerBackHandler: () => boolean;
}

const RECENT_LOCATIONS_KEY = 'recent_locations_v1';
const USER_LOCATION_KEY = 'user_location';
const DEFAULT_ISTANBUL_CITY_ID = '539';
const DEFAULT_ISTANBUL_DISTRICT_ID = '9541';

const AppContext = createContext<AppContextType | undefined>(undefined);

const findCityByName = (rawName: string): City | undefined => {
    const normalized = normalizeTurkishSearch(rawName);
    if (!normalized) return undefined;
    return TURKEY_CITIES.find((c) => {
        const cNorm = normalizeTurkishSearch(c.name);
        return cNorm === normalized || normalized.includes(cNorm) || cNorm.includes(normalized);
    });
};

const isWithinTurkeyBounds = (lat: number, lon: number) =>
    lat >= 35.8 && lat <= 42.2 && lon >= 25.6 && lon <= 44.9;

const DEFAULT_LOCATION_SUBTITLE = 'Diyanet verilerine dayalı il ve ilçe seçin';

const mapGeolocationError = (err?: GeolocationPositionError | null): { reason: LocationIssueReason; message: string } => {
    if (!err) {
        return {
            reason: 'position_unavailable',
            message: 'Telefon konumu alınamadı. Doğru vakit ve kıble için şehrinizi manuel seçebilirsiniz.'
        };
    }
    if (err.code === 1) {
        return {
            reason: 'permission_denied',
            message: 'Konum izni kapalı. Telefonunuzun uygulama izin ayarlarından konum iznini açabilir veya şehrinizi seçebilirsiniz.'
        };
    }
    if (err.code === 3) {
        return {
            reason: 'timeout',
            message: 'Konum isteği zaman aşımına uğradı. Telefonunuzun GPS bağlantısını kontrol edip tekrar deneyebilir veya şehrinizi seçebilirsiniz.'
        };
    }
    return {
        reason: 'position_unavailable',
        message: 'Telefonunuzun konum (GPS) servisi kapalı veya sinyal alınamıyor. Konumu açıp tekrar deneyebilir ya da şehrinizi seçebilirsiniz.'
    };
};

const requestGeolocationCoords = (): Promise<GeolocationPosition> =>
    new Promise((resolve, reject) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            reject(null);
            return;
        }
        navigator.geolocation.getCurrentPosition(
            resolve,
            (err) => {
                if (err?.code === 1) {
                    reject(err);
                    return;
                }
                navigator.geolocation.getCurrentPosition(
                    resolve,
                    reject,
                    { enableHighAccuracy: false, timeout: 6500, maximumAge: 300000 }
                );
            },
            { enableHighAccuracy: true, timeout: 6500, maximumAge: 60000 }
        );
    });

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // --- STATE ---
    const [activeTab, setActiveTab] = useState<AppTab>(AppTab.HOME);
    const [showMenu, setShowMenu] = useState(false);
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const isKeyboardOpen = useKeyboardViewport();
    const backHandlersRef = useRef<Array<{ id: string; handler: () => boolean }>>([]);
    const locationRequestIdRef = useRef(0);

    const registerBackHandler = useCallback((id: string, handler: () => boolean) => {
        backHandlersRef.current = [
            ...backHandlersRef.current.filter((item) => item.id !== id),
            { id, handler }
        ];
        return () => {
            backHandlersRef.current = backHandlersRef.current.filter((item) => item.id !== id);
        };
    }, []);

    const triggerBackHandler = useCallback(() => {
        const list = [...backHandlersRef.current].reverse();
        for (const item of list) {
            try {
                if (item.handler()) {
                    return true;
                }
            } catch {
                // Ignore handler error
            }
        }
        return false;
    }, []);

    // Vibration State
    const [vibrationEnabled, setVibrationEnabledState] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            try {
                const saved = localStorage.getItem('vibration_enabled');
                return saved !== 'false';
            } catch {
                return true;
            }
        }
        return true;
    });

    const setVibrationEnabled = useCallback((enabled: boolean) => {
        setVibrationEnabledState(enabled);
        try {
            localStorage.setItem('vibration_enabled', enabled.toString());
        } catch {
            // Storage unavailable
        }
    }, []);

    // Theme State
    const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
        if (typeof window !== 'undefined') {
            try {
                const saved = localStorage.getItem('theme_mode');
                if (saved === 'light' || saved === 'dark' || saved === 'system' || saved === 'dynamic') return saved as ThemeMode;
            } catch {
                return 'system';
            }
        }
        return 'system';
    });

    // Recent Locations State (max 5)
    const [recentLocations, setRecentLocations] = useState<SavedLocationEntry[]>(() => {
        if (typeof window === 'undefined') return [];
        try {
            const raw = localStorage.getItem(RECENT_LOCATIONS_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
        } catch {
            return [];
        }
    });

    const pushRecentLocation = useCallback((entry: SavedLocationEntry) => {
        setRecentLocations((prev) => {
            const entryKey = entry.diyanetDistrictId || normalizeTurkishSearch(entry.name);
            const filtered = prev.filter((item) => {
                const itemKey = item.diyanetDistrictId || normalizeTurkishSearch(item.name);
                return itemKey !== entryKey;
            });
            const next = [{ ...entry, updatedAt: Date.now() }, ...filtered].slice(0, 5);
            try {
                localStorage.setItem(RECENT_LOCATIONS_KEY, JSON.stringify(next));
            } catch {
                // Storage quota unavailable
            }
            return next;
        });
    }, []);

    // --- EFFECTS ---
    useEffect(() => {
        try {
            localStorage.setItem('theme_mode', themeMode);
        } catch {
            // Storage unavailable
        }
        const root = window.document.documentElement;
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

        const applyTheme = (isDark: boolean) => {
            if (isDark) {
                root.classList.add('dark');
                document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#171916');
            } else {
                root.classList.remove('dark');
                document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#E2DBD0');
            }
        };

        if (themeMode === 'system') {
            applyTheme(mediaQuery.matches);
            const handler = (e: MediaQueryListEvent) => applyTheme(e.matches);
            mediaQuery.addEventListener('change', handler);
            return () => mediaQuery.removeEventListener('change', handler);
        } else if (themeMode === 'dynamic') {
            const hour = new Date().getHours();
            applyTheme(hour >= 19 || hour < 6);
            const interval = setInterval(() => {
                const currentHour = new Date().getHours();
                applyTheme(currentHour >= 19 || currentHour < 6);
            }, 60000);
            return () => clearInterval(interval);
        } else {
            applyTheme(themeMode === 'dark');
        }
    }, [themeMode]);

    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    useEffect(() => {
        const handleGlobalClick = (e: MouseEvent) => {
            if (vibrationEnabled && navigator.vibrate) {
                const target = e.target as HTMLElement;
                const interactive = target.closest('button, a, [role="button"], input[type="submit"], input[type="button"]');
                if (interactive) {
                    navigator.vibrate(10);
                }
            }
        };

        window.addEventListener('click', handleGlobalClick, { capture: true });
        return () => window.removeEventListener('click', handleGlobalClick, { capture: true });
    }, [vibrationEnabled]);

    // --- LOCATION LOGIC ---
    const [location, setLocation] = useState<LocationState>({
        name: "Konum Belirleniyor...",
        coords: null,
        loading: true,
        error: null,
        issue: null,
        isFallback: false
    });

    const [locationPickerOpen, setLocationPickerOpen] = useState(false);
    const [locationIssueReason, setLocationIssueReason] = useState<LocationIssueReason | null>(null);
    const [locationPickerSubtitle, setLocationPickerSubtitle] = useState(DEFAULT_LOCATION_SUBTITLE);
    const [locationPickerHighlightSearch, setLocationPickerHighlightSearch] = useState(false);

    const openLocationPicker = useCallback((options?: OpenLocationPickerOptions) => {
        const nextReason = options?.reason !== undefined ? options.reason : null;
        setLocationIssueReason(nextReason);
        setLocationPickerSubtitle(options?.subtitle || DEFAULT_LOCATION_SUBTITLE);
        setLocationPickerHighlightSearch(Boolean(options?.highlightSearch || nextReason));
        setLocationPickerOpen(true);
    }, []);

    const closeLocationPicker = useCallback(() => {
        setLocationPickerOpen(false);
        setLocationPickerHighlightSearch(false);
        setLocationIssueReason(null);
    }, []);

    const resolveDiyanetIdsForCoords = async (
        lat: number,
        lon: number,
        rawDistrict?: string,
        rawProvince?: string
    ): Promise<{
        name: string;
        city?: string;
        district?: string;
        diyanetCityId?: string;
        diyanetDistrictId?: string;
    }> => {
        let matchedCity = rawProvince ? findCityByName(rawProvince) : undefined;
        if (!matchedCity && isWithinTurkeyBounds(lat, lon)) {
            matchedCity = findNearestCity(lat, lon);
        }

        if (!matchedCity) {
            const fallbackLabel = rawDistrict && rawProvince
                ? `${rawDistrict}, ${rawProvince}`
                : rawProvince || rawDistrict || "Mevcut Konum";
            return { name: fallbackLabel, city: rawProvince, district: rawDistrict };
        }

        const districts = await fetchDiyanetDistricts(matchedCity.diyanetCityId, matchedCity.name);
        const normDistrict = normalizeTurkishSearch(rawDistrict || '');

        let chosen = districts.find((d) => {
            const dClean = normalizeTurkishSearch(d.name.replace('(Merkez)', ''));
            return normDistrict && (dClean === normDistrict || dClean.includes(normDistrict) || normDistrict.includes(dClean));
        });

        if (!chosen) {
            chosen = districts.find((d) => d.isCenter) || districts[0];
        }

        const cleanDistrict = chosen?.name || 'Merkez';
        const displayName = chosen?.isCenter || cleanDistrict.includes('(Merkez)')
            ? `${matchedCity.name} (Merkez)`
            : `${cleanDistrict}, ${matchedCity.name}`;

        return {
            name: displayName,
            city: matchedCity.name,
            district: cleanDistrict,
            diyanetCityId: matchedCity.diyanetCityId,
            diyanetDistrictId: chosen?.id || undefined,
        };
    };

    const getCityInfoFromCoords = async (lat: number, lon: number) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10&accept-language=tr`,
                { signal: controller.signal }
            );
            if (!response.ok) throw new Error('Geocoding failed');
            const data = await response.json();
            if (!data || typeof data !== 'object' || Array.isArray(data)) {
                throw new Error('Geçersiz konum yanıtı');
            }
            const address = (data.address && typeof data.address === 'object' && !Array.isArray(data.address)) ? data.address : {};
            const district = address.town || address.city_district || address.district || address.county || "";
            const province = address.province || address.city || address.state || "";
            const countryCode = address.country_code;

            if (countryCode && countryCode !== 'tr') {
                return {
                    name: district && province ? `${district}, ${province}` : province || "Mevcut Konum",
                    city: province,
                    district,
                };
            }

            return await resolveDiyanetIdsForCoords(lat, lon, district, province);
        } catch {
            if (isWithinTurkeyBounds(lat, lon)) {
                return await resolveDiyanetIdsForCoords(lat, lon);
            }
            return { name: "Mevcut Konum" };
        } finally {
            clearTimeout(timer);
        }
    };

    const saveAndApplyLocation = useCallback((nextLoc: LocationState, addToRecent = false) => {
        setLocation(nextLoc);
        try {
            localStorage.removeItem('location_onboarding_skipped');
            localStorage.setItem(USER_LOCATION_KEY, JSON.stringify({
                name: nextLoc.name,
                city: nextLoc.city,
                district: nextLoc.district,
                diyanetCityId: nextLoc.diyanetCityId,
                diyanetDistrictId: nextLoc.diyanetDistrictId,
                coords: nextLoc.coords,
            }));
        } catch {
            // Storage unavailable
        }
        if (addToRecent && nextLoc.coords && nextLoc.city && nextLoc.district) {
            pushRecentLocation({
                name: nextLoc.name,
                city: nextLoc.city,
                district: nextLoc.district,
                diyanetCityId: nextLoc.diyanetCityId,
                diyanetDistrictId: nextLoc.diyanetDistrictId,
                coords: nextLoc.coords,
            });
        }
    }, [pushRecentLocation]);

    const handleLocationFailure = useCallback((
        reason: LocationIssueReason,
        message: string,
        isInitialLoad: boolean
    ) => {
        if (isInitialLoad) {
            const defaultCoords = { latitude: 41.0082, longitude: 28.9784 };
            setLocation({
                name: "İstanbul (Merkez)",
                city: "İstanbul",
                district: "İstanbul (Merkez)",
                diyanetCityId: DEFAULT_ISTANBUL_CITY_ID,
                diyanetDistrictId: DEFAULT_ISTANBUL_DISTRICT_ID,
                coords: defaultCoords,
                loading: false,
                error: message,
                issue: reason,
                isFallback: true
            });
        } else {
            setLocation(prev => {
                const hasCoords = Boolean(prev.coords);
                return {
                    ...prev,
                    name: hasCoords ? prev.name : "İstanbul (Merkez)",
                    city: hasCoords ? prev.city : "İstanbul",
                    district: hasCoords ? prev.district : "İstanbul (Merkez)",
                    diyanetCityId: hasCoords ? prev.diyanetCityId : DEFAULT_ISTANBUL_CITY_ID,
                    diyanetDistrictId: hasCoords ? prev.diyanetDistrictId : DEFAULT_ISTANBUL_DISTRICT_ID,
                    coords: prev.coords ?? { latitude: 41.0082, longitude: 28.9784 },
                    loading: false,
                    error: message,
                    issue: reason,
                    isFallback: !hasCoords || prev.isFallback
                };
            });
        }

        let onboardingCompleted = true;
        try {
            onboardingCompleted = localStorage.getItem('has_seen_onboarding') === 'true';
        } catch {
            onboardingCompleted = true;
        }
        if (!onboardingCompleted) {
            return;
        }

        openLocationPicker({
            reason,
            subtitle: 'Otomatik konum alınamadı — il ve ilçenizi seçin',
            highlightSearch: true
        });
    }, [openLocationPicker]);

    const getUserLocation = useCallback(async (isInitialLoad = false) => {
        const reqId = ++locationRequestIdRef.current;

        setLocation(prev => ({
            ...prev,
            loading: true,
            error: null,
            issue: null,
            name: isInitialLoad ? prev.name : "Konum Güncelleniyor..."
        }));

        if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
            const nativePerm = await requestNativeLocationPermission();
            if (reqId !== locationRequestIdRef.current) return;
            if (nativePerm && nativePerm.status !== 'granted') {
                handleLocationFailure(
                    'permission_denied',
                    'Konum izni kapalı. Telefonunuzun uygulama izin ayarlarından konum iznini açabilir veya şehrinizi seçebilirsiniz.',
                    isInitialLoad
                );
                return;
            }
            if (nativePerm && nativePerm.servicesEnabled === false) {
                handleLocationFailure(
                    'position_unavailable',
                    'Telefonunuzun konum (GPS) servisi kapalı görünüyor. Konumu açıp tekrar deneyebilir ya da şehrinizi seçebilirsiniz.',
                    isInitialLoad
                );
                return;
            }
        }

        if (!navigator.geolocation) {
            if (reqId !== locationRequestIdRef.current) return;
            handleLocationFailure(
                'unsupported',
                'Bu telefonda otomatik konum servisi kullanılamıyor. Şehrinizi aşağıdan seçebilirsiniz.',
                isInitialLoad
            );
            return;
        }

        try {
            const position = await requestGeolocationCoords();
            if (reqId !== locationRequestIdRef.current) return;
            const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
            const resolved = await getCityInfoFromCoords(coords.latitude, coords.longitude);
            if (reqId !== locationRequestIdRef.current) return;
            saveAndApplyLocation({
                ...resolved,
                coords,
                loading: false,
                error: null,
                issue: null,
                isFallback: false
            });
            setLocationIssueReason(null);
            setLocationPickerHighlightSearch(false);
            setLocationPickerOpen(false);
        } catch (err) {
            if (reqId !== locationRequestIdRef.current) return;
            const { reason, message } = mapGeolocationError(err as GeolocationPositionError | null);
            handleLocationFailure(reason, message, isInitialLoad);
        }
    }, [saveAndApplyLocation, handleLocationFailure]);

    const requestLocationPermission = useCallback(async (options?: { maxCoordWaitMs?: number }): Promise<{
        status: 'granted' | LocationIssueReason;
        locationName?: string;
        permissionGranted?: boolean;
    }> => {
        const reqId = ++locationRequestIdRef.current;
        try {
            localStorage.setItem('location_permission_requested', 'true');
        } catch {
            // Storage unavailable
        }

        let nativeGranted = false;
        if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
            const nativePerm = await requestNativeLocationPermission();
            if (nativePerm) {
                if (nativePerm.status !== 'granted') {
                    const deniedMsg = 'Konum izni kapalı. Telefonunuzun uygulama izin ayarlarından konum iznini açabilir veya şehrinizi seçebilirsiniz.';
                    if (reqId === locationRequestIdRef.current) {
                        setLocation(prev => ({
                            ...prev,
                            name: prev.coords ? prev.name : "İstanbul (Merkez)",
                            city: prev.coords ? prev.city : "İstanbul",
                            district: prev.coords ? prev.district : "İstanbul (Merkez)",
                            diyanetCityId: prev.coords ? prev.diyanetCityId : DEFAULT_ISTANBUL_CITY_ID,
                            diyanetDistrictId: prev.coords ? prev.diyanetDistrictId : DEFAULT_ISTANBUL_DISTRICT_ID,
                            coords: prev.coords ?? { latitude: 41.0082, longitude: 28.9784 },
                            loading: false,
                            error: deniedMsg,
                            issue: 'permission_denied',
                            isFallback: !prev.coords || prev.isFallback
                        }));
                    }
                    return { status: 'permission_denied', permissionGranted: false };
                }

                nativeGranted = true;
                try {
                    localStorage.removeItem('location_onboarding_skipped');
                } catch {
                    // Storage unavailable
                }

                if (nativePerm.servicesEnabled === false) {
                    const gpsOffMsg = 'Telefonunuzun konum (GPS) servisi kapalı veya sinyal alınamıyor. Konumu açıp tekrar deneyebilir ya da şehrinizi seçebilirsiniz.';
                    if (reqId === locationRequestIdRef.current) {
                        setLocation(prev => ({
                            ...prev,
                            name: prev.coords ? prev.name : "İstanbul (Merkez)",
                            city: prev.coords ? prev.city : "İstanbul",
                            district: prev.coords ? prev.district : "İstanbul (Merkez)",
                            diyanetCityId: prev.coords ? prev.diyanetCityId : DEFAULT_ISTANBUL_CITY_ID,
                            diyanetDistrictId: prev.coords ? prev.diyanetDistrictId : DEFAULT_ISTANBUL_DISTRICT_ID,
                            coords: prev.coords ?? { latitude: 41.0082, longitude: 28.9784 },
                            loading: false,
                            error: gpsOffMsg,
                            issue: 'position_unavailable',
                            isFallback: !prev.coords || prev.isFallback
                        }));
                    }
                    return { status: 'position_unavailable', permissionGranted: true };
                }
            }
        }

        if (!navigator.geolocation) {
            setLocation(prev => ({
                ...prev,
                name: prev.coords ? prev.name : "İstanbul (Merkez)",
                city: prev.coords ? prev.city : "İstanbul",
                district: prev.coords ? prev.district : "İstanbul (Merkez)",
                diyanetCityId: prev.coords ? prev.diyanetCityId : DEFAULT_ISTANBUL_CITY_ID,
                diyanetDistrictId: prev.coords ? prev.diyanetDistrictId : DEFAULT_ISTANBUL_DISTRICT_ID,
                coords: prev.coords ?? { latitude: 41.0082, longitude: 28.9784 },
                loading: false,
                error: 'Bu telefonda otomatik konum servisi kullanılamıyor. Şehrinizi aşağıdan seçebilirsiniz.',
                issue: 'unsupported',
                isFallback: !prev.coords || prev.isFallback
            }));
            return { status: 'unsupported', permissionGranted: nativeGranted };
        }

        setLocation(prev => ({ ...prev, loading: true, error: null, issue: null }));

        const coordPromise: Promise<{
            status: 'granted' | LocationIssueReason;
            locationName?: string;
            permissionGranted?: boolean;
        }> = (async () => {
            try {
                const position = await requestGeolocationCoords();
                if (reqId !== locationRequestIdRef.current) {
                    return { status: 'granted', permissionGranted: true };
                }
                const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
                const resolved = await getCityInfoFromCoords(coords.latitude, coords.longitude);
                if (reqId !== locationRequestIdRef.current) {
                    return { status: 'granted', locationName: resolved.name, permissionGranted: true };
                }
                saveAndApplyLocation({
                    ...resolved,
                    coords,
                    loading: false,
                    error: null,
                    issue: null,
                    isFallback: false
                });
                return { status: 'granted', locationName: resolved.name, permissionGranted: true };
            } catch (err) {
                const { reason, message } = mapGeolocationError(err as GeolocationPositionError | null);
                const permGranted = nativeGranted || reason !== 'permission_denied';
                if (reqId === locationRequestIdRef.current) {
                    setLocation(prev => ({
                        ...prev,
                        name: prev.coords ? prev.name : "İstanbul (Merkez)",
                        city: prev.coords ? prev.city : "İstanbul",
                        district: prev.coords ? prev.district : "İstanbul (Merkez)",
                        diyanetCityId: prev.coords ? prev.diyanetCityId : DEFAULT_ISTANBUL_CITY_ID,
                        diyanetDistrictId: prev.coords ? prev.diyanetDistrictId : DEFAULT_ISTANBUL_DISTRICT_ID,
                        coords: prev.coords ?? { latitude: 41.0082, longitude: 28.9784 },
                        loading: false,
                        error: message,
                        issue: reason,
                        isFallback: !prev.coords || prev.isFallback
                    }));
                }
                return { status: reason, permissionGranted: permGranted };
            }
        })();

        if (nativeGranted && options?.maxCoordWaitMs && options.maxCoordWaitMs > 0) {
            return await Promise.race([
                coordPromise,
                new Promise<{ status: 'granted'; permissionGranted: true }>((resolve) => {
                    setTimeout(() => resolve({ status: 'granted', permissionGranted: true }), options.maxCoordWaitMs);
                })
            ]);
        }

        return await coordPromise;
    }, [saveAndApplyLocation]);

    const setManualLocation = useCallback(async (city: City, district: string, diyanetDistrictId?: string) => {
        const reqId = ++locationRequestIdRef.current;
        setLocation(prev => ({ ...prev, loading: true, error: null }));

        const cleanDistrict = district.replace(/\s*\(Merkez\)$/i, '').trim();
        const isCenter = district === 'Merkez' || district.includes('(Merkez)') || normalizeTurkishSearch(cleanDistrict) === normalizeTurkishSearch(city.name);

        let resolvedDistrictId = diyanetDistrictId;
        if (!resolvedDistrictId && city.diyanetCityId) {
            try {
                const districts = await fetchDiyanetDistricts(city.diyanetCityId, city.name);
                const centerFallback = districts.find((d) => d.isCenter) || districts[0];
                const match = isCenter
                    ? centerFallback
                    : districts.find((d) => normalizeTurkishSearch(d.name.replace('(Merkez)', '')) === normalizeTurkishSearch(cleanDistrict)) || centerFallback;
                resolvedDistrictId = match?.id || undefined;
            } catch {
                // Keep fallback
            }
        }

        if (reqId !== locationRequestIdRef.current) return false;

        if (isCenter) {
            const coords = { latitude: city.latitude, longitude: city.longitude };
            const fullName = `${city.name} (Merkez)`;
            saveAndApplyLocation({
                name: fullName,
                city: city.name,
                district: fullName,
                diyanetCityId: city.diyanetCityId,
                diyanetDistrictId: resolvedDistrictId,
                coords,
                loading: false,
                error: null,
                issue: null,
                isFallback: false
            }, true);
            setLocationIssueReason(null);
            setLocationPickerHighlightSearch(false);
            return true;
        }

        const query = `${cleanDistrict}, ${city.name}, Turkey`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
                { signal: controller.signal }
            );
            if (!response.ok) throw new Error('Geocoding failed');
            const data = await response.json();
            if (reqId !== locationRequestIdRef.current) return false;
            const parsedLat = Array.isArray(data) && data.length > 0 && data[0] ? parseFloat(data[0].lat) : NaN;
            const parsedLon = Array.isArray(data) && data.length > 0 && data[0] ? parseFloat(data[0].lon) : NaN;
            const coords =
                Number.isFinite(parsedLat) &&
                Number.isFinite(parsedLon) &&
                parsedLat >= -90 &&
                parsedLat <= 90 &&
                parsedLon >= -180 &&
                parsedLon <= 180
                    ? { latitude: parsedLat, longitude: parsedLon }
                    : { latitude: city.latitude, longitude: city.longitude };
            const fullName = `${cleanDistrict}, ${city.name}`;
            saveAndApplyLocation({
                name: fullName,
                city: city.name,
                district: cleanDistrict,
                diyanetCityId: city.diyanetCityId,
                diyanetDistrictId: resolvedDistrictId,
                coords,
                loading: false,
                error: null,
                issue: null,
                isFallback: false
            }, true);
            setLocationIssueReason(null);
            setLocationPickerHighlightSearch(false);
            return true;
        } catch {
            if (reqId !== locationRequestIdRef.current) return false;
            const fallbackCoords = { latitude: city.latitude, longitude: city.longitude };
            const fullName = `${cleanDistrict}, ${city.name}`;
            saveAndApplyLocation({
                name: fullName,
                city: city.name,
                district: cleanDistrict,
                diyanetCityId: city.diyanetCityId,
                diyanetDistrictId: resolvedDistrictId,
                coords: fallbackCoords,
                loading: false,
                error: null,
                issue: null,
                isFallback: false
            }, true);
            setLocationIssueReason(null);
            setLocationPickerHighlightSearch(false);
            return true;
        } finally {
            clearTimeout(timer);
        }
    }, [saveAndApplyLocation]);

    const selectRecentLocation = useCallback((entry: SavedLocationEntry) => {
        const reqId = ++locationRequestIdRef.current;

        saveAndApplyLocation({
            name: entry.name,
            city: entry.city,
            district: entry.district,
            diyanetCityId: entry.diyanetCityId,
            diyanetDistrictId: entry.diyanetDistrictId,
            coords: entry.coords,
            loading: false,
            error: null,
            issue: null,
            isFallback: false
        }, true);
        setLocationIssueReason(null);
        setLocationPickerHighlightSearch(false);

        if (!entry.diyanetDistrictId && entry.coords) {
            resolveDiyanetIdsForCoords(
                entry.coords.latitude,
                entry.coords.longitude,
                entry.district,
                entry.city
            )
                .then((resolved) => {
                    if (reqId !== locationRequestIdRef.current) return;
                    if (resolved.diyanetDistrictId) {
                        saveAndApplyLocation({
                            ...resolved,
                            coords: entry.coords,
                            loading: false,
                            error: null,
                            issue: null,
                            isFallback: false
                        }, true);
                    }
                })
                .catch(() => { /* Keep coordinate fallback */ });
        }
    }, [saveAndApplyLocation]);

    useEffect(() => {
        let savedLocation: string | null = null;
        try {
            savedLocation = localStorage.getItem(USER_LOCATION_KEY);
        } catch {
            savedLocation = null;
        }
        if (savedLocation) {
            try {
                const loc = JSON.parse(savedLocation);
                if (!loc || typeof loc !== 'object' || Array.isArray(loc) || typeof loc.name !== 'string') {
                    throw new Error('Invalid saved location');
                }
                setLocation({
                    name: loc.name,
                    city: typeof loc.city === 'string' ? loc.city : undefined,
                    district: typeof loc.district === 'string' ? loc.district : undefined,
                    diyanetCityId: typeof loc.diyanetCityId === 'string' ? loc.diyanetCityId : undefined,
                    diyanetDistrictId: typeof loc.diyanetDistrictId === 'string' ? loc.diyanetDistrictId : undefined,
                    coords:
                        loc.coords &&
                        typeof loc.coords.latitude === 'number' &&
                        typeof loc.coords.longitude === 'number'
                            ? loc.coords
                            : null,
                    loading: false,
                    error: null
                });

                // Eski sürümden kalan kayıtlarda diyanetDistrictId yoksa arka planda eşleştir
                if (!loc.diyanetDistrictId && loc.coords) {
                    const initReqId = locationRequestIdRef.current;
                    const guessProvince = loc.city || (loc.name?.includes(',') ? loc.name.split(',')[1]?.trim() : loc.name?.replace(/\s*\(.*\)/, '').trim());
                    const guessDistrict = loc.district || (loc.name?.includes(',') ? loc.name.split(',')[0]?.trim() : '');
                    resolveDiyanetIdsForCoords(loc.coords.latitude, loc.coords.longitude, guessDistrict, guessProvince)
                        .then((resolved) => {
                            if (initReqId !== locationRequestIdRef.current) return;
                            if (resolved.diyanetDistrictId) {
                                saveAndApplyLocation({
                                    ...resolved,
                                    coords: loc.coords,
                                    loading: false,
                                    error: null
                                });
                            }
                        })
                        .catch(() => { /* Yedek Metot 13 çalışmaya devam eder */ });
                }
            } catch {
                getUserLocation(true);
            }
        } else {
            let onboardingDone = false;
            let onboardingSkipped = false;
            try {
                onboardingDone = localStorage.getItem('has_seen_onboarding') === 'true';
                onboardingSkipped = localStorage.getItem('location_onboarding_skipped') === 'true';
            } catch {
                onboardingDone = false;
                onboardingSkipped = false;
            }
            if (onboardingDone && !onboardingSkipped) {
                getUserLocation(true);
            } else {
                setLocation({
                    name: "İstanbul (Merkez)",
                    city: "İstanbul",
                    district: "İstanbul (Merkez)",
                    diyanetCityId: DEFAULT_ISTANBUL_CITY_ID,
                    diyanetDistrictId: DEFAULT_ISTANBUL_DISTRICT_ID,
                    coords: { latitude: 41.0082, longitude: 28.9784 },
                    loading: false,
                    error: null,
                    issue: null,
                    isFallback: true
                });
            }
        }
    }, [getUserLocation, saveAndApplyLocation]);

    const setThemeMode = useCallback((mode: ThemeMode) => setThemeModeState(mode), []);
    const refreshLocation = useCallback(() => getUserLocation(false), [getUserLocation]);

    const contextValue = useMemo<AppContextType>(() => ({
        activeTab,
        setActiveTab,
        showMenu,
        setShowMenu,
        themeMode,
        setThemeMode,
        isOnline,
        isKeyboardOpen,
        location,
        recentLocations,
        refreshLocation,
        requestLocationPermission,
        setManualLocation,
        selectRecentLocation,
        locationPickerOpen,
        locationIssueReason,
        locationPickerSubtitle,
        locationPickerHighlightSearch,
        openLocationPicker,
        closeLocationPicker,
        vibrationEnabled,
        setVibrationEnabled,
        registerBackHandler,
        triggerBackHandler
    }), [
        activeTab,
        showMenu,
        themeMode,
        setThemeMode,
        isOnline,
        isKeyboardOpen,
        location,
        recentLocations,
        refreshLocation,
        requestLocationPermission,
        setManualLocation,
        selectRecentLocation,
        locationPickerOpen,
        locationIssueReason,
        locationPickerSubtitle,
        locationPickerHighlightSearch,
        openLocationPicker,
        closeLocationPicker,
        vibrationEnabled,
        setVibrationEnabled,
        registerBackHandler,
        triggerBackHandler
    ]);

    return (
        <AppContext.Provider value={contextValue}>
            {children}
        </AppContext.Provider>
    );
};

export const useApp = () => {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useApp must be used within an AppProvider');
    }
    return context;
};

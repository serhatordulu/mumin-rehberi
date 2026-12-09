import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { Loader2, Navigation, X, Search, ChevronLeft, MapPin, Clock, AlertTriangle, Lock, RefreshCcw, AppIcon } from './Icons';
import { TURKEY_CITIES, City, normalizeTurkishSearch } from '../data/turkey_data';
import { DiyanetDistrict, LocationIssueReason } from '../types';
import { fetchDiyanetDistricts } from '../services/prayerService';
import { useApp } from '../contexts/AppContext';
import { PortalSheet } from './PortalOverlay';
import { openAppPermissionsSettings, openDeviceLocationSettings } from '../services/appSettingsBridge';

const SORTED_TURKEY_CITIES = [...TURKEY_CITIES].sort((a, b) => a.name.localeCompare(b.name, 'tr'));

interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  subtitle?: string;
  issueReason?: LocationIssueReason | null;
  highlightSearch?: boolean;
}

const ISSUE_GUIDANCE: Record<LocationIssueReason, {
  title: string;
  description: string;
  icon: React.ElementType;
}> = {
  permission_denied: {
    title: 'Konum İzni Kapalı',
    description: 'Telefonunuzun uygulama izin ayarlarından konum iznini açabilir veya aşağıdaki arama alanına şehrinizi yazarak devam edebilirsiniz.',
    icon: Lock,
  },
  position_unavailable: {
    title: 'Telefon Konumu Kapalı veya Alınamıyor',
    description: 'Telefonunuzun konum (GPS) servisini açıp tekrar deneyebilir veya aşağıdan ilinizi yazarak manuel seçebilirsiniz.',
    icon: AlertTriangle,
  },
  timeout: {
    title: 'Konum İsteği Zaman Aşımına Uğradı',
    description: 'GPS yanıt vermedi. Aşağıdaki arama kutusuna ilinizi yazarak vakit ve kıble hesaplamalarını hemen başlatabilirsiniz.',
    icon: Clock,
  },
  unsupported: {
    title: 'Otomatik Konum Desteklenmiyor',
    description: 'Doğru vakit ve kıble hesabı için lütfen aşağıdaki arama kutusundan il ve ilçenizi seçin.',
    icon: MapPin,
  },
};

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  isOpen,
  onClose,
  subtitle = 'Diyanet verilerine dayalı il ve ilçe seçin',
  issueReason = null,
  highlightSearch = false,
}) => {
  const { location, recentLocations, refreshLocation, setManualLocation, selectRecentLocation, isKeyboardOpen } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [hasTyped, setHasTyped] = useState(false);
  const [modalView, setModalView] = useState<'cities' | 'districts'>('cities');
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [districts, setDistricts] = useState<DiyanetDistrict[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const pendingSettingsRefreshRef = useRef(false);

  const handleOpenLocationSettings = useCallback((reason?: LocationIssueReason | null) => {
    pendingSettingsRefreshRef.current = true;
    if (reason === 'permission_denied') {
      void openAppPermissionsSettings();
    } else {
      void openDeviceLocationSettings();
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      pendingSettingsRefreshRef.current = false;
      setSearchTerm('');
      setHasTyped(false);
      setModalView('cities');
      setSelectedCity(null);
      setDistricts([]);
      setDistrictsLoading(false);
      setIsApplying(false);
      return;
    }

    setHasTyped(false);

    if ((highlightSearch || issueReason) && modalView === 'cities') {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [isOpen, highlightSearch, issueReason, modalView]);

  useEffect(() => {
    if (!isOpen) return;

    const triggerResumeRefresh = () => {
      if (!pendingSettingsRefreshRef.current) return;
      pendingSettingsRefreshRef.current = false;
      refreshLocation();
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
  }, [isOpen, refreshLocation]);

  const handleCitySelect = async (city: City) => {
    setSelectedCity(city);
    setModalView('districts');
    setSearchTerm('');
    setDistrictsLoading(true);
    try {
      const list = await fetchDiyanetDistricts(city.diyanetCityId, city.name);
      setDistricts(list);
    } finally {
      setDistrictsLoading(false);
    }
  };

  const handleDistrictSelect = async (district: DiyanetDistrict) => {
    if (!selectedCity) return;
    setIsApplying(true);
    await setManualLocation(selectedCity, district.name, district.id || undefined);
    setIsApplying(false);
    onClose();
  };

  const handleModalBack = () => {
    if (modalView === 'districts') {
      setModalView('cities');
      setSelectedCity(null);
      setDistricts([]);
      setSearchTerm('');
    } else {
      onClose();
    }
  };

  const normalizedQuery = normalizeTurkishSearch(searchTerm);

  const { primaryMatchedCities, secondaryMatchedCities } = useMemo(() => {
    if (!isOpen) {
      return { primaryMatchedCities: [] as City[], secondaryMatchedCities: [] as City[] };
    }
    if (!normalizedQuery) {
      return { primaryMatchedCities: SORTED_TURKEY_CITIES, secondaryMatchedCities: [] as City[] };
    }
    const startsWith: City[] = [];
    const containsOnly: City[] = [];
    for (const c of SORTED_TURKEY_CITIES) {
      const norm = normalizeTurkishSearch(c.name);
      if (norm.startsWith(normalizedQuery)) {
        startsWith.push(c);
      } else if (norm.includes(normalizedQuery)) {
        containsOnly.push(c);
      }
    }
    return startsWith.length === 0
      ? { primaryMatchedCities: containsOnly, secondaryMatchedCities: [] as City[] }
      : { primaryMatchedCities: startsWith, secondaryMatchedCities: containsOnly };
  }, [isOpen, normalizedQuery]);

  const filteredDistricts = useMemo(() => {
    if (!isOpen || modalView !== 'districts') return [];
    return districts
      .filter((d) => normalizeTurkishSearch(d.name).includes(normalizedQuery))
      .sort((a, b) => {
        if (normalizedQuery) {
          const aStarts = normalizeTurkishSearch(a.name).startsWith(normalizedQuery) ? 0 : 1;
          const bStarts = normalizeTurkishSearch(b.name).startsWith(normalizedQuery) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        if (a.isCenter && !b.isCenter) return -1;
        if (!a.isCenter && b.isCenter) return 1;
        return a.name.localeCompare(b.name, 'tr');
      });
  }, [isOpen, modalView, districts, normalizedQuery]);

  const isSearchHighlighted = Boolean(
    (highlightSearch || issueReason) && modalView === 'cities' && !hasTyped && !searchTerm
  );
  const guidance = issueReason ? ISSUE_GUIDANCE[issueReason] : null;

  return (
    <PortalSheet
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[260]"
      maxWidthClass="max-w-[480px] sm:max-w-[640px] md:max-w-[760px]"
      heightClass="h-[min(86dvh,calc(var(--vvh,100dvh)-16px))] max-h-full"
      ariaLabel="Şehir Seçimi"
    >
            {/* Header */}
            <div className="px-4 sm:px-5 pt-3 pb-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
              <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between gap-2 mb-3">
                {modalView === 'districts' ? (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      onClick={handleModalBack}
                      aria-label="İllere dön"
                      className="min-w-[44px] min-h-[44px] bg-warm-100 dark:bg-slate-800 rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 active:scale-95 transition-transform"
                    >
                      <AppIcon icon={ChevronLeft} sizeName="md" />
                    </button>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        {selectedCity?.name}
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Diyanet verilerine dayalı ilçeler ({districts.length || '…'})
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 truncate">
                      Şehir Seçimi
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                      {subtitle}
                    </span>
                  </div>
                )}

                <button
                  onClick={onClose}
                  aria-label="Kapat"
                  className="min-w-[44px] min-h-[44px] bg-warm-100 dark:bg-slate-800 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 active:scale-95 transition-transform"
                >
                  <AppIcon icon={X} sizeName="md" />
                </button>
              </div>

              {isSearchHighlighted && (
                <div className="flex items-center gap-1.5 mb-1.5 px-0.5">
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Manuel Şehir Arama · İl adını yazmaya başlayın
                  </span>
                </div>
              )}

              <div className="relative">
                <AppIcon
                  icon={Search}
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors ${
                    isSearchHighlighted
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                  sizeName="sm"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  placeholder={modalView === 'districts' ? 'İlçe ara (ör. Çankaya, Kadıköy, Şile)...' : 'İl ara (ör. Ankara, Antalya, İstanbul)...'}
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (!hasTyped) setHasTyped(true);
                  }}
                  className={`w-full pl-10 pr-10 min-h-[46px] rounded-[10px] outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-sm transition-all ${
                    isSearchHighlighted
                      ? 'bg-warm-50 dark:bg-slate-800 border-2 border-emerald-600 dark:border-emerald-500 ring-4 ring-emerald-500/20 shadow-sm'
                      : 'bg-warm-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-emerald-600'
                  }`}
                />
                {searchTerm && (
                  <button
                    type="button"
                    data-keep-keyboard="true"
                    onClick={() => setSearchTerm('')}
                    aria-label="Aramayı temizle"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <AppIcon icon={X} size={15} />
                  </button>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar overscroll-contain px-4 sm:px-5 py-4 pb-6">
              {isApplying || districtsLoading ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-2.5">
                  <AppIcon icon={Loader2} className="animate-spin text-emerald-600" sizeName="lg" />
                  <p className="text-xs font-medium">
                    {isApplying ? 'Konum ve Diyanet vakitleri güncelleniyor...' : 'Diyanet ilçe verileri yükleniyor...'}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Guided Location Fallback Banner */}
                  {modalView === 'cities' && guidance && !searchTerm && (
                    <div className="p-3.5 rounded-[12px] bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/90 dark:border-amber-800/60 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-[8px] bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                          <AppIcon icon={guidance.icon} size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-semibold text-amber-950 dark:text-amber-100 leading-snug">
                            {guidance.title}
                          </h4>
                          <p className="text-[11px] text-amber-900/85 dark:text-amber-200/85 leading-relaxed mt-0.5">
                            {guidance.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                          1. İl arayın · 2. İlçenizi seçin
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(issueReason === 'permission_denied' || issueReason === 'position_unavailable') && (
                            <button
                              type="button"
                              onClick={() => handleOpenLocationSettings(issueReason)}
                              className="min-h-[36px] px-3 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                            >
                              {issueReason === 'permission_denied' ? 'İzin Ayarlarını Aç' : 'Konum Ayarlarını Aç'}
                            </button>
                          )}
                          {issueReason !== 'unsupported' && (
                            <button
                              type="button"
                              onClick={refreshLocation}
                              disabled={location.loading}
                              className="min-h-[36px] px-3 rounded-[8px] bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                            >
                              <AppIcon
                                icon={location.loading ? Loader2 : RefreshCcw}
                                size={13}
                                className={location.loading ? 'animate-spin' : ''}
                              />
                              <span>{location.loading ? 'Deneniyor...' : 'Tekrar Dene'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {modalView === 'cities' && !guidance && !searchTerm && (
                    <button
                      onClick={refreshLocation}
                      disabled={location.loading}
                      className="w-full min-h-[56px] flex items-center gap-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-75 text-white rounded-[10px] active:scale-[0.99] transition-all text-left arch-soft-shadow"
                    >
                      <div className="w-9 h-9 bg-white/15 rounded-[7px] flex items-center justify-center shrink-0">
                        <AppIcon
                          icon={location.loading ? Loader2 : Navigation}
                          sizeName="sm"
                          className={location.loading ? 'animate-spin' : ''}
                        />
                      </div>
                      <div>
                        <span className="font-semibold text-sm block leading-tight">
                          {location.loading ? 'Cihaz Konumu Alınıyor...' : 'Cihaz Konumunu Kullan'}
                        </span>
                        <span className="text-xs text-white/85">GPS ile en yakın Diyanet ilçesini bul</span>
                      </div>
                    </button>
                  )}

                  {/* Son Seçilen Konumlar */}
                  {modalView === 'cities' && !searchTerm && recentLocations.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 px-0.5">
                        <AppIcon icon={Clock} size={13} className="text-emerald-700 dark:text-emerald-400" />
                        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Son Seçilen Konumlar
                        </h4>
                      </div>
                      <div className="space-y-1.5">
                        {recentLocations.map((entry, idx) => {
                          const isCurrent = location.name === entry.name;
                          return (
                            <button
                              key={`${entry.diyanetDistrictId || entry.name}-${idx}`}
                              onClick={() => {
                                selectRecentLocation(entry);
                                onClose();
                              }}
                              className={`w-full min-h-[46px] px-3.5 py-2 flex items-center justify-between rounded-[10px] border text-left active:scale-[0.99] transition-all ${
                                isCurrent
                                  ? 'bg-emerald-50 dark:bg-emerald-900/25 border-emerald-600/50 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-warm-200/75 dark:bg-slate-800/75 border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-slate-100 hover:border-emerald-500/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <AppIcon
                                  icon={MapPin}
                                  size={14}
                                  className={isCurrent ? 'text-emerald-600 dark:text-emerald-400 shrink-0' : 'text-slate-400 shrink-0'}
                                />
                                <span className="text-sm font-medium truncate">{entry.name}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {modalView === 'cities' ? (
                    <>
                      {!searchTerm && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                            Sık Seçilen İller
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {TURKEY_CITIES.filter((c) => [34, 6, 35, 16, 7, 42].includes(c.id)).map((city) => (
                              <button
                                key={`pop-${city.id}`}
                                onClick={() => handleCitySelect(city)}
                                className="min-h-[48px] px-3.5 flex items-center justify-between bg-warm-200/70 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-800 rounded-[10px] text-sm font-medium text-slate-900 dark:text-slate-100 hover:border-emerald-500/40 active:scale-[0.98] transition-all"
                              >
                                <span className="truncate">{city.name}</span>
                                <span className="text-xs font-mono text-slate-400 tabular-nums ml-1 shrink-0">
                                  {String(city.id).padStart(2, '0')}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                          {normalizedQuery ? `Eşleşen İller (${primaryMatchedCities.length})` : 'Tüm İller (81 İl)'}
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {primaryMatchedCities.length > 0 ? (
                            primaryMatchedCities.map((city) => {
                              const isCurrentCity = location.city === city.name;
                              return (
                                <button
                                  key={city.id}
                                  onClick={() => handleCitySelect(city)}
                                  className={`min-h-[48px] px-3.5 flex items-center justify-between rounded-[10px] border text-sm font-medium active:scale-[0.98] transition-all ${
                                    isCurrentCity
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-emerald-500/40'
                                  }`}
                                >
                                  <span className="truncate">{city.name}</span>
                                  <span className="text-xs font-mono opacity-55 tabular-nums ml-1 shrink-0">
                                    {String(city.id).padStart(2, '0')}
                                  </span>
                                </button>
                              );
                            })
                          ) : (
                            <div className="col-span-full py-10 text-center text-slate-500 text-sm">
                              Aramanızla eşleşen il bulunamadı.
                            </div>
                          )}
                        </div>
                      </div>

                      {secondaryMatchedCities.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                            Diğer Eşleşen İller ({secondaryMatchedCities.length})
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {secondaryMatchedCities.map((city) => {
                              const isCurrentCity = location.city === city.name;
                              return (
                                <button
                                  key={`sec-${city.id}`}
                                  onClick={() => handleCitySelect(city)}
                                  className={`min-h-[48px] px-3.5 flex items-center justify-between rounded-[10px] border text-sm font-medium active:scale-[0.98] transition-all ${
                                    isCurrentCity
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-warm-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-emerald-500/40'
                                  }`}
                                >
                                  <span className="truncate">{city.name}</span>
                                  <span className="text-xs font-mono opacity-55 tabular-nums ml-1 shrink-0">
                                    {String(city.id).padStart(2, '0')}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed px-0.5">
                        Diyanet takviminde merkez metropol ilçeler genellikle <strong className="font-semibold text-slate-700 dark:text-slate-300">{selectedCity?.name} (Merkez)</strong> kodu altında yayımlanır.
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {filteredDistricts.length > 0 ? (
                          filteredDistricts.map((district, idx) => {
                            const isCurrentDistrict =
                              (district.id && location.diyanetDistrictId === district.id) ||
                              (location.city === selectedCity?.name && location.district === district.name);
                            return (
                              <button
                                key={`${district.id || district.name}-${idx}`}
                                onClick={() => handleDistrictSelect(district)}
                                className={`min-h-[48px] px-3 py-2 flex items-center justify-center rounded-[10px] text-sm font-medium border active:scale-[0.98] transition-all text-center ${
                                  isCurrentDistrict
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-warm-200/70 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-emerald-500/40'
                                }`}
                              >
                                <span className="truncate">{district.name}</span>
                              </button>
                            );
                          })
                        ) : (
                          <div className="col-span-full py-12 text-center text-slate-500 text-sm">
                            Aramanızla eşleşen ilçe bulunamadı.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
    </PortalSheet>
  );
};

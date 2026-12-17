import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search,
  Star,
  History,
  Code2,
  X,
  AlertCircle,
  CheckCircle2,
  Info,
  RotateCcw,
  Calculator,
  Building2,
  MapPin,
  FileText,
  LocateFixed,
  Map as MapIcon,
  Bookmark,
} from 'lucide-react';
import type {
  AdminUnit,
  ParcelFeature,
  SavedParcelItem,
  ToastMessage,
  ContractorParams,
  UserLocation,
} from './types/parcel';
import {
  fetchIller,
  fetchIlceler,
  fetchMahalleler,
  queryParcelByAdaParsel,
  queryParcelByCoordinate,
  loadSavedParcels,
  saveParcelsToStorage,
} from './services/tkgmService';
import { ParcelMap } from './components/ParcelMap';
import { ParcelDetailsPanel } from './components/ParcelDetailsPanel';
import { SavedParcelsList } from './components/SavedParcelsList';
import { ContractorCalculatorModal } from './components/ContractorCalculatorModal';

const ISTANBUL_CONTRACTOR_PRESETS = [
  {
    label: 'Kadıköy · Caferağa (Moda)',
    ilId: 342,
    ilceId: 34205,
    mahalleId: 148996,
    ada: '124',
    parsel: '8',
    note: 'Bağdat Caddesi/Moda aksı, kentsel dönüşüm potansiyeli yüksek',
  },
  {
    label: 'Beşiktaş · Levent',
    ilId: 341,
    ilceId: 34108,
    mahalleId: 125358,
    ada: '852',
    parsel: '61',
    note: 'Ticari ve prestijli rezidans imarlı arsa',
  },
  {
    label: 'Fatih · Sultanahmet',
    ilId: 341,
    ilceId: 34116,
    mahalleId: 125033,
    ada: '89',
    parsel: '3',
    note: 'Tarihi yarımada, butik konut/turizm imarlı parsel',
  },
  {
    label: 'Şişli · Teşvikiye',
    ilId: 341,
    ilceId: 34124,
    mahalleId: 149462,
    ada: '830',
    parsel: '2',
    note: 'Nişantaşı çeperi, kat karşılığı yüksek değerli arsa',
  },
];

function isWithinTurkeyBounds(lat: number, lng: number): boolean {
  return lat >= 35.5 && lat <= 42.5 && lng >= 25.5 && lng <= 45.0;
}

export function App() {
  // Top-Tab Full-Screen Module Navigation State
  const [activeModule, setActiveModule] = useState<'harita' | 'sorgu' | 'fizibilite' | 'detay' | 'kayitlar'>('harita');
  const [savedSubTab, setSavedSubTab] = useState<'favorites' | 'history'>('favorites');
  const [inquiryMode, setInquiryMode] = useState<'idari' | 'koordinat'>('idari');
  const [showArchitectureModal, setShowArchitectureModal] = useState<boolean>(false);

  // Admin Hierarchy State
  const [iller, setIller] = useState<AdminUnit[]>([]);
  const [ilceler, setIlceler] = useState<AdminUnit[]>([]);
  const [mahalleler, setMahalleler] = useState<AdminUnit[]>([]);

  const [selectedIlId, setSelectedIlId] = useState<number>(341);
  const [selectedIlceId, setSelectedIlceId] = useState<number>(34116);
  const [selectedMahalleId, setSelectedMahalleId] = useState<number>(125033);
  const [adaNo, setAdaNo] = useState<string>('89');
  const [parselNo, setParselNo] = useState<string>('3');

  // Coordinate inputs
  const [latInput, setLatInput] = useState<string>('41.009200');
  const [lngInput, setLngInput] = useState<string>('28.948100');

  // Map, GPS & Parcel Data State
  const [activeParcel, setActiveParcel] = useState<ParcelFeature | null>(null);
  const [savedParcels, setSavedParcels] = useState<SavedParcelItem[]>([]);
  const [showAllSavedOnMap, setShowAllSavedOnMap] = useState<boolean>(true);
  const [mapClickMode, setMapClickMode] = useState<boolean>(true);
  const [flyToCenter, setFlyToCenter] = useState<{ lat: number; lng: number; zoom: number } | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Close guide modal on Escape
  useEffect(() => {
    if (!showArchitectureModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowArchitectureModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showArchitectureModal]);

  const addToast = useCallback((type: ToastMessage['type'], title: string, description: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const recordQueriedParcel = useCallback(
    (feature: ParcelFeature, defaultFavorite = false, defaultNote?: string, contractorParams?: ContractorParams) => {
      setSavedParcels((prev) => {
        const idx = prev.findIndex((item) => item.feature.properties.id === feature.properties.id);
        let updated: SavedParcelItem[];
        if (idx >= 0) {
          const existing = prev[idx];
          const updatedItem: SavedParcelItem = {
            ...existing,
            savedAt: new Date().toISOString(),
            feature,
            contractorParams: contractorParams || existing.contractorParams,
          };
          updated = [updatedItem, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
        } else {
          const newItem: SavedParcelItem = {
            id: feature.properties.id,
            savedAt: new Date().toISOString(),
            isFavorite: defaultFavorite,
            customNote: defaultNote || '',
            contractorParams,
            feature,
          };
          updated = [newItem, ...prev];
        }
        saveParcelsToStorage(updated);
        return updated;
      });
    },
    []
  );

  // Fallback loader used only if initial browser geolocation is denied/unavailable
  const loadFallbackInitialParcel = useCallback(
    async (existingSaved: SavedParcelItem[]) => {
      if (!mountedRef.current) return;
      if (existingSaved.length > 0) {
        setActiveParcel(existingSaved[0].feature);
        return;
      }
      setIsLoading(true);
      try {
        const firstPreset = ISTANBUL_CONTRACTOR_PRESETS[0];
        const feat = await queryParcelByAdaParsel(firstPreset.mahalleId, firstPreset.ada, firstPreset.parsel);
        if (!mountedRef.current) return;
        const seeded: SavedParcelItem[] = [
          {
            id: feat.properties.id,
            savedAt: new Date().toISOString(),
            isFavorite: true,
            customNote: firstPreset.note,
            feature: feat,
          },
        ];
        setSavedParcels(seeded);
        saveParcelsToStorage(seeded);
        setActiveParcel(feat);
      } catch (seedErr) {
        console.warn('Initial fallback parcel warning:', seedErr);
      } finally {
        if (mountedRef.current) setIsLoading(false);
      }
    },
    []
  );

  // Browser GPS Geolocation Handler (used both on initial app open & on Locate Me button click)
  const locateUserAndQuery = useCallback(
    (options?: { isInitial?: boolean; existingSaved?: SavedParcelItem[] }) => {
      const isInitial = Boolean(options?.isInitial);

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        if (isInitial) {
          loadFallbackInitialParcel(options?.existingSaved || []);
        } else {
          addToast('error', 'Konum Desteklenmiyor', 'Tarayıcınız GPS konum servisini desteklemiyor.');
        }
        return;
      }

      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (!mountedRef.current) return;
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const accuracy = Number(pos.coords.accuracy) || 20;

          setUserLocation({ lat, lng, accuracy, timestamp: Date.now() });
          setLatInput(lat.toFixed(6));
          setLngInput(lng.toFixed(6));
          setFlyToCenter({ lat, lng, zoom: 17 });
          setIsLocating(false);

          if (!isWithinTurkeyBounds(lat, lng)) {
            if (!isInitial) {
              addToast(
                'info',
                'Konumunuz İşaretlendi',
                'Konumunuz Türkiye sınırları dışında görünüyor; haritada konumunuza gidildi.'
              );
            } else if (options?.existingSaved && options.existingSaved.length > 0) {
              setActiveParcel(options.existingSaved[0].feature);
            }
            return;
          }

          setIsLoading(true);
          try {
            const feature = await queryParcelByCoordinate(lat, lng);
            if (!mountedRef.current) return;
            setActiveParcel(feature);
            setAdaNo(feature.properties.adaNo);
            setParselNo(feature.properties.parselNo);
            recordQueriedParcel(feature);
            addToast(
              'success',
              'Konumunuzdaki Parsel Bulundu',
              `${feature.properties.ilceAd} · ${feature.properties.mahalleAd} · Ada ${feature.properties.adaNo} / Parsel ${feature.properties.parselNo}`
            );
          } catch {
            if (!mountedRef.current) return;
            addToast(
              'info',
              'Konumunuz Haritada Açıldı',
              'Bulunduğunuz noktada kayıtlı parsel yok (yol/boşluk olabilir). Yakındaki bir parsele dokunarak sorgulayabilirsiniz.'
            );
          } finally {
            if (mountedRef.current) setIsLoading(false);
          }
        },
        (geoErr) => {
          if (!mountedRef.current) return;
          setIsLocating(false);

          if (isInitial) {
            loadFallbackInitialParcel(options?.existingSaved || []);
            if (geoErr.code === geoErr.PERMISSION_DENIED) {
              addToast(
                'info',
                'Konum İzni Verilmedi',
                'Varsayılan İstanbul haritası açıldı. Konumunuzu kullanmak için sağdaki GPS butonuna dokunabilirsiniz.'
              );
            }
            return;
          }

          let errorMsg = 'Konum bilgisi alınamadı. Lütfen cihaz konum servisini kontrol edin.';
          if (geoErr.code === geoErr.PERMISSION_DENIED) {
            errorMsg = 'Tarayıcı konum izni reddedildi. Tarayıcı adres çubuğundan konum iznini açıp tekrar deneyin.';
          } else if (geoErr.code === geoErr.TIMEOUT) {
            errorMsg = 'GPS konum isteği zaman aşımına uğradı. Açık alanda veya tekrar deneyin.';
          }
          addToast('warning', 'Konum Alınamadı', errorMsg);
        },
        {
          enableHighAccuracy: true,
          timeout: isInitial ? 7500 : 10000,
          maximumAge: isInitial ? 60000 : 0,
        }
      );
    },
    [addToast, loadFallbackInitialParcel, recordQueriedParcel]
  );

  // Initialize provinces, saved history, and open directly from browser GPS location
  useEffect(() => {
    let active = true;
    async function init() {
      const existing = loadSavedParcels();
      if (existing.length > 0) {
        setSavedParcels(existing);
      }

      // Immediately start locating user on first open
      locateUserAndQuery({ isInitial: true, existingSaved: existing });

      try {
        const provinces = await fetchIller();
        if (!active) return;
        setIller(provinces);
      } catch (err: any) {
        if (active) {
          addToast('error', 'Bağlantı Hatası', err.message || 'İl listesi yüklenemedi.');
        }
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [addToast, locateUserAndQuery]);

  // Load Districts when selected province changes
  useEffect(() => {
    if (!selectedIlId) return;
    let active = true;
    fetchIlceler(selectedIlId)
      .then((list) => {
        if (!active) return;
        setIlceler(list);
        if (list.length > 0) {
          setSelectedIlceId((prev) => (list.some((c) => c.id === prev) ? prev : list[0].id));
        }
      })
      .catch(() => {
        if (active) setIlceler([]);
      });
    return () => {
      active = false;
    };
  }, [selectedIlId]);

  // Load Neighborhoods when selected district changes
  useEffect(() => {
    if (!selectedIlceId) return;
    let active = true;
    fetchMahalleler(selectedIlceId)
      .then((list) => {
        if (!active) return;
        setMahalleler(list);
        if (list.length > 0) {
          setSelectedMahalleId((prev) => (list.some((m) => m.id === prev) ? prev : list[0].id));
        }
      })
      .catch(() => {
        if (active) setMahalleler([]);
      });
    return () => {
      active = false;
    };
  }, [selectedIlceId]);

  const handleAdministrativeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMahalleId || !adaNo.trim() || !parselNo.trim()) {
      addToast('warning', 'Eksik Alan', 'Mahalle, Ada ve Parsel numarası zorunludur.');
      return;
    }

    setIsLoading(true);
    try {
      const feature = await queryParcelByAdaParsel(selectedMahalleId, adaNo, parselNo);
      setActiveParcel(feature);
      setLatInput(feature.properties.merkezEnlem.toFixed(6));
      setLngInput(feature.properties.merkezBoylam.toFixed(6));
      recordQueriedParcel(feature);
      setActiveModule('harita');
      addToast(
        'success',
        'Parsel Çizildi',
        `${feature.properties.mahalleAd} Ada ${feature.properties.adaNo} / Parsel ${feature.properties.parselNo}`
      );
    } catch (err: any) {
      addToast('error', 'Sorgulama Hatası', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const executeCoordinateQuery = useCallback(
    async (lat: number, lng: number, switchToMap = false) => {
      setIsLoading(true);
      try {
        const feature = await queryParcelByCoordinate(lat, lng);
        setActiveParcel(feature);
        setLatInput(lat.toFixed(6));
        setLngInput(lng.toFixed(6));
        setAdaNo(feature.properties.adaNo);
        setParselNo(feature.properties.parselNo);
        recordQueriedParcel(feature);
        if (switchToMap) setActiveModule('harita');
        addToast(
          'success',
          'Parsel Tespit Edildi',
          `${feature.properties.ilceAd} · ${feature.properties.mahalleAd} · Ada ${feature.properties.adaNo} / Parsel ${feature.properties.parselNo}`
        );
      } catch (err: any) {
        addToast('error', 'Koordinat Sorgusu', err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [addToast, recordQueriedParcel]
  );

  const handleCoordinateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(latInput.replace(',', '.'));
    const lng = parseFloat(lngInput.replace(',', '.'));
    if (isNaN(lat) || isNaN(lng)) {
      addToast('warning', 'Geçersiz Koordinat', 'Geçerli enlem ve boylam değeri girin.');
      return;
    }
    await executeCoordinateQuery(lat, lng, true);
  };

  const handleLatInputChange = (val: string) => {
    // Support pasting "41.0092, 28.9481" directly from Google Maps
    const parts = val.split(/[,\s]+/).filter(Boolean);
    if (parts.length === 2 && !isNaN(Number(parts[0])) && !isNaN(Number(parts[1]))) {
      setLatInput(parts[0]);
      setLngInput(parts[1]);
      return;
    }
    setLatInput(val);
  };

  const handlePresetClick = async (preset: (typeof ISTANBUL_CONTRACTOR_PRESETS)[number]) => {
    setSelectedIlId(preset.ilId);
    setSelectedIlceId(preset.ilceId);
    setSelectedMahalleId(preset.mahalleId);
    setAdaNo(preset.ada);
    setParselNo(preset.parsel);

    setIsLoading(true);
    try {
      const feature = await queryParcelByAdaParsel(preset.mahalleId, preset.ada, preset.parsel);
      setActiveParcel(feature);
      setLatInput(feature.properties.merkezEnlem.toFixed(6));
      setLngInput(feature.properties.merkezBoylam.toFixed(6));
      recordQueriedParcel(feature, false, preset.note);
      setActiveModule('harita');
      addToast('success', 'Bölge Yüklendi', `${preset.label} · Ada ${preset.ada} / Parsel ${preset.parsel}`);
    } catch (err: any) {
      addToast('error', 'Yükleme Hatası', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleFavorite = (feature: ParcelFeature) => {
    setSavedParcels((prev) => {
      const idx = prev.findIndex((i) => i.feature.properties.id === feature.properties.id);
      let updated: SavedParcelItem[];
      if (idx >= 0) {
        const current = prev[idx];
        const nextFav = !current.isFavorite;
        const newItem = { ...current, isFavorite: nextFav };
        updated = [...prev.slice(0, idx), newItem, ...prev.slice(idx + 1)];
        addToast(nextFav ? 'success' : 'info', nextFav ? 'Favorilere Eklendi' : 'Favorilerden Kaldırıldı', '');
      } else {
        const newItem: SavedParcelItem = {
          id: feature.properties.id,
          savedAt: new Date().toISOString(),
          isFavorite: true,
          feature,
        };
        updated = [newItem, ...prev];
        addToast('success', 'Favorilere Eklendi', '');
      }
      saveParcelsToStorage(updated);
      return updated;
    });
  };

  const handleUpdateNote = (id: string, note: string) => {
    setSavedParcels((prev) => {
      const updated = prev.map((item) => (item.id === id ? { ...item, customNote: note } : item));
      saveParcelsToStorage(updated);
      return updated;
    });
    addToast('success', 'Not Kaydedildi', 'Parsel notunuz güncellendi.');
  };

  const handleSaveContractorParams = (_parcelId: string, params: ContractorParams) => {
    if (!activeParcel) return;
    recordQueriedParcel(activeParcel, false, undefined, params);
    addToast('success', 'Parametreler Kaydedildi', 'İmar emsal, kat karşılığı ve maliyet değerleri saklandı.');
  };

  const handleDeleteItem = (id: string) => {
    setSavedParcels((prev) => {
      const next = prev.filter((i) => i.id !== id);
      saveParcelsToStorage(next);
      return next;
    });
    addToast('info', 'Kayıt Silindi', 'Kayıt yerel listeden kaldırıldı.');
  };

  const handleClearHistory = () => {
    setSavedParcels((prev) => {
      const favs = prev.filter((i) => i.isFavorite);
      saveParcelsToStorage(favs);
      return favs;
    });
    addToast('info', 'Geçmiş Temizlendi', 'Favoriler korunarak geçmiş temizlendi.');
  };

  const currentSavedItem = activeParcel ? savedParcels.find((i) => i.id === activeParcel.properties.id) : undefined;
  const favoriteCount = savedParcels.filter((i) => i.isFavorite).length;

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-slate-900 text-slate-900 overflow-hidden font-sans">
      {/* Compact Brand Header + Full-Width Top Module Tab Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 shrink-0 z-30">
        {/* Top Brand & Context Row */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 h-12 border-b border-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <h1 className="text-sm font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              TKGM Parsel Pro
            </h1>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            {activeParcel && (
              <button
                type="button"
                onClick={() => setActiveModule(activeModule === 'harita' ? 'detay' : 'harita')}
                className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-[11px] font-mono tabular-nums text-slate-100 transition-colors max-w-[175px] sm:max-w-xs"
                title="Aktif parsel özeti"
              >
                <span className="truncate font-semibold">
                  {activeParcel.properties.adaNo}/{activeParcel.properties.parselNo}
                </span>
                <span className="text-slate-500 font-sans">·</span>
                <span className="text-sky-400 shrink-0">{activeParcel.properties.alanFormatted}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveModule('harita');
                locateUserAndQuery({ isInitial: false });
              }}
              disabled={isLocating}
              className="h-8 px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              title="GPS Konumumu Bul"
              aria-label="Konumumu Bul"
            >
              <LocateFixed className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{isLocating ? 'Bulunuyor...' : 'Konumum'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowArchitectureModal(true)}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
              title="Kullanım Rehberi"
              aria-label="Kullanım Rehberi"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Top Module Tabs (5 Equal Full-Screen Modules) */}
        <nav
          aria-label="Ana Modüller"
          className="grid grid-cols-5 max-w-5xl mx-auto w-full"
        >
          {(
            [
              { id: 'harita', label: 'Harita', icon: MapIcon },
              { id: 'sorgu', label: 'Sorgu', icon: Search },
              { id: 'fizibilite', label: 'Fizibilite', icon: Calculator },
              { id: 'detay', label: 'Detay', icon: FileText },
              { id: 'kayitlar', label: 'Kayıtlar', icon: Bookmark, count: savedParcels.length },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveModule(tab.id)}
                className={`relative min-h-[48px] sm:min-h-[44px] px-1 sm:px-3 py-1.5 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'text-white bg-slate-800/70 font-bold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/30 font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                <span className="text-[11px] sm:text-xs leading-tight">
                  {tab.label}
                  {'count' in tab && tab.count > 0 ? (
                    <span className="hidden sm:inline font-mono text-[11px] text-slate-400 ml-1">
                      ({tab.count})
                    </span>
                  ) : null}
                </span>
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-sky-400 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Full-Screen Module Viewport */}
      <main className="flex-1 w-full min-h-0 relative overflow-hidden bg-slate-50">
        {/* MODULE 1: HARİTA (Always mounted for instant Leaflet state & tile retention) */}
        <section
          aria-label="Tam Ekran Harita"
          className={activeModule === 'harita' ? 'h-full w-full flex flex-col' : 'hidden'}
        >
          <ParcelMap
            activeParcel={activeParcel}
            savedParcels={savedParcels}
            showAllSavedOnMap={showAllSavedOnMap}
            onToggleShowAllSaved={() => setShowAllSavedOnMap((v) => !v)}
            mapClickMode={mapClickMode}
            onToggleMapClickMode={() => {
              setMapClickMode((v) => {
                const next = !v;
                addToast(
                  'info',
                  next ? 'Dokun & Sorgula Açık' : 'Gezinme Modu Açık',
                  next
                    ? 'Haritada herhangi bir parsele dokunarak canlı TKGM sorgusu yapabilirsiniz.'
                    : 'Haritayı parsel sorgulamadan rahatça kaydırabilirsiniz.'
                );
                return next;
              });
            }}
            onMapCoordinateQuery={(lat, lng) => executeCoordinateQuery(lat, lng, false)}
            onSelectSavedParcel={(feat) => {
              setActiveParcel(feat);
              setFlyToCenter({
                lat: feat.properties.merkezEnlem,
                lng: feat.properties.merkezBoylam,
                zoom: 18,
              });
            }}
            flyToCenter={flyToCenter}
            userLocation={userLocation}
            isLocating={isLocating}
            onLocateUser={() => locateUserAndQuery({ isInitial: false })}
            onOpenContractorModal={() => setActiveModule('fizibilite')}
            onOpenDetails={() => setActiveModule('detay')}
            onToggleFavorite={handleToggleFavorite}
            isFavorite={Boolean(currentSavedItem?.isFavorite)}
            isLoading={isLoading}
            isVisible={activeModule === 'harita'}
          />
        </section>

        {/* MODULE 2: SORGU (Full-Screen Ada/Parsel & Koordinat Inquiry) */}
        {activeModule === 'sorgu' && (
          <section
            aria-label="Parsel Sorgulama"
            className="h-full w-full overflow-y-auto overscroll-contain bg-slate-50 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-4">
              {activeParcel && (
                <div className="p-3.5 bg-slate-900 text-white rounded-2xl flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] text-sky-400 font-semibold truncate">
                      Aktif Parsel · {activeParcel.properties.ilceAd} / {activeParcel.properties.mahalleAd}
                    </div>
                    <div className="text-sm font-bold font-mono tabular-nums truncate">
                      Ada {activeParcel.properties.adaNo} / Parsel {activeParcel.properties.parselNo} ·{' '}
                      {activeParcel.properties.alanFormatted}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveModule('harita')}
                      className="min-h-[38px] px-3 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors whitespace-nowrap"
                    >
                      Harita
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModule('fizibilite')}
                      className="min-h-[38px] px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors whitespace-nowrap"
                    >
                      Fizibilite
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Ada / Parsel Sorgulama</h2>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setInquiryMode('idari')}
                      className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        inquiryMode === 'idari' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                      }`}
                    >
                      İdari
                    </button>
                    <button
                      type="button"
                      onClick={() => setInquiryMode('koordinat')}
                      className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        inquiryMode === 'koordinat' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                      }`}
                    >
                      Koordinat
                    </button>
                  </div>
                </div>

                {inquiryMode === 'idari' ? (
                  <form onSubmit={handleAdministrativeSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Bölge / İl
                      </label>
                      <select
                        value={selectedIlId}
                        onChange={(e) => {
                          const id = Number(e.target.value);
                          setSelectedIlId(id);
                          const found = iller.find((x) => x.id === id);
                          if (found) setFlyToCenter({ lat: found.lat, lng: found.lng, zoom: found.zoom || 12 });
                        }}
                        className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                      >
                        {iller.map((il) => (
                          <option key={il.id} value={il.id}>
                            {il.text}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">İlçe</label>
                        <select
                          value={selectedIlceId}
                          onChange={(e) => {
                            const id = Number(e.target.value);
                            setSelectedIlceId(id);
                            const f = ilceler.find((x) => x.id === id);
                            if (f) setFlyToCenter({ lat: f.lat, lng: f.lng, zoom: f.zoom || 13 });
                          }}
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                        >
                          {ilceler.map((ilce) => (
                            <option key={ilce.id} value={ilce.id}>
                              {ilce.text}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Mahalle</label>
                        <select
                          value={selectedMahalleId}
                          onChange={(e) => {
                            const id = Number(e.target.value);
                            setSelectedMahalleId(id);
                            const f = mahalleler.find((x) => x.id === id);
                            if (f) setFlyToCenter({ lat: f.lat, lng: f.lng, zoom: f.zoom || 15 });
                          }}
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                        >
                          {mahalleler.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.text}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Ada No</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={adaNo}
                          onChange={(e) => setAdaNo(e.target.value)}
                          placeholder="89"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Parsel No</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={parselNo}
                          onChange={(e) => setParselNo(e.target.value)}
                          placeholder="3"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-1 min-h-[46px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <Search className="w-4 h-4" />
                        <span>{isLoading ? 'Sorgulanıyor...' : 'Parseli Sorgula & Haritada Göster'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModule('harita');
                          locateUserAndQuery({ isInitial: false });
                        }}
                        disabled={isLocating}
                        className="min-h-[46px] px-3.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                        title="GPS Konumumdaki Parseli Bul"
                      >
                        <LocateFixed className="w-4 h-4 text-blue-600" />
                        <span className="hidden sm:inline">Konumum</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdaNo('89');
                          setParselNo('3');
                        }}
                        className="min-w-[46px] min-h-[46px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
                        title="Formu Sıfırla"
                        aria-label="Formu Sıfırla"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleCoordinateSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Enlem (Lat)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={latInput}
                          onChange={(e) => handleLatInputChange(e.target.value)}
                          placeholder="41.009200"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Boylam (Lng)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={lngInput}
                          onChange={(e) => setLngInput(e.target.value)}
                          placeholder="28.948100"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          required
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      İpucu: Google Haritalar&apos;dan kopyalanan &quot;41.0092, 28.9481&quot; metnini doğrudan Enlem kutusuna yapıştırabilirsiniz.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="flex-1 min-h-[46px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap"
                      >
                        <MapPin className="w-4 h-4" />
                        <span>{isLoading ? 'Aranıyor...' : 'Koordinattan Bul'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModule('harita');
                          locateUserAndQuery({ isInitial: false });
                        }}
                        disabled={isLocating}
                        className="min-h-[46px] flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                      >
                        <LocateFixed className="w-4 h-4 text-blue-600" />
                        <span>GPS Al</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Quick Regional Presets */}
                <div className="pt-3 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-600 block mb-2.5">
                    Hızlı İstanbul Bölgeleri
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ISTANBUL_CONTRACTOR_PRESETS.map((preset) => (
                      <button
                        key={`${preset.mahalleId}-${preset.ada}-${preset.parsel}`}
                        type="button"
                        onClick={() => handlePresetClick(preset)}
                        className="min-h-[48px] text-left px-3 py-2.5 text-xs bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-xl transition-colors truncate"
                      >
                        <span className="font-semibold text-slate-800 block truncate">{preset.label}</span>
                        <span className="font-mono tabular-nums text-[11px] text-blue-600">
                          Ada {preset.ada} / Parsel {preset.parsel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* MODULE 3: FİZİBİLİTE (Full-Screen Urban Renewal & Proposal Calculator) */}
        {activeModule === 'fizibilite' && (
          <section aria-label="Kentsel Dönüşüm Fizibilitesi" className="h-full w-full flex flex-col">
            {activeParcel ? (
              <ContractorCalculatorModal
                key={activeParcel.properties.id}
                parcel={activeParcel}
                initialParams={currentSavedItem?.contractorParams}
                onSaveParams={handleSaveContractorParams}
                embedded
              />
            ) : (
              <div className="h-full flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-xs">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                    <Calculator className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Fizibilite İçin Parsel Seçin</h2>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      Kentsel dönüşüm maliyet, kat karşılığı ve teklif fiyatını hesaplamak için önce haritadan bir parsele dokunun veya Ada/Parsel sorgusu yapın.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveModule('harita')}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                    >
                      Haritadan Seç
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModule('sorgu')}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors"
                    >
                      Ada/Parsel Sorgula
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* MODULE 4: DETAY & ZEMİN (Full-Screen Geotechnical & Cadastral Details) */}
        {activeModule === 'detay' && (
          <section
            aria-label="Parsel Detay ve Zemin Analizi"
            className="h-full w-full overflow-y-auto overscroll-contain bg-slate-50 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
              <ParcelDetailsPanel
                parcel={activeParcel}
                isFavorite={Boolean(currentSavedItem?.isFavorite)}
                customNote={currentSavedItem?.customNote || ''}
                contractorParams={currentSavedItem?.contractorParams}
                onToggleFavorite={handleToggleFavorite}
                onUpdateNote={handleUpdateNote}
                onOpenContractorModal={() => setActiveModule('fizibilite')}
                onNotify={addToast}
              />
            </div>
          </section>
        )}

        {/* MODULE 5: KAYITLAR (Full-Screen Favoriler & Geçmiş) */}
        {activeModule === 'kayitlar' && (
          <section
            aria-label="Kayıtlı Parseller ve Geçmiş"
            className="h-full w-full overflow-y-auto overscroll-contain bg-slate-50 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-slate-200 rounded-2xl shadow-2xs">
                <button
                  type="button"
                  onClick={() => setSavedSubTab('favorites')}
                  className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    savedSubTab === 'favorites'
                      ? 'bg-slate-900 text-white font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${savedSubTab === 'favorites' ? 'text-amber-400' : 'text-amber-500'}`} />
                  <span>Favoriler ({favoriteCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSavedSubTab('history')}
                  className={`min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                    savedSubTab === 'history'
                      ? 'bg-slate-900 text-white font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Geçmiş ({savedParcels.length})</span>
                </button>
              </div>

              <SavedParcelsList
                mode={savedSubTab}
                items={savedParcels}
                activeParcelId={activeParcel?.properties.id}
                onSelectParcel={(feat) => {
                  setActiveParcel(feat);
                  setFlyToCenter({
                    lat: feat.properties.merkezEnlem,
                    lng: feat.properties.merkezBoylam,
                    zoom: 18,
                  });
                  setActiveModule('harita');
                }}
                onToggleFavorite={handleToggleFavorite}
                onDeleteItem={handleDeleteItem}
                onClearHistory={handleClearHistory}
                onSwitchToInquiry={() => setActiveModule('sorgu')}
                onOpenContractorModalForParcel={(feat) => {
                  setActiveParcel(feat);
                  setActiveModule('fizibilite');
                }}
              />
            </div>
          </section>
        )}
      </main>

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-[1500] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 p-3.5 bg-slate-900 text-white border border-slate-700 rounded-2xl shadow-2xl"
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
            {t.type === 'warning' && <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />}
            {t.type === 'error' && <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{t.description}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="Bildirimi Kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Usage Guide Modal */}
      {showArchitectureModal && (
        <div
          className="fixed inset-0 z-[1600] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowArchitectureModal(false);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[85dvh] flex flex-col overflow-hidden shadow-2xl text-slate-900">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">Kullanım Rehberi</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowArchitectureModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700 leading-relaxed">
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1">01. Otomatik GPS Konum & Haritadan Parsel Seçimi</h3>
                <p>
                  Uygulama ilk açılışta tarayıcı konum izninizle bulunduğunuz konumu haritada işaretler ve altınızdaki TKGM parselini otomatik getirir. Harita üzerindeki sağ GPS butonuyla istediğiniz an konumunuzu yenileyebilir veya doğrudan herhangi bir parsele dokunabilirsiniz.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1">02. Köşe Koordinatları & Cephe Uzunlukları</h3>
                <p>
                  Resmi TKGM MEGSİS sınırlarından gelen her köşe kırığı (K1→K2...) metre cinsinden kenar uzunluğuyla birlikte hesaplanır ve tek tıkla CSV (Excel/NetCAD uyumlu) veya GeoJSON olarak dışa aktarılabilir.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1">03. İmar, Kat Karşılığı & Zemin Ön Değerlendirmesi</h3>
                <p>
                  Emsal (KAKS), TAKS, kat adeti, kat karşılığı yüzdesi ve m² birim fiyatlarıyla müteahhit net kârını simüle edebilir; TBDY-2018 zemin sınıfı ve temel önerilerini inceleyebilirsiniz.
                </p>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowArchitectureModal(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

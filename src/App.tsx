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
  // Navigation & Modal State
  const [activeTab, setActiveTab] = useState<'sorgu' | 'detay' | 'favoriler' | 'gecmis'>('sorgu');
  const [fullScreenMobileMap, setFullScreenMobileMap] = useState<boolean>(false);
  const [inquiryMode, setInquiryMode] = useState<'idari' | 'koordinat'>('idari');
  const [showArchitectureModal, setShowArchitectureModal] = useState<boolean>(false);
  const [showContractorModal, setShowContractorModal] = useState<boolean>(false);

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
    async (lat: number, lng: number) => {
      setIsLoading(true);
      try {
        const feature = await queryParcelByCoordinate(lat, lng);
        setActiveParcel(feature);
        setLatInput(lat.toFixed(6));
        setLngInput(lng.toFixed(6));
        setAdaNo(feature.properties.adaNo);
        setParselNo(feature.properties.parselNo);
        recordQueriedParcel(feature);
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
    await executeCoordinateQuery(lat, lng);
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
      {/* Clean 3-Zone Top Bar */}
      <header className="flex items-center justify-between gap-6 px-4 sm:px-6 h-13 bg-slate-900 text-white border-b border-slate-800 shrink-0 z-30">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <h1 className="text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            TKGM Parsel Pro
          </h1>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-slate-300">
          <button
            type="button"
            onClick={() => setActiveTab('sorgu')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'sorgu' ? 'text-white font-semibold underline underline-offset-8 decoration-sky-400 decoration-2' : 'hover:text-white'
            }`}
          >
            Ada / Parsel
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('detay')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'detay' ? 'text-white font-semibold underline underline-offset-8 decoration-sky-400 decoration-2' : 'hover:text-white'
            }`}
          >
            Zemin & Detay
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('favoriler')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'favoriler' ? 'text-white font-semibold underline underline-offset-8 decoration-sky-400 decoration-2' : 'hover:text-white'
            }`}
          >
            Favoriler ({favoriteCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gecmis')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'gecmis' ? 'text-white font-semibold underline underline-offset-8 decoration-sky-400 decoration-2' : 'hover:text-white'
            }`}
          >
            Geçmiş ({savedParcels.length})
          </button>
          <button
            type="button"
            onClick={() => setShowArchitectureModal(true)}
            className="text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Rehber
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {activeParcel ? (
            <button
              type="button"
              onClick={() => setShowContractorModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>İmar Simülatörü</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => locateUserAndQuery({ isInitial: false })}
              disabled={isLocating}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{isLocating ? 'Konum Alınıyor...' : 'Konumumu Bul'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
        {/* Sidebar (Left on Desktop, Bottom Panel on Mobile) */}
        <aside
          className={`bg-slate-50 border-slate-200 flex flex-col min-h-0 shrink-0 order-2 lg:order-1 transition-all duration-200 ${
            fullScreenMobileMap
              ? 'hidden lg:flex lg:w-[450px] xl:w-[475px] lg:border-r'
              : 'flex w-full lg:w-[450px] xl:w-[475px] h-[52vh] lg:h-full border-t lg:border-t-0 lg:border-r'
          }`}
        >
          {/* Tab Switcher */}
          <div className="p-2.5 bg-white border-b border-slate-200 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('sorgu')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition-colors whitespace-nowrap ${
                  activeTab === 'sorgu' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-blue-600" />
                <span>Sorgu</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('detay')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition-colors whitespace-nowrap ${
                  activeTab === 'detay' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-amber-600" />
                <span>Detay</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('favoriler')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition-colors whitespace-nowrap ${
                  activeTab === 'favoriler' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span>Favori ({favoriteCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('gecmis')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg transition-colors whitespace-nowrap ${
                  activeTab === 'gecmis' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Geçmiş ({savedParcels.length})</span>
              </button>
            </div>
          </div>

          {/* Sidebar Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* TAB 1: SORGULAMA */}
            {activeTab === 'sorgu' && (
              <>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold text-slate-900">Ada / Parsel Sorgulama</h2>
                    <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setInquiryMode('idari')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          inquiryMode === 'idari' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                        }`}
                      >
                        İdari
                      </button>
                      <button
                        type="button"
                        onClick={() => setInquiryMode('koordinat')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          inquiryMode === 'koordinat' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                        }`}
                      >
                        Koordinat
                      </button>
                    </div>
                  </div>

                  {inquiryMode === 'idari' ? (
                    <form onSubmit={handleAdministrativeSubmit} className="space-y-3">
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
                          className="w-full min-h-[42px] px-3 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                        >
                          {iller.map((il) => (
                            <option key={il.id} value={il.id}>
                              {il.text}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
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
                            className="w-full min-h-[42px] px-2.5 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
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
                            className="w-full min-h-[42px] px-2.5 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          >
                            {mahalleler.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.text}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Ada No</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={adaNo}
                            onChange={(e) => setAdaNo(e.target.value)}
                            placeholder="89"
                            className="w-full min-h-[42px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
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
                            className="w-full min-h-[42px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                            required
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={isLoading}
                          className="flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>{isLoading ? 'Sorgulanıyor...' : 'Parseli Sorgula'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => locateUserAndQuery({ isInitial: false })}
                          disabled={isLocating}
                          className="min-h-[44px] px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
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
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
                          title="Formu Sıfırla"
                          aria-label="Formu Sıfırla"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleCoordinateSubmit} className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Enlem (Lat)</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={latInput}
                            onChange={(e) => handleLatInputChange(e.target.value)}
                            placeholder="41.009200"
                            className="w-full min-h-[42px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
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
                            className="w-full min-h-[42px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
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
                          className="flex-1 min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{isLoading ? 'Aranıyor...' : 'Koordinattan Bul'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => locateUserAndQuery({ isInitial: false })}
                          disabled={isLocating}
                          className="min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-3.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                        >
                          <LocateFixed className="w-4 h-4 text-blue-600" />
                          <span>GPS Al</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Quick Regional Presets */}
                  <div className="pt-2.5 border-t border-slate-100">
                    <span className="text-xs font-semibold text-slate-600 block mb-2">
                      Hızlı İstanbul Bölgeleri
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ISTANBUL_CONTRACTOR_PRESETS.map((preset) => (
                        <button
                          key={`${preset.mahalleId}-${preset.ada}-${preset.parsel}`}
                          type="button"
                          onClick={() => handlePresetClick(preset)}
                          className="text-left px-2.5 py-2 text-[11px] bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-xl transition-colors truncate"
                        >
                          <span className="font-semibold text-slate-800 block truncate">{preset.label}</span>
                          <span className="font-mono tabular-nums text-[10px] text-blue-600">
                            Ada {preset.ada} / Parsel {preset.parsel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {activeParcel && (
                  <ParcelDetailsPanel
                    parcel={activeParcel}
                    isFavorite={Boolean(currentSavedItem?.isFavorite)}
                    customNote={currentSavedItem?.customNote || ''}
                    contractorParams={currentSavedItem?.contractorParams}
                    onToggleFavorite={handleToggleFavorite}
                    onUpdateNote={handleUpdateNote}
                    onOpenContractorModal={() => setShowContractorModal(true)}
                    onNotify={addToast}
                  />
                )}
              </>
            )}

            {/* TAB 2: DETAY & ZEMİN */}
            {activeTab === 'detay' && (
              <div className="space-y-4">
                <ParcelDetailsPanel
                  parcel={activeParcel}
                  isFavorite={Boolean(currentSavedItem?.isFavorite)}
                  customNote={currentSavedItem?.customNote || ''}
                  contractorParams={currentSavedItem?.contractorParams}
                  onToggleFavorite={handleToggleFavorite}
                  onUpdateNote={handleUpdateNote}
                  onOpenContractorModal={() => setShowContractorModal(true)}
                  onNotify={addToast}
                />
              </div>
            )}

            {/* TAB 3: FAVORİLER */}
            {activeTab === 'favoriler' && (
              <div className="space-y-3">
                <SavedParcelsList
                  mode="favorites"
                  items={savedParcels}
                  activeParcelId={activeParcel?.properties.id}
                  onSelectParcel={(feat) => {
                    setActiveParcel(feat);
                    setFlyToCenter({
                      lat: feat.properties.merkezEnlem,
                      lng: feat.properties.merkezBoylam,
                      zoom: 18,
                    });
                  }}
                  onToggleFavorite={handleToggleFavorite}
                  onDeleteItem={handleDeleteItem}
                  onClearHistory={handleClearHistory}
                  onSwitchToInquiry={() => setActiveTab('sorgu')}
                  onOpenContractorModalForParcel={(feat) => {
                    setActiveParcel(feat);
                    setShowContractorModal(true);
                  }}
                />
              </div>
            )}

            {/* TAB 4: GEÇMİŞ */}
            {activeTab === 'gecmis' && (
              <div className="space-y-3">
                <SavedParcelsList
                  mode="history"
                  items={savedParcels}
                  activeParcelId={activeParcel?.properties.id}
                  onSelectParcel={(feat) => {
                    setActiveParcel(feat);
                    setFlyToCenter({
                      lat: feat.properties.merkezEnlem,
                      lng: feat.properties.merkezBoylam,
                      zoom: 18,
                    });
                  }}
                  onToggleFavorite={handleToggleFavorite}
                  onDeleteItem={handleDeleteItem}
                  onClearHistory={handleClearHistory}
                  onSwitchToInquiry={() => setActiveTab('sorgu')}
                  onOpenContractorModalForParcel={(feat) => {
                    setActiveParcel(feat);
                    setShowContractorModal(true);
                  }}
                />
              </div>
            )}
          </div>
        </aside>

        {/* Functional GIS Map Viewport */}
        <main
          className={`flex-1 w-full min-h-0 relative order-1 lg:order-2 flex flex-col ${
            fullScreenMobileMap ? 'h-full' : 'h-[48vh] lg:h-full'
          }`}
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
            onMapCoordinateQuery={executeCoordinateQuery}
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
            onOpenContractorModal={() => setShowContractorModal(true)}
            onOpenDetails={() => setActiveTab('detay')}
            onToggleFavorite={handleToggleFavorite}
            isFavorite={Boolean(currentSavedItem?.isFavorite)}
            isLoading={isLoading}
            fullScreenMobile={fullScreenMobileMap}
            onToggleFullScreenMobile={() => setFullScreenMobileMap((v) => !v)}
          />
        </main>
      </div>

      {/* Contractor Calculator Modal */}
      {showContractorModal && activeParcel && (
        <ContractorCalculatorModal
          parcel={activeParcel}
          initialParams={currentSavedItem?.contractorParams}
          onClose={() => setShowContractorModal(false)}
          onSaveParams={handleSaveContractorParams}
        />
      )}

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

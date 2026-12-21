import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Search,
  Star,
  History,
  Code2,
  X,
  AlertCircle,
  AlertTriangle,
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
  Upload,
  ExternalLink,
  Link2,
  ClipboardPaste,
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
  queryLocationByOsm,
  searchAddressByOsm,
  createManualParcelRecord,
  parseUploadedGeoJson,
  parseTkgmBridgeInput,
  TkgmAuthError,
  loadSavedParcels,
  saveParcelsToStorage,
} from './services/tkgmService';
import type { OsmSearchResult } from './services/tkgmService';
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
    lat: 40.9857,
    lng: 29.0266,
    note: 'Bağdat Caddesi/Moda aksı, kentsel dönüşüm potansiyeli yüksek',
  },
  {
    label: 'Beşiktaş · Levent',
    ilId: 341,
    ilceId: 34108,
    mahalleId: 125358,
    ada: '852',
    parsel: '61',
    lat: 41.0782,
    lng: 29.0108,
    note: 'Ticari ve prestijli rezidans imarlı arsa',
  },
  {
    label: 'Fatih · Sultanahmet',
    ilId: 341,
    ilceId: 34116,
    mahalleId: 125033,
    ada: '89',
    parsel: '3',
    lat: 41.0054,
    lng: 28.9768,
    note: 'Tarihi yarımada, butik konut/turizm imarlı parsel',
  },
  {
    label: 'Şişli · Teşvikiye',
    ilId: 341,
    ilceId: 34124,
    mahalleId: 149462,
    ada: '830',
    parsel: '2',
    lat: 41.0507,
    lng: 28.9942,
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
  const [inquiryMode, setInquiryMode] = useState<'manuel' | 'adres' | 'idari' | 'koordinat'>('manuel');
  const [tkgmAuthBlocked, setTkgmAuthBlocked] = useState<boolean>(false);
  const [showArchitectureModal, setShowArchitectureModal] = useState<boolean>(false);

  // Admin Hierarchy State
  const [iller, setIller] = useState<AdminUnit[]>([]);
  const [ilceler, setIlceler] = useState<AdminUnit[]>([]);
  const [mahalleler, setMahalleler] = useState<AdminUnit[]>([]);

  const [selectedIlId, setSelectedIlId] = useState<number>(342);
  const [selectedIlceId, setSelectedIlceId] = useState<number>(34205);
  const [selectedMahalleId, setSelectedMahalleId] = useState<number>(148996);
  const [adaNo, setAdaNo] = useState<string>('124');
  const [parselNo, setParselNo] = useState<string>('8');

  // Manual Tapu Entry State
  const [tapuAlaniInput, setTapuAlaniInput] = useState<string>('450');
  const [nitelikInput, setNitelikInput] = useState<string>('Mevcut Apartman');

  // OSM Address Search State
  const [addressQuery, setAddressQuery] = useState<string>('');
  const [addressResults, setAddressResults] = useState<OsmSearchResult[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);

  // Coordinate inputs
  const [latInput, setLatInput] = useState<string>('40.985700');
  const [lngInput, setLngInput] = useState<string>('29.026600');

  // Official TKGM Bridge paste text state (never stores credentials or cookies)
  const [bridgeText, setBridgeText] = useState<string>('');
  const [showBridgePasteBox, setShowBridgePasteBox] = useState<boolean>(false);

  // Map, GPS & Parcel Data State
  const [activeParcel, setActiveParcel] = useState<ParcelFeature | null>(null);
  const [savedParcels, setSavedParcels] = useState<SavedParcelItem[]>([]);
  const [showAllSavedOnMap, setShowAllSavedOnMap] = useState<boolean>(true);
  const [mapClickMode, setMapClickMode] = useState<boolean>(true);
  const [flyToCenter, setFlyToCenter] = useState<{ lat: number; lng: number; zoom: number } | null>(null);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Toast Notifications & File Import Ref
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const mountedRef = useRef(true);
  const geoJsonInputRef = useRef<HTMLInputElement | null>(null);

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
      const firstPreset = ISTANBUL_CONTRACTOR_PRESETS[0];
      try {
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
      } catch (err) {
        if (err instanceof TkgmAuthError && mountedRef.current) {
          setTkgmAuthBlocked(true);
        }
        try {
          const osmFeat = await queryLocationByOsm(firstPreset.lat, firstPreset.lng);
          if (!mountedRef.current) return;
          setActiveParcel(osmFeat);
          setFlyToCenter({ lat: firstPreset.lat, lng: firstPreset.lng, zoom: 18 });
          setLatInput(firstPreset.lat.toFixed(6));
          setLngInput(firstPreset.lng.toFixed(6));
          setTkgmAuthBlocked(true);
          addToast(
            'info',
            'Açık Harita Modu Aktif',
            'TKGM e-Devlet girişi istediği için Kadıköy Moda bina izi yüklendi. Haritadan bina seçebilir veya Manuel Tapu m² girebilirsiniz.'
          );
        } catch (osmErr) {
          console.warn('Initial fallback OSM warning:', osmErr);
        }
      } finally {
        if (mountedRef.current) setIsLoading(false);
      }
    },
    [addToast]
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
          } catch (err) {
            if (!mountedRef.current) return;
            if (err instanceof TkgmAuthError) {
              setTkgmAuthBlocked(true);
            }
            try {
              const osmFeature = await queryLocationByOsm(lat, lng);
              if (!mountedRef.current) return;
              setActiveParcel(osmFeature);
              recordQueriedParcel(osmFeature);
              addToast(
                'info',
                'Konumunuz (OSM Bina İzi)',
                `${osmFeature.properties.ilceAd} · ${osmFeature.properties.adres || osmFeature.properties.mahalleAd} yüklendi.`
              );
            } catch {
              if (!mountedRef.current) return;
              addToast(
                'info',
                'Konumunuz Haritada Açıldı',
                'Bulunduğunuz noktada kayıtlı parsel/bina izi bulunamadı. Haritada başka bir binaya dokunabilirsiniz.'
              );
            }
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
      if (err instanceof TkgmAuthError) {
        setTkgmAuthBlocked(true);
        setInquiryMode('manuel');
        addToast(
          'warning',
          'TKGM e-Devlet Girişi İstiyor',
          'Bilgileriniz Manuel Tapu formuna aktarıldı. Tapu Alanı (m²) girip fizibiliteyi hemen başlatabilir veya GeoJSON yükleyebilirsiniz.'
        );
      } else {
        addToast('error', 'Sorgulama Hatası', err.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const areaNum = parseFloat(tapuAlaniInput.replace(/\./g, '').replace(',', '.'));
    const fallbackArea = parseFloat(tapuAlaniInput.replace(',', '.'));
    const parsedArea = /,/.test(tapuAlaniInput) ? areaNum : fallbackArea;
    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      addToast('warning', 'Geçersiz Alan', 'Lütfen geçerli bir Tapu Alanı (m²) girin.');
      return;
    }

    const ilObj = iller.find((x) => x.id === selectedIlId);
    const ilceObj = ilceler.find((x) => x.id === selectedIlceId);
    const mahObj = mahalleler.find((x) => x.id === selectedMahalleId);

    const lat = mahObj?.lat ?? ilceObj?.lat ?? ilObj?.lat ?? 40.9857;
    const lng = mahObj?.lng ?? ilceObj?.lng ?? ilObj?.lng ?? 29.0266;

    const feature = createManualParcelRecord({
      ilId: selectedIlId,
      ilAd: ilObj?.text || 'İSTANBUL',
      ilceId: selectedIlceId,
      ilceAd: ilceObj?.text || 'KADIKÖY',
      mahalleId: selectedMahalleId,
      mahalleAd: mahObj?.text || 'CAFERAĞA',
      adaNo: adaNo.trim() || '—',
      parselNo: parselNo.trim() || '—',
      alan: parsedArea,
      nitelik: nitelikInput,
      lat,
      lng,
    });

    setActiveParcel(feature);
    setFlyToCenter({ lat, lng, zoom: 16 });
    setLatInput(lat.toFixed(6));
    setLngInput(lng.toFixed(6));
    recordQueriedParcel(feature);
    setActiveModule('fizibilite');
    addToast(
      'success',
      'Manuel Kayıt Oluşturuldu',
      `${feature.properties.ilceAd} · ${feature.properties.mahalleAd} · ${feature.properties.alanFormatted} fizibiliteye hazır.`
    );
  };

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = addressQuery.trim();
    if (q.length < 3) {
      addToast('warning', 'Kısa Arama', 'En az 3 karakter sokak, mahalle veya ilçe yazın.');
      return;
    }
    setIsSearchingAddress(true);
    try {
      const results = await searchAddressByOsm(q);
      setAddressResults(results);
      if (results.length === 0) {
        addToast('info', 'Sonuç Yok', 'Eşleşen adres bulunamadı. İlçe veya cadde adını sadeleştirin.');
      }
    } catch (err: any) {
      addToast('error', 'Adres Arama', err.message || 'Adres araması yapılamadı.');
    } finally {
      setIsSearchingAddress(false);
    }
  };

  const handleSelectAddressResult = async (item: OsmSearchResult) => {
    setFlyToCenter({ lat: item.lat, lng: item.lng, zoom: 19 });
    setLatInput(item.lat.toFixed(6));
    setLngInput(item.lng.toFixed(6));
    setIsLoading(true);
    try {
      const feature = await queryLocationByOsm(item.lat, item.lng);
      setActiveParcel(feature);
      recordQueriedParcel(feature);
      setActiveModule('harita');
      addToast(
        'info',
        'Konum & Bina İzi Yüklendi',
        feature.properties.adres || `${item.ilceAd} · ${item.mahalleAd}`
      );
    } catch (err: any) {
      addToast('error', 'Harita Konumu', err.message || 'Adres detayı alınamadı.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGeoJsonFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawText = await file.text();
      const feature = parseUploadedGeoJson(rawText);
      setActiveParcel(feature);
      setLatInput(feature.properties.merkezEnlem.toFixed(6));
      setLngInput(feature.properties.merkezBoylam.toFixed(6));
      setAdaNo(feature.properties.adaNo);
      setParselNo(feature.properties.parselNo);
      setFlyToCenter({
        lat: feature.properties.merkezEnlem,
        lng: feature.properties.merkezBoylam,
        zoom: 19,
      });
      recordQueriedParcel(feature);
      setActiveModule('harita');
      addToast(
        'success',
        'GeoJSON Parsel Yüklendi',
        `${feature.properties.ilceAd} · Ada ${feature.properties.adaNo} / Parsel ${feature.properties.parselNo} (${feature.properties.alanFormatted})`
      );
    } catch (err: any) {
      addToast('error', 'Dosya Hatası', err.message || 'GeoJSON dosyası okunamadı.');
    }
  };

  const applyBridgeText = async (raw: string) => {
    try {
      const parsed = parseTkgmBridgeInput(raw);
      if (parsed.kind === 'feature') {
        const feature = parsed.feature;
        setActiveParcel(feature);
        setLatInput(feature.properties.merkezEnlem.toFixed(6));
        setLngInput(feature.properties.merkezBoylam.toFixed(6));
        setAdaNo(feature.properties.adaNo);
        setParselNo(feature.properties.parselNo);
        setFlyToCenter({
          lat: feature.properties.merkezEnlem,
          lng: feature.properties.merkezBoylam,
          zoom: 19,
        });
        recordQueriedParcel(feature);
        setBridgeText('');
        setShowBridgePasteBox(false);
        setActiveModule('harita');
        addToast(
          'success',
          'TKGM GeoJSON Aktarıldı',
          `${feature.properties.ilceAd} · Ada ${feature.properties.adaNo} / Parsel ${feature.properties.parselNo} (${feature.properties.alanFormatted})`
        );
        return;
      }

      if (parsed.kind === 'coords') {
        setBridgeText('');
        setShowBridgePasteBox(false);
        setFlyToCenter({ lat: parsed.lat, lng: parsed.lng, zoom: 19 });
        await executeCoordinateQuery(parsed.lat, parsed.lng, true);
        return;
      }

      if (parsed.kind === 'idari') {
        setSelectedMahalleId(parsed.mahalleId);
        setAdaNo(parsed.ada);
        setParselNo(parsed.parsel);
        setInquiryMode('manuel');
        setBridgeText('');
        setShowBridgePasteBox(false);
        addToast(
          'info',
          'Ada / Parsel Alındı',
          `Ada ${parsed.ada} / Parsel ${parsed.parsel} forma aktarıldı. Tapu m² değerini girip fizibiliteyi açabilirsiniz.`
        );
        return;
      }

      // Copied TKGM parcel summary text
      const f = parsed.fields;
      if (f.adaNo) setAdaNo(f.adaNo);
      if (f.parselNo) setParselNo(f.parselNo);
      if (f.alan) setTapuAlaniInput(String(f.alan));
      if (f.nitelik) setNitelikInput(f.nitelik);

      const ilObj = iller.find((x) => x.id === selectedIlId);
      const ilceObj = ilceler.find((x) => x.id === selectedIlceId);
      const mahObj = mahalleler.find((x) => x.id === selectedMahalleId);

      if (f.alan) {
        const feature = createManualParcelRecord({
          ilId: selectedIlId,
          ilAd: f.ilAd || ilObj?.text || 'İSTANBUL',
          ilceId: selectedIlceId,
          ilceAd: f.ilceAd || ilceObj?.text || 'KADIKÖY',
          mahalleId: selectedMahalleId,
          mahalleAd: f.mahalleAd || mahObj?.text || 'CAFERAĞA',
          adaNo: f.adaNo || adaNo || '—',
          parselNo: f.parselNo || parselNo || '—',
          alan: f.alan,
          nitelik: f.nitelik || nitelikInput,
          lat: activeParcel?.properties.merkezEnlem ?? mahObj?.lat ?? 40.9857,
          lng: activeParcel?.properties.merkezBoylam ?? mahObj?.lng ?? 29.0266,
        });
        setActiveParcel(feature);
        recordQueriedParcel(feature);
        setBridgeText('');
        setShowBridgePasteBox(false);
        setActiveModule('fizibilite');
        addToast(
          'success',
          'TKGM Özeti Aktarıldı',
          `Ada ${feature.properties.adaNo} / Parsel ${feature.properties.parselNo} · ${feature.properties.alanFormatted} fizibiliteye yüklendi.`
        );
      } else {
        setInquiryMode('manuel');
        setBridgeText('');
        setShowBridgePasteBox(false);
        addToast(
          'info',
          'Bilgiler Forma Aktarıldı',
          'Kopyalanan Ada/Parsel bilgileri dolduruldu. Eksik Tapu m² değerini girip devam edin.'
        );
      }
    } catch (err: any) {
      addToast('warning', 'Aktarım Yapılamadı', err.message || 'Yapıştırılan veri çözümlenemedi.');
    }
  };

  const handlePasteFromClipboardBridge = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setShowBridgePasteBox(true);
        addToast('info', 'Yapıştırma Kutusu Açıldı', 'Metni aşağıdaki kutuya basılı tutup yapıştırın.');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        setShowBridgePasteBox(true);
        addToast('info', 'Pano Boş', 'TKGM sekmesinden bilgiyi veya GeoJSON metnini kopyalayıp tekrar deneyin.');
        return;
      }
      await applyBridgeText(clipText);
    } catch {
      setShowBridgePasteBox(true);
      addToast('info', 'Manuel Yapıştır', 'Tarayıcı pano izni vermedi. Metni aşağıdaki kutuya yapıştırın.');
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
        if (err instanceof TkgmAuthError) {
          setTkgmAuthBlocked(true);
        }
        try {
          const osmFeature = await queryLocationByOsm(lat, lng);
          setActiveParcel(osmFeature);
          setLatInput(lat.toFixed(6));
          setLngInput(lng.toFixed(6));
          recordQueriedParcel(osmFeature);
          if (switchToMap) setActiveModule('harita');
          const hasPoly =
            Array.isArray(osmFeature.geometry.coordinates) && osmFeature.geometry.coordinates.length > 0;
          addToast(
            'info',
            hasPoly ? 'OSM Bina İzi Yüklendi' : 'Konum & Adres Yüklendi',
            hasPoly
              ? `${osmFeature.properties.adres || osmFeature.properties.mahalleAd} · Tahmini ${osmFeature.properties.alanFormatted} (TKGM e-Devlet girişi istiyor).`
              : `${osmFeature.properties.adres || osmFeature.properties.mahalleAd} · Fizibilitede tapu m² girerek hesaplayabilirsiniz.`
          );
        } catch (osmErr: any) {
          addToast('error', 'Konum Sorgusu', osmErr.message || err.message);
        }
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
      if (err instanceof TkgmAuthError) {
        setTkgmAuthBlocked(true);
      }
      try {
        const osmFeature = await queryLocationByOsm(preset.lat, preset.lng);
        setActiveParcel(osmFeature);
        setLatInput(preset.lat.toFixed(6));
        setLngInput(preset.lng.toFixed(6));
        setFlyToCenter({ lat: preset.lat, lng: preset.lng, zoom: 18 });
        recordQueriedParcel(osmFeature, false, preset.note);
        setActiveModule('harita');
        addToast('info', 'Bölge Haritada Açıldı (OSM)', `${preset.label} · TKGM yerine açık harita verisi yüklendi.`);
      } catch (osmErr: any) {
        addToast('error', 'Yükleme Hatası', osmErr.message || err.message);
      }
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
                  {activeParcel.properties.adaNo !== '—' && activeParcel.properties.parselNo !== '—'
                    ? `${activeParcel.properties.adaNo}/${activeParcel.properties.parselNo}`
                    : activeParcel.properties.mahalleAd}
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
                    ? 'Haritada herhangi bir binaya veya parsele dokunarak sorgulama yapabilirsiniz.'
                    : 'Haritayı sorgulama yapmadan rahatça kaydırabilirsiniz.'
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

        {/* MODULE 2: SORGU (Full-Screen Manual Tapu, Address, Ada/Parsel, Coordinate & GeoJSON Import) */}
        {activeModule === 'sorgu' && (
          <section
            aria-label="Parsel Sorgulama ve Giriş"
            className="h-full w-full overflow-y-auto overscroll-contain bg-slate-50 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-4">
              {/* Official TKGM Session Bridge (Zero-credential, safe 2-step workflow) */}
              <div className="p-3.5 sm:p-4 bg-white border border-amber-200 rounded-2xl text-xs text-slate-800 space-y-3 shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="font-bold text-slate-900">Resmi TKGM Köprüsü</h2>
                      {tkgmAuthBlocked && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>e-Devlet Gerekli</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      e-Devlet oturumu güvenlik gereği doğrudan bu uygulama içine alınamaz. <strong>Resmi TKGM sekmesinde bir kez giriş yapın</strong>; ardından kopyaladığınız parsel bilgisini veya indirdiğiniz <code className="font-mono">.geojson</code> dosyasını tek dokunuşla buraya aktarın.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={
                      activeParcel?.properties.tkgmUrl ||
                      `https://parselsorgu.tkgm.gov.tr/#ara/cografi/${latInput}/${lngInput}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-950 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <span>1. TKGM&apos;de Aç</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboardBridge}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
                    <span>2. Panodan Aktar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => geoJsonInputRef.current?.click()}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>GeoJSON Yükle</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowBridgePasteBox((v) => !v)}
                    className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2"
                  >
                    {showBridgePasteBox ? 'Yapıştırma kutusunu gizle' : 'Metin / GeoJSON / bağlantı yapıştır'}
                  </button>

                  {showBridgePasteBox && (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={bridgeText}
                        onChange={(e) => setBridgeText(e.target.value)}
                        placeholder="Örn: TKGM GeoJSON metni, parselsorgu.tkgm.gov.tr bağlantısı veya 'Ada: 124 / Parsel: 8 / Alan: 452,30' satırları..."
                        className="w-full p-2.5 text-[16px] sm:text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500">
                          Şifre veya çerez istenmez, veri yalnızca cihazınızda işlenir.
                        </span>
                        <button
                          type="button"
                          onClick={() => applyBridgeText(bridgeText)}
                          className="min-h-[38px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                        >
                          Aktar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {activeParcel && (
                <div className="p-3.5 bg-slate-900 text-white rounded-2xl flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] text-sky-400 font-semibold truncate">
                      Aktif Kayıt · {activeParcel.properties.ilceAd} / {activeParcel.properties.mahalleAd}
                    </div>
                    <div className="text-sm font-bold truncate">
                      {activeParcel.properties.adaNo !== '—' && activeParcel.properties.parselNo !== '—' ? (
                        <span className="font-mono tabular-nums">
                          Ada {activeParcel.properties.adaNo} / Parsel {activeParcel.properties.parselNo} ·{' '}
                          {activeParcel.properties.alanFormatted}
                        </span>
                      ) : (
                        <span>
                          {activeParcel.properties.adres || activeParcel.properties.mevkii} ·{' '}
                          {activeParcel.properties.alanFormatted}
                        </span>
                      )}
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Parsel &amp; Adres Girişi</h2>
                  <button
                    type="button"
                    onClick={() => geoJsonInputRef.current?.click()}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>GeoJSON İçe Aktar</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { id: 'manuel', label: 'Manuel Tapu' },
                      { id: 'adres', label: 'Adres Ara' },
                      { id: 'idari', label: 'TKGM Dene' },
                      { id: 'koordinat', label: 'Koordinat' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setInquiryMode(m.id)}
                      className={`min-h-[38px] px-2 py-1 text-xs rounded-lg transition-colors whitespace-nowrap ${
                        inquiryMode === m.id
                          ? 'bg-white text-slate-900 shadow-xs font-bold'
                          : 'text-slate-600 font-medium hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {inquiryMode === 'manuel' && (
                  <form onSubmit={handleManualSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Bölge / İl</label>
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

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Ada</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={adaNo}
                          onChange={(e) => setAdaNo(e.target.value)}
                          placeholder="124"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Parsel</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={parselNo}
                          onChange={(e) => setParselNo(e.target.value)}
                          placeholder="8"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Tapu m² *</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={tapuAlaniInput}
                          onChange={(e) => setTapuAlaniInput(e.target.value)}
                          placeholder="450"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums font-bold bg-blue-50/50 border border-blue-300 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Mevcut Nitelik</label>
                      <select
                        value={nitelikInput}
                        onChange={(e) => setNitelikInput(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                      >
                        <option value="Mevcut Apartman">Mevcut Apartman (Kentsel Dönüşüm)</option>
                        <option value="4 Katlı Betonarme Mesken">4 Katlı Betonarme Mesken</option>
                        <option value="5 Katlı Betonarme Mesken">5 Katlı Betonarme Mesken</option>
                        <option value="Arsa">Boş Arsa</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[46px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Calculator className="w-4 h-4" />
                      <span>Kaydet &amp; Fizibiliteyi Aç</span>
                    </button>
                  </form>
                )}

                {inquiryMode === 'adres' && (
                  <div className="space-y-3">
                    <form onSubmit={handleAddressSearch} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={addressQuery}
                        onChange={(e) => setAddressQuery(e.target.value)}
                        placeholder="Örn: Caferağa Moda Caddesi Kadıköy"
                        className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                      />
                      <button
                        type="submit"
                        disabled={isSearchingAddress}
                        className="min-h-[44px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
                      >
                        {isSearchingAddress ? 'Aranıyor...' : 'Ara'}
                      </button>
                    </form>
                    <p className="text-[11px] text-slate-500">
                      OpenStreetMap açık adres servisiyle sokak/mahalle arayın; harita o konuma odaklanır ve varsa gerçek bina izini getirir.
                    </p>
                    {addressResults.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {addressResults.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectAddressResult(item)}
                            className="w-full min-h-[48px] text-left px-3 py-2.5 bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-xl transition-colors"
                          >
                            <div className="text-xs font-semibold text-slate-900 line-clamp-2">
                              {item.displayName}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                              {item.ilceAd || item.ilAd} · {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {inquiryMode === 'idari' && (
                  <form onSubmit={handleAdministrativeSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Bölge / İl</label>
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
                          placeholder="124"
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
                          placeholder="8"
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
                        <span>{isLoading ? 'Sorgulanıyor...' : 'Canlı TKGM Sorgula'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdaNo('124');
                          setParselNo('8');
                        }}
                        className="min-w-[46px] min-h-[46px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
                        title="Formu Sıfırla"
                        aria-label="Formu Sıfırla"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                )}

                {inquiryMode === 'koordinat' && (
                  <form onSubmit={handleCoordinateSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Enlem (Lat)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={latInput}
                          onChange={(e) => handleLatInputChange(e.target.value)}
                          placeholder="40.985700"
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
                          placeholder="29.026600"
                          className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
                          required
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Google Haritalar&apos;dan kopyalanan &quot;40.9857, 29.0266&quot; metnini doğrudan Enlem kutusuna yapıştırabilirsiniz. TKGM engelli ise OSM bina izi otomatik getirilir.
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
                    <h2 className="text-base font-bold text-slate-900">Fizibilite İçin Konum veya m² Seçin</h2>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                      e-Devlet girişi gerekmeden haritadan bina seçebilir, manuel tapu m² girebilir veya TKGM GeoJSON dosyası yükleyebilirsiniz.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveModule('harita')}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                    >
                      Haritadan Bina Seç
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInquiryMode('manuel');
                        setActiveModule('sorgu');
                      }}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors"
                    >
                      Manuel Tapu Gir
                    </button>
                    <button
                      type="button"
                      onClick={() => geoJsonInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl transition-colors"
                    >
                      GeoJSON Yükle
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const quick = createManualParcelRecord({
                          ilId: 342,
                          ilAd: 'İSTANBUL',
                          ilceId: 34205,
                          ilceAd: 'KADIKÖY',
                          mahalleId: 148996,
                          mahalleAd: 'CAFERAĞA',
                          adaNo: '—',
                          parselNo: '—',
                          alan: 400,
                          nitelik: 'Mevcut Apartman',
                          lat: 40.9857,
                          lng: 29.0266,
                        });
                        setActiveParcel(quick);
                      }}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-xl transition-colors"
                    >
                      Hızlı 400 m² Başlat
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
                <h3 className="text-xs font-bold text-slate-900 mb-1">01. TKGM Kısıtlaması ve Açık Harita Modu</h3>
                <p>
                  TKGM doğrudan API sorguları e-Devlet / yeni istemci doğrulaması istediğinde uygulama otomatik olarak OpenStreetMap açık adres ve bina izi verisine geçer. Haritada herhangi bir binaya dokunarak veya adres arayarak tahmini alanla ön çalışmaya başlayabilirsiniz.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1">02. Manuel Tapu m² &amp; GeoJSON İçe Aktarma</h3>
                <p>
                  Sorgu sekmesinden tapu üzerindeki resmi m² değerini doğrudan girip fizibilite açabilirsiniz. İsterseniz resmi <strong>parselsorgu.tkgm.gov.tr</strong> üzerinden indirdiğiniz <strong>.geojson</strong> dosyasını yükleyip gerçek parsel sınırlarını haritada görüntüleyebilirsiniz.
                </p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1">03. İmar, Kat Karşılığı &amp; Zemin Ön Değerlendirmesi</h3>
                <p>
                  Emsal (KAKS), TAKS, kat adeti, kat karşılığı yüzdesi ve m² birim fiyatlarıyla müteahhit net kârını simüle edebilir; TBDY-2018 zemin sınıfı ve ilgili ilçe Kent Rehberi bağlantılarına ulaşabilirsiniz.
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
      {/* Hidden GeoJSON Import Input */}
      <input
        ref={geoJsonInputRef}
        type="file"
        accept=".geojson,.json,application/geo+json,application/json"
        onChange={handleGeoJsonFileChange}
        className="hidden"
        aria-hidden="true"
      />
    </div>
  );
}

export default App;

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Maximize2,
  Plus,
  Minus,
  MousePointerClick,
  Compass,
  Eye,
  EyeOff,
  Calculator,
  Star,
  Download,
  ExternalLink,
  LocateFixed,
  ChevronDown,
  ChevronUp,
  Hand,
} from 'lucide-react';
import type { MapBaseLayer, ParcelFeature, SavedParcelItem, UserLocation } from '../types/parcel';
import { exportAsGeoJSON } from '../services/tkgmService';
import { getDistrictKentRehberiInfo } from '../data/kentRehberiUrls';

// Fix Leaflet default marker icons for Vite/ESM bundlers safely
try {
  if (L?.Icon?.Default?.prototype) {
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  }
} catch {
  // Ignore icon patch errors
}

interface ParcelMapProps {
  activeParcel: ParcelFeature | null;
  savedParcels: SavedParcelItem[];
  showAllSavedOnMap: boolean;
  onToggleShowAllSaved: () => void;
  mapClickMode: boolean;
  onToggleMapClickMode: () => void;
  onMapCoordinateQuery: (lat: number, lng: number) => void;
  onSelectSavedParcel: (feature: ParcelFeature) => void;
  flyToCenter: { lat: number; lng: number; zoom: number } | null;
  userLocation: UserLocation | null;
  isLocating: boolean;
  onLocateUser: () => void;
  onOpenContractorModal?: () => void;
  onOpenDetails?: () => void;
  onToggleFavorite?: (feature: ParcelFeature) => void;
  isFavorite?: boolean;
  isLoading?: boolean;
  isVisible?: boolean;
}

const TILE_LAYERS: Record<
  MapBaseLayer,
  { name: string; shortName: string; url: string; attribution: string; maxZoom: number }
> = {
  osm: {
    name: 'OpenStreetMap Kadastro & Sokak',
    shortName: 'Sokak',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  },
  satellite: {
    name: 'Uydu Görüntüsü (Esri World Imagery)',
    shortName: 'Uydu',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 19,
  },
  'carto-light': {
    name: 'CBS Açık Harita (CartoDB)',
    shortName: 'Açık',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; CARTO',
    maxZoom: 20,
  },
  'carto-dark': {
    name: 'CBS Koyu Harita (CartoDB)',
    shortName: 'Koyu',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; CARTO',
    maxZoom: 20,
  },
  topo: {
    name: 'Topografik Eğim & Yükseklik',
    shortName: 'Topo',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap',
    maxZoom: 17,
  },
};

export const ParcelMap: React.FC<ParcelMapProps> = ({
  activeParcel,
  savedParcels,
  showAllSavedOnMap,
  onToggleShowAllSaved,
  mapClickMode,
  onToggleMapClickMode,
  onMapCoordinateQuery,
  onSelectSavedParcel,
  flyToCenter,
  userLocation,
  isLocating,
  onLocateUser,
  onOpenContractorModal,
  onOpenDetails,
  onToggleFavorite,
  isFavorite,
  isLoading,
  isVisible = true,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const activeLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const savedLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const userLocationGroupRef = useRef<L.LayerGroup | null>(null);
  const clickMarkerRef = useRef<L.Marker | null>(null);
  const needsRefitRef = useRef<boolean>(false);
  const pendingFlyToRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);
  const isVisibleRef = useRef<boolean>(isVisible);

  const [baseLayer, setBaseLayer] = useState<MapBaseLayer>('osm');
  const [showVertices, setShowVertices] = useState<boolean>(true);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: 41.0082,
    lng: 28.9784,
  });
  const [currentZoom, setCurrentZoom] = useState<number>(13);
  const [isBottomCardMinimized, setIsBottomCardMinimized] = useState<boolean>(false);

  const hasNonZeroViewport = (map: L.Map): boolean => {
    const el = mapContainerRef.current;
    if (!isVisibleRef.current || !el) return false;
    if (el.clientWidth <= 0 || el.clientHeight <= 0) return false;
    map.invalidateSize(false);
    const size = map.getSize();
    return Number.isFinite(size.x) && Number.isFinite(size.y) && size.x > 0 && size.y > 0;
  };

  const safeFlyTo = (map: L.Map, lat: number, lng: number, zoom: number, duration = 0.75) => {
    const nLat = Number(lat);
    const nLng = Number(lng);
    const nZoom = Math.min(23, Math.max(3, Number.isFinite(Number(zoom)) ? Number(zoom) : 15));
    if (!Number.isFinite(nLat) || !Number.isFinite(nLng) || Math.abs(nLat) > 90 || Math.abs(nLng) > 180) {
      return;
    }
    if (!hasNonZeroViewport(map)) {
      pendingFlyToRef.current = { lat: nLat, lng: nLng, zoom: nZoom };
      return;
    }
    try {
      map.stop();
      map.flyTo([nLat, nLng], nZoom, { duration });
    } catch {
      try {
        map.setView([nLat, nLng], nZoom, { animate: false });
      } catch {}
    }
  };

  const safeFlyToBounds = (map: L.Map, bounds: L.LatLngBounds, duration = 0.65) => {
    if (!bounds || typeof bounds.isValid !== 'function' || !bounds.isValid()) return;
    const sw = bounds.getSouthWest();
    const ne = bounds.getNorthEast();
    if (
      !Number.isFinite(sw.lat) ||
      !Number.isFinite(sw.lng) ||
      !Number.isFinite(ne.lat) ||
      !Number.isFinite(ne.lng)
    ) {
      return;
    }
    if (!hasNonZeroViewport(map)) {
      needsRefitRef.current = true;
      return;
    }
    const size = map.getSize();
    const padX = size.x > 160 ? 55 : 16;
    const padY = size.y > 160 ? 55 : 16;
    try {
      map.stop();
      if (sw.equals(ne)) {
        map.flyTo([sw.lat, sw.lng], 18, { duration });
      } else {
        map.flyToBounds(bounds, { padding: [padX, padY], maxZoom: 21, duration });
      }
      needsRefitRef.current = false;
    } catch {
      try {
        map.fitBounds(bounds, { padding: [padX, padY], maxZoom: 21, animate: false });
        needsRefitRef.current = false;
      } catch {}
    }
  };

  // Keep event handler refs fresh inside Leaflet listeners
  const onMapCoordQueryRef = useRef(onMapCoordinateQuery);
  useEffect(() => {
    onMapCoordQueryRef.current = onMapCoordinateQuery;
  }, [onMapCoordinateQuery]);

  const mapClickModeRef = useRef(mapClickMode);
  useEffect(() => {
    mapClickModeRef.current = mapClickMode;
  }, [mapClickMode]);

  useEffect(() => {
    isVisibleRef.current = isVisible;
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!isVisible) {
      // Immediately halt any in-flight flyTo animation before the container hides (0x0)
      try {
        map.stop();
      } catch {}
      return;
    }

    const timer = setTimeout(() => {
      if (!hasNonZeroViewport(map)) return;

      if (needsRefitRef.current && activeParcel) {
        try {
          const tmp = L.geoJSON(activeParcel);
          safeFlyToBounds(map, tmp.getBounds(), 0.55);
        } catch {}
        pendingFlyToRef.current = null;
      } else if (pendingFlyToRef.current) {
        const target = pendingFlyToRef.current;
        pendingFlyToRef.current = null;
        safeFlyTo(map, target.lat, target.lng, target.zoom, 0.55);
      }
    }, 80);

    return () => clearTimeout(timer);
  }, [isVisible, activeParcel]);

  // Initialize Map safely (only once on mount)
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.invalidateSize();
      return;
    }

    if ((mapContainerRef.current as any)._leaflet_id) {
      delete (mapContainerRef.current as any)._leaflet_id;
    }

    let map: L.Map;
    try {
      map = L.map(mapContainerRef.current, {
        center: [41.015, 28.96],
        zoom: 13,
        minZoom: 3,
        maxZoom: 23,
        zoomSnap: 0.25,
        zoomDelta: 1,
        wheelPxPerZoomLevel: 60,
        bounceAtZoomLimits: false,
        touchZoom: true,
        scrollWheelZoom: true,
        doubleClickZoom: true,
        boxZoom: true,
        zoomControl: false,
        attributionControl: true,
      });
    } catch (err) {
      console.error('Leaflet container initialization error caught:', err);
      return;
    }

    const initialTile = TILE_LAYERS[baseLayer] || TILE_LAYERS.osm;
    const tl = L.tileLayer(initialTile.url, {
      attribution: initialTile.attribution,
      maxNativeZoom: initialTile.maxZoom,
      maxZoom: 23,
    }).addTo(map);

    tileLayerRef.current = tl;
    savedLayerGroupRef.current = L.layerGroup().addTo(map);
    activeLayerGroupRef.current = L.layerGroup().addTo(map);
    userLocationGroupRef.current = L.layerGroup().addTo(map);

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setCursorCoords({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    });

    map.on('zoomend', () => {
      setCurrentZoom(map.getZoom());
    });

    // Map Click Handler: queries coordinate when mapClickMode is enabled
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!mapClickModeRef.current) return;
      const lat = e.latlng.lat;
      const lng = e.latlng.lng;

      if (clickMarkerRef.current && mapInstanceRef.current) {
        try {
          mapInstanceRef.current.removeLayer(clickMarkerRef.current);
        } catch {}
      }
      const rippleIcon = L.divIcon({
        className: 'custom-ripple-icon',
        html: '<div class="map-click-ripple"></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      clickMarkerRef.current = L.marker([lat, lng], { icon: rippleIcon, interactive: false }).addTo(map);

      onMapCoordQueryRef.current(lat, lng);
    });

    mapInstanceRef.current = map;

    const safeInvalidate = () => {
      const el = mapContainerRef.current;
      if (mapInstanceRef.current && el && el.clientWidth > 0 && el.clientHeight > 0) {
        mapInstanceRef.current.invalidateSize(false);
      }
    };

    const timer1 = setTimeout(safeInvalidate, 60);
    const timer2 = setTimeout(safeInvalidate, 300);
    const timer3 = setTimeout(safeInvalidate, 1000);

    const resizeObserver = new ResizeObserver(safeInvalidate);
    resizeObserver.observe(mapContainerRef.current);

    const handleWindowResize = safeInvalidate;
    window.addEventListener('resize', handleWindowResize);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Base Layer Switch
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      try {
        map.removeLayer(tileLayerRef.current);
      } catch {}
    }
    const cfg = TILE_LAYERS[baseLayer] || TILE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxNativeZoom: cfg.maxZoom,
      maxZoom: 23,
    }).addTo(map);
  }, [baseLayer]);

  // Fly to target center (deferred safely if map tab is currently hidden)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !flyToCenter) return;
    safeFlyTo(map, flyToCenter.lat, flyToCenter.lng, flyToCenter.zoom, 0.75);
  }, [flyToCenter]);

  // Render Live Browser GPS User Location Dot + Accuracy Circle
  useEffect(() => {
    const group = userLocationGroupRef.current;
    if (!group) return;
    try {
      group.clearLayers();
    } catch {}
    if (!userLocation) return;

    const { lat, lng, accuracy } = userLocation;
    const visualRadius = Math.min(Math.max(accuracy || 15, 8), 300);

    L.circle([lat, lng], {
      radius: visualRadius,
      color: '#2563eb',
      weight: 1.5,
      opacity: 0.45,
      fillColor: '#3b82f6',
      fillOpacity: 0.14,
      interactive: false,
    }).addTo(group);

    const gpsIcon = L.divIcon({
      className: 'tkgm-user-gps-wrapper',
      html: '<div class="tkgm-user-gps-marker"><div class="tkgm-user-gps-halo"></div><div class="tkgm-user-gps-dot"></div></div>',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    const marker = L.marker([lat, lng], {
      icon: gpsIcon,
      zIndexOffset: 900,
    });
    const accLabel = accuracy ? ` (±${Math.round(accuracy)} m)` : '';
    marker.bindTooltip(`Konumunuz${accLabel}`, {
      direction: 'top',
      offset: [0, -10],
      className: 'tkgm-vertex-label',
    });
    marker.addTo(group);
  }, [userLocation]);

  // Render Active Parcel Polygon & Vertices
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = activeLayerGroupRef.current;
    if (!map || !group) return;

    try {
      group.clearLayers();
    } catch {}

    if (!activeParcel) return;

    if (clickMarkerRef.current) {
      try {
        map.removeLayer(clickMarkerRef.current);
      } catch {}
      clickMarkerRef.current = null;
    }

    try {
      const props = activeParcel.properties || ({} as any);
      const mLat = Number(props.merkezEnlem) || 41.0082;
      const mLng = Number(props.merkezBoylam) || 28.9784;
      const isOsm = props.kaynak === 'OSM-Yapi-Izi';
      const isManual = props.kaynak === 'Manuel-Giris';
      const hasGeomCoords =
        activeParcel.geometry &&
        Array.isArray(activeParcel.geometry.coordinates) &&
        activeParcel.geometry.coordinates.length > 0 &&
        Array.isArray(activeParcel.geometry.coordinates[0]) &&
        activeParcel.geometry.coordinates[0].length > 0;

      const kentInfo = getDistrictKentRehberiInfo(props.ilAd, props.ilceAd, mLat, mLng);
      const sourceLabel = isOsm
        ? 'OSM Bina İzi (Tahmini)'
        : isManual
          ? 'Manuel Tapu Girişi'
          : 'Canlı TKGM';
      const sourceColorClass = isOsm
        ? 'text-teal-700'
        : isManual
          ? 'text-amber-700'
          : 'text-emerald-700';
      const headingText =
        props.adaNo && props.adaNo !== '—'
          ? `Ada ${props.adaNo} / Parsel ${props.parselNo}`
          : props.adres || props.mevkii || `${props.mahalleAd || 'Seçili Konum'}`;

      const popupHtml = `
        <div class="p-3.5 text-slate-900 font-sans">
          <div class="text-[11px] font-semibold text-blue-600 mb-1">
            ${props.ilAd || 'İSTANBUL'} · ${props.ilceAd || ''} · ${props.mahalleAd || ''}
          </div>
          <div class="text-sm font-bold font-mono text-slate-900 mb-2">
            ${headingText}
          </div>
          <div class="grid grid-cols-2 gap-2 pt-2 pb-2 border-t border-slate-200 text-xs">
            <div>
              <span class="text-slate-500 block text-[10px] font-medium">${isOsm ? 'Tahmini Taban' : 'Tapu Alanı'}</span>
              <span class="font-mono font-bold text-slate-950 text-sm">${props.alanFormatted || '-'}</span>
            </div>
            <div>
              <span class="text-slate-500 block text-[10px] font-medium">Çevre Uzunluğu</span>
              <span class="font-mono font-semibold text-slate-800 text-xs">${props.cevreUzunlugu ? `${Number(props.cevreUzunlugu).toFixed(1)} m` : '-'}</span>
            </div>
            <div>
              <span class="text-slate-500 block text-[10px] font-medium">Zemin Sınıfı</span>
              <span class="font-semibold text-amber-700 text-xs">${props.jeoteknik?.zeminSinifi ? props.jeoteknik.zeminSinifi.split(' ')[0] : 'ZC'}</span>
            </div>
            <div>
              <span class="text-slate-500 block text-[10px] font-medium">Deprem PGA</span>
              <span class="font-mono font-semibold text-rose-700 text-xs">${props.jeoteknik?.pgaIvm || '0.40g'}</span>
            </div>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
            <span>${mLat.toFixed(5)}, ${mLng.toFixed(5)}</span>
            <span class="${sourceColorClass} font-sans font-semibold shrink-0">${sourceLabel}</span>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 grid grid-cols-3 gap-1 text-center text-[11px] font-semibold">
            <a href="${props.tkgmUrl || `https://parselsorgu.tkgm.gov.tr/#ara/cografi/${mLat}/${mLng}`}" target="_blank" rel="noopener noreferrer" class="py-1.5 px-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded transition-colors">TKGM ↗</a>
            <a href="${kentInfo.url}" target="_blank" rel="noopener noreferrer" title="${kentInfo.municipalityName} Kent Rehberi" class="py-1.5 px-1 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded transition-colors truncate">Kent Rehberi ↗</a>
            <a href="${props.eplanUrl || 'https://planaski.ibb.gov.tr/'}" target="_blank" rel="noopener noreferrer" class="py-1.5 px-1 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded transition-colors">E-Plan ↗</a>
          </div>
        </div>
      `;

      if (hasGeomCoords) {
        const geoJsonLayer = L.geoJSON(activeParcel, {
          style: isOsm
            ? {
                color: '#0d9488',
                weight: 3,
                dashArray: '6 4',
                opacity: 1,
                fillColor: '#2dd4bf',
                fillOpacity: 0.34,
              }
            : {
                color: '#0284c7',
                weight: 3.5,
                opacity: 1,
                fillColor: '#38bdf8',
                fillOpacity: 0.36,
              },
        });
        geoJsonLayer.bindPopup(popupHtml);
        geoJsonLayer.addTo(group);

        const centerIcon = L.divIcon({
          className: 'custom-parcel-center',
          html: `<div class="tkgm-parcel-center-label">
            <span>${props.adaNo && props.adaNo !== '—' ? `Ada ${props.adaNo} / Parsel ${props.parselNo}` : props.mahalleAd || 'Bina'} · ${props.alanFormatted || ''}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker([mLat, mLng], {
          icon: centerIcon,
          interactive: false,
        }).addTo(group);

        const vertices = Array.isArray(props.koseKoordinatlari) ? props.koseKoordinatlari : [];
        if (showVertices && vertices.length > 0) {
          vertices.forEach((pt) => {
            const pLat = Number(pt.lat);
            const pLng = Number(pt.lng);
            if (isNaN(pLat) || isNaN(pLng)) return;
            const vm = L.circleMarker([pLat, pLng], {
              radius: 4,
              color: '#0f172a',
              weight: 1.5,
              fillColor: isOsm ? '#5eead4' : '#facc15',
              fillOpacity: 1,
            });
            vm.bindTooltip(`K${pt.no}: ${pLat.toFixed(5)}, ${pLng.toFixed(5)}`, {
              direction: 'top',
              className: 'tkgm-vertex-label',
            });
            vm.addTo(group);
          });
        }

        safeFlyToBounds(map, geoJsonLayer.getBounds(), 0.7);
      } else {
        // Pin marker for manual tapu entry or non-building OSM point (never draws a fake polygon)
        const pinMarker = L.circleMarker([mLat, mLng], {
          radius: 9,
          color: '#ffffff',
          weight: 2.5,
          fillColor: isManual ? '#d97706' : '#0d9488',
          fillOpacity: 0.95,
        });
        pinMarker.bindPopup(popupHtml);
        pinMarker.addTo(group);

        const centerIcon = L.divIcon({
          className: 'custom-parcel-center',
          html: `<div class="tkgm-parcel-center-label">
            <span>${headingText} · ${props.alanFormatted || ''}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        L.marker([mLat, mLng], {
          icon: centerIcon,
          interactive: false,
        }).addTo(group);

        safeFlyTo(map, mLat, mLng, 18, 0.7);
      }
    } catch (renderErr) {
      console.warn('Parcel polygon render error caught:', renderErr);
    }
  }, [activeParcel, showVertices]);

  // Clear temporary click ripple marker once query finishes
  useEffect(() => {
    if (!isLoading && clickMarkerRef.current && mapInstanceRef.current) {
      try {
        mapInstanceRef.current.removeLayer(clickMarkerRef.current);
      } catch {}
      clickMarkerRef.current = null;
    }
  }, [isLoading]);

  // Render Saved / Favorite Parcels on Map (with stopPropagation so clicking doesn't fire coordinate query)
  useEffect(() => {
    const group = savedLayerGroupRef.current;
    if (!group) return;
    try {
      group.clearLayers();
    } catch {}
    if (!showAllSavedOnMap) return;

    savedParcels.forEach((item) => {
      try {
        if (!item || !item.feature || !item.feature.geometry) return;
        if (activeParcel && item.feature.properties?.id === activeParcel.properties?.id) return;
        const layer = L.geoJSON(item.feature, {
          style: {
            color: item.isFavorite ? '#f59e0b' : '#64748b',
            weight: 2,
            dashArray: '4 4',
            fillColor: item.isFavorite ? '#f59e0b' : '#475569',
            fillOpacity: 0.22,
          },
        });
        layer.on('click', (e: L.LeafletMouseEvent) => {
          L.DomEvent.stopPropagation(e);
          onSelectSavedParcel(item.feature);
        });
        const p = item.feature.properties || {};
        layer.bindTooltip(
          `${p.mahalleAd || ''} Ada ${p.adaNo || ''} / Parsel ${p.parselNo || ''} (${p.alanFormatted || ''})`,
          { direction: 'top' }
        );
        layer.addTo(group);
      } catch (e) {
        console.warn('Saved parcel map layer render error:', e);
      }
    });
  }, [savedParcels, showAllSavedOnMap, activeParcel, onSelectSavedParcel]);

  return (
    <div className="relative w-full h-full min-h-[300px] overflow-hidden bg-slate-950 flex flex-col select-none">
      {/* Real Functional Leaflet Map Container */}
      <div
        id="tkgm-cbs-leaflet-container"
        ref={mapContainerRef}
        className={`w-full h-full flex-1 z-0 outline-none ${mapClickMode ? 'cursor-crosshair' : 'cursor-grab'}`}
      />

      {/* Loading banner when querying parcel or GPS */}
      {(isLoading || isLocating) && (
        <div className="absolute top-16 lg:top-4 left-1/2 -translate-x-1/2 z-[600] px-3.5 py-2 bg-slate-900/95 text-white text-xs font-semibold rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-2 border border-slate-700 whitespace-nowrap">
          <div className="w-3.5 h-3.5 border-2 border-sky-400 border-t-transparent rounded-full animate-spin shrink-0" />
          <span>{isLocating ? 'GPS Konumunuz Alınıyor...' : 'TKGM Parsel Verisi Sorgulanıyor...'}</span>
        </div>
      )}

      {/* Top Left Floating Controls: Base Layer Switcher + Mobile Fullscreen */}
      <div className="absolute top-3 left-3 right-16 lg:right-auto z-[500] flex flex-wrap items-center gap-2 pointer-events-auto">
        <div className="flex items-center gap-1 p-1 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-xl max-w-full overflow-x-auto">
          {(Object.keys(TILE_LAYERS) as MapBaseLayer[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setBaseLayer(key)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                baseLayer === key
                  ? 'bg-blue-600 text-white shadow-xs font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {TILE_LAYERS[key].shortName}
            </button>
          ))}
        </div>

        {/* Click-to-Query vs Pan Mode Toggle (available on mobile & desktop) */}
        <button
          type="button"
          onClick={onToggleMapClickMode}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-xl border shadow-xl backdrop-blur-md transition-colors whitespace-nowrap shrink-0 ${
            mapClickMode
              ? 'bg-slate-900/90 border-sky-500/50 text-sky-300 hover:bg-slate-800'
              : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:text-white'
          }`}
          title={mapClickMode ? 'Haritada dokunarak sorgulama açık' : 'Yalnızca harita kaydırma modu'}
        >
          {mapClickMode ? <MousePointerClick className="w-3.5 h-3.5" /> : <Hand className="w-3.5 h-3.5" />}
          <span>{mapClickMode ? 'Dokun & Sorgula' : 'Gezinme'}</span>
        </button>
      </div>

      {/* Right Map Action Controls (touch-friendly >= 40px targets) */}
      <div className="absolute top-3 right-3 z-[500] flex flex-col gap-1.5 pointer-events-auto">
        {/* Zoom In / Out */}
        <div className="flex flex-col bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-xl overflow-hidden shadow-xl">
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            className="w-10 h-10 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors border-b border-slate-800"
            aria-label="Yakınlaştır"
            title="Yakınlaştır (+)"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            className="w-10 h-10 flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors"
            aria-label="Uzaklaştır"
            title="Uzaklaştır (-)"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {/* GPS Locate Me Button */}
        <button
          type="button"
          onClick={onLocateUser}
          disabled={isLocating}
          className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-colors shadow-xl backdrop-blur-md ${
            userLocation
              ? 'bg-blue-600 text-white border-blue-400/60 hover:bg-blue-500'
              : 'bg-slate-900/90 text-sky-400 border-slate-700/80 hover:bg-slate-800 hover:text-white'
          }`}
          title="Konumumu Bul ve Parseli Sorgula"
          aria-label="Konumumu Bul"
        >
          {isLocating ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
        </button>

        {/* Focus to Active Parcel */}
        {activeParcel && (
          <button
            type="button"
            onClick={() => {
              const map = mapInstanceRef.current;
              if (!map) return;
              const tmp = L.geoJSON(activeParcel);
              safeFlyToBounds(map, tmp.getBounds(), 0.65);
            }}
            className="w-10 h-10 flex items-center justify-center bg-slate-900/90 text-slate-100 border border-slate-700/80 rounded-xl shadow-xl hover:bg-slate-800 transition-colors backdrop-blur-md"
            title="Aktif Parsele Odaklan"
            aria-label="Aktif Parsele Odaklan"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}

        {/* Toggle Corner Vertices */}
        <button
          type="button"
          onClick={() => setShowVertices((v) => !v)}
          className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-colors shadow-xl backdrop-blur-md ${
            showVertices
              ? 'bg-slate-900/90 text-amber-400 border-amber-500/50'
              : 'bg-slate-900/90 text-slate-400 border-slate-700/80'
          }`}
          title={showVertices ? 'Köşe Noktalarını Gizle' : 'Köşe Noktalarını Göster (K1..Kn)'}
          aria-label="Köşe Noktaları"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        {/* Saved Parcels toggle */}
        <button
          type="button"
          onClick={onToggleShowAllSaved}
          className={`w-10 h-10 flex items-center justify-center rounded-xl border transition-colors shadow-xl backdrop-blur-md ${
            showAllSavedOnMap
              ? 'bg-slate-900/90 text-amber-400 border-amber-500/50'
              : 'bg-slate-900/90 text-slate-400 border-slate-700/80'
          }`}
          title={showAllSavedOnMap ? 'Kayıtlı Parselleri Gizle' : 'Kayıtlı Parselleri Göster'}
          aria-label="Kayıtlı Parseller"
        >
          {showAllSavedOnMap ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
        </button>
      </div>

      {/* Collapsible Floating Active Parcel Bottom Info Card */}
      {activeParcel && (
        <div className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 lg:left-4 lg:right-auto lg:max-w-md z-[500] pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-3 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsBottomCardMinimized((v) => !v)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="text-[11px] font-semibold text-blue-600 truncate">
                  {activeParcel.properties.ilAd} · {activeParcel.properties.ilceAd} · {activeParcel.properties.mahalleAd}
                  {activeParcel.properties.kaynak === 'OSM-Yapi-Izi'
                    ? ' · OSM Bina İzi'
                    : activeParcel.properties.kaynak === 'Manuel-Giris'
                      ? ' · Manuel'
                      : ''}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 flex items-center gap-2">
                  <span className="truncate">
                    {activeParcel.properties.adaNo && activeParcel.properties.adaNo !== '—'
                      ? `Ada ${activeParcel.properties.adaNo} / Parsel ${activeParcel.properties.parselNo}`
                      : activeParcel.properties.adres || activeParcel.properties.mevkii || 'Seçili Konum'}
                  </span>
                  <span className="text-slate-300 font-sans" aria-hidden="true">·</span>
                  <span className="text-blue-700 shrink-0">{activeParcel.properties.alanFormatted}</span>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {onToggleFavorite && (
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeParcel)}
                    className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-amber-500 rounded-lg hover:bg-slate-100 transition-colors"
                    title="Favoriye Ekle / Çıkar"
                    aria-label="Favori"
                  >
                    <Star className={`w-4 h-4 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => exportAsGeoJSON(activeParcel)}
                  className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-blue-600 rounded-lg hover:bg-slate-100 transition-colors"
                  title="GeoJSON İndir"
                  aria-label="GeoJSON İndir"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsBottomCardMinimized((v) => !v)}
                  className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
                  title={isBottomCardMinimized ? 'Kartı Genişlet' : 'Kartı Daralt'}
                  aria-label={isBottomCardMinimized ? 'Kartı Genişlet' : 'Kartı Daralt'}
                >
                  {isBottomCardMinimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!isBottomCardMinimized && (
              <div className="mt-3 space-y-2.5">
                {/* Quick Metrics Row */}
                <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center text-xs">
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 font-medium">Nitelik</div>
                    <div className="font-semibold text-slate-900 truncate">{activeParcel.properties.nitelik || 'Arsa'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-medium">Zemin Sınıfı</div>
                    <div className="font-bold text-amber-700 font-mono">
                      {activeParcel.properties.jeoteknik?.zeminSinifi
                        ? activeParcel.properties.jeoteknik.zeminSinifi.split(' ')[0]
                        : 'ZC'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-medium">Köşe / Çevre</div>
                    <div className="font-mono tabular-nums font-semibold text-slate-900">
                      {activeParcel.properties.koseKoordinatlari?.length
                        ? `${activeParcel.properties.koseKoordinatlari.length} · ${Math.round(activeParcel.properties.cevreUzunlugu || 0)}m`
                        : '—'}
                    </div>
                  </div>
                </div>

                {/* External Official Portals Bar */}
                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
                  <a
                    href={
                      activeParcel.properties.tkgmUrl ||
                      `https://parselsorgu.tkgm.gov.tr/#ara/cografi/${activeParcel.properties.merkezEnlem}/${activeParcel.properties.merkezBoylam}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1.5 px-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-blue-700 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span>TKGM</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href={
                      getDistrictKentRehberiInfo(
                        activeParcel.properties.ilAd,
                        activeParcel.properties.ilceAd,
                        activeParcel.properties.merkezEnlem,
                        activeParcel.properties.merkezBoylam
                      ).url
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    title={
                      getDistrictKentRehberiInfo(
                        activeParcel.properties.ilAd,
                        activeParcel.properties.ilceAd,
                        activeParcel.properties.merkezEnlem,
                        activeParcel.properties.merkezBoylam
                      ).label
                    }
                    className="py-1.5 px-2 bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-slate-700 hover:text-emerald-700 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span>Kent Rehberi</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <a
                    href={activeParcel.properties.eplanUrl || 'https://planaski.ibb.gov.tr/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1.5 px-2 bg-slate-50 hover:bg-amber-50 border border-slate-200 text-slate-700 hover:text-amber-700 rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span>E-Plan</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center gap-2 pt-0.5">
                  {onOpenContractorModal && (
                    <button
                      type="button"
                      onClick={onOpenContractorModal}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors whitespace-nowrap"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>İmar & Fizibilite</span>
                    </button>
                  )}
                  {onOpenDetails && (
                    <button
                      type="button"
                      onClick={onOpenDetails}
                      className="px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-950 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <span>Zemin Analizi</span>
                    </button>
                  )}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${activeParcel.properties.merkezEnlem},${activeParcel.properties.merkezBoylam}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 flex items-center justify-center text-slate-600 hover:text-blue-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
                    title="Google Haritalar ile Yol Tarifi Al"
                    aria-label="Yol Tarifi"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Desktop Coordinate Readout */}
      <div className="absolute bottom-2 right-2 z-[450] hidden sm:flex items-center gap-2 px-3 py-1 bg-slate-900/85 backdrop-blur-md border border-slate-700/60 rounded-lg text-[11px] font-mono tabular-nums text-slate-300 pointer-events-none shadow-lg">
        <Compass className="w-3 h-3 text-sky-400" />
        <span>
          {cursorCoords.lat.toFixed(5)}, {cursorCoords.lng.toFixed(5)}
        </span>
        <span className="text-slate-500">·</span>
        <span className="text-slate-400">Z{Number(currentZoom.toFixed(1))}</span>
      </div>
    </div>
  );
};

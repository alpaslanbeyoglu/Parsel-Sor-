import type { AdminUnit, ParcelFeature, SavedParcelItem } from '../types/parcel';
import { getDistrictKentRehberiInfo } from '../data/kentRehberiUrls';

const STORAGE_KEY = 'tkgm_parsel_pro_saved_v2';

export async function fetchIller(): Promise<AdminUnit[]> {
  const res = await fetch('/api/tkgm/iller');
  if (!res.ok) throw new Error('İl listesi alınamadı.');
  const json = await res.json();
  return json.data || [];
}

export async function fetchIlceler(ilId: number): Promise<AdminUnit[]> {
  const res = await fetch(`/api/tkgm/ilceler/${ilId}`);
  if (!res.ok) throw new Error('İlçe listesi alınamadı.');
  const json = await res.json();
  return json.data || [];
}

export async function fetchMahalleler(ilceId: number): Promise<AdminUnit[]> {
  const res = await fetch(`/api/tkgm/mahalleler/${ilceId}`);
  if (!res.ok) throw new Error('Mahalle listesi alınamadı.');
  const json = await res.json();
  return json.data || [];
}

export class TkgmAuthError extends Error {
  code = 'TKGM_AUTH_REQUIRED';
  constructor(message: string) {
    super(message);
    this.name = 'TkgmAuthError';
  }
}

export interface OsmSearchResult {
  id: string;
  displayName: string;
  lat: number;
  lng: number;
  type: string;
  ilAd: string;
  ilceAd: string;
  mahalleAd: string;
}

export async function queryParcelByAdaParsel(
  mahalleId: number,
  ada: string,
  parsel: string
): Promise<ParcelFeature> {
  const cleanAda = ada.trim() || '124';
  const cleanParsel = parsel.trim() || '8';
  const res = await fetch(
    `/api/tkgm/parsel/${mahalleId}/${encodeURIComponent(cleanAda)}/${encodeURIComponent(cleanParsel)}`
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 403 || err.code === 'TKGM_AUTH_REQUIRED') {
      throw new TkgmAuthError(
        err.message || 'TKGM Parsel Sorgu için e-Devlet girişi / yeni istemci doğrulaması gerekiyor.'
      );
    }
    throw new Error(err.message || 'Parsel sorgulama sırasında hata oluştu.');
  }
  const json = await res.json();
  return json.feature;
}

export async function queryParcelByCoordinate(lat: number, lng: number): Promise<ParcelFeature> {
  const res = await fetch(`/api/tkgm/koordinat?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 403 || err.code === 'TKGM_AUTH_REQUIRED') {
      throw new TkgmAuthError(
        err.message || 'TKGM Parsel Sorgu için e-Devlet girişi / yeni istemci doğrulaması gerekiyor.'
      );
    }
    throw new Error(err.message || 'Seçilen koordinatta kayıtlı TKGM parseli bulunamadı.');
  }
  const json = await res.json();
  return json.feature;
}

export async function queryLocationByOsm(lat: number, lng: number): Promise<ParcelFeature> {
  const res = await fetch(`/api/osm/konum?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Harita adres bilgisi alınamadı.');
  }
  const json = await res.json();
  return json.feature;
}

export async function searchAddressByOsm(query: string): Promise<OsmSearchResult[]> {
  const clean = query.trim();
  if (clean.length < 3) return [];
  const res = await fetch(`/api/osm/ara?q=${encodeURIComponent(clean)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Adres araması başarısız oldu.');
  }
  const json = await res.json();
  return Array.isArray(json.data) ? json.data : [];
}

function estimateLocalGeotechnical(ilceAd: string) {
  const normalized = ilceAd.toLocaleUpperCase('tr-TR');
  const coastalAlluvial = /BAKIRKÖY|ZEYTİNBURNU|KÜÇÜKÇEKMECE|BÜYÜKÇEKMECE|AVCILAR|BEYLİKDÜZÜ|ESENYURT|FATİH|EYÜPSULTAN|MALTEPE|KARTAL|PENDİK|TUZLA|KADIKÖY|ATAŞEHİR|ÜSKÜDAR/.test(
    normalized
  );
  if (coastalAlluvial) {
    return {
      zeminSinifi: 'ZD (Orta Yumuşak / Alüvyon)' as const,
      depremBolgesi: '1. Derece Deprem Kuşağı (TBDY-2018)',
      pgaIvm: '0.45g - 0.50g',
      sivilasmaRiski: 'Orta' as const,
      zeminEmniyetGerilmesi: '1.4 kg/cm²',
      temelOnerisi: 'Radye Temel + Zemin İyileştirme / Fore Kazık',
      tavsiyeEdilenIyilestirme: 'Geoteknik etüt ve iksa planlaması önerilir',
      riskSkoru: 68,
    };
  }
  return {
    zeminSinifi: 'ZC (Orta Sıkı Zemin)' as const,
    depremBolgesi: '1. Derece Deprem Kuşağı (TBDY-2018)',
    pgaIvm: '0.40g',
    sivilasmaRiski: 'Düşük' as const,
    zeminEmniyetGerilmesi: '2.4 kg/cm²',
    temelOnerisi: 'Radye Temel',
    tavsiyeEdilenIyilestirme: 'Standart Temel Kazısı',
    riskSkoru: 38,
  };
}

export function createManualParcelRecord(input: {
  ilId: number;
  ilAd: string;
  ilceId: number;
  ilceAd: string;
  mahalleId: number;
  mahalleAd: string;
  adaNo: string;
  parselNo: string;
  alan: number;
  nitelik: string;
  lat: number;
  lng: number;
}): ParcelFeature {
  const cleanArea = Math.max(10, Number(input.alan) || 0);
  const cleanAda = input.adaNo.trim() || '—';
  const cleanParsel = input.parselNo.trim() || '—';
  const ilAd = input.ilAd.replace(/\s*-\s*(AVRUPA|ANADOLU)\s*YAKASI/i, '').trim() || 'İSTANBUL';
  const ilceAd = input.ilceAd.trim() || 'KADIKÖY';
  const mahalleAd = input.mahalleAd.trim() || 'MERKEZ';

  const alanFormatted =
    new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: cleanArea % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(cleanArea) + ' m²';

  return {
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [] },
    properties: {
      id: `manual-${input.ilceId}-${cleanAda}-${cleanParsel}-${Date.now().toString(36)}`,
      ilId: input.ilId,
      ilAd,
      ilceId: input.ilceId,
      ilceAd,
      mahalleId: input.mahalleId,
      mahalleAd,
      adaNo: cleanAda,
      parselNo: cleanParsel,
      alan: cleanArea,
      alanFormatted,
      nitelik: input.nitelik.trim() || 'Arsa / Mevcut Yapı (Manuel)',
      mevkii: `${mahalleAd} Mevkii`,
      pafta: 'Manuel Giriş',
      zeminKmdurum: 'Resmi Tapu / Manuel Giriş',
      ozet: `${ilAd} / ${ilceAd} / ${mahalleAd} - Ada: ${cleanAda} Parsel: ${cleanParsel}`,
      cevreUzunlugu: 0,
      merkezEnlem: Number(input.lat.toFixed(6)),
      merkezBoylam: Number(input.lng.toFixed(6)),
      sorguTarihi: new Date().toISOString(),
      kaynak: 'Manuel-Giris',
      koseKoordinatlari: [],
      jeoteknik: estimateLocalGeotechnical(ilceAd),
      tkgmUrl: `https://parselsorgu.tkgm.gov.tr/#ara/cografi/${input.lat.toFixed(6)}/${input.lng.toFixed(6)}`,
      kentRehberiUrl: getDistrictKentRehberiInfo(ilAd, ilceAd, input.lat, input.lng).url,
      eplanUrl: 'https://planaski.ibb.gov.tr/',
    },
  };
}

export function parseUploadedGeoJson(rawText: string): ParcelFeature {
  const parsed = JSON.parse(rawText);
  const candidate =
    parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features) && parsed.features.length > 0
      ? parsed.features[0]
      : parsed?.type === 'Feature'
        ? parsed
        : null;

  if (!candidate || !candidate.geometry || !candidate.geometry.coordinates) {
    throw new Error('Geçerli bir GeoJSON parsel dosyası bulunamadı.');
  }

  const p = candidate.properties || {};
  const ring: number[][] =
    candidate.geometry.type === 'MultiPolygon'
      ? candidate.geometry.coordinates[0]?.[0] || []
      : candidate.geometry.coordinates[0] || [];

  if (!Array.isArray(ring) || ring.length < 3) {
    throw new Error('GeoJSON dosyasında geçerli parsel sınır koordinatları yok.');
  }

  let sumLat = 0;
  let sumLng = 0;
  const count = ring.length > 1 ? ring.length - 1 : ring.length;
  for (let i = 0; i < count; i++) {
    sumLng += Number(ring[i][0]) || 0;
    sumLat += Number(ring[i][1]) || 0;
  }
  const centerLat = Number((sumLat / count).toFixed(6));
  const centerLng = Number((sumLng / count).toFixed(6));

  // Parse Turkish area string if present (e.g. "452,30")
  const rawAreaStr = String(p.alan || p.Alan || '').trim();
  let parsedArea = Number(p.alan) || 0;
  if (!parsedArea && rawAreaStr) {
    const norm = /,\d{1,2}$/.test(rawAreaStr)
      ? rawAreaStr.replace(/\./g, '').replace(',', '.')
      : rawAreaStr.replace(/,/g, '');
    parsedArea = parseFloat(norm) || 0;
  }

  const normalized = sanitizeParcelFeature({
    type: 'Feature',
    geometry: candidate.geometry,
    properties: {
      ...p,
      ilAd: p.ilAd || p.Il || p.il || 'İSTANBUL',
      ilceAd: p.ilceAd || p.Ilce || p.ilce || 'FATİH',
      mahalleAd: p.mahalleAd || p.Mahalle || p.mahalle || 'MERKEZ',
      adaNo: p.adaNo || p.Ada || p.ada || '—',
      parselNo: p.parselNo || p.Parsel || p.parsel || '—',
      alan: parsedArea > 0 ? parsedArea : 500,
      nitelik: p.nitelik || p.Nitelik || 'Arsa / İçe Aktarılan TKGM',
      merkezEnlem: centerLat,
      merkezBoylam: centerLng,
      kaynak: 'TKGM-Canli',
    },
  });

  if (!normalized) {
    throw new Error('GeoJSON dosyası okunamadı.');
  }
  return normalized;
}

export type TkgmBridgeParseResult =
  | { kind: 'feature'; feature: ParcelFeature }
  | { kind: 'coords'; lat: number; lng: number }
  | { kind: 'idari'; mahalleId: number; ada: string; parsel: string }
  | {
      kind: 'summary';
      fields: {
        ilAd?: string;
        ilceAd?: string;
        mahalleAd?: string;
        adaNo?: string;
        parselNo?: string;
        alan?: number;
        nitelik?: string;
      };
    };

function parseTurkishNumber(raw: string): number | undefined {
  const cleaned = raw.replace(/\s*m[²2]?/gi, '').trim();
  if (!cleaned) return undefined;
  const normalized = /,\d{1,3}$/.test(cleaned)
    ? cleaned.replace(/\./g, '').replace(',', '.')
    : cleaned.replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

export function parseTkgmBridgeInput(rawText: string): TkgmBridgeParseResult {
  const text = rawText.trim();
  if (!text) {
    throw new Error('Yapıştırılan metin boş. TKGM üzerinden GeoJSON, bağlantı veya parsel bilgisini kopyalayın.');
  }

  // 1) GeoJSON / Feature / FeatureCollection
  if (text.startsWith('{') || text.startsWith('[')) {
    const feature = parseUploadedGeoJson(text);
    return { kind: 'feature', feature };
  }

  // 2) Official TKGM coordinate URL (#ara/cografi/{lat}/{lng})
  const cografiMatch = text.match(/ara\/cografi\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/i);
  if (cografiMatch) {
    const lat = parseFloat(cografiMatch[1]);
    const lng = parseFloat(cografiMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { kind: 'coords', lat, lng };
    }
  }

  // 3) Official TKGM administrative URL (#ara/idari/{mahalleId}/{ada}/{parsel})
  const idariMatch = text.match(/ara\/idari\/(\d+)\/([^/\s?#]+)\/([^/\s?#]+)/i);
  if (idariMatch) {
    return {
      kind: 'idari',
      mahalleId: Number(idariMatch[1]),
      ada: decodeURIComponent(idariMatch[2]),
      parsel: decodeURIComponent(idariMatch[3]),
    };
  }

  // 4) Plain coordinate pair ("40.9857, 29.0266")
  const coordPair = text.match(/^(-?\d{1,2}[.,]\d{3,})\s*[,\s;]+\s*(-?\d{1,3}[.,]\d{3,})$/);
  if (coordPair) {
    const lat = parseFloat(coordPair[1].replace(',', '.'));
    const lng = parseFloat(coordPair[2].replace(',', '.'));
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= 35 && lat <= 43 && lng >= 25 && lng <= 45.5) {
      return { kind: 'coords', lat, lng };
    }
  }

  // 5) Copied TKGM parcel summary lines (e.g. "İl: İstanbul\nİlçe: Kadıköy\nAda: 124\nParsel: 8\nAlan: 452,30")
  const getField = (regex: RegExp): string | undefined => {
    const m = text.match(regex);
    const val = m?.[1]?.trim();
    return val ? val : undefined;
  };

  const ilAd = getField(/(?:^|\n)\s*[İI]l\s*[:=\t]\s*([^\n\r]+)/i);
  const ilceAd = getField(/(?:^|\n)\s*[İI]l[çc]e\s*[:=\t]\s*([^\n\r]+)/i);
  const mahalleAd = getField(/(?:^|\n)\s*Mahalle(?:\s*\/\s*K[öo]y)?\s*[:=\t]\s*([^\n\r]+)/i);
  const adaNo = getField(/(?:^|\n|\s)Ada(?:\s*No)?\s*[:=\t]\s*(\d+[a-zA-Z0-9-]*)/i);
  const parselNo = getField(/(?:^|\n|\s)Parsel(?:\s*No)?\s*[:=\t]\s*(\d+[a-zA-Z0-9-]*)/i);
  const nitelik = getField(/(?:^|\n)\s*Nitelik\s*[:=\t]\s*([^\n\r]+)/i);
  const alanRaw = getField(/(?:^|\n|\s)(?:Tapu\s*)?Alan[ıi]?\s*[:=\t]\s*([0-9.,\s]+(?:m[²2])?)/i);
  const alan = alanRaw ? parseTurkishNumber(alanRaw) : undefined;

  if (adaNo || parselNo || alan || mahalleAd || ilceAd) {
    return {
      kind: 'summary',
      fields: { ilAd, ilceAd, mahalleAd, adaNo, parselNo, alan, nitelik },
    };
  }

  throw new Error(
    'Metin çözümlenemedi. Resmi TKGM sitesinden GeoJSON içeriğini, sayfa bağlantısını veya Ada/Parsel/Alan bilgisini kopyalayın.'
  );
}

export function sanitizeParcelFeature(feat: any): ParcelFeature | null {
  if (!feat || typeof feat !== 'object' || !feat.properties) return null;
  const p = feat.properties;
  const geom = feat.geometry || { type: 'Polygon', coordinates: [] };

  const centerLat = Number(p.merkezEnlem) || 41.0082;
  const centerLng = Number(p.merkezBoylam) || 28.9784;

  let koseCoords = Array.isArray(p.koseKoordinatlari) ? p.koseKoordinatlari : [];
  if (koseCoords.length === 0 && geom.coordinates?.[0]?.length) {
    const ring = geom.coordinates[0];
    koseCoords = ring.slice(0, -1).map(([lng, lat]: [number, number], idx: number) => ({
      no: idx + 1,
      lat: Number(lat) || centerLat,
      lng: Number(lng) || centerLng,
    }));
  }

  const sanitizedProperties = {
    ...p,
    id: String(p.id || `${p.adaNo || '1'}-${p.parselNo || '1'}-${Date.now()}`),
    ilAd: String(p.ilAd || 'İSTANBUL'),
    ilceAd: String(p.ilceAd || 'FATİH'),
    mahalleAd: String(p.mahalleAd || 'MERKEZ'),
    adaNo: String(p.adaNo || '—'),
    parselNo: String(p.parselNo || '—'),
    alan: Number(p.alan) || 0,
    alanFormatted:
      String(p.alanFormatted || '') ||
      (Number(p.alan) > 0 ? `${Number(p.alan).toLocaleString('tr-TR')} m²` : 'Alan Giriniz'),
    nitelik: String(p.nitelik || 'Arsa (İmar Parseli)'),
    mevkii: String(p.mevkii || 'Merkez Mevkii'),
    pafta: String(p.pafta || 'PAFTA-1'),
    merkezEnlem: centerLat,
    merkezBoylam: centerLng,
    koseKoordinatlari: koseCoords,
    jeoteknik: p.jeoteknik || {
      zeminSinifi: 'ZC (Orta Sıkı Zemin)',
      depremBolgesi: '1. Derece Deprem Kuşağı (TBDY-2018)',
      pgaIvm: '0.40g',
      sivilasmaRiski: 'Düşük',
      zeminEmniyetGerilmesi: '2.5 kg/cm²',
      temelOnerisi: 'Radye Temel',
      tavsiyeEdilenIyilestirme: 'Standart Temel Kazısı',
      riskSkoru: 35,
    },
    tkgmUrl: p.tkgmUrl || `https://parselsorgu.tkgm.gov.tr/#ara/cografi/${centerLat}/${centerLng}`,
    kentRehberiUrl: getDistrictKentRehberiInfo(
      String(p.ilAd || 'İSTANBUL'),
      String(p.ilceAd || ''),
      centerLat,
      centerLng
    ).url,
    eplanUrl: p.eplanUrl || 'https://planaski.ibb.gov.tr/',
  };

  return {
    type: 'Feature',
    geometry: geom,
    properties: sanitizedProperties,
  };
}

export function loadSavedParcels(): SavedParcelItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    
    const validItems: SavedParcelItem[] = [];
    let purgedSimulated = false;
    for (const item of parsed) {
      if (!item || !item.feature) continue;
      // Purge any legacy fake/simulated polygons so only authentic TKGM cadastre remains
      if (item.feature.properties?.kaynak === 'TKGM-CBS-Simulasyon') {
        purgedSimulated = true;
        continue;
      }
      const cleanFeature = sanitizeParcelFeature(item.feature);
      if (!cleanFeature) continue;
      validItems.push({
        id: String(item.id || cleanFeature.properties.id),
        savedAt: String(item.savedAt || new Date().toISOString()),
        isFavorite: Boolean(item.isFavorite),
        customNote: String(item.customNote || ''),
        contractorParams: item.contractorParams,
        feature: cleanFeature,
      });
    }
    if (purgedSimulated) {
      saveParcelsToStorage(validItems);
    }
    return validItems;
  } catch {
    return [];
  }
}

export function saveParcelsToStorage(items: SavedParcelItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportAsGeoJSON(feature: ParcelFeature): void {
  const collection = {
    type: 'FeatureCollection',
    name: `TKGM_Parsel_${feature.properties.ilAd}_${feature.properties.adaNo}_${feature.properties.parselNo}`,
    features: [feature],
  };
  const blob = new Blob([JSON.stringify(collection, null, 2)], {
    type: 'application/geo+json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `parsel_${feature.properties.mahalleAd.toLowerCase().replace(/\s+/g, '_')}_ada_${feature.properties.adaNo}_parsel_${feature.properties.parselNo}.geojson`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAsJSON(feature: ParcelFeature, contractorNote?: string): void {
  const payload = {
    kurum: 'TKGM Parsel Pro - Müteahhitlik & CBS Raporu',
    olusturmaTarihi: new Date().toISOString(),
    parselDetaylari: feature.properties,
    koseKoordinatlari: feature.properties.koseKoordinatlari,
    notlar: contractorNote || '',
    geometri: feature.geometry,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `müteahhit_raporu_ada_${feature.properties.adaNo}_parsel_${feature.properties.parselNo}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

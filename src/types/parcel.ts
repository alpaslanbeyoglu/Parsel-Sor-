import type { Feature, Polygon, MultiPolygon } from 'geojson';

export interface AdminUnit {
  id: number;
  text: string;
  lat: number;
  lng: number;
  zoom?: number;
  parentId?: number;
  isIstanbul?: boolean;
  yaka?: 'Avrupa' | 'Anadolu' | 'Diger';
}

export interface GeotechnicalInfo {
  zeminSinifi:
    | 'ZA (Sağlam Kaya)'
    | 'ZB (Sağlam Kaya)'
    | 'ZC (Orta Sıkı Zemin)'
    | 'ZD (Orta Yumuşak / Alüvyon)'
    | 'ZE (Yumuşak Zemin / Dolgu)';
  depremBolgesi: string;
  pgaIvm: string; // e.g. 0.42g
  sivilasmaRiski: 'Düşük' | 'Orta' | 'Yüksek';
  zeminEmniyetGerilmesi: string; // e.g. 2.0 kg/cm²
  temelOnerisi: string;
  tavsiyeEdilenIyilestirme: string;
  riskSkoru: number; // 0 - 100
}

export interface ParcelProperties {
  id: string;
  ilId: number;
  ilAd: string;
  ilceId: number;
  ilceAd: string;
  mahalleId: number;
  mahalleAd: string;
  adaNo: string;
  parselNo: string;
  alan: number; // m²
  alanFormatted: string;
  nitelik: string;
  mevkii: string;
  pafta: string;
  zeminKmdurum: string;
  ozet: string;
  cevreUzunlugu: number; // metre
  merkezEnlem: number;
  merkezBoylam: number;
  sorguTarihi: string;
  kaynak: 'TKGM-IBB-Canli' | 'TKGM-Canli' | 'OSM-Yapi-Izi' | 'Manuel-Giris' | 'TKGM-CBS-Simulasyon';
  adres?: string;
  koseKoordinatlari: Array<{ no: number; lat: number; lng: number }>;
  jeoteknik?: GeotechnicalInfo;
  megsisId?: number | string;
  takbisId?: number | string;
  tkgmUrl?: string;
  kentRehberiUrl?: string;
  eplanUrl?: string;
}

export type ParcelFeature = Feature<Polygon | MultiPolygon, ParcelProperties>;

export type BuildQualityTier = 'ekonomik' | 'standart' | 'nitelikli' | 'luks';
export type ProposalMode = 'kat_karsiligi' | 'taahhut_fark';

export interface ContractorParams {
  emsal: number; // KAKS (e.g. 1.5, 2.07)
  taks: number; // Taban alanı katsayısı (e.g. 0.30, 0.40)
  katAdeti: number; // Normal kat adeti
  ortalamaDaireM2: number; // Yeni planlanan ort. daire brüt m²
  insaatBirimMaliyetTL: number; // Anahtar teslim TL/m²
  ortalamaSatisM2TL: number; // Bölge konut satış TL/m²
  malSahibiOran?: number; // % Kat karşılığı arsa sahibi oranı
  emsalHariciOran?: number; // % Planlı Alanlar İmar Yön. emsal dışı (0-30)
  bodrumKatSayisi?: number; // 0, 1, 2 (otopark/sığınak)
  yapiSinifi?: BuildQualityTier;
  mevcutDaireSayisi?: number; // Kentsel dönüşüm mevcut bağımsız bölüm
  mevcutDaireM2?: number; // Mevcut ortalama daire m²
  zeminKatTicari?: boolean; // Zemin kat dükkan/ticari değerlendirme
  hedefKarOrani?: number; // % Müteahhit hedef kâr marjı (teklif fiyatı hesabı)
  insaatSuresiAy?: number; // Tahmini yapım + kira süresi (ay)
  aylikKiraYardimiTL?: number; // Daire başı aylık kira desteği (TL)
  teklifTipi?: ProposalMode;
}

export interface SavedParcelItem {
  id: string;
  savedAt: string;
  isFavorite: boolean;
  customNote?: string;
  contractorParams?: ContractorParams;
  feature: ParcelFeature;
}

export interface UserLocation {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export type MapBaseLayer = 'osm' | 'satellite' | 'topo' | 'carto-light' | 'carto-dark';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  description: string;
}

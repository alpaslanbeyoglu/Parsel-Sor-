import React, { useMemo, useState } from 'react';
import {
  Star,
  Download,
  FileJson,
  Copy,
  Check,
  Table,
  FileText,
  Calculator,
  Building,
  Activity,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';
import type { ParcelFeature, ContractorParams } from '../types/parcel';
import { exportAsGeoJSON, exportAsJSON } from '../services/tkgmService';
import { getDistrictKentRehberiInfo } from '../data/kentRehberiUrls';

interface ParcelDetailsPanelProps {
  parcel: ParcelFeature | null;
  isFavorite: boolean;
  customNote: string;
  contractorParams?: ContractorParams;
  onToggleFavorite: (parcel: ParcelFeature) => void;
  onUpdateNote: (parcelId: string, note: string) => void;
  onOpenContractorModal: () => void;
  onNotify: (type: 'success' | 'info' | 'warning' | 'error', title: string, desc: string) => void;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const ParcelDetailsPanel: React.FC<ParcelDetailsPanelProps> = ({
  parcel,
  isFavorite,
  customNote,
  contractorParams,
  onToggleFavorite,
  onUpdateNote,
  onOpenContractorModal,
  onNotify,
}) => {
  const [copiedCoord, setCopiedCoord] = useState<boolean>(false);
  const [copiedVertices, setCopiedVertices] = useState<boolean>(false);
  const [activeSubTab, setActiveSubTab] = useState<'ozluk' | 'jeoteknik' | 'koordinatlar' | 'geojson'>('ozluk');
  const [noteInput, setNoteInput] = useState<string>(customNote);

  React.useEffect(() => {
    setNoteInput(customNote);
  }, [customNote, parcel?.properties.id]);

  const koseWithEdges = useMemo(() => {
    const raw = Array.isArray(parcel?.properties.koseKoordinatlari) ? parcel.properties.koseKoordinatlari : [];
    if (raw.length === 0) return [];
    return raw.map((pt, idx) => {
      const next = raw[(idx + 1) % raw.length];
      const edgeMeters =
        raw.length > 1 ? haversineMeters(Number(pt.lat), Number(pt.lng), Number(next.lat), Number(next.lng)) : 0;
      return {
        ...pt,
        nextNo: next.no,
        edgeMeters,
      };
    });
  }, [parcel]);

  const longestEdgeM = useMemo(() => {
    if (koseWithEdges.length === 0) return 0;
    return Math.max(...koseWithEdges.map((k) => k.edgeMeters));
  }, [koseWithEdges]);

  if (!parcel) {
    return (
      <div className="p-5 bg-white border border-slate-200 rounded-2xl text-center shadow-xs">
        <Building className="w-8 h-8 text-slate-400 mx-auto mb-2" />
        <h3 className="text-sm font-semibold text-slate-900 mb-1">Aktif Parsel Seçilmedi</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Haritada bir parsele dokunun, konum butonuna basın veya Ada/Parsel girerek canlı TKGM detaylarına ulaşın.
        </p>
      </div>
    );
  }

  const p = parcel.properties;
  const geo = p.jeoteknik;
  const isLive = p.kaynak === 'TKGM-IBB-Canli' || p.kaynak === 'TKGM-Canli';
  const isOsm = p.kaynak === 'OSM-Yapi-Izi';
  const isManual = p.kaynak === 'Manuel-Giris';
  const centerLat = Number(p.merkezEnlem) || 41.0082;
  const centerLng = Number(p.merkezBoylam) || 28.9784;

  const handleCopyCoordinates = async () => {
    const text = `${centerLat.toFixed(6)}, ${centerLng.toFixed(6)}`;
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedCoord(true);
      onNotify('info', 'Koordinat Kopyalandı', `WGS84 Merkez: ${text}`);
      setTimeout(() => setCopiedCoord(false), 1800);
    }
  };

  const handleCopyVerticesCsv = async () => {
    const lines = [
      'Nokta,Enlem_WGS84,Boylam_WGS84,Kenar_Uzunlugu_m',
      ...koseWithEdges.map(
        (k) => `K${k.no},${Number(k.lat).toFixed(6)},${Number(k.lng).toFixed(6)},${k.edgeMeters.toFixed(2)}`
      ),
    ];
    const ok = await copyTextSafely(lines.join('\n'));
    if (ok) {
      setCopiedVertices(true);
      onNotify('success', 'Köşe Listesi Kopyalandı', 'CSV formatında panoya alındı (Excel / NetCAD uyumlu).');
      setTimeout(() => setCopiedVertices(false), 1800);
    }
  };

  const handleExportGeoJSON = () => {
    exportAsGeoJSON(parcel);
    onNotify('success', 'GeoJSON İndirildi', `${p.mahalleAd} Ada ${p.adaNo} / Parsel ${p.parselNo} indirildi.`);
  };

  const handleExportJSON = () => {
    exportAsJSON(parcel, customNote);
    onNotify('success', 'Fizibilite Raporu İndirildi', 'Parsel özlük ve jeoteknik raporu JSON olarak indirildi.');
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateNote(p.id, noteInput);
  };

  const tkgmUrl =
    p.tkgmUrl || `https://parselsorgu.tkgm.gov.tr/#ara/cografi/${centerLat.toFixed(6)}/${centerLng.toFixed(6)}`;
  const kentRehberiInfo = getDistrictKentRehberiInfo(p.ilAd, p.ilceAd, centerLat, centerLng);
  const eplanUrl = p.eplanUrl || 'https://planaski.ibb.gov.tr/';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs text-slate-900">
      {/* Header Row */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/80">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-1">
              <span className="font-semibold text-blue-600">{p.ilAd}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700">{p.ilceAd}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-600 truncate">{p.mahalleAd}</span>
            </div>

            <h3 className="text-base font-bold text-slate-900 font-mono tabular-nums">
              {p.adaNo && p.adaNo !== '—'
                ? `Ada ${p.adaNo} / Parsel ${p.parselNo}`
                : p.adres || p.mevkii || 'Seçili Konum'}
            </h3>

            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-600">
              <span className="font-mono tabular-nums font-bold text-blue-700">{p.alanFormatted}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[180px]">{p.nitelik}</span>
              {isLive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-semibold">Canlı TKGM</span>
                </>
              )}
              {isOsm && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-700 font-semibold">OSM Bina İzi</span>
                </>
              )}
              {isManual && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-semibold">Manuel Giriş</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite(parcel)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              isFavorite
                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-500 text-amber-500' : ''}`} />
            <span>{isFavorite ? 'Favoride' : 'Favori'}</span>
          </button>
        </div>
      </div>

      {/* Official Portals Quick Links */}
      <div className="px-3.5 py-2.5 bg-slate-50/50 border-b border-slate-200 grid grid-cols-3 gap-2">
        <a
          href={tkgmUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1 py-2 px-2 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl text-[11px] font-semibold text-slate-800 hover:text-blue-700 transition-colors whitespace-nowrap"
          title="Resmi TKGM Parsel Sorgu Sayfasında Doğrula"
        >
          <span>TKGM</span>
          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
        </a>

        <a
          href={kentRehberiInfo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1 py-2 px-2 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl text-[11px] font-semibold text-slate-800 hover:text-emerald-700 transition-colors whitespace-nowrap"
          title={`${kentRehberiInfo.municipalityName} Kent Rehberinde Aç`}
        >
          <span>Kent Rehberi</span>
          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
        </a>

        <a
          href={eplanUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-1 py-2 px-2 bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 rounded-xl text-[11px] font-semibold text-slate-800 hover:text-amber-700 transition-colors whitespace-nowrap"
          title="İBB E-Plan İmar Durumu Portalını Aç"
        >
          <span>İBB E-Plan</span>
          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
        </a>
      </div>

      {/* Contractor Simulator CTA Row */}
      <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">Kentsel Dönüşüm & Teklif Fizibilitesi</span>
          </div>
          <div className="text-[11px] text-slate-300 truncate mt-0.5 font-mono tabular-nums">
            {contractorParams
              ? contractorParams.teklifTipi === 'taahhut_fark'
                ? `KAKS ${contractorParams.emsal} · Hedef %${contractorParams.hedefKarOrani ?? 25} Kâr Teklifi`
                : `KAKS ${contractorParams.emsal} · %${contractorParams.malSahibiOran ?? 50} Malik Paylaşımı`
              : 'İlçe rayicine göre maliyet, kâr ve teklif fiyatı çıkarın'}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenContractorModal}
          className="px-3.5 py-2 text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          Hesapla
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1.5 bg-slate-100 border-b border-slate-200 overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveSubTab('ozluk')}
          className={`flex-1 flex items-center justify-center gap-1 py-2 px-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeSubTab === 'ozluk' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-blue-600" />
          <span>Tapu</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('jeoteknik')}
          className={`flex-1 flex items-center justify-center gap-1 py-2 px-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeSubTab === 'jeoteknik'
              ? 'bg-white text-slate-900 shadow-2xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-amber-600" />
          <span>Zemin</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('koordinatlar')}
          className={`flex-1 flex items-center justify-center gap-1 py-2 px-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeSubTab === 'koordinatlar'
              ? 'bg-white text-slate-900 shadow-2xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Table className="w-3.5 h-3.5 text-emerald-600" />
          <span>Köşeler ({koseWithEdges.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('geojson')}
          className={`flex-1 flex items-center justify-center gap-1 py-2 px-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activeSubTab === 'geojson'
              ? 'bg-white text-slate-900 shadow-2xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileJson className="w-3.5 h-3.5 text-slate-600" />
          <span>GeoJSON</span>
        </button>
      </div>

      {/* Tab 1: Tapu & Özlük */}
      {activeSubTab === 'ozluk' && (
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Tapu Alanı</span>
              <span className="font-mono tabular-nums font-bold text-slate-950 text-sm">{p.alanFormatted}</span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Çevre / En Uzun Cephe</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 text-sm">
                {p.cevreUzunlugu.toFixed(1)} m{longestEdgeM > 0 ? ` · ${longestEdgeM.toFixed(1)} m` : ''}
              </span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Niteliği</span>
              <span className="font-semibold text-slate-900">{p.nitelik}</span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Mevkii</span>
              <span className="font-medium text-slate-900">{p.mevkii}</span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Pafta</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">{p.pafta}</span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Zemin Durumu</span>
              <span className="font-medium text-slate-800">{p.zeminKmdurum}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div className="min-w-0">
              <span className="text-slate-500 block text-[11px]">WGS84 Merkez Koordinat</span>
              <span className="font-mono tabular-nums text-slate-900 font-semibold">
                {centerLat.toFixed(6)}, {centerLng.toFixed(6)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCoordinates}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {copiedCoord ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCoord ? 'Kopyalandı' : 'Kopyala'}</span>
            </button>
          </div>

          <form onSubmit={handleSaveNote} className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Müteahhit / Yatırım Notu
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Örn: Kat karşılığı %50 görüşüldü..."
                className="flex-1 min-w-0 min-h-[42px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 text-slate-900"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Kaydet
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportGeoJSON}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>GeoJSON İndir</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Rapor İndir</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Jeoteknik & Zemin */}
      {activeSubTab === 'jeoteknik' && geo && (
        <div className="p-4 space-y-4 text-xs">
          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-center gap-2">
              <ShieldAlert className={`w-4 h-4 ${geo.riskSkoru > 50 ? 'text-amber-600' : 'text-emerald-600'}`} />
              <div>
                <span className="font-bold text-slate-900 block">Zemin Ön Değerlendirme</span>
                <span className="text-[11px] text-slate-600">TBDY-2018 Bölgesel Referans</span>
              </div>
            </div>
            <span
              className={`text-sm font-bold font-mono tabular-nums ${
                geo.riskSkoru > 50 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {geo.riskSkoru} / 100
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Zemin Sınıfı</span>
              <span className="font-mono font-bold text-slate-900">{geo.zeminSinifi}</span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Sıvılaşma Riski</span>
              <span
                className={`font-bold ${
                  geo.sivilasmaRiski === 'Yüksek'
                    ? 'text-red-600'
                    : geo.sivilasmaRiski === 'Orta'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {geo.sivilasmaRiski}
              </span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Yer İvmesi (PGA)</span>
              <span className="font-mono text-slate-800 font-semibold">{geo.pgaIvm}</span>
            </div>
            <div className="pb-2 border-b border-slate-100">
              <span className="text-slate-500 block text-[11px]">Taşıma Gerilmesi</span>
              <span className="font-mono font-semibold text-slate-800">{geo.zeminEmniyetGerilmesi}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <div>
              <span className="text-slate-500 block text-[11px] font-medium">Önerilen Temel Sistemi</span>
              <span className="font-bold text-slate-900">{geo.temelOnerisi}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px] font-medium">Zemin İyileştirme Önerisi</span>
              <span className="font-medium text-slate-800">{geo.tavsiyeEdilenIyilestirme}</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Köşe Koordinatları & Kenar (Cephe) Uzunlukları */}
      {activeSubTab === 'koordinatlar' && (
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="text-slate-600">
              <span className="font-semibold text-slate-900">{koseWithEdges.length} Köşe</span>
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="font-mono tabular-nums">Çevre {p.cevreUzunlugu.toFixed(1)} m</span>
            </div>
            {koseWithEdges.length > 0 && (
              <button
                type="button"
                onClick={handleCopyVerticesCsv}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
              >
                {copiedVertices ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedVertices ? 'Kopyalandı' : 'CSV Kopyala'}</span>
              </button>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
            {koseWithEdges.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                Köşe koordinatları mevcut değil.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="py-2 px-2.5">Köşe</th>
                    <th className="py-2 px-2 text-right">Enlem</th>
                    <th className="py-2 px-2 text-right">Boylam</th>
                    <th className="py-2 px-2.5 text-right">Kenar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {koseWithEdges.map((pt) => (
                    <tr key={pt.no} className="hover:bg-slate-50">
                      <td className="py-2 px-2.5 font-bold text-blue-700 whitespace-nowrap">
                        K{pt.no}→K{pt.nextNo}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-800">{(Number(pt.lat) || 0).toFixed(6)}</td>
                      <td className="py-2 px-2 text-right text-slate-800">{(Number(pt.lng) || 0).toFixed(6)}</td>
                      <td className="py-2 px-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {pt.edgeMeters.toFixed(1)} m
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: GeoJSON */}
      {activeSubTab === 'geojson' && (
        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">RFC 7946 GeoJSON</span>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextSafely(JSON.stringify(parcel, null, 2));
                if (ok) onNotify('info', 'Kopyalandı', 'GeoJSON verisi panoya kopyalandı.');
              }}
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Kopyala</span>
            </button>
          </div>
          <pre className="p-3 bg-slate-900 text-slate-100 rounded-xl text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed">
            {JSON.stringify(parcel, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

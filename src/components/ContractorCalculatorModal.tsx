import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Calculator,
  Building2,
  Coins,
  TrendingUp,
  Copy,
  Check,
  RotateCcw,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ParcelFeature,
  ContractorParams,
  BuildQualityTier,
  ProposalMode,
} from '../types/parcel';
import {
  BUILD_QUALITY_TIERS,
  estimateExistingBuilding,
  getBuildTierCost,
  getDistrictBenchmark,
  getGroundRiskAdjustment,
} from '../data/districtBenchmarks';

interface ContractorCalculatorModalProps {
  parcel: ParcelFeature;
  initialParams?: ContractorParams;
  onClose?: () => void;
  onSaveParams: (parcelId: string, params: ContractorParams) => void;
  embedded?: boolean;
}

export const ContractorCalculatorModal: React.FC<ContractorCalculatorModalProps> = ({
  parcel,
  initialParams,
  onClose,
  onSaveParams,
  embedded = false,
}) => {
  const p = parcel.properties;
  const rawParcelArea = Number(p.alan) || 0;
  const isAreaEstimated = p.kaynak === 'OSM-Yapi-Izi' || rawParcelArea <= 0;
  const [arsaAlaniText, setArsaAlaniText] = useState<string>(
    String(rawParcelArea > 0 ? Math.round(rawParcelArea) : 400)
  );
  const arsaAlani = Math.max(10, parseFloat(arsaAlaniText.replace(',', '.')) || (rawParcelArea > 0 ? rawParcelArea : 400));

  const benchmark = useMemo(() => getDistrictBenchmark(p.ilceAd), [p.ilceAd]);
  const existingGuess = useMemo(
    () => estimateExistingBuilding(arsaAlani, p.nitelik, benchmark),
    [arsaAlani, p.nitelik, benchmark]
  );
  const groundAdj = useMemo(
    () => getGroundRiskAdjustment(p.jeoteknik?.zeminSinifi),
    [p.jeoteknik?.zeminSinifi]
  );

  // Proposal mode: Kat Karşılığı vs Maliyet + Kâr Teklif Fiyatı
  const [teklifTipi, setTeklifTipi] = useState<ProposalMode>(
    initialParams?.teklifTipi ?? (existingGuess.isEmptyLand ? 'kat_karsiligi' : 'kat_karsiligi')
  );
  const [activeInputSection, setActiveInputSection] = useState<'yapi' | 'finans'>('yapi');

  // Building & İmar inputs (seeded from real district benchmark + TKGM nitelik!)
  const [emsalText, setEmsalText] = useState<string>(String(initialParams?.emsal ?? benchmark.emsal));
  const [taksText, setTaksText] = useState<string>(String(initialParams?.taks ?? benchmark.taks));
  const [katText, setKatText] = useState<string>(String(initialParams?.katAdeti ?? benchmark.katAdeti));
  const [emsalHariciText, setEmsalHariciText] = useState<string>(
    String(initialParams?.emsalHariciOran ?? 28)
  );
  const [bodrumKatSayisi, setBodrumKatSayisi] = useState<number>(initialParams?.bodrumKatSayisi ?? 1);
  const [daireM2Text, setDaireM2Text] = useState<string>(
    String(initialParams?.ortalamaDaireM2 ?? 100)
  );
  const [zeminKatTicari, setZeminKatTicari] = useState<boolean>(
    initialParams?.zeminKatTicari ?? existingGuess.hasCommercialHint
  );

  // Existing Building (Kentsel Dönüşüm) inputs
  const [mevcutDaireText, setMevcutDaireText] = useState<string>(
    String(initialParams?.mevcutDaireSayisi ?? existingGuess.existingUnits)
  );
  const [mevcutDaireM2Text, setMevcutDaireM2Text] = useState<string>(
    String(initialParams?.mevcutDaireM2 ?? existingGuess.existingUnitM2)
  );

  // Cost, Market & Proposal Pricing inputs
  const [yapiSinifi, setYapiSinifi] = useState<BuildQualityTier>(
    initialParams?.yapiSinifi ?? benchmark.yapiSinifi
  );
  const [maliyetText, setMaliyetText] = useState<string>(
    String(initialParams?.insaatBirimMaliyetTL ?? getBuildTierCost(benchmark.yapiSinifi))
  );
  const [satisText, setSatisText] = useState<string>(
    String(initialParams?.ortalamaSatisM2TL ?? benchmark.satisM2TL)
  );
  const [malSahibiOran, setMalSahibiOran] = useState<number>(
    initialParams?.malSahibiOran ?? benchmark.malSahibiOran
  );
  const [hedefKarOrani, setHedefKarOrani] = useState<number>(initialParams?.hedefKarOrani ?? 25);
  const [insaatSuresiText, setInsaatSuresiText] = useState<string>(
    String(initialParams?.insaatSuresiAy ?? 18)
  );
  const [kiraYardimiText, setKiraYardimiText] = useState<string>(
    String(initialParams?.aylikKiraYardimiTL ?? (existingGuess.isEmptyLand ? 0 : benchmark.aylikKiraTL))
  );

  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  // Close on Escape (only in modal mode)
  useEffect(() => {
    if (embedded || !onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [embedded, onClose]);

  const handleResetToDistrictBenchmark = () => {
    setEmsalText(String(benchmark.emsal));
    setTaksText(String(benchmark.taks));
    setKatText(String(benchmark.katAdeti));
    setEmsalHariciText('28');
    setBodrumKatSayisi(1);
    setDaireM2Text('100');
    setZeminKatTicari(existingGuess.hasCommercialHint);
    setMevcutDaireText(String(existingGuess.existingUnits));
    setMevcutDaireM2Text(String(existingGuess.existingUnitM2));
    setYapiSinifi(benchmark.yapiSinifi);
    setMaliyetText(String(getBuildTierCost(benchmark.yapiSinifi)));
    setSatisText(String(benchmark.satisM2TL));
    setMalSahibiOran(benchmark.malSahibiOran);
    setHedefKarOrani(25);
    setInsaatSuresiText('18');
    setKiraYardimiText(String(existingGuess.isEmptyLand ? 0 : benchmark.aylikKiraTL));
  };

  const handleTierSelect = (tier: BuildQualityTier) => {
    setYapiSinifi(tier);
    setMaliyetText(String(getBuildTierCost(tier)));
  };

  // Parsed safe numeric values
  const emsal = Math.max(0.1, parseFloat(emsalText) || 0);
  const taks = Math.min(1, Math.max(0.1, parseFloat(taksText) || 0));
  const katAdeti = Math.max(1, parseInt(katText, 10) || 1);
  const emsalHariciOran = Math.min(30, Math.max(0, parseFloat(emsalHariciText) || 0));
  const ortalamaDaireM2 = Math.max(35, parseInt(daireM2Text, 10) || 35);
  const mevcutDaireSayisi = Math.max(0, parseInt(mevcutDaireText, 10) || 0);
  const mevcutDaireM2 = Math.max(25, parseInt(mevcutDaireM2Text, 10) || 25);
  const insaatBirimMaliyetTL = Math.max(0, parseFloat(maliyetText) || 0);
  const ortalamaSatisM2TL = Math.max(0, parseFloat(satisText) || 0);
  const insaatSuresiAy = Math.max(6, parseInt(insaatSuresiText, 10) || 6);
  const aylikKiraYardimiTL = Math.max(0, parseFloat(kiraYardimiText) || 0);

  // ==========================================================
  // REALISTIC TURKISH ARCHITECTURAL & FEASIBILITY CALCULATIONS
  // ==========================================================
  const tabanAlani = Math.round(arsaAlani * taks * 100) / 100;
  const emsalAlani = Math.round(arsaAlani * emsal * 100) / 100;
  const emsalHariciAlani = Math.round(emsalAlani * (emsalHariciOran / 100) * 100) / 100;
  // Bodrum (otopark/sığınak) genelde çekmeler hariç taban alanının ~%115'i kadar (max arsanın %75'i)
  const tekBodrumAlani = Math.round(Math.min(arsaAlani * 0.75, tabanAlani * 1.15) * 100) / 100;
  const toplamBodrumAlani = Math.round(tekBodrumAlani * bodrumKatSayisi * 100) / 100;

  // 1) Toplam Ruhsat / İnşaat Maliyeti Alanı
  const ustYapiInsaatAlani = Math.round((emsalAlani + emsalHariciAlani) * 100) / 100;
  const toplamRuhsatAlani = Math.round((ustYapiInsaatAlani + toplamBodrumAlani) * 100) / 100;

  // 2) Satılabilir Alan (Planlı Alanlar Yönetmeliği: Emsal + balkon/ortak payın ~%55'i brüt satışa yansır)
  const toplamSatilabilirAlan = Math.round((emsalAlani + emsalHariciAlani * 0.55) * 100) / 100;
  const ticariSatilabilirAlan = zeminKatTicari
    ? Math.round(Math.min(tabanAlani * 0.8, toplamSatilabilirAlan * 0.35) * 100) / 100
    : 0;
  const konutSatilabilirAlan = Math.max(0, Math.round((toplamSatilabilirAlan - ticariSatilabilirAlan) * 100) / 100);
  const yeniKonutAdedi = Math.max(1, Math.floor(konutSatilabilirAlan / ortalamaDaireM2));

  // 3) Gerçekçi Maliyet Kalemleri
  // Üst yapı tam birim maliyet, bodrum/otopark %65 birim maliyet (kaba+havalandırma+epoksi)
  const ustYapiMaliyetTL = Math.round(ustYapiInsaatAlani * insaatBirimMaliyetTL);
  const bodrumMaliyetTL = Math.round(toplamBodrumAlani * insaatBirimMaliyetTL * 0.65);
  const hamInsaatMaliyetTL = ustYapiMaliyetTL + bodrumMaliyetTL;
  const zeminIksaMaliyetTL = Math.round(hamInsaatMaliyetTL * (groundAdj.pct / 100));
  // Proje, ruhsat, yapı denetim, sigorta, şantiye genel giderleri (~%6; 6306 dönüşümde harç muafiyeti nedeniyle ~%4.5)
  const projeRuhsatOran = mevcutDaireSayisi > 0 ? 0.045 : 0.06;
  const projeRuhsatMaliyetTL = Math.round(hamInsaatMaliyetTL * projeRuhsatOran);
  // Yıkım + Kira Yardımı (mevcut bina varsa)
  const yikimMaliyetTL = mevcutDaireSayisi > 0 ? Math.round(mevcutDaireSayisi * mevcutDaireM2 * 900) : 0;
  const kiraDestegiMaliyetTL = mevcutDaireSayisi > 0 ? Math.round(mevcutDaireSayisi * aylikKiraYardimiTL * insaatSuresiAy) : 0;

  const toplamProjeMaliyetiTL =
    hamInsaatMaliyetTL + zeminIksaMaliyetTL + projeRuhsatMaliyetTL + yikimMaliyetTL + kiraDestegiMaliyetTL;

  // 4) Toplam Piyasa Hasılatı (Konut + Zemin Ticari)
  const ticariSatisM2TL = Math.round(ortalamaSatisM2TL * benchmark.ticariCarpan);
  const konutHasilatTL = Math.round(konutSatilabilirAlan * ortalamaSatisM2TL);
  const ticariHasilatTL = Math.round(ticariSatilabilirAlan * ticariSatisM2TL);
  const toplamHasilatTL = konutHasilatTL + ticariHasilatTL;

  // 5) SEÇENEK A: Kat Karşılığı Paylaşım
  const muteahhitPayOrani = (100 - malSahibiOran) / 100;
  const malikPayOrani = malSahibiOran / 100;
  const muteahhitHasilatTL = Math.round(toplamHasilatTL * muteahhitPayOrani);
  const katKarsiligiNetKarTL = muteahhitHasilatTL - toplamProjeMaliyetiTL;
  const katKarsiligiRoi =
    toplamProjeMaliyetiTL > 0 ? Math.round((katKarsiligiNetKarTL / toplamProjeMaliyetiTL) * 100) : 0;

  // Maliklerin mevcut dairelerine kıyasla yeni ortalama brüt alanı
  const malikToplamKonutAlani = Math.round(konutSatilabilirAlan * malikPayOrani);
  const malikYeniOrtDaireM2 =
    mevcutDaireSayisi > 0 ? Math.round((malikToplamKonutAlani / mevcutDaireSayisi) * 10) / 10 : ortalamaDaireM2;
  const malikM2DegisimYuzde =
    mevcutDaireSayisi > 0 && mevcutDaireM2 > 0
      ? Math.round(((malikYeniOrtDaireM2 - mevcutDaireM2) / mevcutDaireM2) * 100)
      : 0;

  // Müteahhitin hedef kâr oranını (hedefKarOrani) yakalayabileceği MAKSİMUM malik paylaşım oranı
  const gerekliMuteahhitHasilatiTL = toplamProjeMaliyetiTL * (1 + hedefKarOrani / 100);
  const maxKurtaranMalikOrani =
    toplamHasilatTL > 0
      ? Math.max(0, Math.min(80, Math.floor((1 - gerekliMuteahhitHasilatiTL / toplamHasilatTL) * 100)))
      : 0;

  // 6) SEÇENEK B: Maliyet + Hedef Kâr ile Teklif Fiyatı (Taahhüt / Üste Farklı Kentsel Dönüşüm)
  // Eğer mevcut binadaki tüm daireler maliklere kalıp artan daire/dükkan müteahhide kalırsa:
  const mevcutToplamAlan = mevcutDaireSayisi * mevcutDaireM2;
  const artanSatilabilirKonutAlani = Math.max(0, konutSatilabilirAlan - mevcutToplamAlan);
  const artanDaireAdedi = Math.floor(artanSatilabilirKonutAlani / ortalamaDaireM2);
  const artanEkGelirTL = Math.round(artanSatilabilirKonutAlani * ortalamaSatisM2TL) + ticariHasilatTL;

  const hedeflenenToplamGelirTL = Math.round(toplamProjeMaliyetiTL * (1 + hedefKarOrani / 100));
  // Maliklerden istenecek toplam fark (negatif çıkarsa müteahhit maliklere üste para verebilir / kat karşılığı çok kârlı!)
  const maliklerdenToplamFarkTL = hedeflenenToplamGelirTL - artanEkGelirTL;
  const daireBasiTeklifTL =
    mevcutDaireSayisi > 0
      ? Math.round(maliklerdenToplamFarkTL / mevcutDaireSayisi)
      : Math.round(hedeflenenToplamGelirTL / yeniKonutAdedi);
  const tamTaahhutDaireBasiTL =
    mevcutDaireSayisi > 0
      ? Math.round(hedeflenenToplamGelirTL / mevcutDaireSayisi)
      : Math.round(hedeflenenToplamGelirTL / yeniKonutAdedi);

  const formatTL = (val: number) =>
    new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      maximumFractionDigits: 0,
    }).format(val);

  const formatCompactTL = (val: number) => {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1_000_000) {
      return `${sign}${(abs / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} Mn ₺`;
    }
    return formatTL(val);
  };

  const handleCopyProposalSummary = async () => {
    const lines = [
      `KENTSEL DÖNÜŞÜM / İMAR ÖN FİZİBİLİTE ÖZETİ`,
      `Parsel: ${p.ilAd} / ${p.ilceAd} / ${p.mahalleAd}${p.adaNo !== '—' ? ` · Ada ${p.adaNo} / Parsel ${p.parselNo}` : p.adres ? ` · ${p.adres}` : ''}`,
      `Arsa Alanı: ${arsaAlani.toLocaleString('tr-TR')} m²${isAreaEstimated ? ' (Tahmini/Düzenlenebilir)' : ''} | Zemin: ${p.jeoteknik?.zeminSinifi || 'ZC'}`,
      `---`,
      `Mevcut Durum: ${mevcutDaireSayisi > 0 ? `${mevcutDaireSayisi} Daire (Ort. ${mevcutDaireM2} m²)` : 'Boş Arsa'}`,
      `Yeni Yapı (KAKS ${emsal} / TAKS ${taks} / ${katAdeti} Kat + ${bodrumKatSayisi} Bodrum):`,
      `• Toplam Ruhsat Alanı: ${toplamRuhsatAlani.toLocaleString('tr-TR')} m²`,
      `• Satılabilir Alan: ${toplamSatilabilirAlan.toLocaleString('tr-TR')} m² (${yeniKonutAdedi} Daire${ticariSatilabilirAlan > 0 ? ` + ${ticariSatilabilirAlan} m² Dükkan` : ''})`,
      `---`,
      `Toplam Proje Maliyeti (${BUILD_QUALITY_TIERS.find((t) => t.id === yapiSinifi)?.code}): ${formatTL(toplamProjeMaliyetiTL)}`,
      `• Anahtar Teslim İnşaat: ${formatTL(hamInsaatMaliyetTL)}`,
      `• Zemin & İksa (+%${groundAdj.pct}): ${formatTL(zeminIksaMaliyetTL)}`,
      `• Proje/Ruhsat & Yıkım/Kira: ${formatTL(projeRuhsatMaliyetTL + yikimMaliyetTL + kiraDestegiMaliyetTL)}`,
      `---`,
      teklifTipi === 'kat_karsiligi'
        ? `KAT KARŞILIĞI TEKLİFİ (%${malSahibiOran} Malik / %${100 - malSahibiOran} Müteahhit):`
        : `MALİYET + %${hedefKarOrani} KÂR TEKLİF MODELİ:`,
      teklifTipi === 'kat_karsiligi'
        ? `• Malik Yeni Ort. Daire: ~${malikYeniOrtDaireM2} m² (${malikM2DegisimYuzde >= 0 ? '+' : ''}%${malikM2DegisimYuzde}) | Müteahhit Net Kâr: ${formatTL(katKarsiligiNetKarTL)} (ROI %${katKarsiligiRoi})`
        : mevcutDaireSayisi > 0
          ? `• Mevcut m² Korunursa Daire Başı Fark: ${maliklerdenToplamFarkTL > 0 ? formatTL(daireBasiTeklifTL) : 'Üste Ödeme Gerektirmez (Artan Alan Kurtarıyor)'} | Tam Taahhüt Daire Başı: ${formatTL(tamTaahhutDaireBasiTL)}`
          : `• Toplam Hedef Satış Bedeli: ${formatTL(hedeflenenToplamGelirTL)}`,
    ];

    const text = lines.join('\n');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore copy failure
    }
  };

  const handleSave = () => {
    onSaveParams(p.id, {
      emsal,
      taks,
      katAdeti,
      ortalamaDaireM2,
      insaatBirimMaliyetTL,
      ortalamaSatisM2TL,
      malSahibiOran,
      emsalHariciOran,
      bodrumKatSayisi,
      yapiSinifi,
      mevcutDaireSayisi,
      mevcutDaireM2,
      zeminKatTicari,
      hedefKarOrani,
      insaatSuresiAy,
      aylikKiraYardimiTL,
      teklifTipi,
    });
    if (!embedded && onClose) {
      onClose();
    }
  };

  const eplanUrl = p.eplanUrl || 'https://planaski.ibb.gov.tr/';

  const panelBody = (
    <div
      className={
        embedded
          ? 'h-full w-full flex flex-col bg-slate-50 overflow-hidden'
          : 'bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-3xl w-full max-h-[93dvh] flex flex-col overflow-hidden shadow-2xl'
      }
      onClick={(e) => e.stopPropagation()}
    >
      {/* Mobile Sheet Handle (modal mode only) */}
      {!embedded && (
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-slate-50 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>
      )}

      {/* Header */}
      <div className="border-b border-slate-200 bg-white shrink-0">
        <div
          className={`flex items-center justify-between gap-2 px-4 sm:px-5 py-3 ${
            embedded ? 'max-w-3xl mx-auto w-full' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Kentsel Dönüşüm Fizibilitesi
              </h2>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                {p.ilceAd}
                {p.adaNo !== '—' ? ` · Ada ${p.adaNo}/${p.parselNo}` : ` · ${p.mahalleAd}`}
                {' · '}
                {arsaAlani.toLocaleString('tr-TR')} m²
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={eplanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 h-10 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:border-blue-300 hover:text-blue-700 rounded-xl transition-colors whitespace-nowrap"
              title="İBB E-Plan üzerinden kesin TAKS/KAKS değerlerini kontrol edin"
            >
              <span>E-Plan</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={handleResetToDistrictBenchmark}
              className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-slate-900 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors"
              title={`${benchmark.label} bölge referanslarına sıfırla`}
              aria-label="Bölge varsayılanına sıfırla"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            {!embedded && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-200 transition-colors"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div
          className={`p-4 sm:p-5 space-y-4 text-xs text-slate-700 ${
            embedded ? 'max-w-3xl mx-auto w-full' : ''
          }`}
        >
          {/* Regional Calibration Context Line */}
          <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">{benchmark.label} Piyasa Referansı</span>
              <span className="font-mono tabular-nums text-amber-800 font-semibold">{groundAdj.label.split(' ')[0]} · +%{groundAdj.pct} İksa</span>
            </div>
            <p className="text-slate-600 leading-relaxed">{benchmark.not}</p>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label htmlFor="calc-arsa-alani" className="font-semibold text-slate-800 block">
                  Hesaba Esas Arsa Alanı (m²)
                </label>
                <span className="text-[10px] text-slate-500">
                  {rawParcelArea <= 0
                    ? 'Bu noktada bina izi yok; resmi tapu m² değerini girin.'
                    : p.kaynak === 'OSM-Yapi-Izi'
                      ? 'OSM bina taban izi alındı; resmi tapu arsa m² ile güncelleyebilirsiniz.'
                      : 'Gerekirse resmi tapu alanına göre düzenleyin.'}
                </span>
              </div>
              <input
                id="calc-arsa-alani"
                type="number"
                inputMode="decimal"
                min="10"
                value={arsaAlaniText}
                onChange={(e) => setArsaAlaniText(e.target.value)}
                className="w-28 shrink-0 min-h-[42px] px-3 py-1.5 text-[16px] sm:text-xs font-mono tabular-nums font-bold text-right bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Primary Proposal Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTeklifTipi('kat_karsiligi')}
              className={`min-h-[42px] py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                teklifTipi === 'kat_karsiligi'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kat Karşılığı (%)
            </button>
            <button
              type="button"
              onClick={() => setTeklifTipi('taahhut_fark')}
              className={`min-h-[42px] py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                teklifTipi === 'taahhut_fark'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Maliyet + Kâr Teklifi
            </button>
          </div>

          {/* Headline Decision Result Banner */}
          {teklifTipi === 'kat_karsiligi' ? (
            <div
              className={`p-4 rounded-2xl border ${
                katKarsiligiNetKarTL >= 0
                  ? 'bg-slate-900 text-white border-slate-800'
                  : 'bg-red-950 text-white border-red-900'
              }`}
            >
              <div className="space-y-2.5 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  {katKarsiligiNetKarTL >= 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="font-bold text-xs sm:text-sm">
                    %{malSahibiOran} Malik / %{100 - malSahibiOran} Müteahhit
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[40, 45, 50, 55, 60].map((oran) => (
                    <button
                      key={oran}
                      type="button"
                      onClick={() => setMalSahibiOran(oran)}
                      className={`min-h-[38px] rounded-lg text-xs font-mono transition-colors ${
                        malSahibiOran === oran
                          ? 'bg-blue-600 text-white font-bold'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      %{oran}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
                <div>
                  <span className="text-[11px] text-slate-400 block">Müteahhit Net Kâr</span>
                  <span
                    className={`text-base font-bold font-mono tabular-nums ${
                      katKarsiligiNetKarTL >= 0 ? 'text-emerald-400' : 'text-rose-300'
                    }`}
                  >
                    {formatCompactTL(katKarsiligiNetKarTL)}
                  </span>
                  <span className="block text-[11px] font-mono text-slate-300">ROI: %{katKarsiligiRoi}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Kurtaran Max Malik</span>
                  <span className="text-base font-bold font-mono tabular-nums text-sky-300">
                    %{maxKurtaranMalikOrani}
                  </span>
                  <span className="block text-[11px] text-slate-300">
                    {maxKurtaranMalikOrani < malSahibiOran ? 'Üste fark gerekir' : 'Kat karşılığı kurtarır'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">
                    {mevcutDaireSayisi > 0 ? 'Malik Yeni Daire' : 'Malik Payı'}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-white">
                    {mevcutDaireSayisi > 0 ? `~${malikYeniOrtDaireM2} m²` : `~${Math.round(yeniKonutAdedi * malikPayOrani)} Daire`}
                  </span>
                  <span className="block text-[11px] font-mono text-slate-300">
                    {mevcutDaireSayisi > 0
                      ? `Mevcut ${mevcutDaireM2} (${malikM2DegisimYuzde >= 0 ? '+' : ''}%${malikM2DegisimYuzde})`
                      : `${malikToplamKonutAlani.toLocaleString('tr-TR')} m²`}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Müteahhit Hasılat</span>
                  <span className="text-base font-bold font-mono tabular-nums text-white">
                    {formatCompactTL(muteahhitHasilatTL)}
                  </span>
                  <span className="block text-[11px] font-mono text-slate-300">
                    ~{Math.max(0, yeniKonutAdedi - Math.round(yeniKonutAdedi * malikPayOrani))} Daire
                    {ticariSatilabilirAlan > 0 ? ' + Dükkan' : ''}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800">
              <div className="space-y-2.5 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="font-bold text-xs sm:text-sm">
                    Hedef %{hedefKarOrani} Kâr ile Teklif Fiyatı
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[15, 20, 25, 30, 35].map((kar) => (
                    <button
                      key={kar}
                      type="button"
                      onClick={() => setHedefKarOrani(kar)}
                      className={`min-h-[38px] rounded-lg text-xs font-mono transition-colors ${
                        hedefKarOrani === kar
                          ? 'bg-blue-600 text-white font-bold'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      %{kar}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3">
                <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[11px] text-slate-300 block">
                    {mevcutDaireSayisi > 0 ? 'Daire Başı Üste Fark (Mevcut m² Korunursa)' : 'Daire Başı Hedef Satış'}
                  </span>
                  <span
                    className={`text-lg font-bold font-mono tabular-nums block mt-0.5 ${
                      maliklerdenToplamFarkTL <= 0 ? 'text-emerald-400' : 'text-sky-300'
                    }`}
                  >
                    {mevcutDaireSayisi > 0 && maliklerdenToplamFarkTL <= 0
                      ? '0 ₺ (Artan Alan Yeterli)'
                      : formatTL(daireBasiTeklifTL)}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    {mevcutDaireSayisi > 0
                      ? `Artan ${artanSatilabilirKonutAlani} m² (~${artanDaireAdedi} daire${ticariSatilabilirAlan > 0 ? ' + dükkan' : ''}) düşüldü`
                      : `Toplam ${yeniKonutAdedi} daire için ortalama`}
                  </span>
                </div>

                <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[11px] text-slate-300 block">
                    Tam Taahhüt (Daire Başı)
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-white block mt-0.5">
                    {formatTL(tamTaahhutDaireBasiTL)}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Tüm bina maliklere kalırsa (+%{hedefKarOrani} kâr)
                  </span>
                </div>

                <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                  <span className="text-[11px] text-slate-300 block">Toplam Teklif / Net Kâr</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-emerald-400 block mt-0.5">
                    {formatCompactTL(hedeflenenToplamGelirTL)}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono block mt-0.5">
                    Kâr: {formatCompactTL(hedeflenenToplamGelirTL - toplamProjeMaliyetiTL)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Input Section Switcher */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-2 bg-slate-50 border-b border-slate-200 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveInputSection('yapi')}
                className={`min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                  activeInputSection === 'yapi'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                <span>Mevcut & Yeni Yapı</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveInputSection('finans')}
                className={`min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors ${
                  activeInputSection === 'finans'
                    ? 'bg-white text-slate-900 shadow-2xs border border-slate-200 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Coins className="w-3.5 h-3.5 text-amber-600" />
                <span>Maliyet & Satış</span>
              </button>
            </div>

            {activeInputSection === 'yapi' ? (
              <div className="p-3.5 space-y-3.5">
                {/* Mevcut Bina Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mevcut Daire</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={mevcutDaireText}
                      onChange={(e) => setMevcutDaireText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mevcut m²</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="25"
                      value={mevcutDaireM2Text}
                      onChange={(e) => setMevcutDaireM2Text(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Yeni Daire m²</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="35"
                      value={daireM2Text}
                      onChange={(e) => setDaireM2Text(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="min-h-[44px] flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:border-blue-400">
                      <input
                        type="checkbox"
                        checked={zeminKatTicari}
                        onChange={(e) => setZeminKatTicari(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-xs font-semibold text-slate-800 leading-tight">Zemin Dükkan</span>
                    </label>
                  </div>
                </div>

                {/* Yeni Yapı İmar Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Emsal (KAKS)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.05"
                      min="0.1"
                      value={emsalText}
                      onChange={(e) => setEmsalText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">TAKS (Taban)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.05"
                      min="0.1"
                      max="1"
                      value={taksText}
                      onChange={(e) => setTaksText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Kat Adeti</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={katText}
                      onChange={(e) => setKatText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Emsal Harici %</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="30"
                      value={emsalHariciText}
                      onChange={(e) => setEmsalHariciText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Bodrum / Otopark</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[0, 1, 2].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setBodrumKatSayisi(b)}
                          className={`min-h-[44px] rounded-xl font-mono text-sm font-semibold border transition-colors ${
                            bodrumKatSayisi === b
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 space-y-3.5">
                {/* Build Quality Tier Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Yapı Kalite Sınıfı (Anahtar Teslim)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {BUILD_QUALITY_TIERS.map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => handleTierSelect(tier.id)}
                        className={`min-h-[52px] p-2.5 text-left rounded-xl border transition-colors ${
                          yapiSinifi === tier.id
                            ? 'bg-blue-50 border-blue-500 text-slate-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-xs">
                          <span>{tier.label}</span>
                          <span className="font-mono text-[10px] text-blue-700">{tier.code}</span>
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-slate-600 mt-0.5">
                          {tier.costPerSqmTL.toLocaleString('tr-TR')} ₺/m²
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Financial Numeric Inputs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">İnşaat (TL/m²)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      step="1000"
                      min="0"
                      value={maliyetText}
                      onChange={(e) => setMaliyetText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Satış (TL/m²)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      step="2500"
                      min="0"
                      value={satisText}
                      onChange={(e) => setSatisText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Kira (TL/Ay)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      step="1000"
                      min="0"
                      value={kiraYardimiText}
                      onChange={(e) => setKiraYardimiText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Süre (Ay)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="6"
                      max="48"
                      value={insaatSuresiText}
                      onChange={(e) => setInsaatSuresiText(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono tabular-nums text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Transparent Area & Cost Breakdown Table */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Architectural Area Ledger */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Mimari Alan Özeti</span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Emsal Alanı (KAKS {emsal})</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {emsalAlani.toLocaleString('tr-TR')} m²
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Emsal Harici (+%{emsalHariciOran})</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {emsalHariciAlani.toLocaleString('tr-TR')} m²
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Bodrum / Otopark ({bodrumKatSayisi} Kat)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {toplamBodrumAlani.toLocaleString('tr-TR')} m²
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-200 font-bold text-slate-950">
                  <span>Toplam Ruhsat Alanı</span>
                  <span className="font-mono tabular-nums shrink-0">{toplamRuhsatAlani.toLocaleString('tr-TR')} m²</span>
                </div>
                <div className="flex justify-between gap-2 text-blue-700 font-semibold">
                  <span>
                    Satılabilir ({yeniKonutAdedi} Daire{ticariSatilabilirAlan > 0 ? ' + Dükkan' : ''})
                  </span>
                  <span className="font-mono tabular-nums shrink-0">
                    {toplamSatilabilirAlan.toLocaleString('tr-TR')} m²
                  </span>
                </div>
              </div>
            </div>

            {/* Cost Ledger */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 pb-1.5 border-b border-slate-200">
                <Coins className="w-3.5 h-3.5 text-amber-600" />
                <span>Maliyet Kalemleri</span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Üst Yapı + Bodrum</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatCompactTL(hamInsaatMaliyetTL)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Zemin & İksa (+%{groundAdj.pct})</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatCompactTL(zeminIksaMaliyetTL)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">
                    Proje & Ruhsat (%{Math.round(projeRuhsatOran * 1000) / 10})
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatCompactTL(projeRuhsatMaliyetTL)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">
                    Yıkım + Kira ({mevcutDaireSayisi} × {insaatSuresiAy} Ay)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                    {formatCompactTL(yikimMaliyetTL + kiraDestegiMaliyetTL)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-slate-200 font-bold text-slate-950">
                  <span>Toplam Proje Maliyeti</span>
                  <span className="font-mono tabular-nums shrink-0">{formatCompactTL(toplamProjeMaliyetiTL)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Thumb-Zone Action Footer (Safe-area aware for iOS) */}
      <div className="bg-white border-t border-slate-200 shrink-0">
        <div
          className={`px-4 sm:px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2 ${
            embedded ? 'max-w-3xl mx-auto w-full' : ''
          }`}
        >
          <button
            type="button"
            onClick={handleCopyProposalSummary}
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap"
          >
            {copiedSummary ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <Copy className="w-4 h-4 text-blue-600 shrink-0" />
            )}
            <span>{copiedSummary ? 'Kopyalandı' : 'Özeti Kopyala'}</span>
          </button>

          <div className="flex items-center gap-2 sm:ml-auto">
            {!embedded && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="hidden sm:inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Kapat
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="w-full sm:w-auto min-h-[44px] flex items-center justify-center px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap"
            >
              Fizibiliteyi Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return panelBody;
  }

  return (
    <div
      className="fixed inset-0 z-[1300] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      {panelBody}
    </div>
  );
};

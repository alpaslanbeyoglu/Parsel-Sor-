export interface KentRehberiLinkInfo {
  url: string;
  label: string;
  municipalityName: string;
}

function normalizeTurkishKey(value?: string): string {
  if (!value) return '';
  return value
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function toTitleCaseTr(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLocaleLowerCase('tr-TR');
      return lower.charAt(0).toLocaleUpperCase('tr-TR') + lower.slice(1);
    })
    .join(' ');
}

/**
 * Verified official district municipality Kent Rehberi / KEOS / CBS portals
 * keyed by normalized ASCII district name.
 */
const DISTRICT_KENT_REHBERI_URLS: Record<string, string> = {
  // İstanbul — 39 İlçe Belediyesi (DNS / HTTP doğrulamalı resmi Kent Rehberi / KEOS / WebGIS)
  adalar: 'https://keos.adalar.bel.tr/keos/',
  arnavutkoy: 'https://maps.arnavutkoy.bel.tr/keos/',
  atasehir: 'https://webgis.atasehir.bel.tr/keos/',
  avcilar: 'https://keos.avcilar.bel.tr/keos/',
  bagcilar: 'https://www.turkiye.gov.tr/bagcilar-belediyesi-imar-durum-bilgisi-sorgulama',
  bahcelievler: 'https://keos.bahcelievler.bel.tr/keos/',
  bakirkoy: 'https://keos.bakirkoy.bel.tr/keos/',
  basaksehir: 'https://webgis.basaksehir.bel.tr/keos/',
  bayrampasa: 'https://keos.bayrampasa.bel.tr/',
  besiktas: 'https://keos.besiktas.bel.tr/keos/',
  beykoz: 'https://cbs.beykoz.bel.tr/',
  beylikduzu: 'https://cbs.beylikduzu.istanbul/',
  beyoglu: 'https://cbs.beyoglu.bel.tr/',
  buyukcekmece: 'https://kentrehberi.bcekmece.bel.tr/',
  catalca: 'https://keos.catalca.bel.tr/keos/',
  cekmekoy: 'https://webgis.cekmekoy.bel.tr/BELNET/',
  esenler: 'https://keos.esenler.bel.tr/keos/',
  esenyurt: 'https://e-imar.esenyurt.bel.tr/',
  eyup: 'https://keos.eyupsultan.bel.tr/keos/',
  eyupsultan: 'https://keos.eyupsultan.bel.tr/keos/',
  fatih: 'https://kentrehberi.fatih.bel.tr/webgis/',
  gaziosmanpasa: 'https://keos.gaziosmanpasa.bel.tr/keos/',
  gungoren: 'https://keos.gungoren.bel.tr/keos/',
  kadikoy: 'https://harita.kadikoy.bel.tr/',
  kagithane: 'https://keos.kagithane.bel.tr/keos/',
  kartal: 'https://rehber.kartal.bel.tr/',
  kucukcekmece: 'https://keos.kucukcekmece.bel.tr/keos/',
  maltepe: 'https://webgis.maltepe.bel.tr/',
  pendik: 'https://keos.pendik.bel.tr/keos/',
  sancaktepe: 'https://webgis.sancaktepe.bel.tr/',
  sariyer: 'https://kentrehberi.sariyer.bel.tr/',
  silivri: 'https://webgis.silivri.bel.tr/',
  sultanbeyli: 'https://cbs.sultanbeyli.bel.tr/',
  sultangazi: 'https://webgis.sultangazi.bel.tr/keos/',
  sile: 'https://kentrehberi.sile.bel.tr/',
  sisli: 'https://kentrehberi.sisli.bel.tr/',
  tuzla: 'https://webgis.tuzla.bel.tr/',
  umraniye: 'https://webgis.umraniye.bel.tr/keos/',
  uskudar: 'https://harita.uskudar.bel.tr/',
  zeytinburnu: 'https://keos.zeytinburnu.bel.tr/keos/',

  // Ankara — Merkez İlçe Belediyeleri
  cankaya: 'https://kentrehberi.cankaya.bel.tr/',
  yenimahalle: 'https://kentrehberi.yenimahalle.bel.tr/',
  kecioren: 'https://kentrehberi.kecioren.bel.tr/',
  mamak: 'https://kentrehberi.mamak.bel.tr/',
  etimesgut: 'https://kentrehberi.etimesgut.bel.tr/',
  golbasi: 'https://kentrehberi.ankaragolbasi.bel.tr/',
  altindag: 'https://kentrehberi.altindag.bel.tr/',
  sincan: 'https://kentrehberi.sincan.bel.tr/',

  // İzmir — Merkez İlçe Belediyeleri
  konak: 'https://kentrehberi.konak.bel.tr/',
  karsiyaka: 'https://kentrehberi.karsiyaka.bel.tr/',
  bornova: 'https://kentrehberi.bornova.bel.tr/',
  buca: 'https://kentrehberi.buca.bel.tr/',
  karabaglar: 'https://kentrehberi.karabaglar.bel.tr/',
  bayrakli: 'https://kentrehberi.bayrakli.bel.tr/',
  cigli: 'https://kentrehberi.cigli.bel.tr/',
  urla: 'https://kentrehberi.urla.bel.tr/',
  cesme: 'https://kentrehberi.cesme.bel.tr/',

  // Bursa, Antalya, Kocaeli, Muğla — Başlıca İlçeler
  nilufer: 'https://kentrehberi.nilufer.bel.tr/',
  osmangazi: 'https://kentrehberi.osmangazi.bel.tr/',
  yildirim: 'https://kentrehberi.yildirim.bel.tr/',
  muratpasa: 'https://kentrehberi.muratpasa-bld.gov.tr/',
  konyaalti: 'https://kentrehberi.konyaalti.bel.tr/',
  kepez: 'https://kentrehberi.kepez-bld.gov.tr/',
  alanya: 'https://kentrehberi.alanya.bel.tr/',
  bodrum: 'https://kentrehberi.bodrum.bel.tr/',
  marmaris: 'https://kentrehberi.marmaris.bel.tr/',
  fethiye: 'https://kentrehberi.fethiye.bel.tr/',
  gebze: 'https://kentrehberi.gebze.bel.tr/',
  izmit: 'https://kentrehberi.izmit.bel.tr/',
};

/**
 * Metropolitan fallback Kent Rehberi portals for provinces whose districts are not individually mapped.
 */
const PROVINCE_KENT_REHBERI_FALLBACKS: Record<string, (lat: number, lng: number) => string> = {
  istanbul: (lat, lng) => `https://harita.istanbul/?c=${lng},${lat}&z=19`,
  ankara: () => 'https://cbs.ankara.bel.tr/',
  izmir: () => 'https://cbs.izmir.bel.tr/',
  bursa: () => 'https://harita.bursa.bel.tr/',
  antalya: () => 'https://kentrehberi.antalya.bel.tr/',
  kocaeli: () => 'https://rehber.kocaeli.bel.tr/',
  konya: () => 'https://kentrehberi.konya.bel.tr/',
  adana: () => 'https://kentrehberi.adana.bel.tr/',
  mersin: () => 'https://kentrehberi.mersin.bel.tr/',
  gaziantep: () => 'https://kentrehberi.gaziantep.bel.tr/',
  kayseri: () => 'https://kentrehberi.kayseri.bel.tr/',
  eskisehir: () => 'https://kentrehberi.eskisehir.bel.tr/',
  mugla: () => 'https://kentrehberi.mugla.bel.tr/',
  sakarya: () => 'https://kentrehberi.sakarya.bel.tr/',
  tekirdag: () => 'https://kentrehberi.tekirdag.bel.tr/',
  samsun: () => 'https://kentrehberi.samsun.bel.tr/',
  trabzon: () => 'https://kentrehberi.trabzon.bel.tr/',
};

/**
 * Resolves the relevant district municipality's official Kent Rehberi page for a parcel.
 */
export function getDistrictKentRehberiInfo(
  ilAd?: string,
  ilceAd?: string,
  lat = 41.0082,
  lng = 28.9784
): KentRehberiLinkInfo {
  const districtKey = normalizeTurkishKey(ilceAd);
  const provinceKey = normalizeTurkishKey(ilAd);
  const prettyDistrict = ilceAd ? toTitleCaseTr(ilceAd) : '';
  const prettyProvince = ilAd ? toTitleCaseTr(ilAd) : '';

  if (districtKey && DISTRICT_KENT_REHBERI_URLS[districtKey]) {
    return {
      url: DISTRICT_KENT_REHBERI_URLS[districtKey],
      label: `${prettyDistrict} Kent Rehberi`,
      municipalityName: `${prettyDistrict} Belediyesi`,
    };
  }

  if (provinceKey && PROVINCE_KENT_REHBERI_FALLBACKS[provinceKey]) {
    return {
      url: PROVINCE_KENT_REHBERI_FALLBACKS[provinceKey](lat, lng),
      label: `${prettyProvince} Kent Rehberi`,
      municipalityName: `${prettyProvince} Büyükşehir Belediyesi`,
    };
  }

  // Fallback for other Turkish districts: direct official search for the district's Kent Rehberi
  if (prettyDistrict) {
    const query = encodeURIComponent(`${prettyDistrict} Belediyesi Kent Rehberi`);
    return {
      url: `https://www.google.com/search?q=${query}`,
      label: `${prettyDistrict} Kent Rehberi`,
      municipalityName: `${prettyDistrict} Belediyesi`,
    };
  }

  return {
    url: `https://harita.istanbul/?c=${lng},${lat}&z=19`,
    label: 'Kent Rehberi',
    municipalityName: 'Şehir Haritası',
  };
}

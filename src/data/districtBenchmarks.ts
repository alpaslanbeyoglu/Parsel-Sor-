import type { BuildQualityTier } from '../types/parcel';

export interface DistrictBenchmark {
  ilceKey: string;
  label: string;
  emsal: number;
  taks: number;
  katAdeti: number;
  satisM2TL: number; // Güncel sıfır konut piyasa ortalaması (TL/m²)
  ticariCarpan: number; // Zemin kat dükkan / konut fiyat çarpanı
  malSahibiOran: number; // Tipik kat karşılığı arsa sahibi oranı (%)
  aylikKiraTL: number; // Tipik aylık kentsel dönüşüm kira desteği (TL)
  yapiSinifi: BuildQualityTier;
  not: string;
}

export interface BuildTierSpec {
  id: BuildQualityTier;
  label: string;
  code: string;
  costPerSqmTL: number; // Anahtar teslim (kaba + ince + mekanik/elektrik) TL/m²
  description: string;
}

// 2025/2026 Türkiye piyasa anahtar teslim yaklaşık birim maliyet bantları (TL/m²)
export const BUILD_QUALITY_TIERS: BuildTierSpec[] = [
  {
    id: 'ekonomik',
    label: 'Ekonomik',
    code: '3B',
    costPerSqmTL: 26000,
    description: 'Standart konut, ekonomik cephe ve vitrifiye',
  },
  {
    id: 'standart',
    label: 'Standart',
    code: '4A',
    costPerSqmTL: 32000,
    description: 'Güncel kentsel dönüşüm standardı, mantolama, kombi/yerden ısıtma',
  },
  {
    id: 'nitelikli',
    label: 'Nitelikli',
    code: '4B',
    costPerSqmTL: 40000,
    description: 'Yüksek sınıf malzeme, kapalı otopark, akıllı ev altyapısı',
  },
  {
    id: 'luks',
    label: 'Lüks',
    code: '4C',
    costPerSqmTL: 52000,
    description: 'Rezidans standardı, özel cephe, VRV iklimlendirme',
  },
];

function normalizeKey(str: string): string {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/i̇/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
}

const DISTRICT_BENCHMARKS: Record<string, DistrictBenchmark> = {
  // İstanbul — Yüksek Değerli / Prestij Aksı
  besiktas: {
    ilceKey: 'besiktas',
    label: 'Beşiktaş',
    emsal: 2.0,
    taks: 0.35,
    katAdeti: 5,
    satisM2TL: 175000,
    ticariCarpan: 1.85,
    malSahibiOran: 58,
    aylikKiraTL: 42000,
    yapiSinifi: 'luks',
    not: 'Yüksek rayiçli bölge; düşük emsal artışı nedeniyle çoğunlukla üste fark veya yüksek malik oranı konuşulur.',
  },
  kadikoy: {
    ilceKey: 'kadikoy',
    label: 'Kadıköy',
    emsal: 2.07,
    taks: 0.35,
    katAdeti: 7,
    satisM2TL: 155000,
    ticariCarpan: 1.75,
    malSahibiOran: 55,
    aylikKiraTL: 38000,
    yapiSinifi: 'nitelikli',
    not: 'Kentsel dönüşüm yoğunluğu yüksek; Bağdat Cd./Moda aksında m² rayici ortalama üstüne çıkar.',
  },
  sariyer: {
    ilceKey: 'sariyer',
    label: 'Sarıyer',
    emsal: 1.5,
    taks: 0.30,
    katAdeti: 5,
    satisM2TL: 165000,
    ticariCarpan: 1.65,
    malSahibiOran: 55,
    aylikKiraTL: 40000,
    yapiSinifi: 'luks',
    not: 'Boğaziçi/öngörünüm alanlarında özel imar kısıtları kontrol edilmelidir.',
  },
  sisli: {
    ilceKey: 'sisli',
    label: 'Şişli',
    emsal: 2.4,
    taks: 0.45,
    katAdeti: 6,
    satisM2TL: 130000,
    ticariCarpan: 1.8,
    malSahibiOran: 52,
    aylikKiraTL: 34000,
    yapiSinifi: 'nitelikli',
    not: 'Bitişik nizam ve ticari potansiyeli yüksek parsellerde zemin kat dükkan kârlılığı belirler.',
  },
  bakirkoy: {
    ilceKey: 'bakirkoy',
    label: 'Bakırköy',
    emsal: 1.8,
    taks: 0.35,
    katAdeti: 5,
    satisM2TL: 135000,
    ticariCarpan: 1.7,
    malSahibiOran: 54,
    aylikKiraTL: 35000,
    yapiSinifi: 'nitelikli',
    not: 'Yüksek deprem/zemin hassasiyeti nedeniyle iksa ve zemin iyileştirme kalemi kritik önemdedir.',
  },
  beyoglu: {
    ilceKey: 'beyoglu',
    label: 'Beyoğlu',
    emsal: 2.2,
    taks: 0.55,
    katAdeti: 5,
    satisM2TL: 120000,
    ticariCarpan: 1.85,
    malSahibiOran: 50,
    aylikKiraTL: 32000,
    yapiSinifi: 'nitelikli',
    not: 'SİT / koruma alanı parsellerinde Kurul onayı ve mevcut gabarinin korunması esas alınır.',
  },
  uskudar: {
    ilceKey: 'uskudar',
    label: 'Üsküdar',
    emsal: 1.8,
    taks: 0.35,
    katAdeti: 5,
    satisM2TL: 115000,
    ticariCarpan: 1.65,
    malSahibiOran: 50,
    aylikKiraTL: 30000,
    yapiSinifi: 'nitelikli',
    not: 'Boğaziçi geri görünüm ve kentsel dönüşüm emsal artış kararları mahalle bazında değişir.',
  },
  atasehir: {
    ilceKey: 'atasehir',
    label: 'Ataşehir',
    emsal: 2.07,
    taks: 0.35,
    katAdeti: 8,
    satisM2TL: 105000,
    ticariCarpan: 1.65,
    malSahibiOran: 50,
    aylikKiraTL: 28000,
    yapiSinifi: 'nitelikli',
    not: 'Finans merkezi ve metro akslarına yakınlık satış fiyatını belirgin artırır.',
  },
  beykoz: {
    ilceKey: 'beykoz',
    label: 'Beykoz',
    emsal: 1.2,
    taks: 0.25,
    katAdeti: 4,
    satisM2TL: 120000,
    ticariCarpan: 1.5,
    malSahibiOran: 48,
    aylikKiraTL: 30000,
    yapiSinifi: 'nitelikli',
    not: 'Düşük yoğunluklu ve Boğaziçi imar mevzuatına tabi alanlar kontrol edilmelidir.',
  },
  adalar: {
    ilceKey: 'adalar',
    label: 'Adalar',
    emsal: 0.75,
    taks: 0.25,
    katAdeti: 3,
    satisM2TL: 145000,
    ticariCarpan: 1.6,
    malSahibiOran: 50,
    aylikKiraTL: 32000,
    yapiSinifi: 'luks',
    not: 'Deniz lojistiği ve SİT kuralları nedeniyle inşaat birim maliyeti anakaraya göre ~%20 yüksektir.',
  },

  // İstanbul — Orta-Üst Kentsel Dönüşüm Yoğun İlçeler
  fatih: {
    ilceKey: 'fatih',
    label: 'Fatih',
    emsal: 2.2,
    taks: 0.60,
    katAdeti: 5,
    satisM2TL: 85000,
    ticariCarpan: 1.9,
    malSahibiOran: 48,
    aylikKiraTL: 25000,
    yapiSinifi: 'standart',
    not: 'Tarihi Yarımada bitişik nizamda emsal artışı sınırlıdır; taahhüt + fark modeli sık kullanılır.',
  },
  maltepe: {
    ilceKey: 'maltepe',
    label: 'Maltepe',
    emsal: 2.0,
    taks: 0.35,
    katAdeti: 6,
    satisM2TL: 95000,
    ticariCarpan: 1.6,
    malSahibiOran: 50,
    aylikKiraTL: 27000,
    yapiSinifi: 'standart',
    not: 'Sahil ve E-5 altı dönüşüm parsellerinde zemin iyileştirme maliyeti hesaba katılmalıdır.',
  },
  kartal: {
    ilceKey: 'kartal',
    label: 'Kartal',
    emsal: 2.0,
    taks: 0.35,
    katAdeti: 7,
    satisM2TL: 88000,
    ticariCarpan: 1.55,
    malSahibiOran: 48,
    aylikKiraTL: 25000,
    yapiSinifi: 'standart',
    not: 'Ada bazlı birleştirmelerde (tevhit) emsal artışı ile kat karşılığı kârlılığı belirgin iyileşir.',
  },
  umraniye: {
    ilceKey: 'umraniye',
    label: 'Ümraniye',
    emsal: 2.0,
    taks: 0.35,
    katAdeti: 6,
    satisM2TL: 88000,
    ticariCarpan: 1.6,
    malSahibiOran: 48,
    aylikKiraTL: 25000,
    yapiSinifi: 'standart',
    not: 'Sağlam kaya/sıkı zemin avantajıyla iksa maliyetleri sahil şeridine göre daha düşüktür.',
  },
  kagithane: {
    ilceKey: 'kagithane',
    label: 'Kağıthane',
    emsal: 2.2,
    taks: 0.45,
    katAdeti: 6,
    satisM2TL: 92000,
    ticariCarpan: 1.65,
    malSahibiOran: 48,
    aylikKiraTL: 26000,
    yapiSinifi: 'standart',
    not: 'Cendere aksı ve metro çevresinde 1+1 / 2+1 karması hızlı satış sağlar.',
  },
  eyupsultan: {
    ilceKey: 'eyupsultan',
    label: 'Eyüpsultan',
    emsal: 2.0,
    taks: 0.40,
    katAdeti: 5,
    satisM2TL: 92000,
    ticariCarpan: 1.6,
    malSahibiOran: 48,
    aylikKiraTL: 25000,
    yapiSinifi: 'standart',
    not: 'Göktürk/Kemerburgaz ile merkez mahalleler arasında m² satış bandı belirgin farklılaşır.',
  },
  zeytinburnu: {
    ilceKey: 'zeytinburnu',
    label: 'Zeytinburnu',
    emsal: 2.2,
    taks: 0.45,
    katAdeti: 6,
    satisM2TL: 92000,
    ticariCarpan: 1.75,
    malSahibiOran: 48,
    aylikKiraTL: 26000,
    yapiSinifi: 'standart',
    not: 'Kentsel dönüşümde riskli yapı oranı yüksektir; zemin iyileştirme maliyeti dikkate alınmalıdır.',
  },
  bahcelievler: {
    ilceKey: 'bahcelievler',
    label: 'Bahçelievler',
    emsal: 2.2,
    taks: 0.45,
    katAdeti: 6,
    satisM2TL: 84000,
    ticariCarpan: 1.65,
    malSahibiOran: 48,
    aylikKiraTL: 25000,
    yapiSinifi: 'standart',
    not: 'Mevcut dolu parsel dönüşümlerinde genellikle daire başı katılım payı + yenileme teklifi verilir.',
  },
  basaksehir: {
    ilceKey: 'basaksehir',
    label: 'Başakşehir',
    emsal: 1.8,
    taks: 0.35,
    katAdeti: 7,
    satisM2TL: 86000,
    ticariCarpan: 1.6,
    malSahibiOran: 45,
    aylikKiraTL: 25000,
    yapiSinifi: 'standart',
    not: 'Büyük aile tipi (3+1 / 4+1) daire talebi güçlüdür.',
  },
  bayrampasa: {
    ilceKey: 'bayrampasa',
    label: 'Bayrampaşa',
    emsal: 2.2,
    taks: 0.50,
    katAdeti: 5,
    satisM2TL: 78000,
    ticariCarpan: 1.7,
    malSahibiOran: 46,
    aylikKiraTL: 23000,
    yapiSinifi: 'standart',
    not: 'Bitişik nizam kentsel dönüşüm parsellerinde otopark bedeli veya bodrum çözümü önemlidir.',
  },
  gungoren: {
    ilceKey: 'gungoren',
    label: 'Güngören',
    emsal: 2.2,
    taks: 0.50,
    katAdeti: 5,
    satisM2TL: 76000,
    ticariCarpan: 1.7,
    malSahibiOran: 45,
    aylikKiraTL: 23000,
    yapiSinifi: 'standart',
    not: 'Yüksek yoğunluklu mevcut yapılarda kat karşılığı yerine taahhüt/farklı model öne çıkar.',
  },
  kucukcekmece: {
    ilceKey: 'kucukcekmece',
    label: 'Küçükçekmece',
    emsal: 2.0,
    taks: 0.40,
    katAdeti: 6,
    satisM2TL: 78000,
    ticariCarpan: 1.6,
    malSahibiOran: 46,
    aylikKiraTL: 23000,
    yapiSinifi: 'standart',
    not: 'Marmaray ve metro hatlarına yakınlık satış hızını doğrudan etkiler.',
  },
  beylikduzu: {
    ilceKey: 'beylikduzu',
    label: 'Beylikdüzü',
    emsal: 1.8,
    taks: 0.35,
    katAdeti: 6,
    satisM2TL: 74000,
    ticariCarpan: 1.55,
    malSahibiOran: 45,
    aylikKiraTL: 23000,
    yapiSinifi: 'standart',
    not: 'Planlı büyük parsellerde site konseptli 2+1 / 3+1 üretimi yaygındır.',
  },
  cekmekoy: {
    ilceKey: 'cekmekoy',
    label: 'Çekmeköy',
    emsal: 1.6,
    taks: 0.30,
    katAdeti: 5,
    satisM2TL: 82000,
    ticariCarpan: 1.55,
    malSahibiOran: 46,
    aylikKiraTL: 24000,
    yapiSinifi: 'standart',
    not: 'Orman aksı ve metro bağlantısıyla nitelikli konut talebi yüksektir.',
  },

  // İstanbul — Gelişen / Ekonomik Segment İlçeler
  pendik: {
    ilceKey: 'pendik',
    label: 'Pendik',
    emsal: 1.8,
    taks: 0.35,
    katAdeti: 6,
    satisM2TL: 76000,
    ticariCarpan: 1.55,
    malSahibiOran: 45,
    aylikKiraTL: 22000,
    yapiSinifi: 'standart',
    not: 'Sahil kesimi ile üst mahalleler arasında m² satış fiyatı %25-%35 değişebilir.',
  },
  tuzla: {
    ilceKey: 'tuzla',
    label: 'Tuzla',
    emsal: 1.6,
    taks: 0.35,
    katAdeti: 5,
    satisM2TL: 74000,
    ticariCarpan: 1.5,
    malSahibiOran: 44,
    aylikKiraTL: 22000,
    yapiSinifi: 'standart',
    not: 'Sanayi/tersane çalışan talebi nedeniyle 2+1 daire likiditesi yüksektir.',
  },
  sancaktepe: {
    ilceKey: 'sancaktepe',
    label: 'Sancaktepe',
    emsal: 1.75,
    taks: 0.35,
    katAdeti: 6,
    satisM2TL: 72000,
    ticariCarpan: 1.5,
    malSahibiOran: 44,
    aylikKiraTL: 21000,
    yapiSinifi: 'standart',
    not: 'Yeni gelişim parsellerinde maliyet kontrolü kârlılığın anahtarıdır.',
  },
  avcilar: {
    ilceKey: 'avcilar',
    label: 'Avcılar',
    emsal: 1.9,
    taks: 0.40,
    katAdeti: 5,
    satisM2TL: 72000,
    ticariCarpan: 1.6,
    malSahibiOran: 45,
    aylikKiraTL: 22000,
    yapiSinifi: 'standart',
    not: 'Zemin sınıfı ve sıvılaşma riski nedeniyle iksa/kazık bütçesi mutlaka dahil edilmelidir.',
  },
  bagcilar: {
    ilceKey: 'bagcilar',
    label: 'Bağcılar',
    emsal: 2.1,
    taks: 0.45,
    katAdeti: 6,
    satisM2TL: 70000,
    ticariCarpan: 1.65,
    malSahibiOran: 44,
    aylikKiraTL: 21000,
    yapiSinifi: 'standart',
    not: 'Basın Ekspres aksında ticari/ofis değerleri konut ortalamasının üzerindedir.',
  },
  gaziosmanpasa: {
    ilceKey: 'gaziosmanpasa',
    label: 'Gaziosmanpaşa',
    emsal: 2.0,
    taks: 0.45,
    katAdeti: 6,
    satisM2TL: 72000,
    ticariCarpan: 1.6,
    malSahibiOran: 44,
    aylikKiraTL: 21000,
    yapiSinifi: 'standart',
    not: 'Kentsel dönüşüm rezerv alanları ve riskli alan ilanları belediyeden teyit edilmelidir.',
  },
  esenler: {
    ilceKey: 'esenler',
    label: 'Esenler',
    emsal: 2.0,
    taks: 0.45,
    katAdeti: 5,
    satisM2TL: 68000,
    ticariCarpan: 1.6,
    malSahibiOran: 43,
    aylikKiraTL: 20000,
    yapiSinifi: 'ekonomik',
    not: 'Bitişik nizam küçük parsellerde ada bazlı tevhit ciddi maliyet avantajı sağlar.',
  },
  esenyurt: {
    ilceKey: 'esenyurt',
    label: 'Esenyurt',
    emsal: 2.0,
    taks: 0.40,
    katAdeti: 6,
    satisM2TL: 56000,
    ticariCarpan: 1.55,
    malSahibiOran: 40,
    aylikKiraTL: 18000,
    yapiSinifi: 'ekonomik',
    not: 'Satış birim fiyatı düşük olduğundan ekonomik yapı sınıfı ve sıkı maliyet kontrolü gerekir.',
  },
  sultangazi: {
    ilceKey: 'sultangazi',
    label: 'Sultangazi',
    emsal: 1.9,
    taks: 0.40,
    katAdeti: 5,
    satisM2TL: 64000,
    ticariCarpan: 1.55,
    malSahibiOran: 42,
    aylikKiraTL: 19000,
    yapiSinifi: 'ekonomik',
    not: 'Bölge rayiçlerinde malik katkı paylı veya %40-%45 arası paylaşım daha dengelidir.',
  },
  sultanbeyli: {
    ilceKey: 'sultanbeyli',
    label: 'Sultanbeyli',
    emsal: 1.6,
    taks: 0.35,
    katAdeti: 5,
    satisM2TL: 62000,
    ticariCarpan: 1.5,
    malSahibiOran: 40,
    aylikKiraTL: 18000,
    yapiSinifi: 'ekonomik',
    not: 'Tapu ve imar uygulama durumu sorgulanarak maliyet + kâr hesabı netleştirilmelidir.',
  },
  buyukcekmece: {
    ilceKey: 'buyukcekmece',
    label: 'Büyükçekmece',
    emsal: 1.4,
    taks: 0.30,
    katAdeti: 4,
    satisM2TL: 76000,
    ticariCarpan: 1.5,
    malSahibiOran: 45,
    aylikKiraTL: 22000,
    yapiSinifi: 'standart',
    not: 'Alçak katlı konut ve villa/butik apartman projeleri ön plandadır.',
  },
  arnavutkoy: {
    ilceKey: 'arnavutkoy',
    label: 'Arnavutköy',
    emsal: 1.4,
    taks: 0.35,
    katAdeti: 4,
    satisM2TL: 60000,
    ticariCarpan: 1.5,
    malSahibiOran: 40,
    aylikKiraTL: 18000,
    yapiSinifi: 'ekonomik',
    not: 'Havalimanı çevresi gelişim bölgesinde arsa/imar yoğunluğu parsel bazlı değişkenlik gösterir.',
  },
  silivri: {
    ilceKey: 'silivri',
    label: 'Silivri',
    emsal: 1.2,
    taks: 0.30,
    katAdeti: 4,
    satisM2TL: 62000,
    ticariCarpan: 1.45,
    malSahibiOran: 40,
    aylikKiraTL: 18000,
    yapiSinifi: 'ekonomik',
    not: 'Deprem yönetmeliği zemin etüdü ve alçak katlı tasarım esastır.',
  },
  catalca: {
    ilceKey: 'catalca',
    label: 'Çatalca',
    emsal: 1.0,
    taks: 0.25,
    katAdeti: 3,
    satisM2TL: 64000,
    ticariCarpan: 1.4,
    malSahibiOran: 38,
    aylikKiraTL: 18000,
    yapiSinifi: 'ekonomik',
    not: 'Düşük yoğunluklu konut ve müstakil/villa tipi üretim yaygındır.',
  },
  sile: {
    ilceKey: 'sile',
    label: 'Şile',
    emsal: 0.8,
    taks: 0.25,
    katAdeti: 3,
    satisM2TL: 88000,
    ticariCarpan: 1.45,
    malSahibiOran: 42,
    aylikKiraTL: 22000,
    yapiSinifi: 'nitelikli',
    not: 'Müstakil/yazlık villa projelerinde nitelikli malzeme satış değerini artırır.',
  },

  // Diğer Büyük İller
  cankaya: {
    ilceKey: 'cankaya',
    label: 'Çankaya (Ankara)',
    emsal: 1.8,
    taks: 0.35,
    katAdeti: 6,
    satisM2TL: 78000,
    ticariCarpan: 1.65,
    malSahibiOran: 48,
    aylikKiraTL: 24000,
    yapiSinifi: 'nitelikli',
    not: 'Ankara merkez prestij aksında geniş metrekareli aile daireleri tercih edilir.',
  },
  konak: {
    ilceKey: 'konak',
    label: 'Konak (İzmir)',
    emsal: 2.2,
    taks: 0.45,
    katAdeti: 7,
    satisM2TL: 92000,
    ticariCarpan: 1.7,
    malSahibiOran: 50,
    aylikKiraTL: 26000,
    yapiSinifi: 'nitelikli',
    not: 'İzmir sahil/alüvyon zeminlerinde fore kazık ve iksa maliyeti yüksek olabilir.',
  },
};

const DEFAULT_BENCHMARK: DistrictBenchmark = {
  ilceKey: 'genel',
  label: 'Türkiye Ortalama',
  emsal: 1.8,
  taks: 0.35,
  katAdeti: 5,
  satisM2TL: 75000,
  ticariCarpan: 1.6,
  malSahibiOran: 45,
  aylikKiraTL: 22000,
  yapiSinifi: 'standart',
  not: 'Bölgesel ortalama referans değerler yüklendi; İBB/Belediye imar durumuna göre güncelleyebilirsiniz.',
};

export function getDistrictBenchmark(ilceAd: string): DistrictBenchmark {
  const key = normalizeKey(ilceAd);
  if (DISTRICT_BENCHMARKS[key]) return DISTRICT_BENCHMARKS[key];
  const partial = Object.values(DISTRICT_BENCHMARKS).find(
    (b) => key.includes(b.ilceKey) || b.ilceKey.includes(key)
  );
  return partial || DEFAULT_BENCHMARK;
}

export function getBuildTierCost(tier: BuildQualityTier): number {
  return BUILD_QUALITY_TIERS.find((t) => t.id === tier)?.costPerSqmTL ?? 32000;
}

export function getGroundRiskAdjustment(zeminSinifi?: string): {
  pct: number;
  label: string;
} {
  const z = String(zeminSinifi || '').toUpperCase();
  if (z.startsWith('ZE')) return { pct: 14, label: 'ZE Zemin (Fore Kazık / Jet Grout +%14)' };
  if (z.startsWith('ZD')) return { pct: 8, label: 'ZD Zemin (İksa / Zemin İyileştirme +%8)' };
  if (z.startsWith('ZC')) return { pct: 3, label: 'ZC Zemin (Standart İksa +%3)' };
  return { pct: 0, label: 'ZA/ZB Kaya Zemin (Ek İksa Gerekmez)' };
}

/**
 * Reads the official TKGM `nitelik` text (e.g. "4 Katlı Betonarme Mesken, Ofis, İşyeri Ve Arsası")
 * to estimate existing building floors and unit count realistically.
 */
export function estimateExistingBuilding(
  parcelAreaSqm: number,
  nitelik: string,
  benchmark: DistrictBenchmark
): {
  existingFloors: number;
  existingUnits: number;
  existingUnitM2: number;
  hasCommercialHint: boolean;
  isEmptyLand: boolean;
} {
  const norm = normalizeKey(nitelik);
  const isEmptyLand =
    (norm.includes('arsa') || norm.includes('tarla') || norm.includes('bahce')) &&
    !norm.includes('katli') &&
    !norm.includes('apartman') &&
    !norm.includes('bina') &&
    !norm.includes('mesken') &&
    !norm.includes('ev');

  const hasCommercialHint =
    norm.includes('dukkan') || norm.includes('isyeri') || norm.includes('ofis') || norm.includes('ticaret');

  if (isEmptyLand) {
    return {
      existingFloors: 0,
      existingUnits: 0,
      existingUnitM2: 100,
      hasCommercialHint,
      isEmptyLand: true,
    };
  }

  // Parse explicit floor count like "4 Katlı", "5 Katli", "6 Katlı"
  const floorMatch = String(nitelik || '').match(/(\d+)\s*kat/i);
  const existingFloors = floorMatch ? Math.min(20, Math.max(1, parseInt(floorMatch[1], 10))) : Math.max(3, benchmark.katAdeti - 1);

  // Estimate realistic existing gross area and unit count
  const approxFootprint = Math.min(parcelAreaSqm * Math.min(0.65, benchmark.taks + 0.1), parcelAreaSqm * 0.75);
  const approxExistingGross = approxFootprint * existingFloors;
  const existingUnitM2 = approxFootprint < 130 ? 85 : 100;
  const existingUnits = Math.max(1, Math.round(approxExistingGross / existingUnitM2));

  return {
    existingFloors,
    existingUnits,
    existingUnitM2,
    hasCommercialHint,
    isEmptyLand: false,
  };
}

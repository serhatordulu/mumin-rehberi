import { normalizeTurkishSearch } from './turkey_data';

import sultanahmetImg from '../src/assets/images/istanbul_sultanahmet_mosque_1795959339815.jpg';
import suleymaniyeImg from '../src/assets/images/istanbul_suleymaniye_mosque_1795959340591.jpg';
import ortakoyImg from '../src/assets/images/istanbul_ortakoy_mosque_1795959340984.jpg';
import ayasofyaImg from '../src/assets/images/istanbul_ayasofya_mosque_1795959341174.jpg';
import camlicaImg from '../src/assets/images/istanbul_camlica_mosque_1795959341935.jpg';
import eyupImg from '../src/assets/images/istanbul_eyupsultan_mosque_1795959339832.jpg';
import ankaraKocatepeImg from '../src/assets/images/ankara_kocatepe_mosque_1796118469187.jpg';
import edirneSelimiyeImg from '../src/assets/images/edirne_selimiye_mosque_1796118470155.jpg';
import anatoliaStoneImg from '../src/assets/images/anatolia_stone_mosque_1796118470367.jpg';

export interface CityMosqueVisual {
  id: string;
  src: string;
  name: string;
}

const ISTANBUL_MOSQUES: CityMosqueVisual[] = [
  { id: 'ist-sultanahmet', src: sultanahmetImg, name: 'Sultanahmet Camii' },
  { id: 'ist-suleymaniye', src: suleymaniyeImg, name: 'Süleymaniye Camii' },
  { id: 'ist-ortakoy', src: ortakoyImg, name: 'Ortaköy Camii' },
  { id: 'ist-ayasofya', src: ayasofyaImg, name: 'Ayasofya-i Kebir Camii' },
  { id: 'ist-camlica', src: camlicaImg, name: 'Büyük Çamlıca Camii' },
  { id: 'ist-eyup', src: eyupImg, name: 'Eyüp Sultan Camii' },
];

const REGIONAL_GALLERY: string[] = [
  ankaraKocatepeImg,
  edirneSelimiyeImg,
  anatoliaStoneImg,
  sultanahmetImg,
  suleymaniyeImg,
  ortakoyImg,
  ayasofyaImg,
  camlicaImg,
  eyupImg,
];

// Normalized Turkish city names -> iconic mosque name & curated visual
const CITY_LANDMARKS: Record<string, { name: string; src: string }> = {
  adana: { name: 'Sabancı Merkez Camii', src: ankaraKocatepeImg },
  adiyaman: { name: 'Ulu Camii', src: anatoliaStoneImg },
  afyonkarahisar: { name: 'Ulu Camii', src: edirneSelimiyeImg },
  agri: { name: 'Merkez Camii', src: anatoliaStoneImg },
  aksaray: { name: 'Ulu Camii', src: anatoliaStoneImg },
  amasya: { name: 'Sultan II. Bayezid Camii', src: edirneSelimiyeImg },
  ankara: { name: 'Kocatepe Camii', src: ankaraKocatepeImg },
  antalya: { name: 'Yivli Minare Camii', src: anatoliaStoneImg },
  ardahan: { name: 'Merkez Camii', src: camlicaImg },
  artvin: { name: 'Merkez Camii', src: suleymaniyeImg },
  aydin: { name: 'Bey Camii', src: edirneSelimiyeImg },
  balikesir: { name: 'Zağnos Paşa Camii', src: sultanahmetImg },
  bartin: { name: 'Şadırvan Camii', src: eyupImg },
  batman: { name: 'Şevket Başak Camii', src: ankaraKocatepeImg },
  bayburt: { name: 'Ulu Camii', src: anatoliaStoneImg },
  bilecik: { name: 'Orhan Gazi Camii', src: edirneSelimiyeImg },
  bingol: { name: 'Merkez Hacılar Camii', src: anatoliaStoneImg },
  bitlis: { name: 'Ulu Camii', src: anatoliaStoneImg },
  bolu: { name: 'Yıldırım Bayezid Camii', src: suleymaniyeImg },
  burdur: { name: 'Ulu Camii', src: anatoliaStoneImg },
  bursa: { name: 'Bursa Ulu Camii', src: edirneSelimiyeImg },
  canakkale: { name: 'Fatih Camii', src: ortakoyImg },
  cankiri: { name: 'Sultan Süleyman Camii', src: suleymaniyeImg },
  corum: { name: 'Ulu Camii', src: edirneSelimiyeImg },
  denizli: { name: 'Ulu Camii', src: camlicaImg },
  diyarbakir: { name: 'Diyarbakır Ulu Camii', src: anatoliaStoneImg },
  duzce: { name: 'Merkez Büyük Camii', src: ankaraKocatepeImg },
  edirne: { name: 'Selimiye Camii', src: edirneSelimiyeImg },
  elazig: { name: 'İzzetpaşa Camii', src: ankaraKocatepeImg },
  erzincan: { name: 'Terzi Baba Camii', src: camlicaImg },
  erzurum: { name: 'Lala Mustafa Paşa Camii', src: edirneSelimiyeImg },
  eskisehir: { name: 'Reşadiye Camii', src: sultanahmetImg },
  gaziantep: { name: 'Kurtuluş Camii', src: anatoliaStoneImg },
  giresun: { name: 'Hacı Miktad Camii', src: ortakoyImg },
  gumushane: { name: 'Süleymaniye Camii', src: suleymaniyeImg },
  hakkari: { name: 'Merkez Ulu Camii', src: anatoliaStoneImg },
  hatay: { name: 'Habib-i Neccar Camii', src: anatoliaStoneImg },
  igdir: { name: 'Merkez Camii', src: camlicaImg },
  isparta: { name: 'Mimar Sinan Camii', src: suleymaniyeImg },
  izmir: { name: 'Konak Yalı Camii', src: ortakoyImg },
  kahramanmaras: { name: 'Ulu Camii', src: anatoliaStoneImg },
  karabuk: { name: 'Safranbolu Köprülü Camii', src: eyupImg },
  karaman: { name: 'Aktekke Camii', src: anatoliaStoneImg },
  kars: { name: 'Fethiye Camii', src: anatoliaStoneImg },
  kastamonu: { name: 'Nasrullah Camii', src: edirneSelimiyeImg },
  kayseri: { name: 'Hunat Hatun Camii', src: anatoliaStoneImg },
  kirikkale: { name: 'Nur Camii', src: ankaraKocatepeImg },
  kirklareli: { name: 'Hızırbey Camii', src: edirneSelimiyeImg },
  kirsehir: { name: 'Cacabey Camii', src: anatoliaStoneImg },
  kilis: { name: 'Ulu Camii', src: anatoliaStoneImg },
  kocaeli: { name: 'Fevziye Camii', src: ortakoyImg },
  konya: { name: 'Konya Selimiye Camii', src: edirneSelimiyeImg },
  kutahya: { name: 'Ulu Camii', src: suleymaniyeImg },
  malatya: { name: 'Yeni Camii', src: ankaraKocatepeImg },
  manisa: { name: 'Muradiye Camii', src: edirneSelimiyeImg },
  mardin: { name: 'Mardin Ulu Camii', src: anatoliaStoneImg },
  mersin: { name: 'Muğdat Camii', src: ankaraKocatepeImg },
  mugla: { name: 'Kurşunlu Camii', src: ortakoyImg },
  mus: { name: 'Ulu Camii', src: anatoliaStoneImg },
  nevsehir: { name: 'Kurşunlu Camii', src: eyupImg },
  nigde: { name: 'Alaeddin Camii', src: anatoliaStoneImg },
  ordu: { name: 'Orta Camii', src: ortakoyImg },
  osmaniye: { name: 'Envarü’l-Hamid Camii', src: camlicaImg },
  rize: { name: 'Şeyh Camii', src: suleymaniyeImg },
  sakarya: { name: 'Orhan Gazi Camii', src: eyupImg },
  samsun: { name: 'Büyük Cami', src: camlicaImg },
  sanliurfa: { name: 'Halil-ür Rahman Camii', src: anatoliaStoneImg },
  siirt: { name: 'Siirt Ulu Camii', src: anatoliaStoneImg },
  sinop: { name: 'Alaeddin Camii', src: ortakoyImg },
  sirnak: { name: 'Geylani Camii', src: anatoliaStoneImg },
  sivas: { name: 'Sivas Ulu Camii', src: anatoliaStoneImg },
  tekirdag: { name: 'Rüstem Paşa Camii', src: suleymaniyeImg },
  tokat: { name: 'Ali Paşa Camii', src: edirneSelimiyeImg },
  trabzon: { name: 'Gülbahar Hatun Camii', src: eyupImg },
  tunceli: { name: 'Merkez Camii', src: camlicaImg },
  usak: { name: 'Ulu Camii', src: suleymaniyeImg },
  van: { name: 'Hüsrev Paşa Camii', src: anatoliaStoneImg },
  yalova: { name: 'Merkez Camii', src: ortakoyImg },
  yozgat: { name: 'Çapanoğlu Camii', src: edirneSelimiyeImg },
  zonguldak: { name: 'Yeni Camii', src: ankaraKocatepeImg },
};

const hashString = (value: string): number => {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
};

export const getMosqueForLocation = (
  locationName: string,
  city?: string,
  district?: string
): CityMosqueVisual => {
  const normLoc = normalizeTurkishSearch(locationName || '');
  const normCity = normalizeTurkishSearch(city || '');
  const normDistrict = normalizeTurkishSearch(district || '');

  // Check if location is in Istanbul
  if (normCity === 'istanbul' || normLoc.includes('istanbul')) {
    if (normDistrict.includes('besiktas') || normDistrict.includes('ortakoy')) {
      return ISTANBUL_MOSQUES[2];
    }
    if (normDistrict.includes('uskudar') || normDistrict.includes('umraniye') || normDistrict.includes('camlica')) {
      return ISTANBUL_MOSQUES[4];
    }
    if (normDistrict.includes('eyup')) {
      return ISTANBUL_MOSQUES[5];
    }
    if (normDistrict.includes('fatih') || normDistrict.includes('eminonu')) {
      return ISTANBUL_MOSQUES[0];
    }
    const idx = hashString(normDistrict || normLoc || 'istanbul') % ISTANBUL_MOSQUES.length;
    return ISTANBUL_MOSQUES[idx];
  }

  // Exact city match from 81 Turkish provinces
  const cityKey =
    (normCity && CITY_LANDMARKS[normCity] ? normCity : undefined) ||
    Object.keys(CITY_LANDMARKS).find((key) => normLoc.includes(key));

  if (cityKey) {
    const landmark = CITY_LANDMARKS[cityKey];
    // For district changes within a city, keep iconic city landmark name
    return {
      id: `city-${cityKey}`,
      src: landmark.src,
      name: landmark.name,
    };
  }

  // Fallback for international or generic locations — deterministic per location string
  const idx = hashString(normLoc || 'default') % REGIONAL_GALLERY.length;
  return {
    id: `loc-${idx}`,
    src: REGIONAL_GALLERY[idx],
    name: locationName && !locationName.includes('...') ? `${locationName}` : 'Mümin Rehberi',
  };
};

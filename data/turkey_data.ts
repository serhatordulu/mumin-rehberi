export interface City {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  diyanetCityId: string;
}

// Türkiye'nin 81 İli (Plaka Sırası, Merkez Koordinatları ve Resmi Diyanet SehirID Eşlemesi)
export const TURKEY_CITIES: City[] = [
  { id: 1, name: "Adana", latitude: 37.0000, longitude: 35.3213, diyanetCityId: "500" },
  { id: 2, name: "Adıyaman", latitude: 37.7648, longitude: 38.2786, diyanetCityId: "501" },
  { id: 3, name: "Afyonkarahisar", latitude: 38.7507, longitude: 30.5567, diyanetCityId: "502" },
  { id: 4, name: "Ağrı", latitude: 39.7191, longitude: 43.0503, diyanetCityId: "503" },
  { id: 5, name: "Amasya", latitude: 40.6499, longitude: 35.8353, diyanetCityId: "505" },
  { id: 6, name: "Ankara", latitude: 39.9334, longitude: 32.8597, diyanetCityId: "506" },
  { id: 7, name: "Antalya", latitude: 36.8841, longitude: 30.7056, diyanetCityId: "507" },
  { id: 8, name: "Artvin", latitude: 41.1828, longitude: 41.8183, diyanetCityId: "509" },
  { id: 9, name: "Aydın", latitude: 37.8444, longitude: 27.8458, diyanetCityId: "510" },
  { id: 10, name: "Balıkesir", latitude: 39.6484, longitude: 27.8826, diyanetCityId: "511" },
  { id: 11, name: "Bilecik", latitude: 40.1451, longitude: 29.9799, diyanetCityId: "515" },
  { id: 12, name: "Bingöl", latitude: 38.8851, longitude: 40.4983, diyanetCityId: "516" },
  { id: 13, name: "Bitlis", latitude: 38.4006, longitude: 42.1095, diyanetCityId: "517" },
  { id: 14, name: "Bolu", latitude: 40.7350, longitude: 31.6061, diyanetCityId: "518" },
  { id: 15, name: "Burdur", latitude: 37.7203, longitude: 30.2908, diyanetCityId: "519" },
  { id: 16, name: "Bursa", latitude: 40.1885, longitude: 29.0610, diyanetCityId: "520" },
  { id: 17, name: "Çanakkale", latitude: 40.1553, longitude: 26.4142, diyanetCityId: "521" },
  { id: 18, name: "Çankırı", latitude: 40.6013, longitude: 33.6134, diyanetCityId: "522" },
  { id: 19, name: "Çorum", latitude: 40.5506, longitude: 34.9556, diyanetCityId: "523" },
  { id: 20, name: "Denizli", latitude: 37.7765, longitude: 29.0864, diyanetCityId: "524" },
  { id: 21, name: "Diyarbakır", latitude: 37.9144, longitude: 40.2306, diyanetCityId: "525" },
  { id: 22, name: "Edirne", latitude: 41.6768, longitude: 26.5604, diyanetCityId: "527" },
  { id: 23, name: "Elazığ", latitude: 38.6810, longitude: 39.2264, diyanetCityId: "528" },
  { id: 24, name: "Erzincan", latitude: 39.7500, longitude: 39.5000, diyanetCityId: "529" },
  { id: 25, name: "Erzurum", latitude: 39.9043, longitude: 41.2679, diyanetCityId: "530" },
  { id: 26, name: "Eskişehir", latitude: 39.7667, longitude: 30.5256, diyanetCityId: "531" },
  { id: 27, name: "Gaziantep", latitude: 37.0662, longitude: 37.3833, diyanetCityId: "532" },
  { id: 28, name: "Giresun", latitude: 40.9128, longitude: 38.3895, diyanetCityId: "533" },
  { id: 29, name: "Gümüşhane", latitude: 40.4600, longitude: 39.4700, diyanetCityId: "534" },
  { id: 30, name: "Hakkari", latitude: 37.5833, longitude: 43.7333, diyanetCityId: "535" },
  { id: 31, name: "Hatay", latitude: 36.2000, longitude: 36.1667, diyanetCityId: "536" },
  { id: 32, name: "Isparta", latitude: 37.7648, longitude: 30.5566, diyanetCityId: "538" },
  { id: 33, name: "Mersin", latitude: 36.8000, longitude: 34.6333, diyanetCityId: "557" },
  { id: 34, name: "İstanbul", latitude: 41.0082, longitude: 28.9784, diyanetCityId: "539" },
  { id: 35, name: "İzmir", latitude: 38.4189, longitude: 27.1287, diyanetCityId: "540" },
  { id: 36, name: "Kars", latitude: 40.6167, longitude: 43.1000, diyanetCityId: "544" },
  { id: 37, name: "Kastamonu", latitude: 41.3887, longitude: 33.7827, diyanetCityId: "545" },
  { id: 38, name: "Kayseri", latitude: 38.7312, longitude: 35.4787, diyanetCityId: "546" },
  { id: 39, name: "Kırklareli", latitude: 41.7333, longitude: 27.2167, diyanetCityId: "549" },
  { id: 40, name: "Kırşehir", latitude: 39.1425, longitude: 34.1709, diyanetCityId: "550" },
  { id: 41, name: "Kocaeli", latitude: 40.8533, longitude: 29.8815, diyanetCityId: "551" },
  { id: 42, name: "Konya", latitude: 37.8667, longitude: 32.4833, diyanetCityId: "552" },
  { id: 43, name: "Kütahya", latitude: 39.4167, longitude: 29.9833, diyanetCityId: "553" },
  { id: 44, name: "Malatya", latitude: 38.3552, longitude: 38.3095, diyanetCityId: "554" },
  { id: 45, name: "Manisa", latitude: 38.6191, longitude: 27.4289, diyanetCityId: "555" },
  { id: 46, name: "Kahramanmaraş", latitude: 37.5858, longitude: 36.9371, diyanetCityId: "541" },
  { id: 47, name: "Mardin", latitude: 37.3212, longitude: 40.7245, diyanetCityId: "556" },
  { id: 48, name: "Muğla", latitude: 37.2153, longitude: 28.3636, diyanetCityId: "558" },
  { id: 49, name: "Muş", latitude: 38.9462, longitude: 41.7539, diyanetCityId: "559" },
  { id: 50, name: "Nevşehir", latitude: 38.6244, longitude: 34.7144, diyanetCityId: "560" },
  { id: 51, name: "Niğde", latitude: 37.9667, longitude: 34.6833, diyanetCityId: "561" },
  { id: 52, name: "Ordu", latitude: 40.9839, longitude: 37.8764, diyanetCityId: "562" },
  { id: 53, name: "Rize", latitude: 41.0201, longitude: 40.5234, diyanetCityId: "564" },
  { id: 54, name: "Sakarya", latitude: 40.7569, longitude: 30.3783, diyanetCityId: "565" },
  { id: 55, name: "Samsun", latitude: 41.2928, longitude: 36.3313, diyanetCityId: "566" },
  { id: 56, name: "Siirt", latitude: 37.9333, longitude: 41.9500, diyanetCityId: "568" },
  { id: 57, name: "Sinop", latitude: 42.0231, longitude: 35.1531, diyanetCityId: "569" },
  { id: 58, name: "Sivas", latitude: 39.7477, longitude: 37.0179, diyanetCityId: "571" },
  { id: 59, name: "Tekirdağ", latitude: 40.9833, longitude: 27.5167, diyanetCityId: "572" },
  { id: 60, name: "Tokat", latitude: 40.3167, longitude: 36.5500, diyanetCityId: "573" },
  { id: 61, name: "Trabzon", latitude: 41.0015, longitude: 39.7178, diyanetCityId: "574" },
  { id: 62, name: "Tunceli", latitude: 39.1079, longitude: 39.5401, diyanetCityId: "575" },
  { id: 63, name: "Şanlıurfa", latitude: 37.1591, longitude: 38.7969, diyanetCityId: "567" },
  { id: 64, name: "Uşak", latitude: 38.6823, longitude: 29.4082, diyanetCityId: "576" },
  { id: 65, name: "Van", latitude: 38.4891, longitude: 43.4089, diyanetCityId: "577" },
  { id: 66, name: "Yozgat", latitude: 39.8181, longitude: 34.8147, diyanetCityId: "579" },
  { id: 67, name: "Zonguldak", latitude: 41.4564, longitude: 31.7987, diyanetCityId: "580" },
  { id: 68, name: "Aksaray", latitude: 38.3687, longitude: 34.0297, diyanetCityId: "504" },
  { id: 69, name: "Bayburt", latitude: 40.2552, longitude: 40.2249, diyanetCityId: "514" },
  { id: 70, name: "Karaman", latitude: 37.1759, longitude: 33.2287, diyanetCityId: "543" },
  { id: 71, name: "Kırıkkale", latitude: 39.8468, longitude: 33.5153, diyanetCityId: "548" },
  { id: 72, name: "Batman", latitude: 37.8812, longitude: 41.1351, diyanetCityId: "513" },
  { id: 73, name: "Şırnak", latitude: 37.5164, longitude: 42.4611, diyanetCityId: "570" },
  { id: 74, name: "Bartın", latitude: 41.6344, longitude: 32.3375, diyanetCityId: "512" },
  { id: 75, name: "Ardahan", latitude: 41.1105, longitude: 42.7022, diyanetCityId: "508" },
  { id: 76, name: "Iğdır", latitude: 39.9196, longitude: 44.0404, diyanetCityId: "537" },
  { id: 77, name: "Yalova", latitude: 40.6500, longitude: 29.2667, diyanetCityId: "578" },
  { id: 78, name: "Karabük", latitude: 41.2061, longitude: 32.6204, diyanetCityId: "542" },
  { id: 79, name: "Kilis", latitude: 36.7184, longitude: 37.1212, diyanetCityId: "547" },
  { id: 80, name: "Osmaniye", latitude: 37.0742, longitude: 36.2467, diyanetCityId: "563" },
  { id: 81, name: "Düzce", latitude: 40.8438, longitude: 31.1565, diyanetCityId: "526" }
];

// Çevrimdışı / ağ hatası durumunda kullanılacak yedek ilçe listesi.
// Çevrimiçi iken tüm ilçeler doğrudan Diyanet resmi servisinden (SehirID -> IlceID) çekilir.
export const TURKEY_DISTRICTS: Record<string, string[]> = {
  "Adana": ["Merkez", "Aladağ", "Ceyhan", "Çukurova", "Feke", "İmamoğlu", "Karaisalı", "Karataş", "Kozan", "Pozantı", "Saimbeyli", "Sarıçam", "Seyhan", "Tufanbeyli", "Yumurtalık", "Yüreğir"],
  "Adıyaman": ["Merkez", "Besni", "Çelikhan", "Gerger", "Gölbaşı", "Kahta", "Samsat", "Sincik", "Tut"],
  "Afyonkarahisar": ["Merkez", "Başmakçı", "Bayat", "Bolvadin", "Çay", "Çobanlar", "Dazkırı", "Dinar", "Emirdağ", "Evciler", "Hocalar", "İhsaniye", "İscehisar", "Kızılören", "Sandıklı", "Sinanpaşa", "Sultandağı", "Şuhut"],
  "Ağrı": ["Merkez", "Diyadin", "Doğubayazıt", "Eleşkirt", "Hamur", "Patnos", "Taşlıçay", "Tutak"],
  "Aksaray": ["Merkez", "Ağaçören", "Eskil", "Gülağaç", "Güzelyurt", "Ortaköy", "Sarıyahşi"],
  "Amasya": ["Merkez", "Göynücek", "Gümüşhacıköy", "Hamamözü", "Merzifon", "Suluova", "Taşova"],
  "Ankara": ["Merkez", "Akyurt", "Altındağ", "Ayaş", "Bala", "Beypazarı", "Çamlıdere", "Çankaya", "Çubuk", "Elmadağ", "Etimesgut", "Evren", "Gölbaşı", "Güdül", "Haymana", "Kahramankazan", "Kalecik", "Keçiören", "Kızılcahamam", "Mamak", "Nallıhan", "Polatlı", "Pursaklar", "Sincan", "Şereflikoçhisar", "Yenimahalle"],
  "Antalya": ["Merkez", "Akseki", "Aksu", "Alanya", "Demre", "Döşemealtı", "Elmalı", "Finike", "Gazipaşa", "Gündoğmuş", "İbradı", "Kaş", "Kemer", "Kepez", "Konyaaltı", "Korkuteli", "Kumluca", "Manavgat", "Muratpaşa", "Serik"],
  "Ardahan": ["Merkez", "Çıldır", "Damal", "Göle", "Hanak", "Posof"],
  "Artvin": ["Merkez", "Ardanuç", "Arhavi", "Borçka", "Hopa", "Kemalpaşa", "Murgul", "Şavşat", "Yusufeli"],
  "Aydın": ["Merkez", "Bozdoğan", "Buharkent", "Çine", "Didim", "Germencik", "Karacasu", "Karpuzlu", "Koçarlı", "Köşk", "Kuşadası", "Kuyucak", "Nazilli", "Söke", "Sultanhisar", "Yenipazar"],
  "Balıkesir": ["Merkez", "Ayvalık", "Balya", "Bandırma", "Bigadiç", "Burhaniye", "Dursunbey", "Edremit", "Erdek", "Gömeç", "Gönen", "Havran", "İvrindi", "Kepsut", "Manyas", "Marmara", "Savaştepe", "Sındırgı", "Susurluk"],
  "Bartın": ["Merkez", "Amasra", "Kurucaşile", "Ulus"],
  "Batman": ["Merkez", "Beşiri", "Gercüş", "Hasankeyf", "Kozluk", "Sason"],
  "Bayburt": ["Merkez", "Aydıntepe", "Demirözü"],
  "Bilecik": ["Merkez", "Bozüyük", "Gölpazarı", "İnhisar", "Osmaneli", "Pazaryeri", "Söğüt", "Yenipazar"],
  "Bingöl": ["Merkez", "Adaklı", "Genç", "Karlıova", "Kiğı", "Solhan", "Yayladere", "Yedisu"],
  "Bitlis": ["Merkez", "Adilcevaz", "Ahlat", "Güroymak", "Hizan", "Mutki", "Tatvan"],
  "Bolu": ["Merkez", "Dörtdivan", "Gerede", "Göynük", "Kıbrıscık", "Mengen", "Mudurnu", "Seben", "Yeniçağa"],
  "Burdur": ["Merkez", "Ağlasun", "Altınyayla", "Bucak", "Çavdır", "Çeltikçi", "Gölhisar", "Karamanlı", "Kemer", "Tefenni", "Yeşilova"],
  "Bursa": ["Merkez", "Büyükorhan", "Gemlik", "Gürsu", "Harmancık", "İnegöl", "İznik", "Karacabey", "Keles", "Kestel", "Mudanya", "Mustafakemalpaşa", "Nilüfer", "Orhaneli", "Orhangazi", "Osmangazi", "Yenişehir", "Yıldırım"],
  "Çanakkale": ["Merkez", "Ayvacık", "Bayramiç", "Biga", "Bozcaada", "Çan", "Eceabat", "Ezine", "Gelibolu", "Gökçeada", "Lapseki", "Yenice"],
  "Çankırı": ["Merkez", "Atkaracalar", "Bayramören", "Çerkeş", "Eldivan", "Ilgaz", "Kızılırmak", "Korgun", "Kurşunlu", "Orta", "Şabanözü", "Yapraklı"],
  "Çorum": ["Merkez", "Alaca", "Bayat", "Boğazkale", "Dodurga", "İskilip", "Kargı", "Laçin", "Mecitözü", "Oğuzlar", "Ortaköy", "Osmancık", "Sungurlu", "Uğurludağ"],
  "Denizli": ["Merkez", "Acıpayam", "Babadağ", "Baklan", "Bekilli", "Beyağaç", "Bozkurt", "Buldan", "Çal", "Çameli", "Çardak", "Çivril", "Güney", "Honaz", "Kale", "Sarayköy", "Serinhisar", "Tavas"],
  "Diyarbakır": ["Merkez", "Bağlar", "Bismil", "Çermik", "Çınar", "Çüngüş", "Dicle", "Eğil", "Ergani", "Hani", "Hazro", "Kayapınar", "Kocaköy", "Kulp", "Lice", "Silvan", "Sur", "Yenişehir"],
  "Düzce": ["Merkez", "Akçakoca", "Cumayeri", "Çilimli", "Gölyaka", "Gümüşova", "Kaynaşlı", "Yığılca"],
  "Edirne": ["Merkez", "Enez", "Havsa", "İpsala", "Keşan", "Lalapaşa", "Meriç", "Süloğlu", "Uzunköprü"],
  "Elazığ": ["Merkez", "Ağın", "Alacakaya", "Arıcak", "Baskil", "Karakoçan", "Keban", "Kovancılar", "Maden", "Palu", "Sivrice"],
  "Erzincan": ["Merkez", "Çayırlı", "İliç", "Kemah", "Kemaliye", "Otlukbeli", "Refahiye", "Tercan", "Üzümlü"],
  "Erzurum": ["Merkez", "Aşkale", "Çat", "Hınıs", "Horasan", "İspir", "Karaçoban", "Karayazı", "Köprüköy", "Narman", "Oltu", "Olur", "Pasinler", "Pazaryolu", "Şenkaya", "Tekman", "Tortum", "Uzundere"],
  "Eskişehir": ["Merkez", "Alpu", "Beylikova", "Çifteler", "Günyüzü", "Han", "İnönü", "Mahmudiye", "Mihalgazi", "Mihalıççık", "Odunpazarı", "Sarıcakaya", "Seyitgazi", "Sivrihisar", "Tepebaşı"],
  "Gaziantep": ["Merkez", "Araban", "İslahiye", "Karkamış", "Nizip", "Nurdağı", "Oğuzeli", "Şahinbey", "Şehitkamil", "Yavuzeli"],
  "Giresun": ["Merkez", "Alucra", "Bulancak", "Çamoluk", "Çanakçı", "Dereli", "Doğankent", "Espiye", "Eynesil", "Görele", "Güce", "Keşap", "Piraziz", "Şebinkarahisar", "Tirebolu", "Yağlıdere"],
  "Gümüşhane": ["Merkez", "Kelkit", "Köse", "Kürtün", "Şiran", "Torul"],
  "Hakkari": ["Merkez", "Çukurca", "Derecik", "Şemdinli", "Yüksekova"],
  "Hatay": ["Merkez", "Altınözü", "Arsuz", "Belen", "Dörtyol", "Erzin", "Hassa", "İskenderun", "Kırıkhan", "Kumlu", "Payas", "Reyhanlı", "Samandağ", "Yayladağı"],
  "Iğdır": ["Merkez", "Aralık", "Karakoyunlu", "Tuzluca"],
  "Isparta": ["Merkez", "Aksu", "Atabey", "Eğirdir", "Gelendost", "Gönen", "Keçiborlu", "Senirkent", "Sütçüler", "Şarkikaraağaç", "Uluborlu", "Yalvaç", "Yenişarbademli"],
  "İstanbul": ["Merkez", "Adalar", "Arnavutköy", "Ataşehir", "Avcılar", "Bağcılar", "Bahçelievler", "Bakırköy", "Başakşehir", "Bayrampaşa", "Beşiktaş", "Beykoz", "Beylikdüzü", "Beyoğlu", "Büyükçekmece", "Çatalca", "Çekmeköy", "Esenler", "Esenyurt", "Eyüpsultan", "Fatih", "Gaziosmanpaşa", "Güngören", "Kadıköy", "Kağıthane", "Kartal", "Küçükçekmece", "Maltepe", "Pendik", "Sancaktepe", "Sarıyer", "Silivri", "Sultanbeyli", "Sultangazi", "Şile", "Şişli", "Tuzla", "Ümraniye", "Üsküdar", "Zeytinburnu"],
  "İzmir": ["Merkez", "Aliağa", "Balçova", "Bayındır", "Bayraklı", "Bergama", "Beydağ", "Bornova", "Buca", "Çeşme", "Çiğli", "Dikili", "Foça", "Gaziemir", "Güzelbahçe", "Karabağlar", "Karaburun", "Karşıyaka", "Kemalpaşa", "Kınık", "Kiraz", "Konak", "Menderes", "Menemen", "Narlıdere", "Ödemiş", "Seferihisar", "Selçuk", "Tire", "Torbalı", "Urla"],
  "Kahramanmaraş": ["Merkez", "Afşin", "Andırın", "Çağlayancerit", "Ekinözü", "Elbistan", "Göksun", "Nurhak", "Pazarcık", "Türkoğlu"],
  "Karabük": ["Merkez", "Eflani", "Eskipazar", "Ovacık", "Safranbolu", "Yenice"],
  "Karaman": ["Merkez", "Ayrancı", "Başyayla", "Ermenek", "Kazımkarabekir", "Sarıveliler"],
  "Kars": ["Merkez", "Akyaka", "Arpaçay", "Digor", "Kağızman", "Sarıkamış", "Selim", "Susuz"],
  "Kastamonu": ["Merkez", "Abana", "Ağlı", "Araç", "Azdavay", "Bozkurt", "Cide", "Çatalzeytin", "Daday", "Devrekani", "Doğanyurt", "Hanönü", "İhsangazi", "İnebolu", "Küre", "Pınarbaşı", "Seydiler", "Şenpazar", "Taşköprü", "Tosya"],
  "Kayseri": ["Merkez", "Akkışla", "Bünyan", "Develi", "Felahiye", "İncesu", "Kocasinan", "Melikgazi", "Özvatan", "Pınarbaşı", "Sarıoğlan", "Sarız", "Talas", "Tomarza", "Yahyalı", "Yeşilhisar"],
  "Kırıkkale": ["Merkez", "Bahşılı", "Balışeyh", "Çelebi", "Delice", "Karakeçili", "Keskin", "Sulakyurt", "Yahşihan"],
  "Kırklareli": ["Merkez", "Babaeski", "Demirköy", "Kofçaz", "Lüleburgaz", "Pehlivanköy", "Pınarhisar", "Vize"],
  "Kırşehir": ["Merkez", "Akçakent", "Akpınar", "Boztepe", "Çiçekdağı", "Kaman", "Mucur"],
  "Kilis": ["Merkez", "Elbeyli", "Musabeyli", "Polateli"],
  "Kocaeli": ["Merkez", "Başiskele", "Çayırova", "Darıca", "Derince", "Dilovası", "Gebze", "Gölcük", "İzmit", "Kandıra", "Karamürsel", "Kartepe", "Körfez"],
  "Konya": ["Merkez", "Ahırlı", "Akören", "Akşehir", "Altınekin", "Beyşehir", "Bozkır", "Cihanbeyli", "Çeltik", "Çumra", "Derbent", "Derebucak", "Doğanhisar", "Emirgazi", "Ereğli", "Güneysınır", "Hadim", "Halkapınar", "Hüyük", "Ilgın", "Kadınhanı", "Karapınar", "Karatay", "Kulu", "Meram", "Sarayönü", "Selçuklu", "Seydişehir", "Taşkent", "Tuzlukçu", "Yalıhüyük", "Yunak"],
  "Kütahya": ["Merkez", "Altıntaş", "Aslanapa", "Çavdarhisar", "Domaniç", "Dumlupınar", "Emet", "Gediz", "Hisarcık", "Pazarlar", "Simav", "Şaphane", "Tavşanlı"],
  "Malatya": ["Merkez", "Akçadağ", "Arapgir", "Arguvan", "Darende", "Doğanşehir", "Doğanyol", "Hekimhan", "Kale", "Kuluncak", "Pütürge", "Yazıhan"],
  "Manisa": ["Merkez", "Ahmetli", "Akhisar", "Alaşehir", "Demirci", "Gölmarmara", "Gördes", "Kırkağaç", "Köprübaşı", "Kula", "Salihli", "Sarıgöl", "Saruhanlı", "Selendi", "Soma", "Turgutlu"],
  "Mardin": ["Merkez", "Dargeçit", "Derik", "Kızıltepe", "Mazıdağı", "Midyat", "Nusaybin", "Ömerli", "Savur", "Yeşilli"],
  "Mersin": ["Merkez", "Akdeniz", "Anamur", "Aydıncık", "Bozyazı", "Çamlıyayla", "Erdemli", "Gülnar", "Mezitli", "Mut", "Silifke", "Tarsus", "Toroslar", "Yenişehir"],
  "Muğla": ["Merkez", "Bodrum", "Dalaman", "Datça", "Fethiye", "Kavaklıdere", "Köyceğiz", "Marmaris", "Milas", "Ortaca", "Seydikemer", "Ula", "Yatağan"],
  "Muş": ["Merkez", "Bulanık", "Hasköy", "Korkut", "Malazgirt", "Varto"],
  "Nevşehir": ["Merkez", "Acıgöl", "Avanos", "Derinkuyu", "Gülşehir", "Hacıbektaş", "Kozaklı", "Ürgüp"],
  "Niğde": ["Merkez", "Altunhisar", "Bor", "Çamardı", "Çiftlik", "Ulukışla"],
  "Ordu": ["Merkez", "Akkuş", "Aybastı", "Çamaş", "Çatalpınar", "Çaybaşı", "Fatsa", "Gölköy", "Gülyalı", "Gürgentepe", "İkizce", "Kabadüz", "Kabataş", "Korgan", "Kumru", "Mesudiye", "Perşembe", "Ulubey", "Ünye"],
  "Osmaniye": ["Merkez", "Bahçe", "Düziçi", "Hasanbeyli", "Kadirli", "Sumbas", "Toprakkale"],
  "Rize": ["Merkez", "Ardeşen", "Çamlıhemşin", "Çayeli", "Derepazarı", "Fındıklı", "Güneysu", "Hemşin", "İkizdere", "İyidere", "Kalkandere", "Pazar"],
  "Sakarya": ["Merkez", "Akyazı", "Ferizli", "Geyve", "Hendek", "Karapürçek", "Karasu", "Kaynarca", "Kocaali", "Pamukova", "Sapanca", "Söğütlü", "Taraklı"],
  "Samsun": ["Merkez", "19 Mayıs", "Alaçam", "Asarcık", "Atakum", "Ayvacık", "Bafra", "Canik", "Çarşamba", "Havza", "İlkadım", "Kavak", "Ladik", "Salıpazarı", "Tekkeköy", "Terme", "Vezirköprü", "Yakakent"],
  "Siirt": ["Merkez", "Baykan", "Eruh", "Kurtalan", "Pervari", "Şirvan", "Tillo"],
  "Sinop": ["Merkez", "Ayancık", "Boyabat", "Dikmen", "Durağan", "Erfelek", "Gerze", "Saraydüzü", "Türkeli"],
  "Sivas": ["Merkez", "Akıncılar", "Altınyayla", "Divriği", "Doğanşar", "Gemerek", "Gölova", "Gürün", "Hafik", "İmranlı", "Kangal", "Koyulhisar", "Suşehri", "Şarkışla", "Ulaş", "Yıldızeli", "Zara"],
  "Şanlıurfa": ["Merkez", "Akçakale", "Birecik", "Bozova", "Ceylanpınar", "Halfeti", "Harran", "Hilvan", "Siverek", "Suruç", "Viranşehir"],
  "Şırnak": ["Merkez", "Beytüşşebap", "Cizre", "Güçlükonak", "İdil", "Silopi", "Uludere"],
  "Tekirdağ": ["Merkez", "Çerkezköy", "Çorlu", "Ergene", "Hayrabolu", "Kapaklı", "Malkara", "Marmaraereğlisi", "Muratlı", "Saray", "Şarköy"],
  "Tokat": ["Merkez", "Almus", "Artova", "Başçiftlik", "Erbaa", "Niksar", "Pazar", "Reşadiye", "Sulusaray", "Turhal", "Yeşilyurt", "Zile"],
  "Trabzon": ["Merkez", "Akçaabat", "Araklı", "Arsin", "Beşikdüzü", "Çarşıbaşı", "Çaykara", "Dernekpazarı", "Düzköy", "Hayrat", "Köprübaşı", "Maçka", "Of", "Sürmene", "Şalpazarı", "Tonya", "Vakfıkebir", "Yomra"],
  "Tunceli": ["Merkez", "Çemişgezek", "Hozat", "Mazgirt", "Nazımiye", "Ovacık", "Pertek", "Pülümür"],
  "Uşak": ["Merkez", "Banaz", "Eşme", "Karahallı", "Sivaslı", "Ulubey"],
  "Van": ["Merkez", "Bahçesaray", "Başkale", "Çaldıran", "Çatak", "Erciş", "Gevaş", "Gürpınar", "Muradiye", "Özalp", "Saray"],
  "Yalova": ["Merkez", "Altınova", "Armutlu", "Çınarcık", "Çiftlikköy", "Termal"],
  "Yozgat": ["Merkez", "Akdağmadeni", "Aydıncık", "Boğazlıyan", "Çandır", "Çayıralan", "Çekerek", "Kadışehri", "Saraykent", "Sarıkaya", "Sorgun", "Şefaatli", "Yenifakılı", "Yerköy"],
  "Zonguldak": ["Merkez", "Alaplı", "Çaycuma", "Devrek", "Ereğli", "Gökçebey", "Kilimli", "Kozlu"]
};

// Türkçe uyumlu arama ve karşılaştırma normalizasyonu ("İstanbul" -> "istanbul", "Çankaya" -> "cankaya")
export const normalizeTurkishSearch = (text: string): string => {
  return (text || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .trim();
};

// Diyanet API'den gelen BÜYÜK HARFLİ il/ilçe adlarını Türkçe yazıma uygun Title Case yapar
export const formatTurkishTitleCase = (text: string): string => {
  if (!text) return '';
  return text
    .toLocaleLowerCase('tr')
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      return word.charAt(0).toLocaleUpperCase('tr') + word.slice(1);
    })
    .join(' ');
};

export const getDistrictsForCity = (cityName: string): string[] => {
  const districts = [...(TURKEY_DISTRICTS[cityName] || ["Merkez"])];
  return districts.sort((a, b) => {
    if (a === "Merkez") return -1;
    if (b === "Merkez") return 1;
    return a.localeCompare(b, 'tr');
  });
};

// GPS koordinatına en yakın ili bulur (Haversine)
export const findNearestCity = (lat: number, lon: number): City => {
  let nearest = TURKEY_CITIES[33]; // İstanbul varsayılan
  let minDistance = Infinity;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  for (const city of TURKEY_CITIES) {
    const dLat = toRad(city.latitude - lat);
    const dLon = toRad(city.longitude - lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(city.latitude)) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (c < minDistance) {
      minDistance = c;
      nearest = city;
    }
  }
  return nearest;
};

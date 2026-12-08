import React, { useState, useEffect, useMemo } from 'react';
import { Search, Baby, ChevronLeft, Copy, Share2, Check, X, Heart, Layers, BookOpen } from './Icons';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { useApp } from '../contexts/AppContext';
import { PortalSheet } from './PortalOverlay';
import { copyTextToClipboard } from '../utils/appHelpers';
import { openShareSheet } from '../services/shareService';

interface NameItem {
  id: number;
  name: string;
  gender: 'boy' | 'girl' | 'unisex';
  meaning: string;
  isQuranic?: boolean;
}

const NAMES_FAV_KEY = 'name_favorites_v1';

const NAMES_DATA: NameItem[] = [
  // --- ERKEK İSİMLERİ ---
  { id: 1, name: 'Adem', gender: 'boy', isQuranic: true, meaning: 'İlk insan ve ilk peygamber, toprak.' },
  { id: 2, name: 'Adil', gender: 'boy', meaning: 'Adaletli, doğruluktan ayrılmayan.' },
  { id: 3, name: 'Ahmet', gender: 'boy', isQuranic: true, meaning: 'Çok övülmüş, methedilmiş (Kur’an’da geçer).' },
  { id: 4, name: 'Akif', gender: 'boy', isQuranic: true, meaning: 'İbadet eden, direnen, bir şeyde sebat eden.' },
  { id: 5, name: 'Ali', gender: 'boy', isQuranic: true, meaning: 'Yüce, ulu, yüksek mertebeli.' },
  { id: 6, name: 'Alparslan', gender: 'boy', meaning: 'Yiğit, cesur, arslan gibi.' },
  { id: 7, name: 'Alperen', gender: 'boy', meaning: 'Derviş, mücahit, yiğit kişi.' },
  { id: 8, name: 'Asım', gender: 'boy', isQuranic: true, meaning: 'Günahtan kaçınan, iffetli, koruyan.' },
  { id: 9, name: 'Baha', gender: 'boy', meaning: 'Güzellik, zariflik, parıltı, kıymet.' },
  { id: 10, name: 'Bahadır', gender: 'boy', meaning: 'Yiğit, kahraman, cesur.' },
  { id: 11, name: 'Bedirhan', gender: 'boy', meaning: 'Dolunay gibi parlak hükümdar.' },
  { id: 12, name: 'Bekir', gender: 'boy', meaning: 'İlk çocuk, sabah erken kalkan.' },
  { id: 13, name: 'Berat', gender: 'boy', isQuranic: true, meaning: 'Kurtuluş, bağışlanma belgesi, nişan.' },
  { id: 14, name: 'Bilal', gender: 'boy', meaning: 'Su gibi ıslatan. İlk müezzin.' },
  { id: 15, name: 'Burak', gender: 'boy', meaning: "Hz. Muhammed'in Miraç bineği, parıldayan." },
  { id: 16, name: 'Cihad', gender: 'boy', isQuranic: true, meaning: 'Din uğruna gayret etme, çaba gösterme.' },
  { id: 17, name: 'Cüneyt', gender: 'boy', meaning: 'Küçük asker.' },
  { id: 18, name: 'Davut', gender: 'boy', isQuranic: true, meaning: 'Sevgili, aziz. Sesi güzel bir peygamber.' },
  { id: 19, name: 'Ebubekir', gender: 'boy', meaning: "Bekir'in babası. İlk halife, sadık dost." },
  { id: 20, name: 'Emin', gender: 'boy', isQuranic: true, meaning: 'Güvenilir, inanan, korkusuz.' },
  { id: 21, name: 'Emir', gender: 'boy', meaning: 'Buyruk, komutan, lider.' },
  { id: 22, name: 'Emre', gender: 'boy', meaning: 'Aşık, dost, arkadaş, ağabey.' },
  { id: 23, name: 'Enes', gender: 'boy', meaning: 'İnsan, dost, arkadaş.' },
  { id: 24, name: 'Ensar', gender: 'boy', isQuranic: true, meaning: 'Yardımcılar, koruyucular (Medine halkı).' },
  { id: 25, name: 'Eren', gender: 'boy', meaning: 'Ermiş, veli, yiğit.' },
  { id: 26, name: 'Ertuğrul', gender: 'boy', meaning: 'Dürüst, doğru, yiğit insan.' },
  { id: 27, name: 'Eymen', gender: 'boy', isQuranic: true, meaning: 'Daha uğurlu, çok talihli, sağ taraf.' },
  { id: 28, name: 'Faruk', gender: 'boy', meaning: 'Hak ile batılı ayıran.' },
  { id: 29, name: 'Fatih', gender: 'boy', meaning: 'Fetheden, açan, hüküm veren.' },
  { id: 30, name: 'Feyyaz', gender: 'boy', meaning: 'Çok bereketli, feyz veren.' },
  { id: 31, name: 'Furkan', gender: 'boy', isQuranic: true, meaning: 'Hakkı batıldan ayıran, doğru yolu gösteren.' },
  { id: 32, name: 'Halil', gender: 'boy', isQuranic: true, meaning: 'Sadık dost, samimi arkadaş.' },
  { id: 33, name: 'Halis', gender: 'boy', isQuranic: true, meaning: 'Saf, temiz, karışık olmayan.' },
  { id: 34, name: 'Hamza', gender: 'boy', meaning: 'Aslan, güçlü, heybetli.' },
  { id: 35, name: 'Harun', gender: 'boy', isQuranic: true, meaning: "Parlayan. Hz. Musa'nın kardeşi." },
  { id: 36, name: 'Hasan', gender: 'boy', isQuranic: true, meaning: 'Güzel, iyi, hoş, hayırlı iş.' },
  { id: 37, name: 'Haydar', gender: 'boy', meaning: 'Aslan, cesur, yiğit.' },
  { id: 38, name: 'Hüsrev', gender: 'boy', meaning: 'Hükümdar, padişah.' },
  { id: 39, name: 'Hüseyin', gender: 'boy', meaning: 'Küçük güzel, sevilen.' },
  { id: 40, name: 'İbrahim', gender: 'boy', isQuranic: true, meaning: 'İnananların babası, hakların babası.' },
  { id: 41, name: 'İhsan', gender: 'boy', isQuranic: true, meaning: 'İyilik etme, bağışlama, lütuf.' },
  { id: 42, name: 'İlker', gender: 'boy', meaning: 'İlk doğan erkek çocuk.' },
  { id: 43, name: 'İlyas', gender: 'boy', isQuranic: true, meaning: "Kur'an'da adı geçen peygamber ismi." },
  { id: 44, name: 'İsa', gender: 'boy', isQuranic: true, meaning: "Allah'ın kurtuluşu ve yardımı. Bir peygamber ismi." },
  { id: 45, name: 'İsmail', gender: 'boy', isQuranic: true, meaning: "Allah işitir. Hz. İbrahim'in oğlu." },
  { id: 46, name: 'Kadir', gender: 'boy', isQuranic: true, meaning: 'Kudret sahibi, güçlü, değerli.' },
  { id: 47, name: 'Kazım', gender: 'boy', isQuranic: true, meaning: 'Öfkesini yenen, hırsını tutan.' },
  { id: 48, name: 'Kemal', gender: 'boy', meaning: 'Olgunluk, mükemmellik, tamlık.' },
  { id: 49, name: 'Kerem', gender: 'boy', isQuranic: true, meaning: 'Cömertlik, asalet, büyüklük.' },
  { id: 50, name: 'Lokman', gender: 'boy', isQuranic: true, meaning: 'Bilge kişi, Lokman Suresi’ne adını veren hekim.' },
  { id: 51, name: 'Mahmut', gender: 'boy', isQuranic: true, meaning: 'Övülmüş, methedilmiş.' },
  { id: 52, name: 'Malik', gender: 'boy', isQuranic: true, meaning: 'Sahip, efendi, yöneten.' },
  { id: 53, name: 'Mehmet', gender: 'boy', meaning: 'Övülen (Muhammed isminin Türkçesi).' },
  { id: 54, name: 'Melih', gender: 'boy', meaning: 'Güzel, şirin, sevimli.' },
  { id: 55, name: 'Mert', gender: 'boy', meaning: 'Sözünün eri, yiğit, güvenilir.' },
  { id: 56, name: 'Metin', gender: 'boy', isQuranic: true, meaning: 'Sağlam, dayanıklı, metanetli.' },
  { id: 57, name: 'Miraç', gender: 'boy', meaning: 'Yükselme, göğe çıkma.' },
  { id: 58, name: 'Muhammed', gender: 'boy', isQuranic: true, meaning: 'Yerde ve gökte çok övülen.' },
  { id: 59, name: 'Murat', gender: 'boy', meaning: 'Arzu, istek, dilek.' },
  { id: 60, name: 'Musab', gender: 'boy', meaning: 'Zor, çetin, dayanıklı (Musab bin Umeyr).' },
  { id: 61, name: 'Mustafa', gender: 'boy', isQuranic: true, meaning: 'Seçilmiş, güzide, temizlenmiş.' },
  { id: 62, name: 'Mücahit', gender: 'boy', isQuranic: true, meaning: 'Din uğruna gayret eden, çaba gösteren.' },
  { id: 63, name: 'Numan', gender: 'boy', meaning: 'Gelincik çiçeği, nimet.' },
  { id: 64, name: 'Orhan', gender: 'boy', meaning: 'Şehrin hakimi.' },
  { id: 65, name: 'Osman', gender: 'boy', meaning: 'Genç kuş, üçüncü halife Hz. Osman.' },
  { id: 66, name: 'Ömer', gender: 'boy', meaning: 'Hayat, ömür, canlılık, mamur etme.' },
  { id: 67, name: 'Ramazan', gender: 'boy', isQuranic: true, meaning: 'Oruç ve rahmet ayı.' },
  { id: 68, name: 'Resul', gender: 'boy', isQuranic: true, meaning: 'Elçi, peygamber.' },
  { id: 69, name: 'Rıdvan', gender: 'boy', isQuranic: true, meaning: 'Razı olma, cennet kapıcısı melek.' },
  { id: 70, name: 'Sadık', gender: 'boy', isQuranic: true, meaning: 'Doğru, gerçek dost, sadakatli.' },
  { id: 71, name: 'Salih', gender: 'boy', isQuranic: true, meaning: 'Yararlı, dindar, Kur’an’da geçen peygamber.' },
  { id: 72, name: 'Selim', gender: 'boy', isQuranic: true, meaning: 'Sağlam, kusursuz, doğru, selametli.' },
  { id: 73, name: 'Serdar', gender: 'boy', meaning: 'Asker başı, komutan, önder.' },
  { id: 74, name: 'Sinan', gender: 'boy', meaning: 'Mızrak ucu.' },
  { id: 75, name: 'Süleyman', gender: 'boy', isQuranic: true, meaning: 'Huzur, barış, selam. Bir peygamber.' },
  { id: 76, name: 'Taha', gender: 'boy', isQuranic: true, meaning: "Kur'an-ı Kerim'de bir sure adı (Tâ-Hâ)." },
  { id: 77, name: 'Talha', gender: 'boy', meaning: 'Güzellik, bir ağaç türü, sahabe ismi.' },
  { id: 78, name: 'Tarık', gender: 'boy', isQuranic: true, meaning: 'Sabah yıldızı, Târık Suresi.' },
  { id: 79, name: 'Uğur', gender: 'boy', meaning: 'İyilik, şans, talih, bereket.' },
  { id: 80, name: 'Ümit', gender: 'boy', meaning: 'Umut, beklenilen.' },
  { id: 81, name: 'Veysel', gender: 'boy', meaning: 'Yoksulluk, muhtaçlık (Veysel Karani).' },
  { id: 82, name: 'Yakup', gender: 'boy', isQuranic: true, meaning: 'Takip eden, izleyen; peygamber ismi.' },
  { id: 83, name: 'Yasin', gender: 'boy', isQuranic: true, meaning: "Kur'an-ı Kerim'de bir sure adı (Yâ-Sîn)." },
  { id: 84, name: 'Yavuz', gender: 'boy', meaning: 'Yaman, güçlü, çetin, iyi.' },
  { id: 85, name: 'Yunus', gender: 'boy', isQuranic: true, meaning: 'Bir peygamber ismi.' },
  { id: 86, name: 'Yusuf', gender: 'boy', isQuranic: true, meaning: 'Ah eden, inleyen. Güzelliğiyle bilinen peygamber.' },
  { id: 87, name: 'Zafer', gender: 'boy', meaning: 'Amaca ulaşma, başarı.' },
  { id: 88, name: 'Zahit', gender: 'boy', isQuranic: true, meaning: 'Dünyaya rağbet etmeyen, dindar.' },
  { id: 89, name: 'Ziya', gender: 'boy', isQuranic: true, meaning: 'Işık, aydınlık.' },
  { id: 90, name: 'Zübeyr', gender: 'boy', meaning: 'Akıl, güçlü sahabe ismi.' },

  // --- KIZ İSİMLERİ ---
  { id: 101, name: 'Adile', gender: 'girl', meaning: 'Adaletli, doğruluktan ayrılmayan.' },
  { id: 102, name: 'Afra', gender: 'girl', meaning: 'Ayın 13. gecesi, beyaz toprak.' },
  { id: 103, name: 'Ahsen', gender: 'girl', isQuranic: true, meaning: 'En güzel, çok güzel.' },
  { id: 104, name: 'Aliye', gender: 'girl', isQuranic: true, meaning: 'Yüce, yüksek, onurlu.' },
  { id: 105, name: 'Amine', gender: 'girl', meaning: 'Korkusuz, emin (Peygamberimizin annesi).' },
  { id: 106, name: 'Arzu', gender: 'girl', meaning: 'İstek, dilek, heves.' },
  { id: 107, name: 'Asiye', gender: 'girl', meaning: "Teselli eden, şefkatli; Firavun'un iman eden eşi." },
  { id: 108, name: 'Aslı', gender: 'girl', meaning: 'Öz, kök, temel, hakikat.' },
  { id: 109, name: 'Asuman', gender: 'girl', meaning: 'Gök, gökyüzü.' },
  { id: 110, name: 'Aybüke', gender: 'girl', meaning: 'Ay gibi aydınlık, akıllı kız.' },
  { id: 111, name: 'Ayla', gender: 'girl', meaning: 'Ayın etrafındaki ışık halkası.' },
  { id: 112, name: 'Aylin', gender: 'girl', meaning: 'Aydan gelen ışık, parıltı.' },
  { id: 113, name: 'Aynur', gender: 'girl', meaning: 'Ay ışığı, ay gibi parlak.' },
  { id: 114, name: 'Aysu', gender: 'girl', meaning: 'Ay gibi parlak ve temiz su.' },
  { id: 115, name: 'Ayşe', gender: 'girl', meaning: 'Rahat ve huzur içinde yaşayan.' },
  { id: 116, name: 'Azra', gender: 'girl', meaning: "Medine'nin adı, el değmemiş." },
  { id: 117, name: 'Bahar', gender: 'girl', meaning: 'Yazla kış arasındaki mevsim, tazelik.' },
  { id: 118, name: 'Belinay', gender: 'girl', meaning: 'Ayın göle yansıması, Peygamber çiçeği.' },
  { id: 119, name: 'Belkıs', gender: 'girl', meaning: 'Saba melikesi, tarihte meşhur bir kraliçe.' },
  { id: 120, name: 'Beren', gender: 'girl', meaning: 'Güçlü, kuvvetli, akıllı.' },
  { id: 121, name: 'Berra', gender: 'girl', isQuranic: true, meaning: 'Doğru sözlü, hayır işleyen, temiz.' },
  { id: 122, name: 'Betül', gender: 'girl', meaning: "Namuslu, temiz, Allah'a yönelen, Hz. Meryem'in lakabı." },
  { id: 123, name: 'Beyza', gender: 'girl', isQuranic: true, meaning: 'Çok beyaz, lekesiz, günahsız.' },
  { id: 124, name: 'Büşra', gender: 'girl', isQuranic: true, meaning: 'Müjde, sevinçli haber.' },
  { id: 125, name: 'Canan', gender: 'girl', meaning: 'Sevgili, gönül verilen, sevilen.' },
  { id: 126, name: 'Cemile', gender: 'girl', meaning: 'Güzel kadın, hoşa giden davranış.' },
  { id: 127, name: 'Ceyda', gender: 'girl', meaning: 'Uzun boylu ve güzel, herkese iyilik yapan.' },
  { id: 128, name: 'Ceylin', gender: 'girl', meaning: 'Cennet kapısı.' },
  { id: 129, name: 'Defne', gender: 'girl', meaning: 'Güzel kokulu, yaprakları dökülmeyen bir ağaç.' },
  { id: 130, name: 'Derya', gender: 'girl', meaning: 'Deniz, çok bilgili, engin.' },
  { id: 131, name: 'Dilara', gender: 'girl', meaning: 'Gönül alan, sevgili.' },
  { id: 132, name: 'Ebrar', gender: 'girl', isQuranic: true, meaning: 'Hayır sahipleri, iyiler, dindarlar.' },
  { id: 133, name: 'Ece', gender: 'girl', meaning: 'Kraliçe, güzel kadın, ulu.' },
  { id: 134, name: 'Ecrin', gender: 'girl', isQuranic: true, meaning: "Allah'ın hediyesi, ücret, sevap." },
  { id: 135, name: 'Eda', gender: 'girl', meaning: 'Naz, cilve, yerine getirme.' },
  { id: 136, name: 'Elif', gender: 'girl', isQuranic: true, meaning: 'Dost, tanıdık, Arap alfabesinin ilk harfi.' },
  { id: 137, name: 'Emine', gender: 'girl', meaning: 'Güvenilir, inanılır, korkusuz.' },
  { id: 138, name: 'Eslem', gender: 'girl', isQuranic: true, meaning: "Allah'a teslim olan, selamette, en güvenilir." },
  { id: 139, name: 'Esma', gender: 'girl', isQuranic: true, meaning: "İsimler, adlar; yüce, yüksek (Esmâü'l-Hüsnâ)." },
  { id: 140, name: 'Esra', gender: 'girl', isQuranic: true, meaning: 'Gece yolculuğu yapan, en çabuk.' },
  { id: 141, name: 'Fatma', gender: 'girl', meaning: 'Sütten kesilmiş, Peygamberimizin kızı.' },
  { id: 142, name: 'Feride', gender: 'girl', meaning: 'Eşi benzeri olmayan, tek, eşsiz.' },
  { id: 143, name: 'Feyza', gender: 'girl', meaning: 'Bolluk, çokluk, verimlilik, feyiz.' },
  { id: 144, name: 'Firdevs', gender: 'girl', isQuranic: true, meaning: 'Cennetin en yüksek derecesi, bahçe.' },
  { id: 145, name: 'Gamze', gender: 'girl', meaning: 'Gülerken yanakta oluşan çukur, nazlı bakış.' },
  { id: 146, name: 'Gonca', gender: 'girl', meaning: 'Açılmamış gül, tomurcuk.' },
  { id: 147, name: 'Gül', gender: 'girl', meaning: 'Çiçek, peygamberimizin sembolü.' },
  { id: 148, name: 'Hacer', gender: 'girl', meaning: "Taş, kaya parçası. Hz. İsmail'in annesi." },
  { id: 149, name: 'Hafsa', gender: 'girl', meaning: "Koruyan, biriktiren; Hz. Ömer'in kızı." },
  { id: 150, name: 'Halime', gender: 'girl', meaning: 'Yumuşak huylu, sert olmayan.' },
  { id: 151, name: 'Hatice', gender: 'girl', meaning: 'Erken doğan kız çocuğu. Peygamberimizin ilk eşi.' },
  { id: 152, name: 'Hilal', gender: 'girl', isQuranic: true, meaning: 'Yeni ay.' },
  { id: 153, name: 'Hümeyra', gender: 'girl', meaning: "Ak ve pembe tenli (Hz. Aişe'nin lakabı)." },
  { id: 154, name: 'İclal', gender: 'girl', meaning: 'Büyüklük, ululuk, ikram.' },
  { id: 155, name: 'İrem', gender: 'girl', isQuranic: true, meaning: 'Cennet bahçesi.' },
  { id: 156, name: 'Kader', gender: 'girl', isQuranic: true, meaning: 'Alın yazısı, takdir.' },
  { id: 157, name: 'Kadriye', gender: 'girl', meaning: 'Değer, kıymet, itibar.' },
  { id: 158, name: 'Kevser', gender: 'girl', isQuranic: true, meaning: 'Cennet nehri, bolluk, nesil.' },
  { id: 159, name: 'Kübra', gender: 'girl', isQuranic: true, meaning: 'En büyük, çok büyük.' },
  { id: 160, name: 'Lamia', gender: 'girl', meaning: 'Parlayan, parıltılı.' },
  { id: 161, name: 'Leyla', gender: 'girl', meaning: 'Gece.' },
  { id: 162, name: 'Merve', gender: 'girl', isQuranic: true, meaning: "Mekke'de bir tepe ismi, saf ve temiz." },
  { id: 163, name: 'Meryem', gender: 'girl', isQuranic: true, meaning: "İbadet eden, dindar kadın. Hz. İsa'nın annesi." },
  { id: 164, name: 'Münevver', gender: 'girl', meaning: 'Aydınlatılmış, parlak, ışıklı.' },
  { id: 165, name: 'Necla', gender: 'girl', meaning: 'Evlat, çocuk, soy.' },
  { id: 166, name: 'Neslihan', gender: 'girl', meaning: 'Han soyundan gelen.' },
  { id: 167, name: 'Nisa', gender: 'girl', isQuranic: true, meaning: "Kadınlar; Kur'an-ı Kerim'de bir sure adı." },
  { id: 168, name: 'Nur', gender: 'girl', isQuranic: true, meaning: 'Işık, aydınlık, parıltı.' },
  { id: 169, name: 'Rabia', gender: 'girl', meaning: 'Dördüncü.' },
  { id: 170, name: 'Ravza', gender: 'girl', isQuranic: true, meaning: 'Bahçe, yeşilliği bol yer.' },
  { id: 171, name: 'Rukiye', gender: 'girl', meaning: 'Büyüleyici, zarif. Peygamberimizin kızı.' },
  { id: 172, name: 'Rümeysa', gender: 'girl', meaning: 'Büyük yıldız, sahabi hanım ismi.' },
  { id: 173, name: 'Saadet', gender: 'girl', meaning: 'Mutluluk, kutluluk.' },
  { id: 174, name: 'Saliha', gender: 'girl', isQuranic: true, meaning: 'Dindar, yararlı, iyi.' },
  { id: 175, name: 'Seda', gender: 'girl', meaning: 'Ses, yankı.' },
  { id: 176, name: 'Seher', gender: 'girl', isQuranic: true, meaning: 'Tan ağartısı, sabahın erken vakti.' },
  { id: 177, name: 'Selma', gender: 'girl', meaning: 'Barış, huzur, selamet.' },
  { id: 178, name: 'Sena', gender: 'girl', meaning: 'Övgü, ışık, parıltı.' },
  { id: 179, name: 'Serap', gender: 'girl', isQuranic: true, meaning: 'Işıltı.' },
  { id: 180, name: 'Sevde', gender: 'girl', meaning: 'Esmer, müminlerin annesi Hz. Sevde.' },
  { id: 181, name: 'Sıdıka', gender: 'girl', isQuranic: true, meaning: 'Çok doğru, sadık kadın.' },
  { id: 182, name: 'Sümeyye', gender: 'girl', meaning: 'İlk şehit kadın.' },
  { id: 183, name: 'Şevval', gender: 'girl', meaning: 'Hicri takvimin 10. ayı.' },
  { id: 184, name: 'Şeyma', gender: 'girl', meaning: 'Peygamberimizin süt kardeşi.' },
  { id: 185, name: 'Şule', gender: 'girl', meaning: 'Alev, ateş alevi.' },
  { id: 186, name: 'Tuğba', gender: 'girl', isQuranic: true, meaning: 'Cennet ağacı, güzellik, iyilik.' },
  { id: 187, name: 'Vildan', gender: 'girl', isQuranic: true, meaning: 'Cennet çocukları.' },
  { id: 188, name: 'Yasemin', gender: 'girl', meaning: 'Güzel kokulu bir çiçek.' },
  { id: 189, name: 'Yüsra', gender: 'girl', isQuranic: true, meaning: 'Kolaylık, ferahlık, hayır ve bereket.' },
  { id: 190, name: 'Zehra', gender: 'girl', meaning: 'Çok beyaz, parlak yüzlü.' },
  { id: 191, name: 'Zeynep', gender: 'girl', meaning: 'Babasının süsü, değerli taşlar.' },
  { id: 192, name: 'Zülal', gender: 'girl', meaning: 'Saf, berrak, hafif, tatlı su.' },
  { id: 193, name: 'Züleyha', gender: 'girl', meaning: 'Su perisi, hızlı yürüyen.' },
];

type NameFilterMode = 'all' | 'boy' | 'girl' | 'quranic' | 'favorites';

const loadNameFavorites = (): number[] => {
  try {
    const raw = localStorage.getItem(NAMES_FAV_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
};

export const ReligiousNames: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { vibrationEnabled, registerBackHandler } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<NameFilterMode>('all');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => loadNameFavorites());

  // Up to 2 names selected for comparison
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompareSheet, setShowCompareSheet] = useState(false);

  const [featuredNames, setFeaturedNames] = useState<{ boy: NameItem; girl: NameItem } | null>(null);

  useEffect(() => {
    const today = new Date().getDate();
    const boyNames = NAMES_DATA.filter((n) => n.gender === 'boy');
    const girlNames = NAMES_DATA.filter((n) => n.gender === 'girl');

    const randomBoy = boyNames[today % boyNames.length];
    const randomGirl = girlNames[(today * 2) % girlNames.length];
    setFeaturedNames({ boy: randomBoy, girl: randomGirl });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(NAMES_FAV_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    return registerBackHandler('names-compare-sheet', () => {
      if (showCompareSheet) {
        setShowCompareSheet(false);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, showCompareSheet]);

  const toggleFavorite = (id: number) => {
    setFavoriteIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(15);
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCopy = async (id: number, name: string, meaning: string) => {
    const ok = await copyTextToClipboard(`${name}: ${meaning}`);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    }
  };

  const handleShare = async (id: number, name: string, meaning: string) => {
    const text = `${name}: ${meaning}\n\nMümin Rehberi`;
    const status = await openShareSheet({
      title: name,
      text,
      subtitle: 'Dini İsimler Rehberi',
    });
    if (status === 'copied') {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    }
  };

  const normalizedQuery = normalizeTurkishSearch(searchTerm);
  const filteredNames = useMemo(
    () =>
      NAMES_DATA.filter((n) => {
        const matchesSearch =
          normalizeTurkishSearch(n.name).includes(normalizedQuery) ||
          normalizeTurkishSearch(n.meaning).includes(normalizedQuery);
        if (!matchesSearch) return false;
        if (filterMode === 'boy') return n.gender === 'boy';
        if (filterMode === 'girl') return n.gender === 'girl';
        if (filterMode === 'quranic') return Boolean(n.isQuranic);
        if (filterMode === 'favorites') return favoriteIds.includes(n.id);
        return true;
      }),
    [normalizedQuery, filterMode, favoriteIds]
  );

  const compareItems = useMemo(
    () => compareIds.map((id) => NAMES_DATA.find((n) => n.id === id)).filter(Boolean) as NameItem[],
    [compareIds]
  );

  return (
    <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950 relative">
      {/* Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <button
          onClick={onBack}
          aria-label="Geri"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-center truncate flex-1 px-2">
          <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
            Dini İsimler
          </h2>
        </div>
        <div className="w-11 shrink-0" />
      </header>

      {/* Content Container */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 space-y-4 pb-24">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={18} />
          <input
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            placeholder="İsim veya anlam ara..."
            value={searchTerm}
            onFocus={(e) => {
              const t = e.currentTarget;
              setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
            }}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          {searchTerm && (
            <button
              type="button"
              data-keep-keyboard="true"
              onClick={() => setSearchTerm('')}
              aria-label="Aramayı temizle"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Günün Önerileri */}
        {featuredNames && !searchTerm && filterMode === 'all' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
              Günün Önerileri
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow p-4 rounded-[10px] flex flex-col justify-between min-h-[150px]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Erkek İsmi
                    </span>
                    <div className="flex items-center -mr-2 -mt-2">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(featuredNames.boy.id)}
                        aria-label="Favori"
                        className={`min-w-[36px] min-h-[36px] rounded-[8px] flex items-center justify-center ${
                          favoriteIds.includes(featuredNames.boy.id)
                            ? 'text-rose-600'
                            : 'text-slate-400 hover:text-rose-600'
                        }`}
                      >
                        <Heart
                          size={15}
                          fill={favoriteIds.includes(featuredNames.boy.id) ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleShare(featuredNames.boy.id, featuredNames.boy.name, featuredNames.boy.meaning)
                        }
                        aria-label={`${featuredNames.boy.name} paylaş`}
                        className="min-w-[36px] min-h-[36px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                      >
                        <Share2 size={15} />
                      </button>
                    </div>
                  </div>
                  <h4 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 mt-1">
                    {featuredNames.boy.name}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-3 leading-relaxed">
                    {featuredNames.boy.meaning}
                  </p>
                </div>
              </div>

              <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow p-4 rounded-[10px] flex flex-col justify-between min-h-[150px]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-gold-500 dark:text-gold-400">
                      Kız İsmi
                    </span>
                    <div className="flex items-center -mr-2 -mt-2">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(featuredNames.girl.id)}
                        aria-label="Favori"
                        className={`min-w-[36px] min-h-[36px] rounded-[8px] flex items-center justify-center ${
                          favoriteIds.includes(featuredNames.girl.id)
                            ? 'text-rose-600'
                            : 'text-slate-400 hover:text-rose-600'
                        }`}
                      >
                        <Heart
                          size={15}
                          fill={favoriteIds.includes(featuredNames.girl.id) ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleShare(featuredNames.girl.id, featuredNames.girl.name, featuredNames.girl.meaning)
                        }
                        aria-label={`${featuredNames.girl.name} paylaş`}
                        className="min-w-[36px] min-h-[36px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                      >
                        <Share2 size={15} />
                      </button>
                    </div>
                  </div>
                  <h4 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 mt-1">
                    {featuredNames.girl.name}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-3 leading-relaxed">
                    {featuredNames.girl.meaning}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Tümü' },
            { id: 'boy', label: 'Erkek' },
            { id: 'girl', label: 'Kız' },
            { id: 'quranic', label: "Kur'an'da Geçen" },
            { id: 'favorites', label: `Favoriler (${favoriteIds.length})` },
          ].map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id as NameFilterMode)}
                className={`min-h-[38px] px-3.5 rounded-[8px] text-xs font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-warm-50/90 dark:bg-slate-900/90 limestone-surface text-slate-700 dark:text-slate-300 border-limestone-200/10 dark:border-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Name List */}
        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
          {filteredNames.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            const isComparing = compareIds.includes(item.id);

            return (
              <div key={item.id} className="p-4 flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-[7px] flex items-center justify-center shrink-0 ${
                    item.gender === 'boy'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/25 dark:text-emerald-400'
                      : 'bg-gold-500/10 text-gold-500 dark:bg-gold-400/15 dark:text-gold-400'
                  }`}
                >
                  <Baby size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-100">
                      {item.name}
                    </h3>
                    {item.isQuranic && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                        <BookOpen size={10} /> Kur&apos;an&apos;î
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                    {item.meaning}
                  </p>
                </div>

                <div className="flex items-center gap-0.5 shrink-0 -mr-2">
                  <button
                    type="button"
                    onClick={() => toggleCompare(item.id)}
                    aria-label={`${item.name} karşılaştır`}
                    className={`min-w-[38px] min-h-[40px] rounded-[8px] flex items-center justify-center transition-colors ${
                      isComparing
                        ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-400 hover:text-emerald-600'
                    }`}
                  >
                    <Layers size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(item.id)}
                    aria-label={`${item.name} favori`}
                    className={`min-w-[38px] min-h-[40px] rounded-[8px] flex items-center justify-center transition-colors ${
                      isFav ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400 hover:text-rose-600'
                    }`}
                  >
                    <Heart size={15} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.name, item.meaning)}
                    aria-label={`${item.name} kopyala`}
                    className="min-w-[38px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                  >
                    {copiedId === item.id ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(item.id, item.name, item.meaning)}
                    aria-label={`${item.name} paylaş`}
                    className="min-w-[38px] min-h-[40px] rounded-[8px] flex items-center justify-center text-slate-400 hover:text-emerald-600"
                  >
                    <Share2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredNames.length === 0 && (
            <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
              {filterMode === 'favorites'
                ? 'Henüz favori isim eklenmedi.'
                : 'Aradığınız kriterlere uygun isim bulunamadı.'}
            </div>
          )}
        </div>
      </div>

      {/* Floating Compare Bar */}
      {compareItems.length > 0 && (
        <div className="fixed bottom-4 left-4 right-4 max-w-[440px] mx-auto z-40">
          <div className="limestone-surface bg-slate-900 text-white rounded-[12px] px-4 py-2.5 shadow-lg border border-slate-700 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold block">
                İsim Karşılaştırma ({compareItems.length}/2)
              </span>
              <span className="text-xs font-medium truncate block">
                {compareItems.map((i) => i.name).join('  vs  ')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="min-h-[36px] px-2.5 rounded-[7px] bg-slate-800 text-slate-300 text-xs font-medium"
              >
                Temizle
              </button>
              <button
                type="button"
                disabled={compareItems.length < 2}
                onClick={() => setShowCompareSheet(true)}
                className="min-h-[36px] px-3 rounded-[7px] bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold"
              >
                Karşılaştır
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2 Name Side-by-Side Comparison Sheet */}
      <PortalSheet
        isOpen={showCompareSheet && compareItems.length === 2}
        onClose={() => setShowCompareSheet(false)}
        maxWidthClass="max-w-[480px]"
        heightClass="max-h-[min(82dvh,calc(var(--vvh,100dvh)-16px))]"
        ariaLabel="İsim Karşılaştırma"
      >
        <div className="px-5 pt-3 pb-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
          <div className="flex justify-between items-center">
            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
              İki İsmi Karşılaştır
            </h3>
            <button
              type="button"
              onClick={() => setShowCompareSheet(false)}
              className="min-w-[44px] min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {compareItems.length === 2 && (
            <div className="grid grid-cols-2 gap-3">
              {compareItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-[12px] bg-warm-100/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <span
                      className={`text-[11px] font-semibold block ${
                        item.gender === 'boy'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-gold-600 dark:text-gold-400'
                      }`}
                    >
                      {item.gender === 'boy' ? 'Erkek İsmi' : 'Kız İsmi'}
                    </span>
                    <h4 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50">
                      {item.name}
                    </h4>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                      <div>Harf Sayısı: {item.name.length}</div>
                      <div>Köken: {item.isQuranic ? "Kur'an'da Geçer" : 'Geleneksel / İslami'}</div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200/70 dark:border-slate-700">
                      {item.meaning}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleShare(item.id, item.name, item.meaning)}
                    className="w-full min-h-[38px] rounded-[8px] bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    <Share2 size={14} /> Paylaş
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </PortalSheet>
    </div>
  );
};

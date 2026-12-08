import React, { useState, useEffect } from 'react';
import {
  Search,
  Share2,
  Copy,
  Check,
  X,
  ChevronLeft,
  Volume2,
  VolumeX,
  Tasbih,
  AppIcon,
} from './Icons';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { useApp } from '../contexts/AppContext';
import { PortalDialog } from './PortalOverlay';
import { AppTab } from '../types';
import { copyTextToClipboard } from '../utils/appHelpers';
import { openShareSheet } from '../services/shareService';

interface Esma {
  id: number;
  name: string;
  arabic: string;
  meaning: string;
  dhikr_count: number;
}

const ESMA_DATA: Esma[] = [
  { id: 1, name: 'Allah', arabic: 'الله', meaning: 'Eşi benzeri olmayan, bütün noksan sıfatlardan münezzeh tek ilah, her şeyin yaratıcısı.', dhikr_count: 66 },
  { id: 2, name: 'Er-Rahman', arabic: 'الرحمن', meaning: 'Dünyada bütün mahlukata merhamet eden, şefkat gösteren, ihsan eden.', dhikr_count: 298 },
  { id: 3, name: 'Er-Rahim', arabic: 'الرحيم', meaning: 'Ahirette sadece müminlere merhamet eden, onlara acıyan.', dhikr_count: 258 },
  { id: 4, name: 'El-Melik', arabic: 'الملك', meaning: 'Mülkün, kainatın sahibi, mülk ve saltanatı devamlı olan.', dhikr_count: 90 },
  { id: 5, name: 'El-Kuddüs', arabic: 'القدوس', meaning: 'Her noksanlıktan uzak ve her türlü takdise layık olan, tertemiz.', dhikr_count: 170 },
  { id: 6, name: 'Es-Selam', arabic: 'السلام', meaning: 'Her türlü tehlikeden kullarını selamete çıkaran, cennetteki kullarına selam eden.', dhikr_count: 131 },
  { id: 7, name: "El-Mü'min", arabic: 'المؤمن', meaning: 'Güven veren, emin kılan, koruyan, iman nurunu veren.', dhikr_count: 137 },
  { id: 8, name: 'El-Müheymin', arabic: 'المهيمن', meaning: 'Her şeyi görüp gözeten, her varlığın yaptıklarından haberdar olan.', dhikr_count: 145 },
  { id: 9, name: 'El-Aziz', arabic: 'العزيز', meaning: 'İzzet sahibi, her şeye galip gelen, mağlup edilmesi imkansız olan.', dhikr_count: 94 },
  { id: 10, name: 'El-Cebbar', arabic: 'الجبار', meaning: 'Azamet ve kudret sahibi. Dilediğini yapan ve yaptıran, hükmüne karşı gelinemeyen.', dhikr_count: 206 },
  { id: 11, name: 'El-Mütekebbir', arabic: 'المتكبر', meaning: 'Büyüklükte eşi, benzeri olmayan, büyüklüğünü her şeyde gösteren.', dhikr_count: 662 },
  { id: 12, name: 'El-Halık', arabic: 'الخالق', meaning: 'Yaratan, yoktan var eden, her şeyin varlığını ve geçireceği halleri takdir eden.', dhikr_count: 731 },
  { id: 13, name: 'El-Bari', arabic: 'البارئ', meaning: 'Her şeyi kusursuz ve uyumlu yaratan, birbirinden farklı sanat harikaları vücuda getiren.', dhikr_count: 214 },
  { id: 14, name: 'El-Musavvir', arabic: 'المصور', meaning: 'Varlıklara şekil veren, tasvir eden, her şeye bir suret giydiren.', dhikr_count: 336 },
  { id: 15, name: 'El-Gaffar', arabic: 'الغفار', meaning: 'Günahları örten ve çok mağfiret eden, kullarının günahlarını bağışlayan.', dhikr_count: 1281 },
  { id: 16, name: 'El-Kahhar', arabic: 'القهار', meaning: 'Her şeye, her istediğini yapacak surette galip ve hakim olan, düşmanlarını kahreden.', dhikr_count: 306 },
  { id: 17, name: 'El-Vehhab', arabic: 'الوهاب', meaning: 'Karşılıksız hibeler veren, çok fazla ihsan eden, nimetleri bol bol veren.', dhikr_count: 14 },
  { id: 18, name: 'Er-Rezzak', arabic: 'الرزاق', meaning: 'Bütün mahlukatın rızkını veren ve ihtiyacını karşılayan.', dhikr_count: 308 },
  { id: 19, name: 'El-Fettah', arabic: 'الفتاح', meaning: 'Her türlü müşkülleri açan ve kolaylaştıran, darlıktan kurtaran.', dhikr_count: 489 },
  { id: 20, name: 'El-Alim', arabic: 'العليم', meaning: 'Gizli açık, geçmiş, gelecek her şeyi en ince detaylarına kadar bilen.', dhikr_count: 150 },
  { id: 21, name: 'El-Kabız', arabic: 'القابض', meaning: 'Dilediğinin rızkını daraltan, ruhları alan, sıkan, daraltan.', dhikr_count: 903 },
  { id: 22, name: 'El-Basıt', arabic: 'الباسط', meaning: 'Dilediğinin rızkını genişleten, ruhları veren, ferahlatan, açan.', dhikr_count: 72 },
  { id: 23, name: 'El-Hafıd', arabic: 'الخافض', meaning: 'Dereceleri alçaltan, kafirleri zillete düşüren.', dhikr_count: 1481 },
  { id: 24, name: 'Er-Rafi', arabic: 'الرافع', meaning: 'Şeref verip yükselten, müminlerin derecesini artıran.', dhikr_count: 351 },
  { id: 25, name: 'El-Muiz', arabic: 'المعز', meaning: 'Dilediğini aziz eden, izzet veren, şereflendiren.', dhikr_count: 117 },
  { id: 26, name: 'El-Müzil', arabic: 'المذل', meaning: 'Dilediğini zillete düşüren, hor ve hakir eden.', dhikr_count: 770 },
  { id: 27, name: 'Es-Semi', arabic: 'السميع', meaning: 'Her şeyi en iyi işiten, duaları kabul eden.', dhikr_count: 180 },
  { id: 28, name: 'El-Basir', arabic: 'البصير', meaning: 'Gizli açık, her şeyi en iyi gören.', dhikr_count: 302 },
  { id: 29, name: 'El-Hakem', arabic: 'الحكم', meaning: 'Mutlak hakim, hakkı batıldan ayıran, hüküm veren.', dhikr_count: 68 },
  { id: 30, name: 'El-Adl', arabic: 'العدل', meaning: 'Mutlak adil, çok adaletli, asla zulmetmeyen.', dhikr_count: 104 },
  { id: 31, name: 'El-Latif', arabic: 'اللطيف', meaning: 'Lütuf ve ihsan sahibi, en ince işlerin bütün inceliklerini bilen.', dhikr_count: 129 },
  { id: 32, name: 'El-Habir', arabic: 'الخبير', meaning: 'Her şeyden haberdar olan, her şeyin iç yüzünü bilen.', dhikr_count: 812 },
  { id: 33, name: 'El-Halim', arabic: 'الحليم', meaning: 'Yumuşak huylu, acele etmeyen, ceza vermede aceleci olmayan.', dhikr_count: 88 },
  { id: 34, name: 'El-Azim', arabic: 'العظيم', meaning: 'Büyüklükte benzeri olmayan, pek yüce.', dhikr_count: 1020 },
  { id: 35, name: 'El-Gafur', arabic: 'الغفور', meaning: 'Affı, mağfireti bol olan, günahları bağışlayan.', dhikr_count: 1286 },
  { id: 36, name: 'Eş-Şekur', arabic: 'الشكور', meaning: 'Az amele, çok sevap veren, şükreden kullarını mükafatlandıran.', dhikr_count: 526 },
  { id: 37, name: 'El-Aliyy', arabic: 'العلي', meaning: 'Yüceler yücesi, çok yüce olan.', dhikr_count: 110 },
  { id: 38, name: 'El-Kebir', arabic: 'الكبير', meaning: 'Büyüklükte benzeri olmayan, pek büyük.', dhikr_count: 232 },
  { id: 39, name: 'El-Hafiz', arabic: 'الحفيظ', meaning: 'Her şeyi koruyup saklayan, muhafaza eden.', dhikr_count: 998 },
  { id: 40, name: 'El-Mukit', arabic: 'المقيت', meaning: 'Her yaratılmışın rızkını, gıdasını veren, tayin eden.', dhikr_count: 550 },
  { id: 41, name: 'El-Hasib', arabic: 'الحسيب', meaning: 'Kulların hesabını en iyi gören, herkese yeten.', dhikr_count: 80 },
  { id: 42, name: 'El-Celil', arabic: 'الجليل', meaning: 'Celal ve azamet sahibi olan, büyüklük sahibi.', dhikr_count: 73 },
  { id: 43, name: 'El-Kerim', arabic: 'الكريم', meaning: 'Çok ikram eden, keremi, lütfu ve ihsanı bol olan.', dhikr_count: 270 },
  { id: 44, name: 'Er-Rakib', arabic: 'الرقيب', meaning: 'Her varlığı, her işi her an görüp, gözeten, kontrolü altında tutan.', dhikr_count: 312 },
  { id: 45, name: 'El-Mucib', arabic: 'المجيب', meaning: 'Duaları, istekleri kabul eden, cevap veren.', dhikr_count: 55 },
  { id: 46, name: 'El-Vasi', arabic: 'الواسع', meaning: 'Rahmeti, kudreti, ilmi ve ihsanı her şeyi kuşatan, geniş olan.', dhikr_count: 137 },
  { id: 47, name: 'El-Hakim', arabic: 'الحكيم', meaning: 'Her işi hikmetli, her şeyi hikmetle yaratan.', dhikr_count: 78 },
  { id: 48, name: 'El-Vedud', arabic: 'الودود', meaning: 'Kullarını çok seven, sevilmeye gerçekten layık olan.', dhikr_count: 20 },
  { id: 49, name: 'El-Mecid', arabic: 'المجيد', meaning: 'Şanı, şerefi çok üstün olan, övülmeye layık.', dhikr_count: 57 },
  { id: 50, name: 'El-Bais', arabic: 'الباعث', meaning: 'Ölüleri dirilten, peygamberler gönderen.', dhikr_count: 573 },
  { id: 51, name: 'Eş-Şehid', arabic: 'الشهيد', meaning: 'Her zaman her yerde hazır ve nazır olan, her şeye şahitlik eden.', dhikr_count: 319 },
  { id: 52, name: 'El-Hakk', arabic: 'الحق', meaning: 'Varlığı hiç değişmeden duran, var olan, hakkı ortaya çıkaran.', dhikr_count: 108 },
  { id: 53, name: 'El-Vekil', arabic: 'الوكيل', meaning: 'Kulların işlerini bitiren, tevekkül edenlerin işini en iyi neticeye ulaştıran.', dhikr_count: 66 },
  { id: 54, name: 'El-Kaviyy', arabic: 'القوي', meaning: 'Kudreti en üstün ve hiç azalmaz olan, pek kuvvetli.', dhikr_count: 116 },
  { id: 55, name: 'El-Metin', arabic: 'المتين', meaning: 'Kuvvet ve kudret kaynağı, pek güçlü, sarsılmaz.', dhikr_count: 500 },
  { id: 56, name: 'El-Veliyy', arabic: 'الولي', meaning: 'Müslümanların dostu, onları sevip yardım eden.', dhikr_count: 46 },
  { id: 57, name: 'El-Hamid', arabic: 'الحميد', meaning: 'Her türlü övgüye layık olan, hamd edilen.', dhikr_count: 62 },
  { id: 58, name: 'El-Muhsi', arabic: 'المحصي', meaning: 'Yarattığı ve yaratacağı bütün varlıkların sayısını bilen.', dhikr_count: 148 },
  { id: 59, name: 'El-Mübdi', arabic: 'المبدئ', meaning: 'Mahlukatı maddesiz ve örneksiz olarak ilk baştan yaratan.', dhikr_count: 57 },
  { id: 60, name: 'El-Muid', arabic: 'المعيد', meaning: 'Yaratılmışları yok ettikten sonra tekrar yaratan.', dhikr_count: 124 },
  { id: 61, name: 'El-Muhyi', arabic: 'المحيي', meaning: 'İhya eden, dirilten, can veren.', dhikr_count: 68 },
  { id: 62, name: 'El-Mumit', arabic: 'المميت', meaning: 'Her canlıya ölümü tattıran, öldüren.', dhikr_count: 490 },
  { id: 63, name: 'El-Hayy', arabic: 'الحي', meaning: 'Ezeli ve ebedi hayatla diri olan.', dhikr_count: 18 },
  { id: 64, name: 'El-Kayyum', arabic: 'القيوم', meaning: 'Mahlukları varlıkta durduran, zatı ile kaim olan.', dhikr_count: 156 },
  { id: 65, name: 'El-Vacid', arabic: 'الواجد', meaning: 'Kendisinden hiçbir şey gizli kalmayan, dilediğini dilediği vakit bulan.', dhikr_count: 14 },
  { id: 66, name: 'El-Macid', arabic: 'الماجد', meaning: 'Kadri ve şanı büyük, keremi, ihsanı bol olan.', dhikr_count: 48 },
  { id: 67, name: 'El-Vahid', arabic: 'الواحد', meaning: 'Zat, sıfat ve fiillerinde benzeri ve ortağı olmayan, tek olan.', dhikr_count: 19 },
  { id: 68, name: 'Es-Samed', arabic: 'الصمد', meaning: 'Hiçbir şeye muhtaç olmayan, herkesin muhtaç olduğu.', dhikr_count: 134 },
  { id: 69, name: 'El-Kadir', arabic: 'القادر', meaning: 'Dilediğini dilediği gibi yaratmaya muktedir olan, gücü yeten.', dhikr_count: 305 },
  { id: 70, name: 'El-Muktedir', arabic: 'المقتدر', meaning: 'Dilediği gibi tasarruf eden, her şeyi kolayca yaratan kudret sahibi.', dhikr_count: 744 },
  { id: 71, name: 'El-Mukaddim', arabic: 'المقدم', meaning: 'Dilediğini öne alan, yükselten.', dhikr_count: 184 },
  { id: 72, name: 'El-Muahhir', arabic: 'المؤخر', meaning: 'Dilediğini sona bırakan, erteleyen, alçaltan.', dhikr_count: 847 },
  { id: 73, name: 'El-Evvel', arabic: 'الأول', meaning: 'Ezeli olan, varlığının başlangıcı olmayan.', dhikr_count: 37 },
  { id: 74, name: 'El-Ahir', arabic: 'الآخر', meaning: 'Ebedi olan, varlığının sonu olmayan.', dhikr_count: 801 },
  { id: 75, name: 'Ez-Zahir', arabic: 'الظاهر', meaning: 'Varlığı sayısız delillerle açık olan, aşikar.', dhikr_count: 1106 },
  { id: 76, name: 'El-Batın', arabic: 'الباطن', meaning: 'Akılların idrak edemeyeceği, yüceliği gizli olan.', dhikr_count: 62 },
  { id: 77, name: 'El-Vali', arabic: 'الوالي', meaning: 'Bütün kainatı idare eden, onların işlerini yoluna koyan.', dhikr_count: 47 },
  { id: 78, name: 'El-Müteali', arabic: 'المتعالي', meaning: 'Son derece yüce olan, noksanlıklardan münezzeh.', dhikr_count: 551 },
  { id: 79, name: 'El-Berr', arabic: 'البر', meaning: 'İyilik ve ihsanı bol, iyilik ve güzellik kaynağı.', dhikr_count: 202 },
  { id: 80, name: 'Et-Tevvab', arabic: 'التواب', meaning: 'Tövbeleri kabul edip, günahları bağışlayan.', dhikr_count: 409 },
  { id: 81, name: 'El-Müntakim', arabic: 'المنتقم', meaning: 'Asilerin, zalimlerin cezasını veren, intikam alan.', dhikr_count: 630 },
  { id: 82, name: 'El-Afüvv', arabic: 'العفو', meaning: 'Affı çok olan, günahları yok eden.', dhikr_count: 156 },
  { id: 83, name: 'Er-Rauf', arabic: 'الرؤوف', meaning: 'Çok merhametli, pek şefkatli.', dhikr_count: 287 },
  { id: 84, name: "Malikü'l-Mülk", arabic: 'مالك الملك', meaning: 'Mülkün, her varlığın, kainatın sahibi.', dhikr_count: 212 },
  { id: 85, name: "Zü'l-Celali ve'l-İkram", arabic: 'ذو الجلال والإكرام', meaning: 'Celal, büyüklük, şeref, kemal ve ikram sahibi.', dhikr_count: 1100 },
  { id: 86, name: 'El-Muksit', arabic: 'المقسط', meaning: 'Bütün işlerini denk, birbirine uygun ve yerli yerinde yapan, adaletli.', dhikr_count: 209 },
  { id: 87, name: 'El-Cami', arabic: 'الجامع', meaning: 'İstediğini, istediği zaman, istediği yerde toplayan.', dhikr_count: 114 },
  { id: 88, name: 'El-Ganiyy', arabic: 'الغني', meaning: 'Çok zengin, hiçbir şeye muhtaç olmayan.', dhikr_count: 1060 },
  { id: 89, name: 'El-Muğni', arabic: 'المغني', meaning: 'Dilediğini zengin eden, ihtiyaçlarını gideren.', dhikr_count: 1100 },
  { id: 90, name: 'El-Mani', arabic: 'المانع', meaning: 'Bir şeyin meydana gelmesine izin vermeyen, engelleyen.', dhikr_count: 161 },
  { id: 91, name: 'Ed-Darr', arabic: 'الضار', meaning: 'Elem, zarar verenleri yaratan, imtihan eden.', dhikr_count: 1001 },
  { id: 92, name: 'En-Nafi', arabic: 'النافع', meaning: 'Fayda verenleri yaratan, kullarına faydalı olan.', dhikr_count: 201 },
  { id: 93, name: 'En-Nur', arabic: 'النور', meaning: 'Alemleri nurlandıran, dilediğine nur veren.', dhikr_count: 256 },
  { id: 94, name: 'El-Hadi', arabic: 'الهادي', meaning: 'Hidayet veren, doğru yolu gösteren.', dhikr_count: 20 },
  { id: 95, name: 'El-Bedi', arabic: 'البديع', meaning: 'Eşi ve benzeri olmayan güzellikler yaratan, icat eden.', dhikr_count: 86 },
  { id: 96, name: 'El-Baki', arabic: 'الباقي', meaning: 'Varlığına son olmayan, ebedi olan.', dhikr_count: 113 },
  { id: 97, name: 'El-Varis', arabic: 'الوارث', meaning: 'Her şeyin asıl sahibi olan, mülk O’na kalan.', dhikr_count: 707 },
  { id: 98, name: 'Er-Reşid', arabic: 'الرشيد', meaning: 'Bütün işleri ezeli takdirine göre yürütüp, dosdoğru bir nizam ile sonuca ulaştıran.', dhikr_count: 514 },
  { id: 99, name: 'Es-Sabur', arabic: 'الصبور', meaning: 'Çok sabırlı olan, ceza vermede acele etmeyen.', dhikr_count: 298 },
];

export const EsmaulHusna: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { vibrationEnabled, registerBackHandler, setActiveTab } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEsma, setSelectedEsma] = useState<Esma | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const copiedTimerRef = React.useRef<number | null>(null);
  const speechPollRef = React.useRef<number | null>(null);

  const stopSpeechPolling = () => {
    if (speechPollRef.current !== null) {
      window.clearInterval(speechPollRef.current);
      speechPollRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopSpeechPolling();
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedEsma) {
      stopSpeechPolling();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
    }
  }, [selectedEsma]);

  useEffect(() => {
    return registerBackHandler('esma-modal', () => {
      if (selectedEsma) {
        setSelectedEsma(null);
        return true;
      }
      return false;
    });
  }, [registerBackHandler, selectedEsma]);

  const normalizedQuery = normalizeTurkishSearch(searchTerm);
  const filteredEsma = ESMA_DATA.filter(
    (esma) =>
      normalizeTurkishSearch(esma.name).includes(normalizedQuery) ||
      normalizeTurkishSearch(esma.meaning).includes(normalizedQuery)
  );

  const showCopiedTemporarily = () => {
    setCopied(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCopy = async () => {
    if (!selectedEsma) return;
    const ok = await copyTextToClipboard(`${selectedEsma.name} (${selectedEsma.arabic}): ${selectedEsma.meaning}`);
    if (ok) {
      showCopiedTemporarily();
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    }
  };

  const handleShare = async (e: React.MouseEvent, esma: Esma) => {
    e.stopPropagation();
    const text = `Esma-ül Hüsna\n\n${esma.name} (${esma.arabic})\nZikir Sayısı: ${esma.dhikr_count}\nAnlamı: ${esma.meaning}\n\nMümin Rehberi`;

    const status = await openShareSheet({
      title: `Esma-ül Hüsna: ${esma.name}`,
      text,
      arabic: esma.arabic,
      subtitle: `Zikir Sayısı: ${esma.dhikr_count}`,
    });
    if (status === 'copied') {
      showCopiedTemporarily();
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(50);
    }
  };

  const handleSpeakEsma = (esma: Esma) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    stopSpeechPolling();
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(`${esma.name}. ${esma.meaning}`);
    utt.lang = 'tr-TR';
    utt.rate = 0.92;
    utt.onend = () => {
      stopSpeechPolling();
      setIsSpeaking(false);
    };
    utt.onerror = () => {
      stopSpeechPolling();
      setIsSpeaking(false);
    };
    setIsSpeaking(true);
    window.speechSynthesis.speak(utt);
    speechPollRef.current = window.setInterval(() => {
      if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
        stopSpeechPolling();
        setIsSpeaking(false);
      }
    }, 700);
  };

  const handleStartInZikirmatik = (esma: Esma) => {
    try {
      localStorage.setItem(
        'zikir_start_draft_v1',
        JSON.stringify({
          name: esma.name,
          arabic: esma.arabic,
          meaning: esma.meaning,
          target: esma.dhikr_count,
        })
      );
    } catch {
      // ignore
    }
    setSelectedEsma(null);
    setActiveTab(AppTab.ZIKIR);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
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
            Esma-ül Hüsna
          </h2>
        </div>
        <div className="w-11 shrink-0" />
      </header>

      <div className="px-4 pt-3 pb-2 shrink-0">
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
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 limestone-surface bg-warm-50 dark:bg-slate-900 border border-slate-300/45 dark:border-slate-700/60 rounded-[10px] arch-soft-shadow text-sm text-slate-900 dark:text-slate-50 focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 dark:focus:border-emerald-500 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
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
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 sm:px-5 pt-2 pb-10">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {filteredEsma.map((esma) => (
            <div
              key={esma.id}
              onClick={() => setSelectedEsma(esma)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedEsma(esma);
              }}
              className="limestone-surface bg-warm-50 dark:bg-slate-900 p-3.5 rounded-[10px] border border-slate-300/45 dark:border-slate-700/60 hover:border-emerald-600/45 dark:hover:border-emerald-500/45 arch-soft-shadow active:scale-[0.98] transition-all flex flex-col justify-between text-center cursor-pointer"
            >
              <div className="flex items-center justify-between w-full mb-1">
                <span className="text-[11px] font-mono font-medium text-slate-400 dark:text-slate-500 tabular-nums pl-0.5">
                  {String(esma.id).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleShare(e, esma)}
                  aria-label={`${esma.name} paylaş`}
                  className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-[8px] flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-warm-100/80 dark:hover:bg-slate-800/80 transition-colors"
                >
                  <Share2 size={15} />
                </button>
              </div>

              <div className="flex flex-col items-center py-1.5">
                <span className="text-[31px] leading-snug font-arabic text-slate-900 dark:text-slate-50">
                  {esma.arabic}
                </span>
                <div className="w-7 h-px bg-gold-500/40 dark:bg-gold-400/35 my-2" />
                <h3 className="font-display text-base font-medium tracking-tight text-emerald-700 dark:text-emerald-400 leading-snug">
                  {esma.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {esma.meaning}
                </p>
              </div>

              <div className="pt-2 mt-1 border-t border-slate-300/35 dark:border-slate-700/45 flex items-center justify-center gap-1.5 text-[10px] font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                <span>Zikir · {esma.dhikr_count}</span>
              </div>
            </div>
          ))}
        </div>

        {filteredEsma.length === 0 && (
          <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
            Aramanızla eşleşen isim bulunamadı.
          </div>
        )}
      </div>

      <PortalDialog
        isOpen={Boolean(selectedEsma)}
        onClose={() => setSelectedEsma(null)}
        maxWidthClass="max-w-[350px] sm:max-w-[420px]"
        panelClassName="limestone-surface bg-warm-50 dark:bg-slate-900 rounded-[14px] p-6 arch-soft-shadow border border-slate-300/50 dark:border-slate-700/60 relative"
        ariaLabel={selectedEsma?.name || 'Esma Detayı'}
      >
        {selectedEsma && (
          <>
            <button
              type="button"
              onClick={() => setSelectedEsma(null)}
              aria-label="Kapat"
              className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-warm-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={20} />
            </button>

            <div className="flex flex-col items-center text-center pt-4">
              <div className="w-24 h-24 bg-emerald-50 dark:bg-emerald-900/25 rounded-[10px] flex items-center justify-center mb-4 border border-emerald-600/15 dark:border-emerald-500/20">
                <span className="text-4xl font-arabic text-slate-900 dark:text-slate-50">
                  {selectedEsma.arabic}
                </span>
              </div>

              <h3 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-1 tracking-tight">
                {selectedEsma.name}
              </h3>

              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-3 tabular-nums">
                Zikir tavsiyesi · {selectedEsma.dhikr_count}
              </p>

              <p className="text-slate-600 dark:text-slate-300 text-base leading-relaxed mb-5">
                {selectedEsma.meaning}
              </p>

              <div className="w-full space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleStartInZikirmatik(selectedEsma)}
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm active:scale-[0.98] transition-all"
                >
                  <AppIcon icon={Tasbih} size={18} />
                  <span>Zikirmatik&apos;te Başlat ({selectedEsma.dhikr_count})</span>
                </button>

                <div className="grid grid-cols-3 gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => handleSpeakEsma(selectedEsma)}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[8px] font-semibold text-xs border transition-colors ${
                      isSpeaking
                        ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-warm-100 dark:bg-slate-800 border-slate-300/50 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    <span>{isSpeaking ? 'Dur' : 'Dinle'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleShare(e, selectedEsma)}
                    className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs border border-slate-300/50 dark:border-slate-700"
                  >
                    <Share2 size={15} />
                    <span>Paylaş</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs border border-slate-300/50 dark:border-slate-700"
                  >
                    {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                    <span>{copied ? 'Tamam' : 'Kopyala'}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </PortalDialog>
    </div>
  );
};

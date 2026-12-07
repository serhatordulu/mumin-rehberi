
import React, { useState, useEffect } from 'react';
import { ChevronLeft, Feather, Users, ChevronRight, Search, Share2, Copy, Check, X } from './Icons';
import { Share } from '@capacitor/share';
import { recordReadingActivity } from '../services/statsService';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { useApp } from '../contexts/AppContext';
import { notifyAdTransitionOpportunity } from '../services/adService';

interface Story {
    id: number;
    title: string;
    content: string;
}

// Diyanet kaynaklarına uygun Siyer Kronolojisi
const SIYER_DATA: Story[] = [
    {
        id: 1,
        title: "Kutsal Doğum ve Çocukluk",
        content: "Peygamber Efendimiz (s.a.v), Fil Vakası'ndan 50-55 gün sonra, Rebiülevvel ayının 12. gecesi (20 Nisan 571), sabaha karşı Mekke'de dünyaya geldi. Babası Abdullah, O daha doğmadan vefat etmişti. Dedesi Abdülmuttalip, O'na 'Muhammed' ismini verdi. Mekke'nin havası ağır olduğu için sütannesi Halime'ye verildi ve 4 yaşına kadar orada kaldı. 6 yaşında annesi Amine'yi, 8 yaşında dedesi Abdülmuttalip'i kaybetti ve amcası Ebu Talip'in himayesine girdi."
    },
    {
        id: 2,
        title: "Gençlik Yılları ve Evlilik",
        content: "Gençliğinde 'Muhammedü'l-Emin' (Güvenilir Muhammed) olarak tanındı. Hılfu'l-Fudul (Erdemliler Cemiyeti) içinde yer alarak haksızlıklara karşı durdu. Ticaretle uğraştı. 25 yaşında iken, dürüstlüğüne hayran kalan Hz. Hatice validemiz ile evlendi. Bu evlilikten Kasım, Abdullah, Zeynep, Rukiyye, Ümmü Gülsüm ve Fatıma adında çocukları oldu. Hz. Hatice vefat edene kadar başka bir evlilik yapmadı."
    },
    {
        id: 3,
        title: "İlk Vahiy ve Nübüvvet",
        content: "40 yaşına yaklaştığında Nur Dağı'ndaki Hira mağarasında inzivaya çekilmeye başladı. 610 yılı Ramazan ayının Kadir Gecesi'nde Cebrail (a.s.) ilk vahyi getirdi. 'Oku!' emriyle Alak Suresi'nin ilk ayetleri indi. Eve titreyerek döndü ve 'Beni örtünüz' dedi. Hz. Hatice O'nu teselli etti. İlk inananlar Hz. Hatice, Hz. Ali, Hz. Zeyd ve Hz. Ebubekir oldu."
    },
    {
        id: 4,
        title: "Tebliğ Dönemi ve İşkenceler",
        content: "İlk 3 yıl davet gizli yapıldı. Sonra 'Sana emrolunanı açıkça söyle' ayetiyle açık davet başladı. Mekkeli müşrikler Müslümanlara ağır işkenceler yaptı. Sümeyye ve Yasir (r.a) şehit edildi. Bilal-i Habeşi kızgın kumlara yatırıldı. Zulüm artınca bir grup Müslüman Habeşistan'a hicret etti. Müşrikler Müslümanlara 3 yıl süren boykot uyguladı."
    },
    {
        id: 5,
        title: "Hüzün Yılı ve Taif",
        content: "Nübüvvetin 10. yılında Peygamberimiz, en büyük destekçisi amcası Ebu Talip'i ve çok sevdiği eşi Hz. Hatice'yi peş peşe kaybetti. Bu yıla 'Hüzün Yılı' dendi. Destek bulmak için gittiği Taif'te taşlandı, ayakları kan içinde kaldı ama onlara beddua etmeyip hidayetleri için dua etti."
    },
    {
        id: 6,
        title: "İsra ve Miraç",
        content: "Hüzün Yılı'ndan sonra Allah Teala Peygamberimizi teselli etmek için O'nu huzuruna kabul etti. Bir gece Mescid-i Haram'dan Mescid-i Aksa'ya (İsra), oradan da göklere (Miraç) yükseltildi. Burada 5 vakit namaz farz kılındı, Bakara suresinin son ayetleri indirildi ve şirk koşmayanların cennete gireceği müjdelendi."
    },
    {
        id: 7,
        title: "Hicret",
        content: "Mekkeli müşriklerin zulmü ve suikast planları üzerine Allah (c.c) hicrete izin verdi. 622 yılında Peygamberimiz, Hz. Ebubekir ile birlikte Medine'ye hicret etti. Sevr mağarasında 3 gün gizlendiler. Medine'ye varışlarıyla İslam tarihinde yeni bir dönem başladı ve Hicri takvimin başlangıcı oldu."
    },
    {
        id: 8,
        title: "Medine Dönemi ve Mescid-i Nebevi",
        content: "Medine'ye varınca ilk iş olarak Mescid-i Nebevi inşa edildi. Muhacir (Mekke'den gelenler) ve Ensar (Medineliler) kardeş ilan edildi (Muâhât). Medine'deki gruplarla 'Medine Vesikası' imzalanarak toplumsal barış sağlandı. Kıble, Mescid-i Aksa'dan Kâbe'ye çevrildi."
    },
    {
        id: 9,
        title: "Bedir ve Uhud Savaşları",
        content: "624 yılında Bedir'de müşriklere karşı ilk büyük zafer kazanıldı. Müslümanların sayısı az olmasına rağmen Allah'ın yardımıyla galip geldiler. 625 yılında Uhud Savaşı yapıldı. Okçuların yerlerini terk etmesi sonucu Müslümanlar zor anlar yaşadı, Hz. Hamza şehit oldu ve Peygamberimizin dişi kırıldı."
    },
    {
        id: 10,
        title: "Hendek Savaşı",
        content: "627 yılında müşrikler büyük bir orduyla Medine'yi kuşattı. Selman-ı Farisi'nin önerisiyle şehrin etrafına hendekler kazıldı. Müşrikler hendeği aşamadı. Çıkan şiddetli fırtına ve Allah'ın yardımıyla kuşatma başarısız oldu ve müşrikler perişan halde geri döndü."
    },
    {
        id: 11,
        title: "Hudeybiye ve Mekke'nin Fethi",
        content: "628 yılında Hudeybiye Barış Antlaşması imzalandı. Bu barış ortamında İslam hızla yayıldı. Müşriklerin antlaşmayı bozması üzerine 630 yılında 10 bin kişilik orduyla Mekke fethedildi. Peygamberimiz şehre kan dökmeden girdi, genel af ilan etti ve Kâbe'yi putlardan temizledi."
    },
    {
        id: 12,
        title: "Veda Haccı ve Vefat",
        content: "632 yılında Peygamberimiz ilk ve son haccını yaptı. Veda Hutbesi'nde insan hakları, kadın hakları ve kardeşlik üzerine evrensel mesajlar verdi. Medine'ye döndükten sonra hastalandı. 8 Haziran 632 (12 Rebiülevvel 11) tarihinde 'Refîk-i A'lâ'ya (Yüce Dost'a)' diyerek Rabbine kavuştu."
    }
];

// Kur'an'da adı geçen 25 Peygamber
const PROPHETS_DATA: Story[] = [
    {
        id: 1,
        title: "Hz. Adem (a.s)",
        content: "İlk insan ve ilk peygamberdir. Allah O'nu topraktan yarattı, ruhundan üfledi ve meleklerin O'na secde etmesini emretti. Şeytan kibri yüzünden secde etmedi. Eşi Hz. Havva ile cennete yerleştirildi ancak yasak meyveden yedikleri için yeryüzüne indirildiler. İnsanlığın atasıdır."
    },
    {
        id: 2,
        title: "Hz. İdris (a.s)",
        content: "Hz. Adem ve Hz. Şit'ten sonra gelen peygamberdir. Kalemle yazı yazan, elbise diken (terzilerin piri) ve astronomi ile ilgilenen ilk kişidir. Allah O'nu yüce bir makama yükseltmiştir."
    },
    {
        id: 3,
        title: "Hz. Nuh (a.s)",
        content: "İnsanlığın ikinci atası sayılır. 950 yıl kavmini Allah'a davet etti ancak çok azı inandı. Allah'ın emriyle büyük bir gemi yaptı. Tufan koptuğunda inananlar ve hayvanlardan birer çift gemiye binerek kurtuldu, inkarcılar (oğlu dahil) boğuldu."
    },
    {
        id: 4,
        title: "Hz. Hud (a.s)",
        content: "Ad kavmine gönderilmiştir. Ad kavmi, yüksek binalar yapan, güçlü ama kibirli bir topluluktu. Rüzgar ve fırtına ile helak edildiler."
    },
    {
        id: 5,
        title: "Hz. Salih (a.s)",
        content: "Semud kavmine gönderilmiştir. Kavmi mucize olarak kayadan deve çıkmasını istedi. Allah kayadan dişi bir deve çıkardı ancak kavmi deveyi kesti. Bunun üzerine korkunç bir ses (sayha) ile helak oldular."
    },
    {
        id: 6,
        title: "Hz. İbrahim (a.s)",
        content: "Ulü'l-Azm peygamberlerdendir. Tevhid mücadelesinin sembolüdür. Nemrut tarafından ateşe atılmış ancak ateş O'nu yakmamıştır. Oğlu İsmail ile Kâbe'yi inşa etmiştir. Allah'a teslimiyetinin nişanesi olarak oğlunu kurban etmeye razı olmuş, Allah da O'na koç göndermiştir."
    },
    {
        id: 7,
        title: "Hz. Lut (a.s)",
        content: "Hz. İbrahim'in yeğenidir. Sodom ve Gomore halkına gönderildi. Kavmi, ahlaksızlık ve sapkınlık içindeydi. Uyarıları dinlemeyen kavmi, taş yağmuru ve şehrin altının üstüne getirilmesiyle helak oldu."
    },
    {
        id: 8,
        title: "Hz. İsmail (a.s)",
        content: "Hz. İbrahim'in oğludur. Zemzem suyu O'nun ayağının dibinden çıkmıştır. Babasıyla Kâbe'yi inşa etmiştir. Peygamber Efendimiz (s.a.v.) O'nun soyundan gelir. Teslimiyetin sembolüdür."
    },
    {
        id: 9,
        title: "Hz. İshak (a.s)",
        content: "Hz. İbrahim'in diğer oğludur. Hz. Yakup'un babasıdır. İsrailoğulları peygamberleri O'nun soyundan gelir."
    },
    {
        id: 10,
        title: "Hz. Yakup (a.s)",
        content: "Hz. İshak'ın oğludur. Lakabı İsrail'dir. 12 oğlu vardır (Yusuf a.s dahil). Oğlu Yusuf'un hasretiyle gözleri kör olmuş, kavuştuğunda yeniden açılmıştır. Sabrı ile bilinir."
    },
    {
        id: 11,
        title: "Hz. Yusuf (a.s)",
        content: "Kardeşleri tarafından kuyuya atıldı, köle olarak satıldı, iftiraya uğrayıp zindana düştü ama sonunda Mısır'a maliye bakanı (aziz) oldu. Rüya tabiri ilmi verilmişti. Güzelliği ve iffetiyle tanınır."
    },
    {
        id: 12,
        title: "Hz. Eyyüb (a.s)",
        content: "Sabır timsali peygamberdir. Büyük bir zenginlikten sonra ağır bir hastalık ve fakirlikle imtihan edildi. Yıllarca sabretti, sonunda Allah şifa verdi ve kaybettiklerini misliyle iade etti."
    },
    {
        id: 13,
        title: "Hz. Şuayb (a.s)",
        content: "Medyen ve Eyke halkına gönderildi. Kavmi ölçü ve tartıda hile yapıyordu. 'Hatibü'l-Enbiya' (Peygamberlerin hatibi) olarak bilinir. Kavmi korkunç bir sesle helak oldu."
    },
    {
        id: 14,
        title: "Hz. Musa (a.s)",
        content: "Kendisine Tevrat verilen ve Allah ile konuşan (Kelimullah) peygamberdir. Firavun'un sarayında büyüdü. Asasıyla denizi ikiye yararak İsrailoğullarını Firavun zulmünden kurtardı."
    },
    {
        id: 15,
        title: "Hz. Harun (a.s)",
        content: "Hz. Musa'nın kardeşidir. Hz. Musa'nın duası üzerine O'na yardımcı olarak peygamber yapılmıştır. Güzel konuşmasıyla bilinir."
    },
    {
        id: 16,
        title: "Hz. Davud (a.s)",
        content: "Kendisine Zebur verildi. Sesi çok güzeldi ve demiri işleme (zırh yapma) mucizesi vardı. Hem hükümdar hem peygamberdi. Calut'u öldürerek İsrailoğullarını zafere taşıdı."
    },
    {
        id: 17,
        title: "Hz. Süleyman (a.s)",
        content: "Hz. Davud'un oğludur. Rüzgara hükmetme, cinleri çalıştırma ve hayvanlarla konuşma mucizeleri verildi. Muhteşem bir saltanatı vardı (Süleyman Mührü). Allah'ın izniyle Beytülmakdis'i (Mescid-i Aksa) inşa ettirdi."
    },
    {
        id: 18,
        title: "Hz. İlyas (a.s)",
        content: "İsrailoğullarına gönderildi. Baal putuna tapan kavmini uyardı. Kuraklık mucizesiyle kavmini terbiye etmeye çalıştı."
    },
    {
        id: 19,
        title: "Hz. Elyesa (a.s)",
        content: "Hz. İlyas'ın yardımcısı ve sonrasında peygamber olan zattır. Hastaları iyileştirme mucizesi olduğu rivayet edilir."
    },
    {
        id: 20,
        title: "Hz. Zülkifl (a.s)",
        content: "Sabreden ve sözüne sadık kalan salih peygamberlerden biri olarak Kur'an'da anılır."
    },
    {
        id: 21,
        title: "Hz. Yunus (a.s)",
        content: "Ninova halkına gönderildi. Kavmi inanmayınca oradan ayrıldı, bindiği gemiden atıldı ve bir balık tarafından yutuldu. Balığın karnındaki duasıyla kurtuldu. Geri döndüğünde 100 bin kişilik kavmi iman etmişti."
    },
    {
        id: 22,
        title: "Hz. Zekeriya (a.s)",
        content: "Hz. Meryem'in himayesini üstlendi. İhtiyar yaşında Allah'a dua etti ve Hz. Yahya ile müjdelendi. Şehit edilen peygamberlerdendir."
    },
    {
        id: 23,
        title: "Hz. Yahya (a.s)",
        content: "Hz. Zekeriya'nın oğludur. Hz. İsa'nın müjdecisi ve çağdaşıdır. Çocukluğundan itibaren hikmet verilmiş, yumuşak kalpli bir peygamberdi."
    },
    {
        id: 24,
        title: "Hz. İsa (a.s)",
        content: "Babasız olarak Hz. Meryem'den doğdu. Bebekken konuştu, ölüleri diriltti, körleri iyileştirdi. Kendisine İncil verildi. Çarmıha gerilmedi, Allah O'nu kendi katına yükseltti."
    },
    {
        id: 25,
        title: "Hz. Muhammed (s.a.v.)",
        content: "Son peygamberdir (Hatemü'l-Enbiya). Âlemlere rahmet olarak gönderilmiştir. En büyük mucizesi Kur'an-ı Kerim'dir. Getirdiği din İslam, kıyamete kadar baki kalacaktır."
    }
];

export const IslamicLibrary: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { vibrationEnabled, registerBackHandler } = useApp();
    const [activeTab, setActiveTab] = useState<'siyer' | 'prophets'>('siyer');
    const [selectedStory, setSelectedStory] = useState<Story | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [copied, setCopied] = useState(false);
    const [storyFontSize, setStoryFontSize] = useState<'sm' | 'md' | 'lg'>('md');

    useEffect(() => {
        return registerBackHandler('library-story', () => {
            if (selectedStory) {
                setSelectedStory(null);
                notifyAdTransitionOpportunity();
                return true;
            }
            return false;
        });
    }, [registerBackHandler, selectedStory]);

    const currentCollection = activeTab === 'siyer' ? SIYER_DATA : PROPHETS_DATA;
    const normalizedQuery = normalizeTurkishSearch(searchTerm);
    const filteredStories = currentCollection.filter(
        (story) =>
            normalizeTurkishSearch(story.title).includes(normalizedQuery) ||
            normalizeTurkishSearch(story.content).includes(normalizedQuery)
    );

    const activeStoryIdx = selectedStory
        ? currentCollection.findIndex((s) => s.id === selectedStory.id)
        : -1;
    const prevStory = activeStoryIdx > 0 ? currentCollection[activeStoryIdx - 1] : null;
    const nextStory =
        activeStoryIdx >= 0 && activeStoryIdx < currentCollection.length - 1
            ? currentCollection[activeStoryIdx + 1]
            : null;

    const handleCopyStory = async (story: Story) => {
        try {
            await navigator.clipboard.writeText(`${story.title}\n\n${story.content}\n\n— Mümin Rehberi`);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(40);
        } catch {
            // Clipboard unavailable
        }
    };

    const handleShareStory = async (story: Story) => {
        const text = `${story.title}\n\n${story.content}\n\n— Mümin Rehberi`;
        try {
            await Share.share({
                title: story.title,
                text,
                dialogTitle: 'Paylaş',
            });
        } catch {
            await handleCopyStory(story);
        }
    };

    const storyBodySizeClass =
        storyFontSize === 'sm'
            ? 'text-[15px] leading-[1.75]'
            : storyFontSize === 'lg'
                ? 'text-[19px] leading-[1.85]'
                : 'text-[17px] leading-[1.8]';

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
            {/* Header */}
            <header
                className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
                style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
            >
                <button
                    onClick={() => {
                        if (selectedStory) {
                            setSelectedStory(null);
                            notifyAdTransitionOpportunity();
                        } else {
                            onBack();
                        }
                    }}
                    aria-label="Geri"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ChevronLeft size={20} />
                </button>
                <div className="text-center truncate flex-1 px-2">
                    <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        {selectedStory ? selectedStory.title : 'İslam Kütüphanesi'}
                    </h2>
                </div>
                {selectedStory ? (
                    <button
                        type="button"
                        onClick={() => handleShareStory(selectedStory)}
                        aria-label="Paylaş"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                    >
                        <Share2 size={18} />
                    </button>
                ) : (
                    <div className="w-11 shrink-0" />
                )}
            </header>

            {/* Segmented Tabs + Search */}
            {!selectedStory && (
                <div className="px-4 pt-3 pb-2 space-y-2.5 shrink-0 bg-warm-200 dark:bg-slate-950">
                    <div className="grid grid-cols-2 p-1 limestone-surface bg-warm-100/90 dark:bg-slate-900 rounded-[10px] border border-limestone-200/10 dark:border-slate-800">
                        <button
                            onClick={() => { setActiveTab('siyer'); setSelectedStory(null); }}
                            className={`min-h-[40px] px-3 py-1.5 rounded-[7px] font-semibold text-xs flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'siyer'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                        >
                            <Feather size={14} /> Siyer-i Nebi
                        </button>
                        <button
                            onClick={() => { setActiveTab('prophets'); setSelectedStory(null); }}
                            className={`min-h-[40px] px-3 py-1.5 rounded-[7px] font-semibold text-xs flex items-center justify-center gap-1.5 transition-all ${
                                activeTab === 'prophets'
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                        >
                            <Users size={14} /> Peygamberler
                        </button>
                    </div>

                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={17} />
                        <input
                            type="text"
                            enterKeyHint="search"
                            autoComplete="off"
                            autoCorrect="off"
                            placeholder={activeTab === 'siyer' ? 'Siyer başlığı veya konu ara...' : 'Peygamber adı veya kıssa ara...'}
                            value={searchTerm}
                            onFocus={(e) => {
                                const t = e.currentTarget;
                                setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 180);
                            }}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full min-h-[44px] pl-10 pr-10 py-2 bg-warm-50/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 rounded-[10px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 placeholder:text-slate-400"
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
            )}

            {/* Content List or Detail */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pt-2 pb-6">
                {selectedStory ? (
                    <div className="animate-fade-in space-y-4 pb-2">
                        <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[14px] p-5 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums mb-1">
                                        {activeTab === 'siyer' ? 'Siyer-i Nebi' : 'Peygamberler Tarihi'} · {activeStoryIdx + 1}/{currentCollection.length}
                                    </p>
                                    <h3 className="font-display text-2xl font-medium text-emerald-700 dark:text-emerald-400 leading-snug">
                                        {selectedStory.title}
                                    </h3>
                                </div>

                                <div className="flex items-center gap-1 shrink-0 bg-warm-100 dark:bg-slate-800 p-0.5 rounded-[8px] border border-slate-200/80 dark:border-slate-700">
                                    <button
                                        type="button"
                                        onClick={() => setStoryFontSize(prev => prev === 'lg' ? 'md' : 'sm')}
                                        disabled={storyFontSize === 'sm'}
                                        aria-label="Yazıyı küçült"
                                        className="min-w-[36px] min-h-[36px] rounded-[6px] text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 flex items-center justify-center"
                                    >
                                        A-
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStoryFontSize(prev => prev === 'sm' ? 'md' : 'lg')}
                                        disabled={storyFontSize === 'lg'}
                                        aria-label="Yazıyı büyüt"
                                        className="min-w-[36px] min-h-[36px] rounded-[6px] text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 flex items-center justify-center"
                                    >
                                        A+
                                    </button>
                                </div>
                            </div>

                            <p className={`text-slate-800 dark:text-slate-200 ${storyBodySizeClass}`}>
                                {selectedStory.content}
                            </p>

                            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => handleShareStory(selectedStory)}
                                    className="min-h-[44px] py-2 px-4 rounded-[9px] bg-warm-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 border border-slate-200/80 dark:border-slate-700 active:scale-95 transition-transform"
                                >
                                    <Share2 size={16} />
                                    <span>Paylaş</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCopyStory(selectedStory)}
                                    className="min-h-[44px] py-2 px-4 rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
                                >
                                    {copied ? <Check size={16} /> : <Copy size={16} />}
                                    <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="animate-fade-in space-y-2.5">
                        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                            {activeTab === 'siyer' ? 'Peygamber Efendimizin Hayatı' : 'Peygamberler Tarihi'}
                        </h3>
                        <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow divide-y divide-slate-200/70 dark:divide-slate-800 overflow-hidden">
                            {filteredStories.map((story) => (
                                <button
                                    key={story.id}
                                    onClick={() => {
                                        setSelectedStory(story);
                                        recordReadingActivity('library');
                                    }}
                                    className="w-full min-h-[60px] px-4 py-3.5 text-left flex justify-between items-center gap-3 hover:bg-warm-100/70 dark:hover:bg-slate-800/40 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                                >
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-mono font-semibold text-xs tabular-nums shrink-0">
                                            {String(story.id).padStart(2, '0')}
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                                {story.title}
                                            </h4>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                                {story.content}
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
                                </button>
                            ))}
                            {filteredStories.length === 0 && (
                                <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
                                    Aramanızla eşleşen içerik bulunamadı.
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Pinned Story Navigation Footer */}
            {selectedStory && (
                <div className="shrink-0 bg-warm-200/95 dark:bg-slate-950/95 border-t border-slate-200/80 dark:border-slate-800 px-4 pt-2.5 pb-3">
                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            disabled={!prevStory}
                            onClick={() => {
                                if (!prevStory) return;
                                setSelectedStory(prevStory);
                                recordReadingActivity('library');
                            }}
                            className="min-h-[44px] px-3 py-2 rounded-[9px] limestone-surface bg-warm-50/95 dark:bg-slate-900 border border-limestone-200/10 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 disabled:opacity-40 flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
                        >
                            <ChevronLeft size={16} className="shrink-0" />
                            <span className="truncate">{prevStory ? prevStory.title : 'Önceki Yok'}</span>
                        </button>
                        <button
                            type="button"
                            disabled={!nextStory}
                            onClick={() => {
                                if (!nextStory) return;
                                setSelectedStory(nextStory);
                                recordReadingActivity('library');
                            }}
                            className="min-h-[44px] px-3 py-2 rounded-[9px] limestone-surface bg-warm-50/95 dark:bg-slate-900 border border-limestone-200/10 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 disabled:opacity-40 flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
                        >
                            <span className="truncate">{nextStory ? nextStory.title : 'Sonraki Yok'}</span>
                            <ChevronRight size={16} className="shrink-0" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};


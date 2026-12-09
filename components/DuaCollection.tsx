
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    ChevronLeft, Coins, Heart, CloudRain, Shield, RefreshCcw, Brain, User,
    Navigation, Star, ChevronRight, Share2, Copy, Check, Grid, Sun,
    Bell, BellOff, Plus, Trash2, PenLine, Clock, X, AlertTriangle, AppIcon, Search,
    Volume2, VolumeX, ImageIcon, Type
} from './Icons';
import { useApp } from '../contexts/AppContext';
import { notifyAdTransitionOpportunity } from '../services/adService';
import { PortalSheet, PortalDialog } from './PortalOverlay';
import { normalizeTurkishSearch } from '../data/turkey_data';
import { AppTab } from '../types';
import { copyTextToClipboard } from '../utils/appHelpers';
import { openShareSheet } from '../services/shareService';
import { openAppNotificationSettings } from '../services/appSettingsBridge';
import {
    CustomDuaItem,
    TURKISH_WEEKDAYS,
    formatReminderDaysLabel,
    loadCustomDuas,
    saveCustomDuas,
    syncCustomDuaReminders,
} from '../services/duaReminderService';

const DUA_FAVORITES_KEY = 'dua_favorites_v1';
const loadFavoriteDuaIds = (): string[] => {
    try {
        const raw = localStorage.getItem(DUA_FAVORITES_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch {
        // ignore
    }
    return [];
};

interface DuaItem {
    id: string;
    title: string;
    arabic?: string;
    turkish: string;
    meaning: string;
    source: string;
}

interface DuaCategory {
    id: string;
    title: string;
    icon: any;
    duas: DuaItem[];
}

const DUA_LIBRARY: DuaCategory[] = [
    {
        id: 'rizik',
        title: '1. Rızık ve Bereket',
        icon: Coins,
        duas: [
            { id: 'r1', title: "Borçtan Kurtulma Duası", arabic: "اَللّٰهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَاَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ", turkish: "Allahummekfinî bihelâlike an harâmike ve ağninî bifadlike ammen sivâke.", meaning: "Allah'ım! Bana helâl rızık nasip ederek beni haramlardan koru! Lütfunla beni Senden başkasına muhtaç etme!", source: "Tirmizî, Deavât, 110" },
            { id: 'r2', title: "Karınca Duası (Bereket)", arabic: "اَللّٰهُمَّ يَا رَبَّ جِبْرَائِيلَ وَمِيكَائِيلَ وَإِسْرَافِيلَ وَعِزْرَائِيلَ وَإِبْرَاهِيمَ وَإِسْمَاعِيلَ وَإِسْحَاقَ وَيَعْقُوبَ، وَمُنْزِلَ الْبَرَكَاتِ وَالتَّوْرَاةِ وَالْإِنْجِيلِ وَالزَّبُورِ وَالْفُرْقَانِ الْعَظِيمِ", turkish: "Allahümme yâ Rabbi Cebrâîle ve Mîkâîle ve İsrâfîle ve Azrâîle...", meaning: "Ey Cebrail'in, Mikail'in, İsrafil'in ve Azrail'in Rabbi... Beni helal rızıkla rızıklandır.", source: "Geleneksel Bereket Duası" },
            { id: 'r3', title: "Eve Girerken Bereket", arabic: "بِسْمِ اللّٰهِ وَلَجْنَا وَبِسْمِ اللّٰهِ خَرَجْنَا وَعَلَى رَبِّنَا تَوَكَّلْنَا", turkish: "Bismillâhi velecnâ ve bismillâhi haracnâ ve alâ Rabbinâ tevekkelnâ.", meaning: "Allah'ın adıyla girdik, Allah'ın adıyla çıktık ve Rabbimize tevekkül ettik.", source: "Ebû Dâvûd, Edeb, 102" },
            { id: 'r4', title: "İşlerin Kolaylaşması", arabic: "رَبَّنَا آتِنَا مِنْ لَدُنْكَ رَحْمَةً وَهَيِّئْ لَنَا مِنْ أَمْرِنَا رَشَدًا", turkish: "Rabbenâ âtinâ min ledunke rahmeten ve heyyi' lenâ min emrinâ raşedâ.", meaning: "Rabbimiz! Bize katından bir rahmet ver ve işimizde bize doğruyu göster.", source: "Kehf Suresi, 10" },
            { id: 'r5', title: "Rızık Genişliği İçin", arabic: "اَللّٰهُمَّ بَارِكْ لَنَا ف۪يمَا رَزَقْتَنَا", turkish: "Allahümme bârik lenâ fîmâ razaktenâ.", meaning: "Allah'ım! Bize verdiğin rızkı bereketli kıl.", source: "İbni Mâce" },
            { id: 'r6', title: "Hz. Musa'nın Duası", arabic: "رَبِّ اَنّ۪ي لِمَٓا اَنْزَلْتَ اِلَيَّ مِنْ خَيْرٍ فَق۪يرٌ", turkish: "Rabbi innî limâ enzelte ileyye min hayrin fakîr.", meaning: "Rabbim! Bana indireceğin her hayra muhtacım.", source: "Kasas Suresi, 24" },
            { id: 'r7', title: "Sabah Rızık Duası", arabic: "اَللّٰهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا وَرِزْقًا طَيِّبًا وَعَمَلًا مُتَقَبَّلًا", turkish: "Allahümme innî es'elüke ilmen nâfian ve rızkan tayyiben ve amelen mütekabbelâ.", meaning: "Allah'ım! Senden faydalı ilim, helal rızık ve kabul olunmuş amel isterim.", source: "İbni Mâce" },
            { id: 'r8', title: "Vâkıa Suresi Fazileti", arabic: "سُورَةُ الْوَاقِعَةِ", turkish: "Her gece Vâkıa Suresi okumak.", meaning: "Rivayetlerde her gece Vâkıa Suresi'ni okuyan kimseye darlık isabet etmeyeceği bildirilmiştir.", source: "Beyhakî, Şuabü'l-Îmân" },
            { id: 'r9', title: "Esmaül Hüsna (Rezzak)", arabic: "يَا رَزَّاقُ يَا فَتَّاحُ", turkish: "Yâ Rezzâk, Yâ Fettâh", meaning: "Ey rızık veren ve ey kapıları açan Allah'ım. Rızkımı genişlet.", source: "Esmâü'l-Hüsnâ Zikri" },
            { id: 'r10', title: "Çarşı Pazar Duası", arabic: "لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، يُحْيِي وَيُمِيتُ وَهُوَ حَيٌّ لَا يَمُوتُ، بِيَدِهِ الْخَيْرُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ", turkish: "Lâ ilâhe illallâhu vahdehû lâ şerîke leh, lehül mülkü ve lehül hamdü yuhyî ve yumîtu ve hüve hayyun lâ yemût.", meaning: "Allah'tan başka ilah yoktur. Mülk O'nundur, hamd O'nadır. O diriltir ve öldürür.", source: "Tirmizî" }
        ]
    },
    {
        id: 'sifa',
        title: '2. Şifa ve Sağlık',
        icon: Heart,
        duas: [
            { id: 's1', title: "Hz. Eyyüb'ün Duası", arabic: "رَبِّ اَنّ۪ي مَسَّنِيَ الضُّرُّ وَاَنْتَ اَرْحَمُ الرَّاحِم۪ينَۚ", turkish: "Rabbi ennî messeniye'd-durru ve ente erhamu'r-râhimîn.", meaning: "Başıma bu dert geldi. Sen, merhametlilerin en merhametlisisin.", source: "Enbiyâ Suresi, 83" },
            { id: 's2', title: "Peygamberimizin Şifa Duası", arabic: "اَللّٰهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَأْسَ، اشْفِ أَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا", turkish: "Allahümme Rabben-nâsi ezhibil-be'se işfi ve ente'ş-şâfî lâ şifâe illâ şifâüke.", meaning: "Ey insanların Rabbi! Bu hastalığı gider. Şifa ver, çünkü şifa verici sensin. Senin vereceğin şifadan başka şifa yoktur.", source: "Buhârî, Tıbb, 37" },
            { id: 's3', title: "Ağrı İçin Okunacak Dua", arabic: "أَعُوذُ بِاللّٰهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ", turkish: "Eûzü billâhi ve kudretihî min şerri mâ ecidü ve uhâziru.", meaning: "Hissettiğim ve sakındığım acının şerrinden Allah'ın izzet ve kudretine sığınırım. (7 defa ağrıyan yere el konularak okunur)", source: "Müslim, Selâm, 67" },
            { id: 's4', title: "Şifa Ayeti (Tevbe)", arabic: "وَيَشْفِ صُدُورَ قَوْمٍ مُؤْمِن۪ينَۙ", turkish: "Ve yeşfi sudûra kavmin mü'minîn.", meaning: "Allah mümin bir topluluğun kalplerine şifa versin.", source: "Tevbe Suresi, 14" },
            { id: 's5', title: "Şifa Ayeti (Şuara)", arabic: "وَاِذَا مَرِضْتُ فَهُوَ يَشْف۪ينِ", turkish: "Ve izâ maridtu fehuve yeşfîn.", meaning: "Hastalandığım zaman bana şifa veren O'dur.", source: "Şuara Suresi, 80" },
            { id: 's6', title: "Fâtiha Suresi", arabic: "اَلْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِينَ ۝ اَلرَّحْمٰنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ", turkish: "Elhamdülillâhi Rabbil Âlemîn, Er-Rahmânir-Rahîm, Mâliki yevmiddîn...", meaning: "Fâtiha Suresi her derde deva, her hastalığa şifadır.", source: "Buhârî, Tıbb, 33" },
            { id: 's7', title: "Cebrail'in (a.s.) Duası", arabic: "بِسْمِ اللّٰهِ أَرْقِيكَ مِنْ كُلِّ شَيْءٍ يُؤْذِيكَ، مِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ، اللّٰهُ يَشْفِيكَ، بِسْمِ اللّٰهِ أَرْقِيكَ", turkish: "Bismillâhi erkîke min külli şey'in yu'zîke, min şerri külli nefsin ev ayni hâsidin Allâhu yeşfîke.", meaning: "Allah'ın adıyla sana okurum. Sana eziyet veren her şeyden, her nefisten ve hasetçinin gözünden Allah şifa versin.", source: "Müslim, Selâm, 40" },
            { id: 's8', title: "Hastayı Ziyaret Duası", arabic: "أَسْأَلُ اللّٰهَ الْعَظِيمَ رَبَّ الْعَرْشِ الْعَظِيمِ أَنْ يَشْفِيَكَ", turkish: "Es'elüllâhel-azîm, rabbel-arşil-azîm en yeşfiyeke.", meaning: "Büyük Allah'tan, büyük Arş'ın Rabbinden sana şifa vermesini isterim.", source: "Ebû Dâvûd, Cenâiz, 8" },
            { id: 's9', title: "Ruhsal Sıkıntı ve Vesvese", arabic: "أَعُوذُ بِاللّٰهِ مِنَ الشَّيْطَانِ الرَّجِيمِ", turkish: "Eûzü billâhi mineş-şeytânir-racîm.", meaning: "Kovulmuş şeytandan Allah'a sığınırım.", source: "Nahl Suresi, 98" },
            { id: 's10', title: "Yâ Şâfî Zikri", arabic: "يَا شَافِي يَا اللّٰهُ", turkish: "Yâ Şâfî, Yâ Allah.", meaning: "Ey şifa veren Allah. (391 defa okunması tavsiye edilir).", source: "Esmâü'l-Hüsnâ" }
        ]
    },
    {
        id: 'sikinti',
        title: '3. Sıkıntı ve Keder',
        icon: CloudRain,
        duas: [
            { id: 'k1', title: "İnşirah Suresi", arabic: "أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ ۝ وَوَضَعْنَا عَنْكَ وِزْرَكَ ۝ الَّذِي أَنْقَضَ ظَهْرَكَ ۝ وَرَفَعْنَا لَكَ ذِكْرَكَ ۝ فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا", turkish: "Elem neşrah leke sadrak. Ve vada'nâ anke vizrak. Ellezî enkada zahrak. Ve rafa'nâ leke zikrak. Fe inne meal usri yusrâ. İnne meal usri yusrâ.", meaning: "Biz senin göğsünü açıp genişletmedik mi? Şüphesiz güçlükle beraber bir kolaylık vardır.", source: "İnşirah Suresi, 1-6" },
            { id: 'k2', title: "Hz. Yunus'un Duası", arabic: "لَٓا اِلٰهَ اِلَّٓا اَنْتَ سُبْحَانَكَ اِنّ۪ي كُنْتُ مِنَ الظَّالِم۪ينَ", turkish: "Lâ ilâhe illâ ente subhâneke innî kuntu minezzâlimîn.", meaning: "Senden başka ilâh yoktur. Seni her türlü noksanlıktan tenzih ederim. Gerçekten ben kendine zulmedenlerden oldum.", source: "Enbiyâ Suresi, 87" },
            { id: 'k3', title: "Sıkıntı Anında (Hayy Kayyum)", arabic: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ", turkish: "Yâ Hayyu yâ Kayyûm! Bi rahmetike esteğîsu.", meaning: "Ey Hayy ve Kayyûm olan Allah'ım! Rahmetinle yardımını talep ediyorum.", source: "Tirmizî, Deavât, 92" },
            { id: 'k4', title: "Hasbunallah Duası", arabic: "حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَك۪يلُ", turkish: "Hasbunallâhu ve ni'mel vekîl.", meaning: "Allah bize yeter, O ne güzel vekildir.", source: "Âl-i İmrân Suresi, 173" },
            { id: 'k5', title: "Lâ Havle Duası", arabic: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ", turkish: "Lâ havle ve lâ kuvvete illâ billâh.", meaning: "Güç ve kuvvet ancak Allah'tadır. (Cennet hazinelerinden bir hazinedir).", source: "Buhârî" },
            { id: 'k6', title: "Üzüntü Duası", arabic: "اَللّٰهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَأَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ، وَأَعُوذُ بِكَ مِنَ الْجُبْنِ وَالْبُخْلِ، وَأَعُوذُ بِكَ مِنْ غَلَبَةِ الدَّيْنِ وَقَهْرِ الرِّجَالِ", turkish: "Allahümme innî eûzü bike minel-hemmi vel-hazen ve eûzü bike minel-aczi vel-kesel ve eûzü bike minel-cubni vel-buhl.", meaning: "Allah'ım! Kederden, üzüntüden, acizlikten ve tembellikten sana sığınırım.", source: "Buhârî, Deavât, 36" },
            { id: 'k7', title: "Sıkıntının Gitmesi İçin", arabic: "لَا إِلٰهَ إِلَّا اللّٰهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلٰهَ إِلَّا اللّٰهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لَا إِلٰهَ إِلَّا اللّٰهُ رَبُّ السَّمَاوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ", turkish: "Lâ ilâhe illallâhül azîmül halîm, lâ ilâhe illallâhü rabbül arşil azîm, lâ ilâhe illallâhü rabbüs-semâvâti ve rabbül ardi.", meaning: "Azamet ve hilim sahibi olan Allah'tan başka ilah yoktur. Büyük Arş'ın Rabbi Allah'tan başka ilah yoktur.", source: "Buhârî, Deavât, 27" },
            { id: 'k8', title: "Duhâ Suresi", arabic: "وَالضُّحٰى ۝ وَاللَّيْلِ إِذَا سَجٰى ۝ مَا وَدَّعَكَ رَبُّكَ وَمَا قَلٰى", turkish: "Ved-duhâ vel-leyli izâ secâ. Mâ veddeake rabbüke ve mâ kalâ.", meaning: "Rabbin seni terk etmedi ve sana darılmadı. (Teselli için okunur).", source: "Duhâ Suresi, 1-3" },
            { id: 'k9', title: "Rahmet Duası", arabic: "اَللّٰهُمَّ رَحْمَتَكَ أَرْجُو فَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ، وَأَصْلِحْ لِي شَأْنِي كُلَّهُ، لَا إِلٰهَ إِلَّا أَنْتَ", turkish: "Allahümme rahmeteke ercû felâ tekilnî ilâ nefsî tarfete aynin, ve aslih lî şe'nî küllehû.", meaning: "Allah'ım! Rahmetini umuyorum. Beni göz açıp kapayıncaya kadar bile olsa nefsime bırakma.", source: "Ebû Dâvûd, Edeb, 101" },
            { id: 'k10', title: "Sabır İçin", arabic: "رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا وَانْصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ", turkish: "Rabbenâ efriğ aleynâ sabran ve sebbit ekdâmenâ vensurnâ alel kavmil kâfirîn.", meaning: "Rabbimiz! Üzerimize sabır yağdır ve ayaklarımızı sabit kıl.", source: "Bakara Suresi, 250" }
        ]
    },
    {
        id: 'nazar',
        title: '4. Nazar ve Korunma',
        icon: Shield,
        duas: [
            { id: 'n1', title: "Nazar Ayeti", arabic: "وَإِنْ يَكَادُ الَّذِينَ كَفَرُوا لَيُزْلِقُونَكَ بِأَبْصَارِهِمْ لَمَّا سَمِعُوا الذِّكْرَ وَيَقُولُونَ إِنَّهُ لَمَجْنُونٌ ۝ وَمَا هُوَ إِلَّا ذِكْرٌ لِلْعَالَمِينَ", turkish: "Ve in yekâdullezîne keferû leyuzlikûneke biebsârihim lemmâ semiuz-zikra ve yekûlûne innehû lemecnûn.", meaning: "Şüphesiz inkâr edenler Zikr'i (Kur'an'ı) duydukları zaman neredeyse seni gözleriyle devireceklerdi.", source: "Kalem Suresi, 51-52" },
            { id: 'n2', title: "Felak Suresi", arabic: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ", turkish: "Kul e'ûzu bi-Rabbil-felak. Min şerri mâ halak...", meaning: "De ki: Yarattığı şeylerin şerrinden sabahın Rabbine sığınırım.", source: "Felak Suresi, 1-2" },
            { id: 'n3', title: "Nâs Suresi", arabic: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلٰهِ النَّاسِ", turkish: "Kul e'ûzu bi-Rabbin-nâs. Melikin-nâs. İlâhin-nâs...", meaning: "De ki: İnsanların Rabbine sığınırım.", source: "Nâs Suresi, 1-3" },
            { id: 'n4', title: "Korunma Duası", arabic: "أَعُوذُ بِكَلِمَاتِ اللّٰهِ التَّامَّةِ مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ", turkish: "Eûzü bi-kelimâtillâhi't-tâmmeti min külli şeytânin ve hâmmetin ve min külli aynin lâmmeh.", meaning: "Her türlü şeytandan, zararlı haşerattan ve kem gözden Allah'ın tam kelimelerine sığınırım.", source: "Buhârî, Enbiyâ, 10" },
            { id: 'n5', title: "Ayetel Kürsî", arabic: "اَللّٰهُ لَا إِلٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ، لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ", turkish: "Allâhü lâ ilâhe illâ hüvel hayyül kayyûm, lâ te'huzuhû sinetün ve lâ nevm...", meaning: "O'ndan başka ilah yoktur; O, hayydır, kayyûmdur. (Koruyucudur)", source: "Bakara Suresi, 255" },
            { id: 'n6', title: "Mâşâallah Duası", arabic: "مَا شَاءَ اللّٰهُ لَا قُوَّةَ إِلَّا بِاللّٰهِ", turkish: "Mâşâallâh lâ kuvvete illâ billâh.", meaning: "Allah'ın dilediği olur. Kuvvet ancak Allah'tandır. (Beğenilen bir şeye bakınca okunur).", source: "Kehf Suresi, 39" },
            { id: 'n7', title: "Çocukları Koruma", arabic: "أُعِيذُكُمَا بِكَلِمَاتِ اللّٰهِ التَّامَّةِ مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ", turkish: "Üîzükümâ bi-kelimâtillâhi't-tâmmeti min külli şeytânin ve hâmmetin ve min külli aynin lâmmeh.", meaning: "Her türlü şeytandan ve kem gözden sizi Allah'ın tam kelimelerine emanet ediyorum.", source: "Buhârî, Enbiyâ, 10" },
            { id: 'n8', title: "Sabah Akşam Korunma", arabic: "بِسْمِ اللّٰهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ", turkish: "Bismillâhillezi lâ yedurru measmihî şey'ün fil ardi ve lâ fis-semâi ve hüves-semîul alîm.", meaning: "İsmiyle yerde ve gökte hiçbir şeyin zarar veremediği Allah'ın adıyla.", source: "Tirmizî, Deavât, 13" },
            { id: 'n9', title: "Evden Çıkarken", arabic: "بِسْمِ اللّٰهِ تَوَكَّلْتُ عَلَى اللّٰهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ", turkish: "Bismillâhi tevekkeltü alallâhi ve lâ havle ve lâ kuvvete illâ billâh.", meaning: "Allah'ın adıyla, Allah'a tevekkül ettim.", source: "Tirmizî" },
            { id: 'n10', title: "Şeytandan Sığınma", arabic: "رَبِّ أَعُوذُ بِكَ مِنْ هَمَزَاتِ الشَّيَاطِينِ ۝ وَأَعُوذُ بِكَ رَبِّ أَنْ يَحْضُرُونِ", turkish: "Rabbi eûzü bike min hemezâtiş-şeyâtîn. Ve eûzü bike rabbi en yahdurûn.", meaning: "Rabbim! Şeytanların kışkırtmalarından ve yanımda bulunmalarından sana sığınırım.", source: "Mü'minûn Suresi, 97-98" }
        ]
    },
    {
        id: 'tovbe',
        title: '5. Tövbe ve İstiğfar',
        icon: RefreshCcw,
        duas: [
            { id: 't1', title: "Seyyidül İstiğfar", arabic: "اَللّٰهُمَّ أَنْتَ رَبِّي لَا إِلٰهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ", turkish: "Allahümme ente Rabbî lâ ilâhe illâ ente halaktenî ve ene abduke...", meaning: "Allah'ım! Sen benim Rabbimsin. Senden başka ilah yoktur. Beni Sen yarattın.", source: "Buhârî, Deavât, 2" },
            { id: 't2', title: "Hz. Adem'in Tövbesi", arabic: "رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ", turkish: "Rabbenâ zalemnâ enfusenâ ve in lem tağfir lenâ ve terhamnâ lenekûnenne minel hâsirîn.", meaning: "Rabbimiz! Biz kendimize zulmettik. Eğer bizi bağışlamazsan hüsrana uğrayanlardan oluruz.", source: "A'râf Suresi, 23" },
            { id: 't3', title: "Kısa İstiğfar", arabic: "أَسْتَغْفِرُ اللّٰهَ وَأَتُوبُ إِلَيْهِ", turkish: "Estağfirullahe ve etûbu ileyh.", meaning: "Allah'tan bağışlanma dilerim ve O'na tövbe ederim.", source: "Müslim" },
            { id: 't4', title: "Bağışlanma Duası", arabic: "رَبَّنَا فَاغْفِرْ لَنَا ذُنُوبَنَا وَكَفِّرْ عَنَّا سَيِّئَاتِنَا", turkish: "Rabbenâ fağfir lenâ zunûbenâ ve keffir annâ seyyiâtinâ.", meaning: "Rabbimiz! Günahlarımızı bağışla, kötülüklerimizi ört.", source: "Âl-i İmrân Suresi, 193" },
            { id: 't5', title: "Namaz Sonrası İstiğfar", arabic: "أَسْتَغْفِرُ اللّٰهَ الْعَظِيمَ الْكَرِيمَ الَّذِي لَا إِلٰهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ", turkish: "Estağfirullâhel-azîm el-kerîm ellezî lâ ilâhe illâ hû el-hayyel kayyûm ve etûbü ileyh.", meaning: "Azamet ve kerem sahibi, kendisinden başka ilah olmayan Allah'tan mağfiret dilerim.", source: "Tirmizî" },
            { id: 't6', title: "Tövbe Duası (Peygamberimiz)", arabic: "اَللّٰهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي", turkish: "Allahümme inneke afüvvün tuhibbül afve fa'fu annî.", meaning: "Allah'ım! Sen çok affedicisin, affetmeyi seversin, beni de affet.", source: "Tirmizî" },
            { id: 't7', title: "Sübhânallah İstiğfarı", arabic: "سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ، أَسْتَغْفِرُ اللّٰهَ وَأَتُوبُ إِلَيْهِ", turkish: "Sübhânallâhi ve bi-hamdihî, estağfirullâhe ve etûbü ileyh.", meaning: "Allah'ı hamd ile tesbih ederim, O'ndan bağışlanma diler ve O'na tövbe ederim.", source: "Buhârî" },
            { id: 't8', title: "Rahmet Duası", arabic: "رَبَّنَا لَا تُؤَاخِذْنَا إِنْ نَسِينَا أَوْ أَخْطَأْنَا", turkish: "Rabbenâ lâ tuâhiznâ in nesînâ ev ahta'nâ.", meaning: "Rabbimiz! Unutur veya hataya düşersek bizi sorumlu tutma.", source: "Bakara Suresi, 286" },
            { id: 't9', title: "İçten Tövbe (Tahrîm)", arabic: "تُوبُوا إِلَى اللّٰهِ تَوْبَةً نَصُوحًا", turkish: "Tûbû ilallâhi tevbeten nasûhâ.", meaning: "İçten ve samimi bir tövbe ile Allah'a dönün.", source: "Tahrîm Suresi, 8" },
            { id: 't10', title: "Zalimlerden Olmaktan Sığınma", arabic: "رَبَّنَا لَا تَجْعَلْنَا مَعَ الْقَوْمِ الظَّالِمِينَ", turkish: "Rabbenâ lâ tec'alnâ meal kavmiz-zâlimîn.", meaning: "Rabbimiz! Bizi zalimler topluluğu ile beraber bulundurma.", source: "A'râf Suresi, 47" }
        ]
    },
    {
        id: 'sinav',
        title: '6. Zihin ve Başarı',
        icon: Brain,
        duas: [
            { id: 'z1', title: "Zihin Açıklığı (Hz. Musa)", arabic: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", turkish: "Rabbişrah lî sadrî ve yessir lî emrî.", meaning: "Rabbim! Göğsümü genişlet, işimi kolaylaştır.", source: "Tâhâ Suresi, 25-26" },
            { id: 'z2', title: "İlim Artırma", arabic: "رَبِّ زِدْنِي عِلْمًا", turkish: "Rabbi zidnî ilmen ve fehmen.", meaning: "Rabbim! İlmimi ve anlayışımı artır.", source: "Tâhâ Suresi, 114" },
            { id: 'z3', title: "Dil Bağının Çözülmesi", arabic: "وَاحْلُلْ عُقْدَةً مِنْ لِسَانِي يَفْقَهُوا قَوْلِي", turkish: "Vahlul ukdeten min lisânî yefkahû kavlî.", meaning: "Dilimdeki düğümü çöz ki sözümü anlasınlar.", source: "Tâhâ Suresi, 27-28" },
            { id: 'z4', title: "Unutkanlığa Karşı", arabic: "سَنُقْرِئُكَ فَلَا تَنْسٰىۙ", turkish: "Senukriuke felâ tensâ.", meaning: "Sana okutacağız da asla unutmayacaksın.", source: "A'lâ Suresi, 6" },
            { id: 'z5', title: "Sınav Heyecanı İçin", arabic: "رَبِّ يَسِّرْ وَلَا تُعَسِّرْ، رَبِّ تَمِّمْ بِالْخَيْرِ", turkish: "Rabbi yessir ve lâ tuassir, Rabbi temmim bil hayr.", meaning: "Rabbim! Kolaylaştır zorlaştırma, Rabbim hayırla sonuçlandır.", source: "Dua" },
            { id: 'z6', title: "İşlerin Rast Gitmesi", arabic: "اَللّٰهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا", turkish: "Allahümme lâ sehle illâ mâ cealtehû sehlan ve ente tec'alul hazne izâ şi'te sehlan.", meaning: "Allah'ım! Senin kolay kıldığından başka kolay yoktur. Sen dilediğinde zoru kolay kılarsın.", source: "İbni Hibbân" },
            { id: 'z7', title: "Başarı İçin (İsrâ)", arabic: "رَبِّ أَدْخِلْنِي مُدْخَلَ صِدْقٍ وَأَخْرِجْنِي مُخْرَجَ صِدْقٍ وَاجْعَلْ لِي مِنْ لَدُنْكَ سُلْطَانًا نَصِيرًا", turkish: "Rabbi edhilnî müdhale sıdkın ve ahricnî muhrace sıdkın vec'al lî min ledunke sultânen nasîrâ.", meaning: "Rabbim! Gireceğim yere dürüstlükle girmemi, çıkacağım yerden de dürüstlükle çıkmamı sağla. Bana katından yardımcı bir güç ver.", source: "İsrâ Suresi, 80" },
            { id: 'z8', title: "Anlayış Duası", arabic: "يَا فَتَّاحُ يَا عَلِيمُ افْتَحْ لَنَا خَيْرَ الْبَابِ", turkish: "Yâ Fettâh, Yâ Alîm, iftah lenâ hayral bâb.", meaning: "Ey her şeyi açan ve her şeyi bilen Allah'ım, bize hayır kapılarını aç.", source: "Esmâü'l-Hüsnâ" },
            { id: 'z9', title: "Hayırlı İlim", arabic: "اَللّٰهُمَّ انْفَعْنِي بِمَا عَلَّمْتَنِي وَعَلِّمْنِي مَا يَنْفَعُنِي وَزِدْنِي عِلْمًا", turkish: "Allahümmenfa'nî bimâ allemtenî ve allimnî mâ yenfeunî ve zidnî ilmâ.", meaning: "Allah'ım! Öğrettiklerinle beni faydalandır, bana fayda verecek ilmi öğret ve ilmimi artır.", source: "Tirmizî, Deavât, 129" },
            { id: 'z10', title: "Kalem Suresi (Başarı)", arabic: "نٓ ۚ وَالْقَلَمِ وَمَا يَسْطُرُونَ", turkish: "Nûn, vel kalemi ve mâ yesturûn.", meaning: "Nûn. Kaleme ve satır satır yazdıklarına andolsun.", source: "Kalem Suresi, 1" }
        ]
    },
    {
        id: 'aile',
        title: '7. Aile ve Huzur',
        icon: User,
        duas: [
            { id: 'a1', title: "Eş ve Çocuklar İçin", arabic: "رَبَّنَا هَبْ لَنَا مِنْ اَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ اَعْيُنٍ", turkish: "Rabbenâ heb lenâ min ezvâcinâ ve zürriyyâtinâ kurrate a'yunin.", meaning: "Rabbimiz! Bize gözümüzü aydınlatacak eşler ve zürriyetler bağışla.", source: "Furkan Suresi, 74" },
            { id: 'a2', title: "Anne Baba Duası", arabic: "رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ", turkish: "Rabbigfirlî ve livâlideyye.", meaning: "Rabbim! Beni ve anne babamı bağışla.", source: "Nûh Suresi, 28" },
            { id: 'a3', title: "Hayırlı Evlat (Hz. Zekeriya)", arabic: "رَبِّ هَبْ لِي مِنْ لَدُنْكَ ذُرِّيَّةً طَيِّبَةً", turkish: "Rabbi heb lî min ledunke zurriyyeten tayyibeh.", meaning: "Rabbim! Bana katından temiz bir nesil bahşet.", source: "Âl-i İmrân Suresi, 38" },
            { id: 'a4', title: "Aile Huzuru (İbrahim)", arabic: "رَبِّ اجْعَلْن۪ي مُق۪يمَ الصَّلٰوةِ وَمِنْ ذُرِّيَّت۪ي", turkish: "Rabbic'alnî mukîmes salâti ve min zurriyyetî.", meaning: "Rabbim! Beni ve soyumu namazı dosdoğru kılanlardan eyle.", source: "İbrahim Suresi, 40" },
            { id: 'a5', title: "Anne Babaya Merhamet", arabic: "رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا", turkish: "Rabbi-rhamhümâ kemâ rabbeyânî sağîrâ.", meaning: "Rabbim! Onlar beni küçükken nasıl terbiye ettilerse, sen de onlara merhamet et.", source: "İsrâ Suresi, 24" },
            { id: 'a6', title: "Salih Evlat İsteği", arabic: "رَبِّ هَبْ لِي مِنَ الصَّالِحِينَ", turkish: "Rabbi heb lî mines-sâlihîn.", meaning: "Rabbim! Bana salihlerden olacak bir evlat bağışla.", source: "Sâffât Suresi, 100" },
            { id: 'a7', title: "Aile İçi Muhabbet", arabic: "يَا وَدُودُ", turkish: "Yâ Vedûd.", meaning: "Ey çok seven ve sevdiren Allah'ım. Aramızdaki muhabbeti artır.", source: "Esmâü'l-Hüsnâ" },
            { id: 'a8', title: "Şükreden Aile Olmak", arabic: "رَبِّ أَوْزِعْنِي أَنْ أَشْكُرَ نِعْمَتَكَ الَّتِي أَنْعَمْتَ عَلَيَّ وَعَلَى وَالِدَيَّ", turkish: "Rabbi evzi'nî en eşküra ni'metekelletî en'amte aleyye ve alâ vâlideyye.", meaning: "Rabbim! Bana ve ana-babama verdiğin nimete şükretmemi nasip et.", source: "Ahkâf Suresi, 15" },
            { id: 'a9', title: "Çocukların Korunması", arabic: "أُعِيذُكُمَا بِكَلِمَاتِ اللّٰهِ التَّامَّةِ مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ", turkish: "Üîzükümâ bi-kelimâtillâhi't-tâmmeti min külli şeytânin ve hâmmetin ve min külli aynin lâmmeh.", meaning: "Her türlü şeytandan ve kem gözden sizi Allah'ın tam kelimelerine emanet ediyorum.", source: "Buhârî, Enbiyâ, 10" },
            { id: 'a10', title: "Evliliğin Hayırlı Olması", arabic: "اَللّٰهُمَّ بَارِكْ لِي فِي أَهْلِي وَبَارِكْ لِأَهْلِي فِيَّ", turkish: "Allahümme bârik lî fî ehlî ve bârik liehlî fiyye.", meaning: "Allah'ım! Eşimi bana, beni eşime mübarek (hayırlı) kıl.", source: "İbni Mâce, Nikâh, 27" }
        ]
    },
    {
        id: 'gunluk',
        title: '8. Günlük Dualar',
        icon: Sun,
        duas: [
            { id: 'g1', title: "Uyanınca", arabic: "اَلْحَمْدُ لِلّٰهِ الَّذِي اَحْيَانَا بَعْدَ مَا اَمَاتَنَا وَاِلَيْهِ النُّشُورُ", turkish: "Elhamdülillâhillezi ahyânâ ba'de mâ emâtenâ ve ileyhin-nüşûr.", meaning: "Bizi öldürdükten (uyuttuktan) sonra dirilten Allah'a hamdolsun.", source: "Buhârî" },
            { id: 'g2', title: "Yemek Duası", arabic: "اَلْحَمْدُ لِلّٰهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مِنَ الْمُسْلِمِينَ", turkish: "Elhamdülillâhillezi et'amenâ ve sekânâ ve cealenâ minel müslimîn.", meaning: "Bizi doyuran, içiren ve Müslüman kılan Allah'a hamdolsun.", source: "Tirmizî" },
            { id: 'g3', title: "Eve Girerken", arabic: "اَللّٰهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ الْمَوْلَجِ وَخَيْرَ الْمَخْرَجِ", turkish: "Allahümme innî es'elüke hayra'l-mevleci ve hayra'l-mahreci.", meaning: "Allah'ım! Senden girişin ve çıkışın hayırlısını dilerim.", source: "Ebû Dâvûd" },
            { id: 'g4', title: "Aynaya Bakınca", arabic: "اَللّٰهُمَّ كَمَا حَسَّنْتَ خَلْقِي فَحَسِّنْ خُلُقِي", turkish: "Allahümme kemâ hassente halkî fehassin hulukî.", meaning: "Allah'ım! Yaratılışımı güzel yaptığın gibi ahlakımı da güzelleştir.", source: "İbni Hibbân" },
            { id: 'g5', title: "Tuvalete Girerken", arabic: "اَللّٰهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ", turkish: "Allahümme innî eûzü bike minel hubsi vel habâis.", meaning: "Allah'ım! Pislikten ve zararlı varlıkların şerrinden sana sığınırım.", source: "Buhârî" },
            { id: 'g6', title: "Tuvaletten Çıkınca", arabic: "غُفْرَانَكَ، اَلْحَمْدُ لِلّٰهِ الَّذِي أَذْهَبَ عَنِّي الْأَذَى وَعَافَانِي", turkish: "Gufrâneke, Elhamdülillâhillezi ezhebe annil ezâ ve âfânî.", meaning: "Affını dilerim. Benden eziyeti gideren ve bana afiyet veren Allah'a hamdolsun.", source: "İbni Mâce" },
            { id: 'g7', title: "Elbise Giyerken", arabic: "اَلْحَمْدُ لِلّٰهِ الَّذِي كَسَانِي هٰذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ", turkish: "Elhamdülillâhillezi kesânî hâzâ ve razakanîhi min ğayri havlin minnî ve lâ kuvvetin.", meaning: "Benim gücüm ve kuvvetim olmaksızın bunu bana giydiren ve rızık veren Allah'a hamdolsun.", source: "Ebû Dâvûd" },
            { id: 'g8', title: "Camiye Girerken", arabic: "اَللّٰهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ", turkish: "Allâhümmeftah lî ebvâbe rahmetike.", meaning: "Allah'ım! Bana rahmet kapılarını aç.", source: "Müslim" },
            { id: 'g9', title: "Camiden Çıkarken", arabic: "اَللّٰهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ", turkish: "Allâhümme innî es'elüke min fadlike.", meaning: "Allah'ım! Senden lütfunu ve ihsanını isterim.", source: "Müslim" },
            { id: 'g10', title: "Uyumadan Önce", arabic: "بِاسْمِكَ اللّٰهُمَّ أَمُوتُ وَأَحْيَا", turkish: "Bismikellâhümme emûtü ve ahyâ.", meaning: "Allah'ım! Senin isminle ölür (uyur) ve dirilirim (uyanırım).", source: "Buhârî" }
        ]
    },
    {
        id: 'namaz',
        title: '9. Namaz Sure ve Duaları',
        icon: Navigation,
        duas: [
            { id: 'nm1', title: "Sübhaneke", arabic: "سُبْحَانَكَ اللّٰهُمَّ وَبِحَمْدِكَ وَتَبَارَكَ اسْمُكَ وَتَعَالَى جَدُّكَ وَلَا إِلٰهَ غَيْرُكَ", turkish: "Sübhânekellâhümme ve bi hamdik, ve tebârekesmük, ve teâlâ ceddük, ve lâ ilâhe ğayruk.", meaning: "Allah'ım! Sen eksik sıfatlardan pak ve uzaksın. Seni daima böyle tenzih eder ve överim.", source: "Namaz Tesbihi" },
            { id: 'nm2', title: "Ettehiyyatü", arabic: "اَلتَّحِيَّاتُ لِلّٰهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، اَلسَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللّٰهِ وَبَرَكَاتُهُ", turkish: "Ettehiyyâtu lillâhi vessalevâtu vettayyibât, esselâmu aleyke eyyühen-nebiyyü ve rahmetullâhi ve berakâtüh...", meaning: "Dil ile, beden ve mal ile yapılan bütün ibadetler Allah'adır.", source: "Teşehhüd" },
            { id: 'nm3', title: "Allahümme Salli", arabic: "اَللّٰهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ", turkish: "Allâhümme salli alâ Muhammedin ve alâ âli Muhammed...", meaning: "Allah'ım! Muhammed'e ve Muhammed'in âline rahmet eyle.", source: "Salavat" },
            { id: 'nm4', title: "Allahümme Bârik", arabic: "اَللّٰهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ", turkish: "Allâhümme bârik alâ Muhammedin ve alâ âli Muhammed...", meaning: "Allah'ım! Muhammed'e ve Muhammed'in âline bereket ver.", source: "Salavat" },
            { id: 'nm5', title: "Rabbenâ Âtinâ", arabic: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", turkish: "Rabbenâ âtinâ fid-dunyâ haseneten ve fil-âhirati haseneten vekınâ azâben-nâr.", meaning: "Rabbimiz! Bize dünyada da iyilik ver, ahirette de iyilik ver ve bizi ateş azabından koru.", source: "Bakara Suresi, 201" },
            { id: 'nm6', title: "Rabbenâğfirli", arabic: "رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ", turkish: "Rabbenâğfirlî ve li-vâlideyye ve lil-mü'minîne yevme yekûmül hisâb.", meaning: "Rabbimiz! Hesap kurulacağı gün beni, anamı, babamı ve müminleri bağışla.", source: "İbrahim Suresi, 41" },
            { id: 'nm7', title: "Kunut Duaları 1", arabic: "اَللّٰهُمَّ إِنَّا نَسْتَعِينُكَ وَنَسْتَغْفِرُكَ وَنَسْتَهْدِيكَ وَنُؤْمِنُ بِكَ وَنَتُوبُ إِلَيْكَ", turkish: "Allâhümme innâ nesteînuke ve nestağfiruke ve nestehdîke ve nü'minü bike ve netûbü ileyk...", meaning: "Allah'ım! Senden yardım isteriz, günahlarımızı bağışlamanı isteriz.", source: "Vitir Namazı" },
            { id: 'nm8', title: "Kunut Duaları 2", arabic: "اَللّٰهُمَّ إِيَّاكَ نَعْبُدُ وَلَكَ نُصَلِّي وَنَسْجُدُ وَإِلَيْكَ نَسْعَى وَنَحْفِدُ", turkish: "Allâhümme iyyâke na'büdü ve leke nusallî ve nescüdü ve ileyke nes'â ve nahfid...", meaning: "Allah'ım! Biz yalnız sana kulluk ederiz. Namazı yalnız senin için kılarız.", source: "Vitir Namazı" },
            { id: 'nm9', title: "Âmentü", arabic: "آمَنْتُ بِاللّٰهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ وَالْيَوْمِ الْآخِرِ وَبِالْقَدَرِ خَيْرِهِ وَشَرِّهِ مِنَ اللّٰهِ تَعَالَى", turkish: "Âmentü billâhi ve melâiketihî ve kütübihî ve rusülihî vel-yevmil âhiri ve bil-kaderi hayrihî ve şerrihî minellâhi teâlâ.", meaning: "Allah'a, meleklerine, kitaplarına, peygamberlerine, ahiret gününe ve kadere iman ettim.", source: "İman Esasları" },
            { id: 'nm10', title: "Ezan Duası", arabic: "اَللّٰهُمَّ رَبَّ هٰذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ", turkish: "Allâhümme Rabbe hâzihi'd-da'veti't-tâmmeh ves-salâtil kâimeh âti Muhammedenil vesîlete vel fadîleh...", meaning: "Ey bu tam davetin ve kılınacak namazın Rabbi olan Allah'ım!", source: "Buhârî, Ezân, 8" }
        ]
    },
    {
        id: 'hacet',
        title: '10. Hacet ve İstek',
        icon: Star,
        duas: [
            { id: 'h1', title: "Hacet Duası", arabic: "لَا إِلٰهَ إِلَّا اللّٰهُ الْحَلِيمُ الْكَرِيمُ، سُبْحَانَ اللّٰهِ رَبِّ الْعَرْشِ الْعَظِيمِ", turkish: "Lâ ilâhe illallâhü'l-halîmü'l-kerîm. Sübhânallâhi Rabbi'l-arşi'l-azîm...", meaning: "Halîm ve Kerîm olan Allah'tan başka ilah yoktur. Büyük Arş'ın Rabbi Allah'ı tenzih ederim.", source: "Tirmizî, Vitir, 17" },
            { id: 'h2', title: "İsm-i Azam Duası", arabic: "اَللّٰهُمَّ إِنِّي أَسْأَلُكَ بِأَنِّي لَكَ الْحَمْدُ لَا إِلٰهَ إِلَّا أَنْتَ", turkish: "Allahümme inni es'elüke bi-ennî leke'l-hamdü lâ ilâhe illâ ente...", meaning: "Allah'ım! Hamd ancak sanadır, senden başka ilah yoktur. Senden istiyorum.", source: "Ebû Dâvûd" },
            { id: 'h3', title: "Zor İşlerin Kolaylaşması", arabic: "اَللّٰهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا", turkish: "Allâhumme lâ sehle illâ mâ cealtehû sehlan ve ente tecalul hazne izâ şi'te sehlan.", meaning: "Allah'ım! Senin kolay kıldığından başka kolay yoktur. Sen dilersen zor olanı kolay kılarsın.", source: "İbni Hibbân" },
            { id: 'h4', title: "Salâten Tüncînâ", arabic: "اَللّٰهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ صَلَاةً تُنْجِينَا بِهَا مِنْ جَمِيعِ الْأَهْوَالِ وَالْآفَاتِ", turkish: "Allâhumme salli alâ Seyyidinâ Muhammedin ve alâ âli Seyyidinâ Muhammedin salâten tüncînâ bihâ min-cemî'il-ehvâli vel âfât...", meaning: "Allah'ım! Efendimiz Muhammed'e (s.a.v.) ve onun ehl-i beytine salât et. Bu salât ile bizi bütün korku ve musibetlerden kurtar.", source: "Meşhur Salavat" },
            { id: 'h5', title: "Salâten Tefrîciye", arabic: "اَللّٰهُمَّ صَلِّ صَلَاةً كَامِلَةً وَسَلِّمْ سَلَامًا تَامًّا عَلَى سَيِّدِنَا مُحَمَّدٍ", turkish: "Allâhumme salli salâten kâmileten ve sellim selâmen tâmmen alâ Seyyidinâ Muhammedin...", meaning: "Allah'ım! Efendimiz Muhammed'e kâmil bir salât ve tam bir selâm eyle.", source: "Meşhur Salavat" },
            { id: 'h6', title: "Hz. Yunus'un Duası", arabic: "لَا إِلٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ", turkish: "Lâ ilâhe illâ ente subhâneke innî kuntu minezzâlimîn.", meaning: "Senden başka ilah yoktur. Seni tenzih ederim. Ben zalimlerden oldum.", source: "Enbiyâ Suresi, 87" },
            { id: 'h7', title: "Âdiyât Suresi", arabic: "وَالْعَادِيَاتِ ضَبْحًا ۝ فَالْمُورِيَاتِ قَدْحًا", turkish: "Vel âdiyâti dabhâ. Fel mûriyâti kadhâ...", meaning: "Soluk soluğa koşan atlara andolsun.", source: "Âdiyât Suresi, 1-2" },
            { id: 'h8', title: "Hasbunallah", arabic: "حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيلُ", turkish: "Hasbunallâhu ve ni'mel vekîl.", meaning: "Allah bize yeter, O ne güzel vekildir.", source: "Âl-i İmrân Suresi, 173" },
            { id: 'h9', title: "Hayır Kapılarının Açılması", arabic: "يَا فَتَّاحُ يَا رَزَّاقُ", turkish: "Yâ Fettâh, Yâ Rezzâk.", meaning: "Ey kapıları açan ve rızık veren Allah'ım. Hayır kapılarını aç.", source: "Esmâü'l-Hüsnâ" },
            { id: 'h10', title: "Hacet Namazı Duası", arabic: "اَللّٰهُمَّ إِنِّي أَسْأَلُكَ وَأَتَوَجَّهُ إِلَيْكَ بِنَبِيِّكَ مُحَمَّدٍ نَبِيِّ الرَّحْمَةِ", turkish: "Allahümme innî es'elüke ve eteveccehü ileyke bi-Nebiyyike Muhammedin...", meaning: "Allah'ım! Senden istiyorum ve Peygamberin Muhammed (s.a.v.) ile sana yöneliyorum.", source: "Tirmizî, Deavât, 118" }
        ]
    }
];

export const DuaCollection: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { vibrationEnabled, registerBackHandler, setActiveTab } = useApp();

    const [selectedCategory, setSelectedCategory] = useState<DuaCategory | null>(null);
    const [selectedDua, setSelectedDua] = useState<DuaItem | null>(null);
    const [showCustomView, setShowCustomView] = useState(false);
    const [showFavoritesView, setShowFavoritesView] = useState(false);
    const [selectedCustomDua, setSelectedCustomDua] = useState<CustomDuaItem | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [copied, setCopied] = useState(false);

    // Favorites, display mode, font scale & TTS
    const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteDuaIds());
    const [displayMode, setDisplayMode] = useState<'all' | 'arabic' | 'meal'>('all');
    const [fontScale, setFontScale] = useState<number>(16);
    const [isSpeaking, setIsSpeaking] = useState(false);

    // Custom Duas & Reminder State
    const [customDuas, setCustomDuas] = useState<CustomDuaItem[]>(() => loadCustomDuas());
    const [showEditorModal, setShowEditorModal] = useState(false);
    const [editingDuaId, setEditingDuaId] = useState<string | null>(null);
    const [formTitle, setFormTitle] = useState('');
    const [formText, setFormText] = useState('');
    const [formNote, setFormNote] = useState('');
    const [formReminderEnabled, setFormReminderEnabled] = useState(true);
    const [formDays, setFormDays] = useState<number[]>([5]); // Varsayılan Cuma
    const [formTime, setFormTime] = useState('12:00');
    const [formError, setFormError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [reminderNotice, setReminderNotice] = useState<{ type: 'success' | 'warning'; text: string; showSettings?: boolean } | null>(null);
    const [showPermDialog, setShowPermDialog] = useState(false);
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
    const copiedTimerRef = useRef<number | null>(null);
    const speechPollRef = useRef<number | null>(null);

    const stopSpeechPolling = () => {
        if (speechPollRef.current !== null) {
            window.clearInterval(speechPollRef.current);
            speechPollRef.current = null;
        }
    };

    useEffect(() => {
        try {
            localStorage.setItem(DUA_FAVORITES_KEY, JSON.stringify(favoriteIds));
        } catch {
            // ignore
        }
    }, [favoriteIds]);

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
        if (!selectedDua) {
            stopSpeechPolling();
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                setIsSpeaking(false);
            }
        }
    }, [selectedDua]);

    useEffect(() => {
        if (!reminderNotice) return;
        const t = setTimeout(() => setReminderNotice(null), 4500);
        return () => clearTimeout(t);
    }, [reminderNotice]);

    useEffect(() => {
        return registerBackHandler('dua-navigation', () => {
            if (deleteConfirmId) {
                setDeleteConfirmId(null);
                return true;
            }
            if (showEditorModal) {
                setShowEditorModal(false);
                return true;
            }
            if (selectedCustomDua) {
                setSelectedCustomDua(null);
                notifyAdTransitionOpportunity();
                return true;
            }
            if (showCustomView) {
                setShowCustomView(false);
                notifyAdTransitionOpportunity();
                return true;
            }
            if (selectedDua) {
                setSelectedDua(null);
                if (showFavoritesView) {
                    setSelectedCategory(null);
                }
                notifyAdTransitionOpportunity();
                return true;
            }
            if (showFavoritesView) {
                setShowFavoritesView(false);
                notifyAdTransitionOpportunity();
                return true;
            }
            if (selectedCategory) {
                setSelectedCategory(null);
                notifyAdTransitionOpportunity();
                return true;
            }
            return false;
        });
    }, [registerBackHandler, deleteConfirmId, showEditorModal, selectedCustomDua, showCustomView, showFavoritesView, selectedDua, selectedCategory]);

    const activeReminderCount = customDuas.filter(
        (d) => d.reminder?.enabled && d.reminder.days?.length > 0
    ).length;

    const favoriteDuas = useMemo(() => {
        const items: { cat: DuaCategory; dua: DuaItem }[] = [];
        for (const cat of DUA_LIBRARY) {
            for (const dua of cat.duas) {
                if (favoriteIds.includes(dua.id)) {
                    items.push({ cat, dua });
                }
            }
        }
        return items;
    }, [favoriteIds]);

    const toggleFavoriteDua = (id: string, e?: React.MouseEvent) => {
        e?.stopPropagation();
        setFavoriteIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
        if (vibrationEnabled && navigator.vibrate) navigator.vibrate(15);
    };

    const handleSpeakDua = (dua: DuaItem) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            setReminderNotice({ type: 'warning', text: 'Bu telefonda sesli okuma desteği bulunmuyor.' });
            return;
        }
        stopSpeechPolling();
        if (isSpeaking) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
            return;
        }
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(`${dua.title}. ${dua.turkish}. Anlamı: ${dua.meaning}`);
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

    const handleDesignCard = (title: string, message: string, arabic?: string) => {
        try {
            localStorage.setItem(
                'greeting_card_draft_v1',
                JSON.stringify({
                    title,
                    message,
                    arabic,
                    theme: 'ayet',
                })
            );
        } catch {
            // ignore
        }
        setActiveTab(AppTab.GREETING_CARDS);
    };

    const handleCategorySelect = (cat: DuaCategory) => {
        setShowCustomView(false);
        setShowFavoritesView(false);
        setSelectedCustomDua(null);
        setSelectedCategory(cat);
        setSelectedDua(null);
    };

    const handleDuaSelect = (dua: DuaItem) => {
        setSelectedDua(dua);
    };

    const handleBack = () => {
        if (selectedCustomDua) {
            setSelectedCustomDua(null);
            notifyAdTransitionOpportunity();
        } else if (showCustomView) {
            setShowCustomView(false);
            notifyAdTransitionOpportunity();
        } else if (selectedDua) {
            setSelectedDua(null);
            if (showFavoritesView) {
                setSelectedCategory(null);
            }
            notifyAdTransitionOpportunity();
        } else if (showFavoritesView) {
            setShowFavoritesView(false);
            notifyAdTransitionOpportunity();
        } else if (selectedCategory) {
            setSelectedCategory(null);
            notifyAdTransitionOpportunity();
        } else {
            onBack();
        }
    };

    const openAddSheet = (prefill?: { title?: string; text?: string; note?: string }) => {
        setEditingDuaId(null);
        setFormTitle(prefill?.title || '');
        setFormText(prefill?.text || '');
        setFormNote(prefill?.note || '');
        setFormReminderEnabled(true);
        setFormDays([5]); // Cuma varsayılan seçili
        setFormTime('12:00');
        setFormError(null);
        setShowEditorModal(true);
    };

    const openEditSheet = (item: CustomDuaItem) => {
        setEditingDuaId(item.id);
        setFormTitle(item.title);
        setFormText(item.text);
        setFormNote(item.note || '');
        setFormReminderEnabled(item.reminder?.enabled ?? false);
        setFormDays(item.reminder?.days?.length ? item.reminder.days : [5]);
        setFormTime(item.reminder?.time || '12:00');
        setFormError(null);
        setShowEditorModal(true);
    };

    const handleToggleDay = (jsDay: number) => {
        setFormDays((prev) =>
            prev.includes(jsDay) ? prev.filter((d) => d !== jsDay) : [...prev, jsDay]
        );
        if (formError) setFormError(null);
    };

    const handleSaveCustomDua = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedTitle = formTitle.trim();
        const trimmedText = formText.trim();
        const trimmedNote = formNote.trim();

        if (!trimmedTitle) {
            setFormError('Lütfen duanız için kısa bir başlık yazın.');
            return;
        }
        if (!trimmedText) {
            setFormError('Lütfen dua metnini yazın.');
            return;
        }
        if (formReminderEnabled && formDays.length === 0) {
            setFormError('Bildirim göndermek için en az bir gün seçin.');
            return;
        }

        setIsSaving(true);
        const targetId = editingDuaId || `cdua_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const existingItem = editingDuaId ? customDuas.find((d) => d.id === editingDuaId) : undefined;

        const nextItem: CustomDuaItem = {
            id: targetId,
            title: trimmedTitle,
            text: trimmedText,
            note: trimmedNote || undefined,
            createdAt: existingItem?.createdAt || Date.now(),
            reminder: {
                enabled: formReminderEnabled,
                days: formDays,
                time: formTime || '12:00',
            },
        };

        const nextList = editingDuaId
            ? customDuas.map((d) => (d.id === editingDuaId ? nextItem : d))
            : [nextItem, ...customDuas];

        setCustomDuas(nextList);
        saveCustomDuas(nextList);
        if (selectedCustomDua?.id === targetId) {
            setSelectedCustomDua(nextItem);
        }

        const syncResult = await syncCustomDuaReminders(nextList, formReminderEnabled);
        setIsSaving(false);
        setShowEditorModal(false);
        setShowCustomView(true);
        setSelectedCategory(null);
        setSelectedDua(null);

        if (vibrationEnabled && navigator.vibrate) {
            navigator.vibrate(25);
        }

        if (formReminderEnabled) {
            if (!syncResult.permissionGranted) {
                setReminderNotice({
                    type: 'warning',
                    text: 'Dua kaydedildi; bildirim gönderilebilmesi için telefonunuzun uygulama bildirim ayarlarından izin verin.',
                    showSettings: true,
                });
                setShowPermDialog(true);
            } else {
                setReminderNotice({
                    type: 'success',
                    text: `${formatReminderDaysLabel(formDays)} · ${formTime} için dua hatırlatıcısı kuruldu.`,
                });
            }
        } else {
            setReminderNotice({
                type: 'success',
                text: editingDuaId ? 'Dua güncellendi.' : 'Dua kişisel listenize eklendi.',
            });
        }
    };

    const handleToggleReminderInline = async (item: CustomDuaItem, e?: React.MouseEvent) => {
        e?.stopPropagation();
        const nextEnabled = !item.reminder.enabled;
        const nextDays = item.reminder.days?.length ? item.reminder.days : [5];

        const nextItem: CustomDuaItem = {
            ...item,
            reminder: {
                ...item.reminder,
                enabled: nextEnabled,
                days: nextDays,
            },
        };

        const nextList = customDuas.map((d) => (d.id === item.id ? nextItem : d));
        setCustomDuas(nextList);
        saveCustomDuas(nextList);
        if (selectedCustomDua?.id === item.id) {
            setSelectedCustomDua(nextItem);
        }

        const syncResult = await syncCustomDuaReminders(nextList, nextEnabled);
        if (vibrationEnabled && navigator.vibrate) {
            navigator.vibrate(15);
        }

        if (nextEnabled && !syncResult.permissionGranted) {
            setReminderNotice({
                type: 'warning',
                text: 'Bildirim izni kapalı görünüyor. Telefonunuzun uygulama bildirim ayarlarından izin verebilirsiniz.',
                showSettings: true,
            });
            setShowPermDialog(true);
        } else if (nextEnabled) {
            setReminderNotice({
                type: 'success',
                text: `${formatReminderDaysLabel(nextDays)} · ${item.reminder.time} hatırlatıcısı açıldı.`,
            });
        } else {
            setReminderNotice({
                type: 'success',
                text: 'Dua hatırlatıcısı duraklatıldı.',
            });
        }
    };

    const handleDeleteCustomDua = async (id: string) => {
        const nextList = customDuas.filter((d) => d.id !== id);
        setCustomDuas(nextList);
        saveCustomDuas(nextList);
        await syncCustomDuaReminders(nextList, false);
        setDeleteConfirmId(null);
        if (selectedCustomDua?.id === id) {
            setSelectedCustomDua(null);
        }
        setReminderNotice({
            type: 'success',
            text: 'Dua ve planlı hatırlatıcısı kaldırıldı.',
        });
    };

    const showCopiedTemporarily = () => {
        setCopied(true);
        if (copiedTimerRef.current !== null) {
            window.clearTimeout(copiedTimerRef.current);
        }
        copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    };

    const handleCopyText = async (title: string, body: string, sourceOrNote?: string) => {
        const text = sourceOrNote
            ? `${title}\n\n"${body}"\n\n— ${sourceOrNote}`
            : `${title}\n\n"${body}"`;
        const ok = await copyTextToClipboard(text);
        if (ok) {
            showCopiedTemporarily();
        }
    };

    const handleShareText = async (title: string, body: string, sourceOrNote?: string, arabic?: string) => {
        const text = [
            title,
            arabic ? arabic : null,
            `"${body}"`,
            sourceOrNote ? `— ${sourceOrNote}` : null,
            'Mümin Rehberi',
        ]
            .filter(Boolean)
            .join('\n\n');
        const status = await openShareSheet({
            title,
            text,
            arabic,
            subtitle: sourceOrNote || 'Dua Hazinesi',
        });
        if (status === 'copied') {
            showCopiedTemporarily();
        }
    };

    const handleScrollInputIntoView = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const target = e.currentTarget;
        setTimeout(() => {
            target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }, 180);
    };

    const headerTitle = selectedCustomDua
        ? selectedCustomDua.title
        : showCustomView
            ? 'Dua Hatırlatıcı'
            : selectedDua
                ? selectedDua.title
                : showFavoritesView
                    ? 'Favori Dualarım'
                    : selectedCategory
                        ? selectedCategory.title
                        : 'Dua Hazinesi';

    const headerSubtitle = selectedCustomDua
        ? null
        : showCustomView
            ? `${customDuas.length} Kişisel Dua · ${activeReminderCount} Aktif Hatırlatıcı`
            : showFavoritesView && !selectedDua
                ? `${favoriteDuas.length} Kayıtlı Dua`
                : selectedCategory && !selectedDua
                    ? `${selectedCategory.duas.length} Dua`
                    : null;

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950 no-scrollbar">
            <header
                className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
                style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
            >
                <button
                    onClick={handleBack}
                    aria-label="Geri"
                    className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                >
                    <ChevronLeft size={20} />
                </button>
                <div className="text-center truncate flex-1 px-2">
                    <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                        {headerTitle}
                    </h2>
                    {headerSubtitle && (
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {headerSubtitle}
                        </p>
                    )}
                </div>
                {selectedDua ? (
                    <button
                        onClick={() => {
                            setSelectedDua(null);
                            setSelectedCategory(null);
                            setShowFavoritesView(false);
                        }}
                        aria-label="Tüm kategorilere dön"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                    >
                        <Grid size={19} />
                    </button>
                ) : selectedCustomDua ? (
                    <button
                        onClick={() => openEditSheet(selectedCustomDua)}
                        aria-label="Duayı düzenle"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                    >
                        <PenLine size={18} />
                    </button>
                ) : (
                    <button
                        onClick={() => openAddSheet()}
                        aria-label="Yeni dua ekle"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                    >
                        <Plus size={20} />
                    </button>
                )}
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4">
                {reminderNotice && (
                    <div
                        className={`p-3 rounded-[10px] border text-xs font-medium flex items-start gap-2.5 ${
                            reminderNotice.type === 'warning'
                                ? 'bg-amber-50/95 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100'
                                : 'bg-emerald-50/95 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                        }`}
                    >
                        <AppIcon
                            icon={reminderNotice.type === 'warning' ? AlertTriangle : Bell}
                            size={15}
                            className="shrink-0 mt-0.5"
                        />
                        <span className="flex-1 leading-relaxed">{reminderNotice.text}</span>
                        {reminderNotice.showSettings && (
                            <button
                                type="button"
                                onClick={openAppNotificationSettings}
                                className="px-2.5 py-1 rounded-[7px] bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                            >
                                Ayarları Aç
                            </button>
                        )}
                    </div>
                )}

                {selectedCustomDua ? (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow p-6 space-y-5 animate-fade-in">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 leading-snug">
                                    {selectedCustomDua.title}
                                </h3>
                                <div className="flex items-center gap-1.5 mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                    <Bell size={13} />
                                    <span>
                                        {selectedCustomDua.reminder.enabled
                                            ? `${formatReminderDaysLabel(selectedCustomDua.reminder.days)} · ${selectedCustomDua.reminder.time}`
                                            : 'Hatırlatıcı duraklatıldı'}
                                    </span>
                                </div>
                            </div>

                            <button
                                onClick={(e) => handleToggleReminderInline(selectedCustomDua, e)}
                                aria-label={selectedCustomDua.reminder.enabled ? 'Hatırlatıcıyı kapat' : 'Hatırlatıcıyı aç'}
                                className={`min-w-[44px] min-h-[44px] rounded-[9px] flex items-center justify-center border transition-colors shrink-0 ${
                                    selectedCustomDua.reminder.enabled
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                                }`}
                            >
                                {selectedCustomDua.reminder.enabled ? <Bell size={18} /> : <BellOff size={18} />}
                            </button>
                        </div>

                        <p className="text-slate-900 dark:text-slate-100 text-base leading-relaxed whitespace-pre-wrap border-y border-slate-200/70 dark:border-slate-800 py-4">
                            {selectedCustomDua.text}
                        </p>

                        {selectedCustomDua.note && (
                            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                {selectedCustomDua.note}
                            </p>
                        )}

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                                onClick={() => openEditSheet(selectedCustomDua)}
                                className="min-h-[44px] py-2.5 px-3 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 border border-slate-200/80 dark:border-slate-700 active:scale-95 transition-transform"
                            >
                                <PenLine size={16} />
                                <span>Düzenle</span>
                            </button>
                            <button
                                onClick={() => setDeleteConfirmId(selectedCustomDua.id)}
                                className="min-h-[44px] py-2.5 px-3 rounded-[8px] bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 font-semibold text-sm flex items-center justify-center gap-2 border border-rose-200/80 dark:border-rose-900/50 active:scale-95 transition-transform"
                            >
                                <Trash2 size={16} />
                                <span>Sil</span>
                            </button>
                            <button
                                onClick={() => handleShareText(selectedCustomDua.title, selectedCustomDua.text, selectedCustomDua.note)}
                                className="min-h-[44px] py-2.5 px-3 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 border border-slate-200/80 dark:border-slate-700 active:scale-95 transition-transform"
                            >
                                <Share2 size={16} />
                                <span>Paylaş</span>
                            </button>
                            <button
                                onClick={() => handleCopyText(selectedCustomDua.title, selectedCustomDua.text, selectedCustomDua.note)}
                                className="min-h-[44px] py-2.5 px-3 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
                            >
                                {copied ? <Check size={16} /> : <Copy size={16} />}
                                <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => handleDesignCard(selectedCustomDua.title, selectedCustomDua.text)}
                            className="w-full min-h-[44px] py-2.5 px-4 rounded-[8px] bg-warm-200/75 dark:bg-slate-800/80 text-emerald-800 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center gap-2 border border-emerald-600/25 active:scale-[0.99] transition-all"
                        >
                            <ImageIcon size={15} />
                            <span>Kart Olarak Tasarla</span>
                        </button>
                    </div>
                ) : showCustomView ? (
                    <div className="space-y-4">
                        <button
                            onClick={() => openAddSheet()}
                            className="w-full min-h-[52px] px-4 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 arch-soft-shadow active:scale-[0.99] transition-all"
                        >
                            <Plus size={18} />
                            <span>Yeni Dua ve Hatırlatıcı Ekle</span>
                        </button>

                        {customDuas.length === 0 ? (
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow p-6 text-center space-y-3">
                                <div className="w-12 h-12 rounded-[10px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                                    <Bell size={22} />
                                </div>
                                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                                    Henüz Kişisel Dua Yok
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                                    Kendi dualarınızı ekleyin; örneğin her Cuma veya seçtiğiniz günlerde belirlediğiniz saatte bildirim olarak size hatırlatılsın.
                                </p>
                            </div>
                        ) : (
                            <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                                {customDuas.map((item) => (
                                    <div
                                        key={item.id}
                                        onClick={() => setSelectedCustomDua(item)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                setSelectedCustomDua(item);
                                            }
                                        }}
                                        className="w-full min-h-[68px] text-left px-4 py-3.5 flex justify-between items-center gap-3 hover:bg-warm-100/60 dark:hover:bg-slate-800/40 active:bg-warm-100 dark:active:bg-slate-800 transition-colors cursor-pointer"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                                {item.title}
                                            </h4>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                                {item.text}
                                            </p>
                                            <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                                <Clock size={12} />
                                                <span className="truncate">
                                                    {item.reminder.enabled
                                                        ? `${formatReminderDaysLabel(item.reminder.days)} · ${item.reminder.time}`
                                                        : 'Hatırlatıcı kapalı'}
                                                </span>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={(e) => handleToggleReminderInline(item, e)}
                                            aria-label={item.reminder.enabled ? 'Bildirimi kapat' : 'Bildirimi aç'}
                                            className={`min-w-[44px] min-h-[44px] rounded-[9px] flex items-center justify-center border transition-colors shrink-0 ${
                                                item.reminder.enabled
                                                    ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                                    : 'bg-warm-200/70 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                                            }`}
                                        >
                                            {item.reminder.enabled ? <Bell size={17} /> : <BellOff size={17} />}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : selectedDua ? (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow p-6 space-y-5 animate-fade-in">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-display text-xl font-medium text-slate-900 dark:text-slate-50 leading-snug">
                                    {selectedDua.title}
                                </h3>
                                {selectedDua.source && (
                                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                                        {selectedDua.source}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => toggleFavoriteDua(selectedDua.id)}
                                aria-label="Favorilere ekle"
                                className={`min-w-[44px] min-h-[44px] rounded-[9px] flex items-center justify-center border shrink-0 transition-colors ${
                                    favoriteIds.includes(selectedDua.id)
                                        ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400'
                                        : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600'
                                }`}
                            >
                                <Heart size={18} fill={favoriteIds.includes(selectedDua.id) ? 'currentColor' : 'none'} />
                            </button>
                        </div>

                        {/* Focus Display Mode + Font Stepper */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                            <div className="bg-warm-100 dark:bg-slate-800 p-1 rounded-[8px] flex gap-1">
                                {[
                                    { id: 'all', label: 'Tümü' },
                                    { id: 'arabic', label: 'Arapça' },
                                    { id: 'meal', label: 'Okunuş & Meal' },
                                ].map((mode) => (
                                    <button
                                        key={mode.id}
                                        type="button"
                                        onClick={() => setDisplayMode(mode.id as 'all' | 'arabic' | 'meal')}
                                        className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors ${
                                            displayMode === mode.id
                                                ? 'bg-warm-50 dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                                                : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                    >
                                        {mode.label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1">
                                <Type size={13} className="text-slate-400 mr-0.5" />
                                <button
                                    type="button"
                                    onClick={() => setFontScale((s) => Math.max(13, s - 1))}
                                    className="w-8 h-8 rounded-[6px] bg-warm-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    -
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFontScale((s) => Math.min(24, s + 1))}
                                    className="w-8 h-8 rounded-[6px] bg-warm-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        {selectedDua.arabic && displayMode !== 'meal' && (
                            <p
                                className="text-right font-arabic leading-[2.1] text-slate-900 dark:text-slate-50 border-y border-slate-200/70 dark:border-slate-800 py-4"
                                dir="rtl"
                                style={{ fontSize: `${Math.round(fontScale * 1.5)}px` }}
                            >
                                {selectedDua.arabic}
                            </p>
                        )}

                        {displayMode !== 'arabic' && (
                            <>
                                <p
                                    className="text-slate-900 dark:text-slate-100 italic leading-relaxed"
                                    style={{ fontSize: `${fontScale}px` }}
                                >
                                    &ldquo;{selectedDua.turkish}&rdquo;
                                </p>

                                <p
                                    className="text-slate-600 dark:text-slate-400 leading-relaxed"
                                    style={{ fontSize: `${Math.max(13, fontScale - 2)}px` }}
                                >
                                    {selectedDua.meaning}
                                </p>
                            </>
                        )}

                        <div className="grid grid-cols-3 gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => handleSpeakDua(selectedDua)}
                                className={`min-h-[44px] py-2.5 px-2.5 rounded-[8px] font-semibold text-xs flex items-center justify-center gap-1.5 border transition-colors ${
                                    isSpeaking
                                        ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-warm-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                                }`}
                            >
                                {isSpeaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
                                <span>{isSpeaking ? 'Dur' : 'Dinle'}</span>
                            </button>
                            <button
                                onClick={() =>
                                    handleShareText(
                                        selectedDua.title,
                                        selectedDua.meaning ? `${selectedDua.turkish}\n\n${selectedDua.meaning}` : selectedDua.turkish,
                                        selectedDua.source,
                                        selectedDua.arabic
                                    )
                                }
                                className="min-h-[44px] py-2.5 px-2.5 rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 border border-slate-200/80 dark:border-slate-700 active:scale-95 transition-transform"
                            >
                                <Share2 size={16} />
                                <span>Paylaş</span>
                            </button>
                            <button
                                onClick={() => handleCopyText(selectedDua.title, selectedDua.turkish, selectedDua.source)}
                                className="min-h-[44px] py-2.5 px-2.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                            >
                                {copied ? <Check size={16} /> : <Copy size={16} />}
                                <span>{copied ? 'Tamam' : 'Kopyala'}</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() =>
                                    openAddSheet({
                                        title: selectedDua.title,
                                        text: `${selectedDua.turkish}\n\n${selectedDua.meaning}`,
                                        note: selectedDua.source,
                                    })
                                }
                                className="min-h-[44px] py-2.5 px-3 rounded-[8px] bg-warm-200/75 dark:bg-slate-800/80 text-emerald-800 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5 border border-emerald-600/25 active:scale-[0.99] transition-all"
                            >
                                <Bell size={15} />
                                <span>Hatırlatıcıya Ekle</span>
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    handleDesignCard(
                                        selectedDua.title,
                                        `${selectedDua.meaning}\n(${selectedDua.source})`,
                                        selectedDua.arabic
                                    )
                                }
                                className="min-h-[44px] py-2.5 px-3 rounded-[8px] bg-gold-500/15 dark:bg-gold-400/15 text-gold-700 dark:text-gold-300 font-semibold text-xs flex items-center justify-center gap-1.5 border border-gold-500/30 active:scale-[0.99] transition-all"
                            >
                                <ImageIcon size={15} />
                                <span>Kart Olarak Tasarla</span>
                            </button>
                        </div>
                    </div>
                ) : showFavoritesView ? (
                    favoriteDuas.length === 0 ? (
                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[12px] border border-limestone-200/10 arch-soft-shadow p-6 text-center space-y-3">
                            <div className="w-12 h-12 rounded-[10px] bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                                <Heart size={22} />
                            </div>
                            <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                                Henüz Favori Dua Yok
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                                Sık okuduğunuz duaların kalp simgesine dokunarak favorilerinizde toplayabilirsiniz.
                            </p>
                        </div>
                    ) : (
                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                            {favoriteDuas.map(({ cat, dua }) => (
                                <div
                                    key={dua.id}
                                    onClick={() => {
                                        setSelectedCategory(cat);
                                        setSelectedDua(dua);
                                    }}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            setSelectedCategory(cat);
                                            setSelectedDua(dua);
                                        }
                                    }}
                                    className="w-full min-h-[60px] text-left px-4 py-3.5 flex justify-between items-center gap-3 hover:bg-warm-100/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                                >
                                    <div className="min-w-0 flex-1">
                                        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 block">
                                            {cat.title}
                                        </span>
                                        <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                            {dua.title}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                            {dua.meaning}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => toggleFavoriteDua(dua.id, e)}
                                        aria-label="Favorilerden çıkar"
                                        className="min-w-[40px] min-h-[40px] rounded-[8px] flex items-center justify-center text-rose-600"
                                    >
                                        <Heart size={16} fill="currentColor" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )
                ) : selectedCategory ? (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                        {selectedCategory.duas.map((dua) => {
                            const isFav = favoriteIds.includes(dua.id);
                            return (
                                <div
                                    key={dua.id}
                                    onClick={() => handleDuaSelect(dua)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') handleDuaSelect(dua);
                                    }}
                                    className="w-full min-h-[60px] text-left px-4 py-3.5 flex justify-between items-center gap-3 hover:bg-warm-100/60 dark:hover:bg-slate-800/40 active:bg-warm-100 dark:active:bg-slate-800 transition-colors cursor-pointer"
                                >
                                    <div className="min-w-0 flex-1">
                                        <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                            {dua.title}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                            {dua.meaning}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={(e) => toggleFavoriteDua(dua.id, e)}
                                            aria-label="Favori"
                                            className={`min-w-[38px] min-h-[38px] rounded-[8px] flex items-center justify-center ${
                                                isFav ? 'text-rose-600' : 'text-slate-300 dark:text-slate-600 hover:text-rose-500'
                                            }`}
                                        >
                                            <Heart size={16} fill={isFav ? 'currentColor' : 'none'} />
                                        </button>
                                        <ChevronRight size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* Global Dua Search */}
                        <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={17} />
                            <input
                                type="text"
                                enterKeyHint="search"
                                autoComplete="off"
                                autoCorrect="off"
                                placeholder="Dua adı, anlam veya konu ara..."
                                value={searchTerm}
                                onFocus={handleScrollInputIntoView}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full min-h-[44px] pl-10 pr-10 py-2 limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow rounded-[10px] text-sm text-slate-900 dark:text-slate-50 outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 placeholder:text-slate-400"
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

                        {searchTerm.trim() ? (() => {
                            const q = normalizeTurkishSearch(searchTerm);
                            const matchingCustom = customDuas.filter(
                                (d) =>
                                    normalizeTurkishSearch(d.title).includes(q) ||
                                    normalizeTurkishSearch(d.text).includes(q) ||
                                    (d.note && normalizeTurkishSearch(d.note).includes(q))
                            );
                            const matchingLibrary: { cat: DuaCategory; dua: DuaItem }[] = [];
                            for (const cat of DUA_LIBRARY) {
                                for (const dua of cat.duas) {
                                    if (
                                        normalizeTurkishSearch(dua.title).includes(q) ||
                                        normalizeTurkishSearch(dua.meaning).includes(q) ||
                                        normalizeTurkishSearch(dua.turkish).includes(q) ||
                                        normalizeTurkishSearch(cat.title).includes(q)
                                    ) {
                                        matchingLibrary.push({ cat, dua });
                                    }
                                }
                            }
                            const totalFound = matchingCustom.length + matchingLibrary.length;

                            return totalFound === 0 ? (
                                <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow py-12 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                                    Aramanızla eşleşen dua bulunamadı.
                                </div>
                            ) : (
                                <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                                    {matchingCustom.map((item) => (
                                        <button
                                            key={item.id}
                                            onClick={() => setSelectedCustomDua(item)}
                                            className="w-full min-h-[60px] text-left px-4 py-3.5 flex justify-between items-center gap-3 hover:bg-warm-100/60 dark:hover:bg-slate-800/40 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                                    {item.title}
                                                </h4>
                                                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5 truncate">
                                                    Kişisel Dua · {item.text}
                                                </p>
                                            </div>
                                            <ChevronRight size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
                                        </button>
                                    ))}
                                    {matchingLibrary.map(({ cat, dua }) => (
                                        <button
                                            key={dua.id}
                                            onClick={() => {
                                                setSelectedCategory(cat);
                                                setSelectedDua(dua);
                                            }}
                                            className="w-full min-h-[60px] text-left px-4 py-3.5 flex justify-between items-center gap-3 hover:bg-warm-100/60 dark:hover:bg-slate-800/40 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                                    {dua.title}
                                                </h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                                    {dua.meaning}
                                                </p>
                                            </div>
                                            <ChevronRight size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
                                        </button>
                                    ))}
                                </div>
                            );
                        })() : (
                            <>
                                {/* Featured Personal Dua Reminders + Favorites */}
                                <div className="space-y-2.5">
                                    <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 p-4 rounded-[12px] border border-emerald-600/25 dark:border-emerald-500/25 arch-soft-shadow flex items-center justify-between gap-3">
                                        <button
                                            onClick={() => setShowCustomView(true)}
                                            className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                                        >
                                            <div className="w-11 h-11 rounded-[9px] bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                                <Bell size={20} />
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="font-display text-base font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
                                                    Kişisel Dua Hatırlatıcı
                                                </h3>
                                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                                                    {customDuas.length > 0
                                                        ? `${customDuas.length} Dua · ${activeReminderCount} Aktif Bildirim`
                                                        : 'Cuma ve seçtiğiniz günler için kendi duanızı ekleyin'}
                                                </p>
                                            </div>
                                        </button>

                                        <button
                                            onClick={() => openAddSheet()}
                                            aria-label="Dua ekle"
                                            className="min-h-[44px] px-3 rounded-[8px] bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-600/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                                        >
                                            <Plus size={15} />
                                            <span>Dua Ekle</span>
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowFavoritesView(true)}
                                        className="w-full limestone-surface bg-warm-50/95 dark:bg-slate-900/95 p-3.5 rounded-[11px] border border-limestone-200/10 arch-soft-shadow flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-9 h-9 rounded-[8px] bg-rose-50 dark:bg-rose-950/35 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                                                <Heart size={18} fill={favoriteDuas.length > 0 ? 'currentColor' : 'none'} />
                                            </div>
                                            <div className="text-left min-w-0">
                                                <span className="font-display text-sm font-medium text-slate-900 dark:text-slate-50 block truncate">
                                                    Favori Dualarım
                                                </span>
                                                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                                    {favoriteDuas.length} kayıtlı dua
                                                </span>
                                            </div>
                                        </div>
                                        <ChevronRight size={18} className="text-slate-400 shrink-0" />
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    {DUA_LIBRARY.map((cat) => (
                                        <button
                                            key={cat.id}
                                            onClick={() => handleCategorySelect(cat)}
                                            className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow hover:border-emerald-600/40 dark:hover:border-emerald-500/40 text-left flex flex-col justify-between min-h-[124px] active:scale-[0.98] transition-all"
                                        >
                                            <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                                                <cat.icon size={20} />
                                            </div>
                                            <div className="mt-3">
                                                <span className="font-display font-medium text-sm text-slate-900 dark:text-slate-100 leading-snug block">
                                                    {cat.title}
                                                </span>
                                                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 block tabular-nums">
                                                    {cat.duas.length} Dua
                                                </span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Add / Edit Custom Dua + Reminder Bottom Sheet */}
            <PortalSheet
                isOpen={showEditorModal}
                onClose={() => setShowEditorModal(false)}
                maxWidthClass="max-w-[480px] sm:max-w-[580px]"
                heightClass="max-h-[min(90dvh,calc(var(--vvh,100dvh)-16px))]"
                ariaLabel={editingDuaId ? 'Duayı Düzenle' : 'Yeni Dua ve Hatırlatıcı'}
            >
                <form
                    onSubmit={handleSaveCustomDua}
                    className="flex flex-col flex-1 min-h-0 overflow-hidden"
                >
                    {/* Sheet Header */}
                    <div className="px-5 pt-3 pb-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3" />
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">
                                    {editingDuaId ? 'Duayı Düzenle' : 'Yeni Dua ve Hatırlatıcı'}
                                </h3>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    Seçtiğiniz gün ve saatte bildirim alın
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowEditorModal(false)}
                                aria-label="Kapat"
                                className="min-w-[44px] min-h-[44px] bg-warm-100 dark:bg-slate-800 rounded-[8px] flex items-center justify-center text-slate-600 dark:text-slate-300"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Sheet Form Body */}
                    <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
                        {formError && (
                            <div className="p-3 rounded-[10px] bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/50 text-xs font-medium text-rose-700 dark:text-rose-300">
                                {formError}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                                Dua Başlığı
                            </label>
                            <input
                                type="text"
                                enterKeyHint="next"
                                placeholder="Ör. Cuma Duam, Ailem İçin Dua"
                                value={formTitle}
                                onFocus={handleScrollInputIntoView}
                                onChange={(e) => {
                                    setFormTitle(e.target.value);
                                    if (formError) setFormError(null);
                                }}
                                className="w-full px-3.5 min-h-[46px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[10px] outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-base focus:border-emerald-600"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                                Dua Metni
                            </label>
                            <textarea
                                rows={3}
                                placeholder="Hatırlatıcıda görünmesini istediğiniz dua metnini yazın..."
                                value={formText}
                                onFocus={handleScrollInputIntoView}
                                onChange={(e) => {
                                    setFormText(e.target.value);
                                    if (formError) setFormError(null);
                                }}
                                className="w-full px-3.5 py-2.5 bg-warm-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[10px] outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-base leading-relaxed focus:border-emerald-600 resize-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                                Kısa Not (İsteğe bağlı)
                            </label>
                            <input
                                type="text"
                                enterKeyHint="done"
                                placeholder="Ör. Cuma namazı öncesi 7 defa okunacak"
                                value={formNote}
                                onFocus={handleScrollInputIntoView}
                                onChange={(e) => setFormNote(e.target.value)}
                                className="w-full px-3.5 min-h-[44px] bg-warm-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[10px] outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-base focus:border-emerald-600"
                            />
                        </div>

                        {/* Reminder Schedule Section */}
                        <div className="p-3.5 rounded-[12px] bg-warm-200/60 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-3.5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <AppIcon icon={Bell} size={17} className="text-emerald-700 dark:text-emerald-400" />
                                    <div>
                                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 block leading-tight">
                                            Bildirim Hatırlatıcısı
                                        </span>
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                            Belirlenen günlerde tekrarlanır
                                        </span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setFormReminderEnabled(!formReminderEnabled)}
                                    className={`min-h-[38px] px-3 rounded-[8px] text-xs font-semibold border transition-colors ${
                                        formReminderEnabled
                                            ? 'bg-emerald-600 border-emerald-600 text-white'
                                            : 'bg-warm-50 dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                                    }`}
                                >
                                    {formReminderEnabled ? 'Açık' : 'Kapalı'}
                                </button>
                            </div>

                            {formReminderEnabled && (
                                <>
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                Gün Seçimi
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setFormDays([5])}
                                                    className="px-2 py-1 rounded-[6px] text-[11px] font-medium bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                                >
                                                    Cuma
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setFormDays([1, 4])}
                                                    className="px-2 py-1 rounded-[6px] text-[11px] font-medium bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                                >
                                                    Pzt &amp; Per
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setFormDays([0, 1, 2, 3, 4, 5, 6])}
                                                    className="px-2 py-1 rounded-[6px] text-[11px] font-medium bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                                                >
                                                    Her Gün
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                                            {TURKISH_WEEKDAYS.map((day) => {
                                                const active = formDays.includes(day.jsDay);
                                                return (
                                                    <button
                                                        key={day.jsDay}
                                                        type="button"
                                                        onClick={() => handleToggleDay(day.jsDay)}
                                                        className={`min-h-[44px] rounded-[8px] text-[11px] sm:text-xs font-semibold border transition-colors ${
                                                            active
                                                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                                                : 'bg-warm-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        {day.short}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-3 pt-1">
                                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                            <Clock size={14} />
                                            <span>Bildirim Saati</span>
                                        </label>
                                        <input
                                            type="time"
                                            value={formTime}
                                            onFocus={handleScrollInputIntoView}
                                            onChange={(e) => setFormTime(e.target.value)}
                                            className="min-h-[42px] px-3 rounded-[8px] bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-base outline-none focus:border-emerald-600"
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 shrink-0 bg-warm-50/95 dark:bg-slate-900/95">
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="w-full min-h-[48px] rounded-[10px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-65 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                        >
                            <Check size={17} />
                            <span>{isSaving ? 'Kaydediliyor...' : (editingDuaId ? 'Değişiklikleri Kaydet' : 'Duayı Kaydet')}</span>
                        </button>
                    </div>
                </form>
            </PortalSheet>

            {/* Delete Confirmation Modal */}
            <PortalDialog
                isOpen={Boolean(deleteConfirmId)}
                onClose={() => setDeleteConfirmId(null)}
                maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-6 border border-limestone-200/10 arch-soft-shadow"
                ariaLabel="Duayı Sil"
            >
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-2">
                    Duayı Sil
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                    Bu kişisel dua ve bağlı hatırlatıcı bildirimleri kaldırılacaktır.
                </p>
                <div className="flex gap-2.5">
                    <button
                        type="button"
                        onClick={() => setDeleteConfirmId(null)}
                        className="flex-1 min-h-[44px] rounded-[8px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium"
                    >
                        Vazgeç
                    </button>
                    <button
                        type="button"
                        onClick={() => deleteConfirmId && handleDeleteCustomDua(deleteConfirmId)}
                        className="flex-1 min-h-[44px] rounded-[8px] bg-rose-600 text-white text-sm font-medium"
                    >
                        Sil
                    </button>
                </div>
            </PortalDialog>

            {/* Notification Permission Modal */}
            <PortalDialog
                isOpen={showPermDialog}
                onClose={() => setShowPermDialog(false)}
                maxWidthClass="max-w-[340px] sm:max-w-[380px]"
                panelClassName="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-6 border border-limestone-200/10 arch-soft-shadow text-center"
                ariaLabel="Bildirim İzni Gerekli"
            >
                <div className="mx-auto w-12 h-12 rounded-[10px] bg-amber-50 dark:bg-amber-950/35 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                    <Bell size={22} />
                </div>
                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 mb-1.5">
                    Bildirim İzni Gerekli
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-5">
                    Dua hatırlatıcılarının zamanında gönderilebilmesi için telefonunuzun uygulama bildirim ayarlarından izin vermeniz gerekir.
                </p>
                <div className="space-y-2">
                    <button
                        type="button"
                        onClick={async () => {
                            setShowPermDialog(false);
                            await openAppNotificationSettings();
                        }}
                        className="w-full min-h-[44px] py-2.5 rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm active:scale-[0.98] transition-all"
                    >
                        Bildirim Ayarlarını Aç
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowPermDialog(false)}
                        className="w-full min-h-[44px] py-2.5 rounded-[9px] bg-warm-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm"
                    >
                        Kapat
                    </button>
                </div>
            </PortalDialog>
        </div>
    );
};



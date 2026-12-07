import React, { useState } from 'react';
import { ChevronLeft, ChevronDown, Globe, Map, Book, Check, Info } from './Icons';

interface HajjUmrahGuideProps {
    onBack: () => void;
}

export const HajjUmrahGuide: React.FC<HajjUmrahGuideProps> = ({ onBack }) => {
    const [activeSection, setActiveSection] = useState<'hajj' | 'umrah' | 'terms'>('hajj');
    const [expandedStep, setExpandedStep] = useState<number | null>(0);

    const toggleStep = (index: number) => {
        setExpandedStep(expandedStep === index ? null : index);
    };

    const hajjSteps = [
        {
            title: "1. İhrama Girme",
            desc: "Haccın şartlarından ilkidir. Mîkat sınırında veya daha öncesinde niyet edilerek ve telbiye getirilerek ihrama girilir. Erkekler dikişsiz iki parça örtüye bürünür.",
            icon: Map
        },
        {
            title: "2. Arafat Vakfesi",
            desc: "Haccın en önemli rüknüdür. Zilhicce'nin 9. günü (Arefe) Arafat'ta bir süre bulunmaktır. 'Hac Arafat'tır' hadisi bu adımın önemini vurgular.",
            icon: Globe
        },
        {
            title: "3. Müzdelife Vakfesi & Şeytan Taşlama",
            desc: "Arafat'tan sonra Müzdelife'ye geçilir ve burada vakfe yapılır, cemreler için taş toplanır. Bayram günleri Mina'da cemrelere taş atılır.",
            icon: Map
        },
        {
            title: "4. Kurban Kesimi & Tıraş",
            desc: "Mina'da şeytan taşlamanın ardından kurban kesilir; saçlar tıraş edilerek veya kısaltılarak ihramdan çıkılır (ilk tahallül).",
            icon: Check
        },
        {
            title: "5. Ziyaret Tavafı & Sa'y",
            desc: "Haccın rükünlerinden biri olan Ziyaret Tavafı Kâbe'de yapılır. Ardından Safa ile Merve tepeleri arasında sa'y yapılır ve hac tamamlanır.",
            icon: Book
        }
    ];

    const umrahSteps = [
        {
            title: "1. İhram",
            desc: "Hacda olduğu gibi mîkat mahallinde niyet edilip telbiye getirilerek ihrama girilir.",
            icon: Map
        },
        {
            title: "2. Tavaf",
            desc: "Mescid-i Haram'a gidilerek Kâbe'nin etrafında 7 kez dönülür (şavt) ve tavaf namazı kılınır.",
            icon: Globe
        },
        {
            title: "3. Sa'y",
            desc: "Safa tepesinden başlayıp Merve tepesine kadar 4 gidiş, 3 dönüş olmak üzere 7 şavt tamamlanır.",
            icon: Book
        },
        {
            title: "4. Tıraş (Halk veya Taksir)",
            desc: "Sa'y tamamlandıktan sonra saçlar tıraş edilir veya kısaltılır. Böylece ihramdan çıkılarak Umre tamamlanmış olur.",
            icon: Check
        }
    ];

    const terms = [
        { term: "İhram", def: "Hac veya umreye niyet eden kişinin, diğer zamanlarda helal olan bazı davranışları geçici olarak kendisine haram kılması durumu ve bu sırada giyilen özel giysi." },
        { term: "Tavaf", def: "Kâbe'nin etrafında Hacer-i Esved'den başlayarak saat yönünün tersine 7 kez dönmektir. Her bir dönüşe 'Şavt' denir." },
        { term: "Sa'y", def: "Safa ile Merve tepeleri arasında gidip gelmektir. Safa'dan başlayıp Merve'de biten 7 şavttan oluşur." },
        { term: "Vakfe", def: "Belirli bir zamanda, belirli bir yerde durmaktır (Arafat ve Müzdelife vakfesi gibi)." },
        { term: "Telbiye", def: "'Lebbeyk Allahümme lebbeyk...' diye başlayan ve ihrama girerken okunan duadır." }
    ];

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
                        Hac ve Umre Rehberi
                    </h2>
                </div>
                <div className="w-11 shrink-0" />
            </header>

            {/* Segmented Control */}
            <div className="px-4 pt-3 pb-2 shrink-0">
                <div className="grid grid-cols-3 p-1 bg-warm-100 dark:bg-slate-900 rounded-[10px] border border-slate-200/80 dark:border-slate-800">
                    {[
                        { id: 'hajj', label: 'Hac' },
                        { id: 'umrah', label: 'Umre' },
                        { id: 'terms', label: 'Kavramlar' }
                    ].map((tab) => {
                        const isActive = activeSection === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveSection(tab.id as 'hajj' | 'umrah' | 'terms')}
                                className={`min-h-[38px] px-2 py-1.5 rounded-[7px] text-xs font-semibold transition-all ${
                                    isActive
                                        ? 'bg-warm-50 dark:bg-slate-800 text-slate-900 dark:text-slate-50 arch-soft-shadow'
                                        : 'text-slate-500 dark:text-slate-400'
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <main className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pt-2 pb-10 text-slate-800 dark:text-slate-200">
                {activeSection === 'hajj' && (
                    <div className="space-y-3 animate-fade-in">
                        {hajjSteps.map((step, idx) => (
                            <div
                                key={idx}
                                className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex gap-3.5"
                            >
                                <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <step.icon size={20} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-display font-medium text-base text-slate-900 dark:text-slate-50 mb-1">
                                        {step.title}
                                    </h3>
                                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                        {step.desc}
                                    </p>
                                </div>
                            </div>
                        ))}

                        <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-start gap-3 mt-2">
                            <Info className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" size={18} />
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                Hac ibadetinin türlerine (İfrad, Temettu, Kıran) göre uygulamalarda farklılıklar olabilir. Güncel detaylar için Diyanet İşleri Başkanlığı rehberlerine başvurunuz.
                            </p>
                        </div>
                    </div>
                )}

                {activeSection === 'umrah' && (
                    <div className="space-y-3 animate-fade-in">
                        {umrahSteps.map((step, idx) => (
                            <div
                                key={idx}
                                className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex gap-3.5"
                            >
                                <div className="w-10 h-10 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <step.icon size={20} />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="font-display font-medium text-base text-slate-900 dark:text-slate-50 mb-1">
                                        {step.title}
                                    </h3>
                                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                        {step.desc}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {activeSection === 'terms' && (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden animate-fade-in">
                        {terms.map((item, idx) => {
                            const isOpen = expandedStep === idx;
                            return (
                                <div key={idx}>
                                    <button
                                        onClick={() => toggleStep(idx)}
                                        className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left"
                                    >
                                        <span className="font-display font-medium text-sm text-slate-900 dark:text-slate-100">
                                            {item.term}
                                        </span>
                                        <ChevronDown
                                            size={18}
                                            className={`text-slate-400 transition-transform duration-200 ${
                                                isOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : ''
                                            }`}
                                        />
                                    </button>
                                    {isOpen && (
                                        <div className="px-4 pb-4 pt-0">
                                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                                {item.def}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
};

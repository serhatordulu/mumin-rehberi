import React, { useState } from 'react';
import { ChevronLeft, ChevronDown, Hand, Info, Heart, Layers, Users } from './Icons';

export const FuneralGuide: React.FC<{ onBack: () => void }> = React.memo(({ onBack }) => {
    const [activeSection, setActiveSection] = useState<string | null>('ilk-an');

    const GUIDE_SECTIONS = [
        {
            id: 'ilk-an',
            title: 'Vefat Anı ve İlk Yapılacaklar',
            icon: Info,
            content: (
                <div className="space-y-3 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                    <p>Vefat anında metanetli olmak ve süreci İslami usullere göre yönetmek önemlidir:</p>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>Hastanın ruhunu teslim ettiği anlaşıldığında, hafif bir sesle <b>&ldquo;İnnâ lillâhi ve innâ ileyhi râciûn&rdquo;</b> (Biz Allah&apos;a aidiz ve O&apos;na döneceğiz) denir.</li>
                        <li>Gözleri açık kalmışsa hafifçe kapatılır. Bir beze bağlanarak çenesi tutturulur.</li>
                        <li>Kolları ve bacakları düzeltilir; bedenin düzgün kalması sağlanır.</li>
                        <li>Üzeri temiz bir çarşafla örtülür.</li>
                        <li>Cenaze yıkanmadan önce bitişik odada Kur&apos;an-ı Kerim okunabilir.</li>
                        <li>Resmi işlemler için defin ruhsatı ve ölüm belgesi almak üzere doktora veya belediyeye haber verilir.</li>
                    </ul>
                </div>
            )
        },
        {
            id: 'gusul-kefen',
            title: 'Gusül ve Kefenleme',
            icon: Hand,
            content: (
                <div className="space-y-3 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                    <p>Cenazenin İslami usullere göre yıkanması (teçhiz) ve kefenlenmesi (tekfin) farz-ı kifayedir.</p>
                    <ul className="list-disc pl-5 space-y-2">
                        <li><b>Yıkama (Gusül):</b> Mahremiyet kurallarına riayet edilerek erkek cenazeyi erkek, kadın cenazeyi kadın yıkar (eşler birbirini yıkayabilir).</li>
                        <li>Avret mahalli bir bezle örtülür ve o bölgeye çıplak elle temas edilmez.</li>
                        <li>Bedeni önce taharet ettirilir, sonra abdest aldırılır (ağız ve burun ıslak bezle silinir), ardından tüm bedeni temiz ve ılık suyla yıkanır.</li>
                        <li><b>Kefenleme (Tekfin):</b> Erkekler için 3 parça (kamis, izar, lifafe), kadınlar için 5 parçadır.</li>
                        <li>Kefen beyaz pamuklu veya keten bezden olur; güzel koku sürülmesi sünnettir.</li>
                    </ul>
                </div>
            )
        },
        {
            id: 'cenaze-namazi',
            title: 'Cenaze Namazı',
            icon: Users,
            content: (
                <div className="space-y-3 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                    <p>Cenaze namazı, vefat eden Müslüman için yapılan toplu bir duadır. Rükû ve secdesi yoktur, ayakta kılınır.</p>
                    <ol className="list-decimal pl-5 space-y-2">
                        <li><b>1. Tekbir:</b> &ldquo;Allahu Ekber&rdquo; denilerek eller bağlanır. Sübhaneke duası &ldquo;ve celle senâük&rdquo; ilavesiyle okunur.</li>
                        <li><b>2. Tekbir:</b> Eller kaldırılmadan &ldquo;Allahu Ekber&rdquo; denir. Salli ve Barik duaları okunur.</li>
                        <li><b>3. Tekbir:</b> Eller kaldırılmadan &ldquo;Allahu Ekber&rdquo; denir. Cenaze duası veya Rabbenâ duaları okunur.</li>
                        <li><b>4. Tekbir:</b> &ldquo;Allahu Ekber&rdquo; denir, ardından sağa ve sola selam verilerek namaz tamamlanır.</li>
                    </ol>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Niyet ederken &ldquo;Er kişi/Hatun kişi niyetine&rdquo; denir.</p>
                </div>
            )
        },
        {
            id: 'defin',
            title: 'Defin İşlemi',
            icon: Layers,
            content: (
                <div className="space-y-3 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                    <p>Kabristanda yapılacak işlemler ve kabre koyma adabı:</p>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>Cenaze kıble tarafından kabre indirilir.</li>
                        <li>Kabre koyanlar <b>&ldquo;Bismillâhi ve alâ milleti resûlillâh&rdquo;</b> derler.</li>
                        <li>Cenaze sağ tarafı üzerine, yüzü kıbleye gelecek şekilde yatırılır.</li>
                        <li>Kefenin baş ve ayak tarafındaki bağları çözülür.</li>
                        <li>Kabrin üzeri toprakla örtülür; dua edilir ve telkin verilir.</li>
                    </ul>
                </div>
            )
        },
        {
            id: 'taziye',
            title: 'Taziye ve Başsağlığı Adabı',
            icon: Heart,
            content: (
                <div className="space-y-3 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                    <p>Cenaze yakınlarını teselli etmek (taziye) İslami bir görevdir:</p>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>Taziye süresi kural olarak vefat gününden itibaren <b>3 gündür</b>.</li>
                        <li>Cenaze evine yemek götürmek sünnettir; cenaze sahibinden ikram beklemek doğru değildir.</li>
                        <li>&ldquo;Allah rahmet eylesin, mekânı cennet olsun, Allah geride kalanlara sabır versin&rdquo; şeklinde dua edilir.</li>
                        <li>Taziye evinde sakin ve metanetli olunmalıdır.</li>
                    </ul>
                </div>
            )
        }
    ];

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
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
                        Cenaze Rehberi
                    </h2>
                </div>
                <div className="w-11 shrink-0" />
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4">
                <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow flex items-start gap-3.5">
                    <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/25 rounded-[7px] text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Info size={20} />
                    </div>
                    <div>
                        <h3 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm">Rehber Hakkında</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                            Bu bölüm, vefat durumunda sırasıyla yapılması gerekenleri İslami usullere göre özetler.
                        </p>
                    </div>
                </div>

                <div className="space-y-3">
                    {GUIDE_SECTIONS.map((section) => {
                        const isOpen = activeSection === section.id;
                        return (
                            <div
                                key={section.id}
                                className="rounded-[10px] limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border border-limestone-200/10 arch-soft-shadow overflow-hidden"
                            >
                                <button
                                    onClick={() => setActiveSection(isOpen ? null : section.id)}
                                    className="w-full min-h-[60px] flex items-center justify-between px-4 py-3.5 text-left"
                                >
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <div
                                            className={`w-10 h-10 rounded-[7px] flex items-center justify-center shrink-0 transition-colors ${
                                                isOpen
                                                    ? 'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400'
                                                    : 'bg-warm-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                                            }`}
                                        >
                                            <section.icon size={20} />
                                        </div>
                                        <span className="font-display font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                                            {section.title}
                                        </span>
                                    </div>
                                    <ChevronDown
                                        size={18}
                                        className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                                            isOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : ''
                                        }`}
                                    />
                                </button>

                                {isOpen && (
                                    <div className="px-4 pb-5 pt-1 animate-fade-in">
                                        <div className="w-full h-px bg-slate-200/70 dark:bg-slate-800 mb-3.5" />
                                        {section.content}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <p className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400 px-4 leading-relaxed">
                    &ldquo;Her nefis ölümü tadacaktır. Sizi bir imtihan olarak hayır ile de şer ile de deniyoruz.&rdquo; (Enbiyâ, 35)
                </p>
            </div>
        </div>
    );
});

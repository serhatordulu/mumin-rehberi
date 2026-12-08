import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronRight, ChevronLeft, Loader2, AlertTriangle, Share2 } from './Icons';
import { checkQuranDataExists, getJuzFromDB } from '../services/db';
import { JUZ_BOUNDARIES, SURAH_META } from '../data/quran_data';
import { getMushafPageForAyah } from '../data/mushaf_pages';
import { recordReadingActivity } from '../services/statsService';
import { notifyAdTransitionOpportunity } from '../services/adService';
import { useApp } from '../contexts/AppContext';
import { shareOrCopyText } from '../utils/appHelpers';

interface JuzItem {
    id: number;
    title: string;
    range: string;
    summary: string;
}

const JUZ_SUMMARIES: Record<number, string> = {
    1: "Kur'an'ın özeti Fâtiha ile başlar; iman, vahiy ve Bakara suresinin ilk kıssalarını içerir.",
    2: "Kıblenin tahvili, oruç ahkâmı, hac hükümleri ve toplumsal hukuk ilkeleri yer alır.",
    3: "Ayetel Kürsî, infak bilinci ve Âl-i İmrân suresinin tevhid ile sabır vurguları işlenir.",
    4: "Aile hukuku, yetim hakları, miras paylaşımı ve Uhud dersi üzerinde durulur.",
    5: "Toplumsal adalet, emanet, şahitlik ve aile içi haklar detaylıca açıklanır.",
    6: "Adaletle şahitlik, helal-haram sınırları ve Mâide suresinin ahde vefa çağrısı yer alır.",
    7: "Ehl-i kitap ile münasebetler ve En'âm suresinin tevhid delilleri anlatılır.",
    8: "İbrahimî tevhid duruşu, kulluk bilinci ve A'râf suresinden peygamber kıssaları işlenir.",
    9: "Hz. Şuayb ve Hz. Musa kıssaları ile Bedir ganimet ve sebat hükümleri yer alır.",
    10: "Ganimet taksimi, müminlerin kardeşliği ve Tevbe suresinin hicret vurguları anlatılır.",
    11: "Samimi tövbe, Yûnus suresinde ilahi rahmet ve Hûd suresinin başlangıcı yer alır.",
    12: "Hz. Nûh, Hûd, Sâlih kıssaları ve Hz. Yûsuf'un iffet ile sabır imtihanı anlatılır.",
    13: "Hz. Yûsuf'un Mısır'daki kavuşması, Ra'd ve İbrahim surelerinin tevhid mesajları yer alır.",
    14: "Kur'an'ın korunmuşluğu ve Nahl suresinde kâinattaki nimetlerin şükrü işlenir.",
    15: "İsrâ ve Miraç mucizesi, anne-babaya hürmet ve Kehf suresi kıssaları anlatılır.",
    16: "Hz. Musa ile Hızır kıssası, Zülkarneyn, Meryem ve Tâhâ sureleri yer alır.",
    17: "Peygamberlerin ortak daveti, tevhid mücadelesi ve Hac ibadetinin hikmetleri işlenir.",
    18: "Kurtuluşa eren müminlerin vasıfları, Nûr suresinin iffet ve edep ilkeleri anlatılır.",
    19: "Furkan, Şuarâ ve Neml surelerinde vahyin rehberliği ve peygamber kıssaları yer alır.",
    20: "Hz. Süleyman, Sebe' melikesi, Kasas ve Ankebût surelerinin ibretlik dersleri işlenir.",
    21: "Ankebût, Rûm, Lokmân'ın oğluna öğütleri ve Secde ile Ahzâb sureleri yer alır.",
    22: "Peygamber ahlakı, tesettür, Sebe', Fâtır ve Yâsîn suresinin başlangıcı anlatılır.",
    23: "Yâsîn, Sâffât, Sâd ve Zümer surelerinde haşir, şükür ve tevhid hakikatleri işlenir.",
    24: "Ümitsizliğe düşmemek, Mü'min (Gâfir) ve Fussilet surelerinde dua ile sabır anlatılır.",
    25: "İstişare ahlakı, Şûrâ, Zuhruf, Duhân ve Câsiye surelerinin hikmetleri işlenir.",
    26: "Ahkâf, Muhammed, Fetih, Hucurât ahlak ilkeleri ve Kâf suresi anlatılır.",
    27: "Zâriyât, Tûr, Necm, Kamer, Rahmân'ın nimetleri, Vâkıa ve Hadîd sureleri yer alır.",
    28: "Mücâdele'den Tahrîm'e kadar aile, infak, cuma ve takva bilinci sureleri (Kad Semi'allâh).",
    29: "Mülk (Tebâreke) suresinden Mürselât'a kâinat tefekkürü ve ahiret sahneleri yer alır.",
    30: "Nebe'den Nâs'a kıyamet bilinci, ihlâs ve günlük namazlarda okunan kısa sureler (Amme Cüzü)."
};

const getSurahName = (surahId: number): string => {
    return SURAH_META.find(s => s.id === surahId)?.name || `${surahId}. Sure`;
};

const ALL_JUZ_DATA: JuzItem[] = JUZ_BOUNDARIES.map((b) => {
    const startSurah = getSurahName(b.start.s);
    const endSurah = getSurahName(b.end.s);
    return {
        id: b.id,
        title: `${b.id}. Cüz`,
        range: `${startSurah} ${b.start.v} - ${endSurah} ${b.end.v}`,
        summary: JUZ_SUMMARIES[b.id] || ""
    };
});

export const CuzFinder: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { registerBackHandler } = useApp();
    const [selectedJuz, setSelectedJuz] = useState<JuzItem | null>(null);
    const [viewingJuzContent, setViewingJuzContent] = useState<any[] | null>(null);
    const [juzLoading, setJuzLoading] = useState(false);
    const [juzError, setJuzError] = useState<string | null>(null);
    const [shareFeedback, setShareFeedback] = useState<string | null>(null);
    const [activePageIndex, setActivePageIndex] = useState(0);
    const [showAllPages, setShowAllPages] = useState(false);
    const feedbackTimerRef = React.useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current !== null) {
                window.clearTimeout(feedbackTimerRef.current);
                feedbackTimerRef.current = null;
            }
        };
    }, []);

    const triggerShare = async (
        title: string,
        text: string,
        opts?: { arabic?: string; subtitle?: string }
    ) => {
        const res = await shareOrCopyText({
            title,
            text,
            arabic: opts?.arabic,
            subtitle: opts?.subtitle,
        });
        if (res === 'copied') {
            setShareFeedback('Paylaşım metni panoya kopyalandı');
            if (feedbackTimerRef.current !== null) {
                window.clearTimeout(feedbackTimerRef.current);
            }
            feedbackTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2200);
        }
    };

    const handleShareJuz = (juz: JuzItem) => {
        const text = `${juz.title} (${juz.range})\n\n${juz.summary}\n\n— Mümin Rehberi`;
        triggerShare(juz.title, text, { subtitle: juz.range });
    };

    const handleShareVerse = (juz: JuzItem, verse: any) => {
        const parts = [
            verse.arabic ? verse.arabic : null,
            `"${verse.turkish}"`,
            `${verse.surahName} Suresi · ${verse.verse_number}. Ayet · ${juz.title}`,
            '— Mümin Rehberi',
        ].filter(Boolean);
        triggerShare(`${verse.surahName} Suresi, ${verse.verse_number}. Ayet`, parts.join('\n\n'), {
            arabic: verse.arabic,
            subtitle: juz.title,
        });
    };

    const handleCuzSelect = async (juz: JuzItem) => {
        setSelectedJuz(juz);
        setActivePageIndex(0);
        setShowAllPages(false);
        const hasData = await checkQuranDataExists();
        if (!hasData) {
            setJuzError("Kur'an verileri indirilmemiş. Lütfen 'Kur'an-ı Kerim' menüsünden verileri indiriniz.");
            return;
        }
        setJuzLoading(true);
        setJuzError(null);
        try {
            const result = await getJuzFromDB(juz.id);
            if (result) {
                const enriched = result.verses.map((v: any) => ({
                    ...v,
                    mushafPage: getMushafPageForAyah(v.surah_id, v.verse_number),
                }));
                setViewingJuzContent(enriched);
                recordReadingActivity('quran');
            } else {
                setJuzError("Cüz verisi okunurken bir hata oluştu.");
            }
        } catch {
            setJuzError("Veritabanı hatası.");
        } finally {
            setJuzLoading(false);
        }
    };

    const juzPages = useMemo(() => {
        if (!viewingJuzContent || viewingJuzContent.length === 0) return [] as Array<{ page: number; verses: any[] }>;
        const map = new Map<number, any[]>();
        for (const v of viewingJuzContent) {
            const p = v.mushafPage || getMushafPageForAyah(v.surah_id, v.verse_number);
            const list = map.get(p);
            if (list) list.push(v);
            else map.set(p, [v]);
        }
        return Array.from(map.entries())
            .sort((a, b) => a[0] - b[0])
            .map(([page, verses]) => ({ page, verses }));
    }, [viewingJuzContent]);

    const surahsInJuz = useMemo(() => {
        if (!viewingJuzContent) return [] as Array<{ id: number; name: string; pageIndex: number }>;
        const seen = new Set<number>();
        const list: Array<{ id: number; name: string; pageIndex: number }> = [];
        for (const v of viewingJuzContent) {
            if (!seen.has(v.surah_id)) {
                seen.add(v.surah_id);
                const pageNo = v.mushafPage || getMushafPageForAyah(v.surah_id, v.verse_number);
                const pageIdx = Math.max(0, juzPages.findIndex((p) => p.page === pageNo));
                list.push({ id: v.surah_id, name: v.surahName, pageIndex: pageIdx });
            }
        }
        return list;
    }, [viewingJuzContent, juzPages]);

    const visibleVerses = useMemo(() => {
        if (!viewingJuzContent) return [];
        if (showAllPages || juzPages.length === 0) return viewingJuzContent;
        return juzPages[Math.min(activePageIndex, juzPages.length - 1)]?.verses || [];
    }, [viewingJuzContent, showAllPages, juzPages, activePageIndex]);

    const handleBack = useCallback(() => {
        if (selectedJuz) {
            setSelectedJuz(null);
            setViewingJuzContent(null);
            setJuzError(null);
            notifyAdTransitionOpportunity();
        } else {
            onBack();
        }
    }, [selectedJuz, onBack]);

    useEffect(() => {
        return registerBackHandler('cuz-reader', () => {
            if (selectedJuz) {
                setSelectedJuz(null);
                setViewingJuzContent(null);
                setJuzError(null);
                notifyAdTransitionOpportunity();
                return true;
            }
            return false;
        });
    }, [registerBackHandler, selectedJuz]);

    return (
        <div className="h-full flex flex-col overflow-hidden bg-warm-200 dark:bg-slate-950">
            {/* Header */}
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
                        {selectedJuz ? selectedJuz.title : "Kur'an Cüzleri"}
                    </h2>
                    {selectedJuz && (
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                            {selectedJuz.range}
                        </p>
                    )}
                </div>
                {selectedJuz ? (
                    <button
                        type="button"
                        onClick={() => handleShareJuz(selectedJuz)}
                        aria-label="Cüz bilgisini paylaş"
                        className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
                    >
                        <Share2 size={18} />
                    </button>
                ) : (
                    <div className="w-11 shrink-0" />
                )}
            </header>

            {shareFeedback && (
                <div
                    className="fixed left-1/2 -translate-x-1/2 z-[160] max-w-[calc(100vw-32px)] truncate px-4 py-2 rounded-[10px] bg-emerald-700 text-white text-xs font-semibold shadow-lg whitespace-nowrap"
                    style={{ top: 'calc(max(var(--sat, 0px), 10px) + 58px)' }}
                >
                    {shareFeedback}
                </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10">
                {selectedJuz ? (
                    <div className="h-full flex flex-col">
                        {juzLoading ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-emerald-600 dark:text-emerald-400 py-16">
                                <Loader2 className="animate-spin mb-2" size={28} />
                                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Ayetler getiriliyor...</p>
                            </div>
                        ) : juzError ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3 py-16">
                                <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-[10px] flex items-center justify-center">
                                    <AlertTriangle size={28} />
                                </div>
                                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50">Veri Bulunamadı</h3>
                                <p className="text-slate-500 dark:text-slate-400 text-sm max-w-xs">{juzError}</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 p-4 rounded-[10px] border border-limestone-200/10 arch-soft-shadow space-y-3">
                                    <div>
                                        <h4 className="font-display font-medium text-emerald-700 dark:text-emerald-400 text-sm mb-1">
                                            {selectedJuz.range}
                                        </h4>
                                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                            {selectedJuz.summary}
                                        </p>
                                    </div>

                                    {/* Mushaf Page Pagination & Quick Surah Jump */}
                                    {juzPages.length > 0 && (
                                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowAllPages((p) => !p)}
                                                    className={`min-h-[36px] px-3 rounded-[8px] text-xs font-semibold border transition-colors ${
                                                        showAllPages
                                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                                            : 'bg-warm-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                                    }`}
                                                >
                                                    {showAllPages ? 'Sayfa Sayfa Göster' : `Tüm Cüz (${juzPages.length} Syf)`}
                                                </button>
                                                {!showAllPages && (
                                                    <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                        Mushaf Syf {juzPages[activePageIndex]?.page} ({activePageIndex + 1}/{juzPages.length})
                                                    </span>
                                                )}
                                            </div>

                                            {surahsInJuz.length > 1 && (
                                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                                                    {surahsInJuz.map((s) => (
                                                        <button
                                                            key={s.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setShowAllPages(false);
                                                                setActivePageIndex(s.pageIndex);
                                                            }}
                                                            className="shrink-0 min-h-[34px] px-2.5 rounded-[7px] bg-warm-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-500/40"
                                                        >
                                                            {s.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {visibleVerses.map((verse: any) => (
                                    <div key={`${verse.surah_id}-${verse.verse_number}-${verse.id}`} className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] p-5 border border-limestone-200/10 arch-soft-shadow">
                                        <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-200/60 dark:border-slate-800">
                                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                {verse.surahName} · Ayet {verse.verse_number} · Syf {verse.mushafPage}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => handleShareVerse(selectedJuz, verse)}
                                                aria-label="Ayeti paylaş"
                                                className="min-h-[40px] min-w-[44px] px-3 rounded-[8px] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                                            >
                                                <Share2 size={14} />
                                                <span>Paylaş</span>
                                            </button>
                                        </div>
                                        {verse.arabic && (
                                            <p className="text-right font-arabic text-2xl leading-[2.2] text-slate-900 dark:text-slate-50 mb-4" dir="rtl">
                                                {verse.arabic}
                                            </p>
                                        )}
                                        <p className="text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                                            {verse.turkish}
                                        </p>
                                    </div>
                                ))}

                                {!showAllPages && juzPages.length > 1 && (
                                    <div className="flex items-center gap-2 pt-2">
                                        <button
                                            type="button"
                                            disabled={activePageIndex === 0}
                                            onClick={() => setActivePageIndex((i) => Math.max(0, i - 1))}
                                            className="flex-1 min-h-[44px] rounded-[9px] bg-warm-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-40 flex items-center justify-center gap-1.5"
                                        >
                                            <ChevronLeft size={16} />
                                            <span>Önceki Sayfa</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={activePageIndex >= juzPages.length - 1}
                                            onClick={() => setActivePageIndex((i) => Math.min(juzPages.length - 1, i + 1))}
                                            className="flex-1 min-h-[44px] rounded-[9px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 flex items-center justify-center gap-1.5"
                                        >
                                            <span>Sonraki Sayfa</span>
                                            <ChevronRight size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="limestone-surface bg-warm-50/90 dark:bg-slate-900/90 rounded-[10px] border border-limestone-200/10 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                        {ALL_JUZ_DATA.map((juz) => (
                            <button
                                key={juz.id}
                                onClick={() => handleCuzSelect(juz)}
                                className="w-full min-h-[64px] text-left px-4 py-3.5 flex justify-between items-center gap-3 hover:bg-warm-100/60 dark:hover:bg-slate-800/40 active:bg-warm-100 dark:active:bg-slate-800 transition-colors"
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-mono font-semibold text-xs tabular-nums shrink-0">
                                        {String(juz.id).padStart(2, '0')}
                                    </div>
                                    <div className="min-w-0">
                                        <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm truncate">
                                            {juz.range}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                            {juz.summary}
                                        </p>
                                    </div>
                                </div>
                                <ChevronRight size={18} className="text-slate-400 dark:text-slate-500 shrink-0" />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

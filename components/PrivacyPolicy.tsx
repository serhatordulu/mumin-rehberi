import React from 'react';
import { ChevronLeft, Shield, MapPin, Smartphone, Globe, Share2, Bell, Lock, Compass, Trash2 } from './Icons';

interface PrivacyPolicyProps {
    onBack: () => void;
}

export const PrivacyPolicy: React.FC<PrivacyPolicyProps> = ({ onBack }) => {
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
                        Gizlilik Politikası
                    </h2>
                </div>
                <div className="w-11 shrink-0" />
            </header>

            {/* Content */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 pb-10 space-y-4 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                <section className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[12px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 rounded-[8px] flex items-center justify-center shrink-0">
                                <Shield size={20} />
                            </div>
                            <div>
                                <h3 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight">
                                    Mümin Rehberi Gizlilik Taahhüdü
                                </h3>
                                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                    Son Güncelleme: 9 Aralık 2026 · Android Sürümü
                                </p>
                            </div>
                        </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        Mümin Rehberi, kullanıcı hesabı veya üyelik zorunluluğu olmadan çalışan, gizlilik odaklı bir ibadet ve rehber uygulamasıdır. İbadet kayıtlarınız, dualarınız ve tercihleriniz harici bir kullanıcı veritabanında tutulmaz; yalnızca telefonunuzda işlenir ve saklanır.
                    </p>
                </section>

                <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                        Uygulama İzinleri ve Kullanım Amaçları
                    </h3>

                    <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[12px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800">
                        <div className="p-4 flex items-start gap-3.5">
                            <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                <MapPin size={18} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    Konum Bilgisi (İsteğe Bağlı)
                                </h4>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                    <strong>Namaz Vakitleri</strong>, <strong>Kıble Pusulası</strong> ve <strong>Yakınlardaki Camiler</strong> modülleri için hassas veya yaklaşık konum izni istenebilir. Konum bilgisi yalnızca siz özelliği açtığınızda anlık hesaplama için kullanılır; geçmiş konum kaydı tutulmaz. İzin vermezseniz il ve ilçe seçerek uygulamayı eksiksiz kullanabilirsiniz.
                                </p>
                            </div>
                        </div>

                        <div className="p-4 flex items-start gap-3.5">
                            <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Bell size={18} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    Bildirimler ve Tam Zamanlı Alarmlar
                                </h4>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                    Vakit hatırlatıcıları, kandil/özel gün uyarıları ve kendi eklediğiniz <strong>Dua Hatırlatıcıları</strong> için telefonun yerel bildirim ve alarm izinleri kullanılır. Tüm bildirim zamanlamaları tamamen telefon içinde kurulur; uzaktan izleme yapılmaz.
                                </p>
                            </div>
                        </div>

                        <div className="p-4 flex items-start gap-3.5">
                            <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Compass size={18} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    Telefon Sensörleri ve Titreşim
                                </h4>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                    Kıble pusulasında Kâbe yönünü belirlemek için telefonun manyetik ve hareket sensörleri okunur. Zikirmatik ve kıble hizalamasında yalnızca dokunsal titreşim geri bildirimi sağlanır; sensör verisi dışarı aktarılmaz. Uygulama kamera veya mikrofon erişimi kullanmaz.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                        Yerel Saklama ve Dış Servisler
                    </h3>

                    <div className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface rounded-[12px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow divide-y divide-slate-200/60 dark:divide-slate-800">
                        <div className="p-4 flex items-start gap-3.5">
                            <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Lock size={18} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    Telefon İçi Depolama
                                </h4>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                    İndirdiğiniz Kur&apos;an paketi, hadis arşivi, hatim ilerlemeniz, kaza namazı ve zikir sayaçlarınız, özel dualarınız ve Manevi Karne istatistikleriniz yalnızca Android telefonunuzun yerel hafızasında saklanır.
                                </p>
                            </div>
                        </div>

                        <div className="p-4 flex items-start gap-3.5">
                            <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Globe size={18} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    Üçüncü Taraf İçerik ve API Sağlayıcıları
                                </h4>
                                <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1.5 leading-relaxed">
                                    <li><strong>Diyanet Verilerine Dayalı Vakitler &amp; Aladhan API:</strong> İl ve ilçeye göre günlük ve aylık namaz vakitlerini getirmek için kullanılır.</li>
                                    <li><strong>OpenStreetMap (Overpass &amp; Nominatim):</strong> Yalnızca &ldquo;Yakınlardaki Camiler&rdquo; veya konum çözümleme açıldığında seçili koordinat çevresindeki camileri sorgular.</li>
                                    <li><strong>Kur&apos;an, Meal &amp; Ses Kaynakları:</strong> Sure metinleri, Diyanet/Elmalılı mealleri ve sesli tilavet dosyalarını indirir.</li>
                                    <li><strong>Zekât Güncel Kur Servisi:</strong> Altın ve döviz kurları anonim sunucu isteğiyle güncellenir; kişisel veri gönderilmez.</li>
                                    <li><strong>Dini Asistan:</strong> Yalnızca soru sorduğunuzda yazdığınız metin ve ilgili sohbet bağlamı şifreli HTTPS bağlantısı üzerinden sunucuya ve Google Gemini API altyapısına iletilerek anlık yanıt üretilir; sohbet geçmişiniz sunucuda tutulmaz.</li>
                                </ul>
                            </div>
                        </div>

                        <div className="p-4 flex items-start gap-3.5">
                            <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Smartphone size={18} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                                    Reklam ve Rıza Hizmetleri (Google AdMob &amp; UMP)
                                </h4>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                    Uygulamayı ücretsiz sunabilmek amacıyla Google AdMob reklam altyapısı kullanılır. AdMob; reklam gösterimi, sıklık kontrolü, hata/performans teşhisi ve sahtecilik önleme için Android Reklam Kimliği (AD_ID), yaklaşık IP tabanlı konum, temel telefon bilgileri ve reklam etkileşim sinyallerini Google Gizlilik Politikası çerçevesinde işleyebilir. Gerekli bölgelerde Google UMP rıza penceresi sunulur; reklam kişiselleştirme tercihlerinizi telefonun Ayarlar &gt; Google &gt; Reklamlar menüsünden yönetebilirsiniz.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-4 rounded-[12px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-[7px] bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Trash2 size={18} />
                    </div>
                    <div>
                        <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm mb-1">
                            Verilerinizi Silme ve Kontrol
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            Uygulama içi sıfırlama seçeneklerini kullanarak veya Android Ayarlar &gt; Uygulamalar &gt; Mümin Rehberi &gt; Depolama ve Önbellek adımından tüm yerel verilerinizi dilediğiniz an kalıcı olarak silebilirsiniz.
                        </p>
                    </div>
                </section>

                <section className="bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-5 rounded-[12px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow text-center">
                    <h4 className="font-display font-medium text-slate-900 dark:text-slate-100 text-sm mb-1.5">
                        İletişim ve Destek
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                        Gizlilik politikası, veri talepleri veya geri bildirimleriniz için geliştirici ekibimizle doğrudan iletişime geçebilirsiniz.
                    </p>
                    <a
                        href="mailto:serhatordulu83@gmail.com"
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[8px] font-semibold text-sm transition-colors"
                    >
                        <Share2 size={16} /> serhatordulu83@gmail.com
                    </a>
                </section>

                <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 pt-1">
                    &copy; 2026 Mümin Rehberi. Tüm Hakları Saklıdır.
                </p>
            </div>
        </div>
    );
};

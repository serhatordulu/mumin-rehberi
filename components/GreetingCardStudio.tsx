import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  ChevronLeft, Share2, Download, Copy, Check, PenLine, RefreshCcw, AppIcon
} from './Icons';
import { useApp } from '../contexts/AppContext';

interface GreetingCardStudioProps {
  onBack: () => void;
}

type OccasionKey = 'cuma' | 'kandil' | 'bayram' | 'dua';
type CardThemeId = 'emerald_dome' | 'ivory_calligraphy' | 'night_lantern' | 'gold_leaf';

interface OccasionConfig {
  id: OccasionKey;
  label: string;
  defaultTitle: string;
  subLabel: string;
  messages: string[];
}

interface CardTheme {
  id: CardThemeId;
  label: string;
  bg: string;
  bgGradientEnd: string;
  borderColor: string;
  titleColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  swatchClass: string;
}

const OCCASIONS: OccasionConfig[] = [
  {
    id: 'cuma',
    label: 'Hayırlı Cumalar',
    defaultTitle: 'Hayırlı Cumalar',
    subLabel: 'Cuma Bereketi',
    messages: [
      'Rabbim gönlümüzden geçen hayırlı duaları kabul, ömrümüzü bereketli, kalplerimizi huzurlu eylesin. Cumanız mübarek olsun.',
      'Duaların geri çevrilmediği bu mübarek günde Rabbim sevdiklerinizle birlikte sağlık, afiyet ve iman selameti nasip etsin.',
      'Gönlümüzdeki sıkıntıların feraha, beklediğimiz hayırların gerçeğe dönüşmesi duasıyla; Hayırlı Cumalar.',
      'Allah’ın rahmeti, mağfireti ve bereketi üzerinize olsun. Cumanız mübarek, dualarınız makbul olsun.',
    ],
  },
  {
    id: 'kandil',
    label: 'Kandil Tebriki',
    defaultTitle: 'Kandiliniz Mübarek Olsun',
    subLabel: 'Mübarek Gece',
    messages: [
      'Bu mübarek gecenin feyzi ve bereketi üzerinize olsun; dualarınız kabul, gönlünüz huzurla dolsun.',
      'Rahmet ve mağfiret kapılarının sonuna kadar açıldığı bu anlamlı gecede Rabbim bizleri affına mazhar kılsın.',
      'Kandiliniz mübarek olsun. Sevdiklerinizle birlikte sağlık, huzur ve hayırlarla dolu nice kandillere erişmenizi dilerim.',
      'Gecenin nuru hanenize huzur, kalbinize inşirah, ömrünüze bereket getirsin. Mübarek geceniz hayırlara vesile olsun.',
    ],
  },
  {
    id: 'bayram',
    label: 'Bayram Tebriki',
    defaultTitle: 'Bayramınız Mübarek Olsun',
    subLabel: 'Bayram Sevinci',
    messages: [
      'Sevginin, kardeşliğin ve paylaşmanın çoğaldığı nice güzel bayramlara sağlık ve huzurla erişmek duasıyla; Bayramınız mübarek olsun.',
      'Kırgınlıkların son bulduğu, gönüllerin birleştiği mübarek bayramınız ailenize neşe ve bereket getirsin.',
      'Rabbim tuttuğumuz oruçları, kıldığımız namazları ve yaptığımız hayırları kabul buyursun. Hayırlı bayramlar.',
      'Uzakların yakın olduğu, tebessümlerin çoğaldığı huzurlu ve bereketli bir bayram geçirmenizi dilerim.',
    ],
  },
  {
    id: 'dua',
    label: 'Dua & Bereket',
    defaultTitle: 'Gününüz Hayırla Dolsun',
    subLabel: 'Samimi Temenni',
    messages: [
      'Allah’ım; kalbimize inşirah, işlerimize kolaylık, rızkımıza bereket ve hanelerimize huzur ihsan eyle.',
      'Sabahın bereketi, günün hayrı ve Rabbimizin lütfu üzerinize olsun. Selam ve dua ile.',
      'Rabbim adım attığınız her hayırlı yolda yardımcınız olsun, gönlünüze ferahlık versin.',
      'Her işin başı Bismillah, her nimetin şükrü Elhamdülillah. Gününüz nurlu ve bereketli olsun.',
    ],
  },
];

const THEMES: CardTheme[] = [
  {
    id: 'emerald_dome',
    label: 'Zümrüt Kubbe',
    bg: '#0E4D3B',
    bgGradientEnd: '#072C22',
    borderColor: '#D4AF37',
    titleColor: '#FFFFFF',
    textColor: '#ECFDF5',
    mutedColor: '#A7F3D0',
    accentColor: '#E5C158',
    swatchClass: 'bg-[#0E4D3B] border-[#D4AF37]',
  },
  {
    id: 'ivory_calligraphy',
    label: 'Fildişi Hat',
    bg: '#FAF5EA',
    bgGradientEnd: '#EFE6D2',
    borderColor: '#B48A3E',
    titleColor: '#17251E',
    textColor: '#334139',
    mutedColor: '#6C624F',
    accentColor: '#047857',
    swatchClass: 'bg-[#FAF5EA] border-[#B48A3E]',
  },
  {
    id: 'night_lantern',
    label: 'Gece Kandili',
    bg: '#111827',
    bgGradientEnd: '#090D16',
    borderColor: '#C59B43',
    titleColor: '#F8FAFC',
    textColor: '#E2E8F0',
    mutedColor: '#94A3B8',
    accentColor: '#E5C158',
    swatchClass: 'bg-[#111827] border-[#C59B43]',
  },
  {
    id: 'gold_leaf',
    label: 'Altın Varak',
    bg: '#3B2814',
    bgGradientEnd: '#23160A',
    borderColor: '#E5C158',
    titleColor: '#FFFBEB',
    textColor: '#FDE68A',
    mutedColor: '#D6B98C',
    accentColor: '#FCD34D',
    swatchClass: 'bg-[#3B2814] border-[#E5C158]',
  },
];

const GREETING_PRESET_KEY = 'greeting_card_preset';

const wrapCanvasText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
};

export const GreetingCardStudio: React.FC<GreetingCardStudioProps> = ({ onBack }) => {
  const { vibrationEnabled } = useApp();

  const [occasion, setOccasion] = useState<OccasionKey>('cuma');
  const [themeId, setThemeId] = useState<CardThemeId>('emerald_dome');
  const [cardTitle, setCardTitle] = useState<string>(OCCASIONS[0].defaultTitle);
  const [messageText, setMessageText] = useState<string>(OCCASIONS[0].messages[0]);
  const [senderName, setSenderName] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(GREETING_PRESET_KEY);
      if (!raw) return;
      localStorage.removeItem(GREETING_PRESET_KEY);
      const parsed = JSON.parse(raw) as { occasion?: OccasionKey; title?: string };
      if (parsed?.occasion) {
        const matched = OCCASIONS.find((o) => o.id === parsed.occasion);
        if (matched) {
          setOccasion(matched.id);
          setCardTitle(parsed.title || matched.defaultTitle);
          setMessageText(matched.messages[0]);
        }
      } else if (parsed?.title) {
        setCardTitle(parsed.title);
      }
    } catch {
      // Ignore malformed preset
    }
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeOccasion = OCCASIONS.find((o) => o.id === occasion) || OCCASIONS[0];
  const activeTheme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  const showToast = (msg: string) => {
    setFeedback(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const handleSelectOccasion = (next: OccasionConfig) => {
    setOccasion(next.id);
    setCardTitle(next.defaultTitle);
    setMessageText(next.messages[0]);
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
  };

  const handleSelectPresetMessage = (msg: string) => {
    setMessageText(msg);
    if (vibrationEnabled && navigator.vibrate) navigator.vibrate(10);
  };

  const renderCardCanvas = async (): Promise<HTMLCanvasElement | null> => {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await document.fonts.ready.catch(() => {});
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, activeTheme.bg);
    grad.addColorStop(1, activeTheme.bgGradientEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer & inner hairline architectural arch frames
    ctx.strokeStyle = activeTheme.borderColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, canvas.width - 112, canvas.height - 112);

    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    ctx.strokeRect(76, 76, canvas.width - 152, canvas.height - 152);

    // Subtle arched crown accent at top center
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 240, 96, Math.PI, 0, false);
    ctx.stroke();

    // Subtle crescent emblem
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = activeTheme.accentColor;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, 200, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = activeTheme.bg;
    ctx.beginPath();
    ctx.arc(canvas.width / 2 + 12, 194, 25, 0, Math.PI * 2);
    ctx.fill();

    // Kicker label
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = activeTheme.mutedColor;
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(activeOccasion.subLabel, canvas.width / 2, 340);

    // Main Title
    ctx.globalAlpha = 1;
    ctx.fillStyle = activeTheme.titleColor;
    ctx.font = '600 62px "Playfair Display", Georgia, serif';
    const titleLines = wrapCanvasText(ctx, cardTitle.trim() || activeOccasion.defaultTitle, 820);
    let cursorY = 430;
    for (const line of titleLines) {
      ctx.fillText(line, canvas.width / 2, cursorY);
      cursorY += 76;
    }

    // Divider line
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = activeTheme.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 90, cursorY + 18);
    ctx.lineTo(canvas.width / 2 + 90, cursorY + 18);
    ctx.stroke();

    // Message Body
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = activeTheme.textColor;
    ctx.font = '400 38px "Plus Jakarta Sans", system-ui, sans-serif';
    const bodyLines = wrapCanvasText(ctx, messageText.trim(), 790);
    let bodyY = cursorY + 100;
    for (const line of bodyLines.slice(0, 9)) {
      ctx.fillText(line, canvas.width / 2, bodyY);
      bodyY += 58;
    }

    // Signature
    if (senderName.trim()) {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = activeTheme.accentColor;
      ctx.font = '600 34px "Playfair Display", Georgia, serif';
      ctx.fillText(`— ${senderName.trim()}`, canvas.width / 2, 1140);
    }

    // Subtle app footer mark
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = activeTheme.mutedColor;
    ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Mümin Rehberi', canvas.width / 2, 1230);

    return canvas;
  };

  const renderCardCanvasBlob = async (): Promise<Blob | null> => {
    const canvas = await renderCardCanvas();
    if (!canvas) return null;
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
    });
  };

  const renderCardCanvasBase64 = async (): Promise<string | null> => {
    const canvas = await renderCardCanvas();
    if (!canvas) return null;
    const dataUrl = canvas.toDataURL('image/png', 0.95);
    const commaIdx = dataUrl.indexOf(',');
    return commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  };

  const writeNativePngFile = async (directory: Directory, fileName: string): Promise<string | null> => {
    const base64Data = await renderCardCanvasBase64();
    if (!base64Data) return null;
    const result = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory,
      recursive: true,
    });
    return result.uri;
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    const timestamp = Date.now();

    try {
      if (Capacitor.isNativePlatform()) {
        const docsPath = `MuminRehberi/mumin-rehberi-${occasion}-${timestamp}.png`;
        try {
          const savedUri = await writeNativePngFile(Directory.Documents, docsPath);
          if (savedUri) {
            showToast('Kart görseli Belgeler/MuminRehberi klasörüne kaydedildi.');
            if (vibrationEnabled && navigator.vibrate) navigator.vibrate(25);
            return;
          }
        } catch {
          // Scoped storage on some Android versions restricts Documents; fall back to Cache + native save sheet
        }

        const cacheUri = await writeNativePngFile(
          Directory.Cache,
          `mumin-rehberi-${occasion}-${timestamp}.png`
        );
        if (!cacheUri) {
          showToast('Kart görseli hazırlanamadı.');
          return;
        }
        await Share.share({
          title: cardTitle.trim() || activeOccasion.defaultTitle,
          files: [cacheUri],
          dialogTitle: 'Görseli Kaydet veya Paylaş',
        });
        return;
      }

      const blob = await renderCardCanvasBlob();
      if (!blob) {
        showToast('Kart görseli hazırlanamadı.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mumin-rehberi-${occasion}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Kart görseli indirildi.');
    } catch (err: any) {
      const msg = String(err?.message || err || '').toLowerCase();
      if (!msg.includes('cancel') && !msg.includes('abort')) {
        showToast('Kart görseli kaydedilemedi.');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareCard = async () => {
    setIsExporting(true);
    const fullText = `${cardTitle.trim()}\n\n${messageText.trim()}${senderName.trim() ? `\n\n— ${senderName.trim()}` : ''}\n\nMümin Rehberi`;

    try {
      if (Capacitor.isNativePlatform()) {
        const cacheUri = await writeNativePngFile(
          Directory.Cache,
          `mumin-rehberi-${occasion}-${Date.now()}.png`
        );
        if (cacheUri) {
          try {
            await Share.share({
              title: cardTitle.trim() || activeOccasion.defaultTitle,
              text: fullText,
              files: [cacheUri],
              dialogTitle: 'Tebrik Kartını Paylaş',
            });
            return;
          } catch (fileShareErr: any) {
            const msg = String(fileShareErr?.message || fileShareErr || '').toLowerCase();
            if (msg.includes('cancel') || msg.includes('abort')) {
              return;
            }
          }
        }
      } else {
        const blob = await renderCardCanvasBlob();
        if (blob && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
          const file = new File([blob], `mumin-rehberi-${occasion}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: cardTitle.trim(),
              text: fullText,
              files: [file],
            });
            return;
          }
        }
      }

      await Share.share({
        title: cardTitle.trim(),
        text: fullText,
        dialogTitle: 'Tebrik Kartını Paylaş',
      });
    } catch (err: any) {
      const msg = String(err?.message || err || '').toLowerCase();
      if (msg.includes('cancel') || msg.includes('abort')) {
        return;
      }
      await handleCopyText();
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyText = async () => {
    const fullText = `${cardTitle.trim()}\n\n${messageText.trim()}${senderName.trim() ? `\n\n— ${senderName.trim()}` : ''}`;
    try {
      await navigator.clipboard.writeText(fullText);
      showToast('Tebrik metni kopyalandı.');
      if (vibrationEnabled && navigator.vibrate) navigator.vibrate(20);
    } catch {
      showToast('Kopyalama desteklenmiyor.');
    }
  };

  return (
    <div className="h-full flex flex-col bg-warm-200 dark:bg-slate-950 overflow-hidden relative">
      {/* Header */}
      <header
        className="flex items-center justify-between px-3 bg-warm-200/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-40 sticky top-0"
        style={{ paddingTop: 'calc(max(var(--sat, 0px), 10px))', paddingBottom: '10px' }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Geri"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <AppIcon icon={ChevronLeft} sizeName="md" />
        </button>

        <div className="text-center truncate flex-1 px-2">
          <h2 className="font-display text-lg font-medium text-slate-900 dark:text-slate-50 leading-tight truncate">
            Tebrik Kartları
          </h2>
        </div>

        <button
          type="button"
          onClick={handleShareCard}
          disabled={isExporting}
          aria-label="Kartı paylaş"
          className="min-w-[44px] min-h-[44px] rounded-[8px] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-warm-100 dark:hover:bg-slate-900 active:scale-95 transition-all shrink-0"
        >
          <AppIcon icon={Share2} size={19} />
        </button>
      </header>

      {/* Inline Toast Feedback */}
      {feedback && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-[160] max-w-[calc(100vw-32px)] truncate px-4 py-2 rounded-[10px] bg-emerald-700 text-white text-xs font-semibold shadow-lg whitespace-nowrap"
          style={{ top: 'calc(max(var(--sat, 0px), 10px) + 58px)' }}
        >
          {feedback}
        </div>
      )}

      {/* Scrollable Studio */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-8">
        {/* Occasion Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {OCCASIONS.map((item) => {
            const active = occasion === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectOccasion(item)}
                className={`min-h-[44px] px-2.5 py-2 rounded-[9px] text-xs font-semibold border transition-all text-center whitespace-nowrap truncate ${
                  active
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-start gap-4 lg:gap-6">
          {/* Live Card Preview */}
          <div className="lg:sticky lg:top-2">
            <div
              className="relative w-full max-w-[330px] sm:max-w-[360px] mx-auto aspect-[4/5] rounded-[16px] p-5 flex flex-col items-center justify-between text-center overflow-hidden shadow-md transition-colors duration-200"
              style={{
                background: `linear-gradient(180deg, ${activeTheme.bg} 0%, ${activeTheme.bgGradientEnd} 100%)`,
              }}
            >
              {/* Architectural Frame */}
              <div
                className="absolute inset-3.5 rounded-[12px] pointer-events-none"
                style={{ border: `1px solid ${activeTheme.borderColor}`, opacity: 0.45 }}
              />
              <div
                className="absolute inset-5 rounded-[8px] pointer-events-none"
                style={{ border: `1px solid ${activeTheme.borderColor}`, opacity: 0.22 }}
              />

              {/* Top Crescent Motif */}
              <div className="relative z-10 pt-2 flex flex-col items-center">
                <svg width="52" height="36" viewBox="0 0 52 36" fill="none" aria-hidden="true">
                  <path
                    d="M6 34C6 19.6406 14.9543 8 26 8C37.0457 8 46 19.6406 46 34"
                    stroke={activeTheme.borderColor}
                    strokeOpacity="0.45"
                    strokeWidth="1.5"
                  />
                  <circle cx="26" cy="20" r="7.5" fill={activeTheme.accentColor} />
                  <circle cx="29" cy="18.5" r="6.2" fill={activeTheme.bg} />
                </svg>
                <span
                  className="text-[11px] font-semibold tracking-wide mt-1"
                  style={{ color: activeTheme.mutedColor }}
                >
                  {activeOccasion.subLabel}
                </span>
              </div>

              {/* Center Title & Message */}
              <div className="relative z-10 px-3 space-y-3 my-auto">
                <h3
                  className="font-display text-2xl font-medium leading-snug text-balance"
                  style={{ color: activeTheme.titleColor }}
                >
                  {cardTitle.trim() || activeOccasion.defaultTitle}
                </h3>
                <div
                  className="w-14 h-0.5 mx-auto rounded-full"
                  style={{ backgroundColor: activeTheme.accentColor, opacity: 0.65 }}
                />
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: activeTheme.textColor }}
                >
                  {messageText.trim() || activeOccasion.messages[0]}
                </p>
              </div>

              {/* Signature & Mark */}
              <div className="relative z-10 pb-2 space-y-1.5">
                {senderName.trim() && (
                  <p
                    className="font-display text-sm font-medium"
                    style={{ color: activeTheme.accentColor }}
                  >
                    — {senderName.trim()}
                  </p>
                )}
                <p
                  className="text-[10px] font-medium tracking-wide opacity-70"
                  style={{ color: activeTheme.mutedColor }}
                >
                  Mümin Rehberi
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 min-w-0">
            {/* Theme Selector */}
            <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-4 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Kart Teması
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {activeTheme.label}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {THEMES.map((theme) => {
                  const selected = theme.id === themeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setThemeId(theme.id)}
                      className={`min-h-[48px] px-2 py-2 rounded-[9px] border flex flex-col items-center justify-center gap-1.5 transition-all ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-500'
                          : 'border-slate-200/80 dark:border-slate-800 bg-warm-100/70 dark:bg-slate-800/60'
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-full border-2 ${theme.swatchClass}`} />
                      <span className="text-[10px] font-medium text-slate-700 dark:text-slate-300 truncate max-w-full">
                        {theme.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preset Messages */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Hazır Tebrik Mesajları
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = activeOccasion.messages.indexOf(messageText);
                    const next = activeOccasion.messages[(idx + 1) % activeOccasion.messages.length];
                    handleSelectPresetMessage(next);
                  }}
                  className="min-h-[36px] px-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1"
                >
                  <AppIcon icon={RefreshCcw} size={13} /> Değiştir
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {activeOccasion.messages.map((msg, i) => {
                  const active = messageText === msg;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSelectPresetMessage(msg)}
                      className={`min-w-[210px] max-w-[240px] p-3 rounded-[10px] border text-left text-xs leading-relaxed shrink-0 transition-all ${
                        active
                          ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-600/50 text-slate-900 dark:text-slate-100'
                          : 'limestone-surface bg-warm-50/90 dark:bg-slate-900/90 border-limestone-200/10 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <p className="line-clamp-3">{msg}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Title, Message & Signature */}
            <div className="limestone-surface bg-warm-50/95 dark:bg-slate-900/95 rounded-[12px] p-4 border border-limestone-200/10 dark:border-slate-800 arch-soft-shadow space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <AppIcon icon={PenLine} size={13} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Kart Başlığı</span>
                </label>
                <input
                  type="text"
                  value={cardTitle}
                  onChange={(e) => setCardTitle(e.target.value)}
                  onFocus={(e) => {
                    const t = e.currentTarget;
                    setTimeout(() => t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
                  }}
                  placeholder="Örn. Hayırlı Cumalar"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-[9px] bg-warm-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5 block">
                  Mesajınız
                </label>
                <textarea
                  rows={3}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onFocus={(e) => {
                    const t = e.currentTarget;
                    setTimeout(() => t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
                  }}
                  placeholder="Tebrik mesajınızı yazın..."
                  className="w-full px-3.5 py-2.5 rounded-[9px] bg-warm-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600 resize-none leading-relaxed"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5 block">
                  Gönderen İmza (İsteğe Bağlı)
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  onFocus={(e) => {
                    const t = e.currentTarget;
                    setTimeout(() => t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 180);
                  }}
                  placeholder="Örn. Ahmet Yılmaz ve Ailesi"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-[9px] bg-warm-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Share & Download Actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleShareCard}
                className="w-full min-h-[48px] px-4 py-3 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-60"
              >
                <AppIcon icon={Share2} size={17} />
                <span>Tebrik Kartını Paylaş</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleDownloadPng}
                  className="min-h-[44px] px-3 py-2.5 rounded-[9px] limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                >
                  <AppIcon icon={Download} size={15} className="text-emerald-700 dark:text-emerald-400" />
                  <span>Görseli İndir</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="min-h-[44px] px-3 py-2.5 rounded-[9px] limestone-surface bg-warm-50/95 dark:bg-slate-900/95 border border-limestone-200/10 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                >
                  <AppIcon icon={feedback?.includes('kopyalandı') ? Check : Copy} size={15} className="text-emerald-700 dark:text-emerald-400" />
                  <span>Metni Kopyala</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

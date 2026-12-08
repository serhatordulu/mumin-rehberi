import { Capacitor, registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { launchExternalUri } from './ratingService';

export type ShareResultStatus = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface SharePayload {
  title: string;
  text: string;
  arabic?: string;
  subtitle?: string;
  renderCustomImageBase64?: (target: 'story' | 'default') => Promise<string | null>;
}

export interface ShareActionOutcome {
  status: ShareResultStatus;
  notice?: string;
}

export interface InstalledSocialApps {
  instagram: boolean;
  whatsapp: boolean;
  telegram: boolean;
  x: boolean;
}

interface SocialSharePluginInterface {
  checkInstalledApps(): Promise<InstalledSocialApps>;
  shareToInstagramStory(options: {
    base64Png: string;
    topColor?: string;
    bottomColor?: string;
  }): Promise<{ launched: boolean; reason?: string }>;
  shareToApp(options: {
    target: 'whatsapp' | 'telegram' | 'instagram' | 'x';
    text?: string;
    base64Png?: string;
  }): Promise<{ launched: boolean; reason?: string }>;
}

const SocialShare = registerPlugin<SocialSharePluginInterface>('SocialShare');

export const copyPlainText = async (text: string): Promise<boolean> => {
  if (!text || typeof window === 'undefined') return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

export const checkInstalledSocialApps = async (): Promise<InstalledSocialApps> => {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return { instagram: true, whatsapp: true, telegram: true, x: true };
  }
  try {
    return await SocialShare.checkInstalledApps();
  } catch {
    return { instagram: true, whatsapp: true, telegram: true, x: true };
  }
};

const base64ToBlob = (base64: string): Blob => {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binStr = atob(clean);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/png' });
};

const triggerBrowserPngDownload = (base64Png: string, fileName: string): boolean => {
  if (typeof document === 'undefined') return false;
  try {
    const blob = base64ToBlob(base64Png);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    return true;
  } catch {
    return false;
  }
};

const writeCachePngAndGetUri = async (base64Png: string, prefix = 'mumin-paylasim'): Promise<string | null> => {
  try {
    const clean = base64Png.includes(',') ? base64Png.split(',')[1] : base64Png;
    const res = await Filesystem.writeFile({
      path: `${prefix}-${Date.now()}.png`,
      data: clean,
      directory: Directory.Cache,
      recursive: true,
    });
    return res.uri;
  } catch {
    return null;
  }
};

const drawWrappedText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number => {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }

  const trimmedLines = lines.slice(0, maxLines);
  if (lines.length > maxLines && trimmedLines.length > 0) {
    trimmedLines[trimmedLines.length - 1] = `${trimmedLines[trimmedLines.length - 1].slice(0, Math.max(0, trimmedLines[trimmedLines.length - 1].length - 1))}…`;
  }

  let y = startY;
  for (const line of trimmedLines) {
    if (line === '') {
      y += lineHeight * 0.45;
    } else {
      ctx.fillText(line, centerX, y);
      y += lineHeight;
    }
  }
  return y;
};

export const renderDefaultStoryCardBase64 = async (payload: SharePayload): Promise<string | null> => {
  if (typeof document === 'undefined') return null;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // Proceed cleanly even if fonts API rejects
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background deep emerald atmospheric gradient
  const grad = ctx.createLinearGradient(0, 0, W * 0.35, H);
  grad.addColorStop(0, '#0D3B2E');
  grad.addColorStop(0.5, '#09221B');
  grad.addColorStop(1, '#07110E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle warm top glow
  const glow = ctx.createRadialGradient(W / 2, 340, 30, W / 2, 340, 620);
  glow.addColorStop(0, 'rgba(212, 175, 55, 0.14)');
  glow.addColorStop(1, 'rgba(212, 175, 55, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Architectural outer & inner hairline frames
  ctx.strokeStyle = 'rgba(233, 199, 126, 0.34)';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 76, W - 112, H - 152);

  ctx.strokeStyle = 'rgba(233, 199, 126, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(74, 94, W - 148, H - 188);

  // Subtle geometric diamond ornament at top center
  ctx.save();
  ctx.translate(W / 2, 196);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(233, 199, 126, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-14, -14, 28, 28);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // Subtitle / Brand header
  ctx.fillStyle = 'rgba(233, 199, 126, 0.9)';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.subtitle || 'Mümin Rehberi', W / 2, 250);

  // Title
  ctx.fillStyle = '#F7E7C0';
  ctx.font = '600 44px "Fraunces", Georgia, serif';
  let cursorY = drawWrappedText(ctx, payload.title, W / 2, 330, 840, 58, 3);
  cursorY += 28;

  // Hairline accent divider
  ctx.fillStyle = 'rgba(233, 199, 126, 0.48)';
  ctx.fillRect(W / 2 - 70, cursorY, 140, 2);
  cursorY += 44;

  // Optional Arabic Calligraphy
  if (payload.arabic && payload.arabic.trim()) {
    const prevDir = ctx.direction;
    ctx.direction = 'rtl';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '400 54px "Amiri", Georgia, serif';
    cursorY = drawWrappedText(ctx, payload.arabic.trim(), W / 2, cursorY, 840, 86, 4);
    ctx.direction = prevDir;
    cursorY += 32;
  }

  // Clean body text (avoid duplicate signature if already at the end)
  const cleanBody = payload.text
    .replace(/\n*—?\s*Mümin Rehberi(\s+Dini Asistan)?\s*$/i, '')
    .trim();

  const bodyLen = cleanBody.length;
  const bodyFontSize = bodyLen > 520 ? 30 : bodyLen > 320 ? 34 : bodyLen > 180 ? 38 : 44;
  const bodyLineHeight = Math.round(bodyFontSize * 1.48);
  const maxVisibleLines = Math.max(2, Math.floor((H - 260 - cursorY) / bodyLineHeight));

  ctx.fillStyle = 'rgba(248, 250, 249, 0.95)';
  ctx.font = `400 ${bodyFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  drawWrappedText(ctx, cleanBody, W / 2, cursorY, 840, bodyLineHeight, Math.min(16, maxVisibleLines));

  // Bottom footer signature
  ctx.fillStyle = 'rgba(233, 199, 126, 0.35)';
  ctx.fillRect(W / 2 - 50, H - 230, 100, 2);

  ctx.fillStyle = '#E9C77E';
  ctx.font = '600 32px "Fraunces", Georgia, serif';
  ctx.fillText('Mümin Rehberi', W / 2, H - 196);

  ctx.fillStyle = 'rgba(226, 232, 229, 0.65)';
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("Vakit · Kur'an · Dua · Zikir", W / 2, H - 144);

  const dataUrl = canvas.toDataURL('image/png', 0.94);
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
};

export const resolveShareCardImageBase64 = async (
  payload: SharePayload,
  target: 'story' | 'default' = 'story'
): Promise<string | null> => {
  if (payload.renderCustomImageBase64) {
    try {
      const custom = await payload.renderCustomImageBase64(target);
      if (custom) return custom;
    } catch {
      // Fallback to default story card
    }
  }
  return renderDefaultStoryCardBase64(payload);
};

export const executeInstagramStoryShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  const base64Png = await resolveShareCardImageBase64(payload, 'story');
  if (!base64Png) {
    return { status: 'failed', notice: 'Hikaye görseli hazırlanamadı.' };
  }

  if (Capacitor.isNativePlatform()) {
    if (Capacitor.getPlatform() === 'android') {
      try {
        const res = await SocialShare.shareToInstagramStory({
          base64Png,
          topColor: '#0D3B2E',
          bottomColor: '#07110E',
        });
        if (res.launched) {
          return { status: 'shared' };
        }
      } catch {
        // Fallback to native file share
      }
    }

    const uri = await writeCachePngAndGetUri(base64Png, 'mumin-hikaye');
    if (uri) {
      try {
        await Share.share({
          title: payload.title,
          files: [uri],
          dialogTitle: 'Instagram Hikaye ile Paylaş',
        });
        return { status: 'shared' };
      } catch (err: unknown) {
        const msg = String((err as { message?: string })?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('abort')) return { status: 'cancelled' };
      }
    }
  }

  // Web / PWA: navigator.share with PNG file if supported, otherwise download + copy caption
  const blob = base64ToBlob(base64Png);
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([blob], 'mumin-hikaye.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          files: [file],
        });
        return { status: 'shared' };
      }
    } catch (err: unknown) {
      const msg = String((err as { message?: string })?.message || '').toLowerCase();
      if (msg.includes('abort') || msg.includes('cancel')) return { status: 'cancelled' };
    }
  }

  const downloaded = triggerBrowserPngDownload(base64Png, 'mumin-rehberi-hikaye.png');
  await copyPlainText(payload.text);
  if (downloaded) {
    return {
      status: 'shared',
      notice: '9:16 Hikaye görseli indirildi; Instagram Hikaye’de paylaşabilirsiniz.',
    };
  }
  return { status: 'failed', notice: 'Hikaye görseli paylaşılamadı.' };
};

export const executeWhatsAppStatusShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  const base64Png = await resolveShareCardImageBase64(payload, 'story');

  if (Capacitor.isNativePlatform()) {
    if (Capacitor.getPlatform() === 'android' && base64Png) {
      try {
        const res = await SocialShare.shareToApp({
          target: 'whatsapp',
          text: payload.text,
          base64Png,
        });
        if (res.launched) {
          return { status: 'shared' };
        }
      } catch {
        // Fallback below
      }
    }

    if (base64Png) {
      const uri = await writeCachePngAndGetUri(base64Png, 'mumin-whatsapp-durum');
      if (uri) {
        try {
          await Share.share({
            title: payload.title,
            text: payload.text,
            files: [uri],
            dialogTitle: 'WhatsApp Durumu ile Paylaş',
          });
          return { status: 'shared' };
        } catch (err: unknown) {
          const msg = String((err as { message?: string })?.message || '').toLowerCase();
          if (msg.includes('cancel') || msg.includes('abort')) return { status: 'cancelled' };
        }
      }
    }
  }

  if (base64Png && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const blob = base64ToBlob(base64Png);
      const file = new File([blob], 'mumin-whatsapp-durum.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          files: [file],
        });
        return { status: 'shared' };
      }
    } catch (err: unknown) {
      const msg = String((err as { message?: string })?.message || '').toLowerCase();
      if (msg.includes('abort') || msg.includes('cancel')) return { status: 'cancelled' };
    }
  }

  if (base64Png) {
    const downloaded = triggerBrowserPngDownload(base64Png, 'mumin-rehberi-durum.png');
    await copyPlainText(payload.text);
    if (downloaded) {
      return {
        status: 'shared',
        notice: 'Durum görseli indirildi; WhatsApp Durumum sekmesinden paylaşabilirsiniz.',
      };
    }
  }

  return executeWhatsAppChatShare(payload);
};

export const executeWhatsAppChatShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      const res = await SocialShare.shareToApp({
        target: 'whatsapp',
        text: payload.text,
      });
      if (res.launched) return { status: 'shared' };
    } catch {
      // Fallback below
    }
  }

  const launched = launchExternalUri(
    `https://api.whatsapp.com/send?text=${encodeURIComponent(payload.text)}`,
    true
  );
  if (launched) return { status: 'shared' };

  return executeSystemShare(payload);
};

export const executeTelegramShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      const res = await SocialShare.shareToApp({
        target: 'telegram',
        text: payload.text,
      });
      if (res.launched) return { status: 'shared' };
    } catch {
      // Fallback below
    }
  }

  const launched = launchExternalUri(
    `https://t.me/share/url?url=${encodeURIComponent('https://muminrehberi.app')}&text=${encodeURIComponent(payload.text)}`,
    true
  );
  if (launched) return { status: 'shared' };

  return executeSystemShare(payload);
};

export const executeXShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  const shortText = payload.text.length > 265 ? `${payload.text.slice(0, 262)}…` : payload.text;

  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    try {
      const res = await SocialShare.shareToApp({
        target: 'x',
        text: shortText,
      });
      if (res.launched) return { status: 'shared' };
    } catch {
      // Fallback below
    }
  }

  const launched = launchExternalUri(
    `https://twitter.com/intent/tweet?text=${encodeURIComponent(shortText)}`,
    true
  );
  if (launched) return { status: 'shared' };

  return executeSystemShare(payload);
};

export const executeImageCardShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  const base64Png = await resolveShareCardImageBase64(payload, 'default');
  if (!base64Png) {
    return { status: 'failed', notice: 'Görsel kart oluşturulamadı.' };
  }

  if (Capacitor.isNativePlatform()) {
    const uri = await writeCachePngAndGetUri(base64Png, 'mumin-kart');
    if (uri) {
      try {
        await Share.share({
          title: payload.title,
          text: payload.text,
          files: [uri],
          dialogTitle: 'Görsel Kartı Paylaş',
        });
        return { status: 'shared' };
      } catch (err: unknown) {
        const msg = String((err as { message?: string })?.message || '').toLowerCase();
        if (msg.includes('cancel') || msg.includes('abort')) return { status: 'cancelled' };
      }
    }
  }

  const blob = base64ToBlob(base64Png);
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    try {
      const file = new File([blob], 'mumin-rehberi-kart.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          files: [file],
        });
        return { status: 'shared' };
      }
    } catch (err: unknown) {
      const msg = String((err as { message?: string })?.message || '').toLowerCase();
      if (msg.includes('abort') || msg.includes('cancel')) return { status: 'cancelled' };
    }
  }

  const downloaded = triggerBrowserPngDownload(base64Png, 'mumin-rehberi-kart.png');
  if (downloaded) {
    return { status: 'shared', notice: 'Görsel kart PNG olarak indirildi.' };
  }
  return { status: 'failed', notice: 'Görsel kart kaydedilemedi.' };
};

export const executeSystemShare = async (payload: SharePayload): Promise<ShareActionOutcome> => {
  try {
    if (Capacitor.isNativePlatform()) {
      let files: string[] | undefined;
      if (payload.renderCustomImageBase64) {
        const customPng = await payload.renderCustomImageBase64('default');
        if (customPng) {
          const uri = await writeCachePngAndGetUri(customPng, 'mumin-kart');
          if (uri) files = [uri];
        }
      }
      await Share.share({
        title: payload.title,
        text: payload.text,
        files,
        dialogTitle: 'Paylaş',
      });
      return { status: 'shared' };
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      if (payload.renderCustomImageBase64 && navigator.canShare) {
        const customPng = await payload.renderCustomImageBase64('default');
        if (customPng) {
          const file = new File([base64ToBlob(customPng)], 'mumin-rehberi-kart.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: payload.title,
              text: payload.text,
              files: [file],
            });
            return { status: 'shared' };
          }
        }
      }
      await navigator.share({
        title: payload.title,
        text: payload.text,
      });
      return { status: 'shared' };
    }
  } catch (err: unknown) {
    const msg = String((err as { message?: string })?.message || '').toLowerCase();
    if (msg.includes('abort') || msg.includes('cancel')) {
      return { status: 'cancelled' };
    }
  }

  const ok = await copyPlainText(payload.text);
  return ok
    ? { status: 'copied', notice: 'Paylaşım metni panoya kopyalandı.' }
    : { status: 'failed', notice: 'Paylaşım başlatılamadı.' };
};

// --- Global Share Sheet Controller ---

type ShareSheetRequest = {
  payload: SharePayload;
  resolve: (result: ShareResultStatus) => void;
};

type ShareSheetListener = (req: ShareSheetRequest | null) => void;

let activeListener: ShareSheetListener | null = null;
let pendingRequest: ShareSheetRequest | null = null;

export const registerShareSheetListener = (listener: ShareSheetListener): (() => void) => {
  activeListener = listener;
  if (pendingRequest) {
    listener(pendingRequest);
  }
  return () => {
    if (activeListener === listener) {
      activeListener = null;
    }
  };
};

export const openShareSheet = (payload: SharePayload): Promise<ShareResultStatus> => {
  return new Promise((resolve) => {
    if (pendingRequest) {
      pendingRequest.resolve('cancelled');
    }
    const req: ShareSheetRequest = { payload, resolve };
    pendingRequest = req;
    if (activeListener) {
      activeListener(req);
    } else {
      // Fallback if ShareSheetModal isn't mounted yet
      executeSystemShare(payload).then((res) => {
        if (pendingRequest === req) pendingRequest = null;
        resolve(res.status);
      });
    }
  });
};

export const clearPendingShareRequest = () => {
  pendingRequest = null;
};

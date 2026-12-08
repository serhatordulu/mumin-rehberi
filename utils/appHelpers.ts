import { normalizeTurkishSearch } from '../data/turkey_data';
import { openShareSheet, copyPlainText, ShareResultStatus } from '../services/shareService';

export { normalizeTurkishSearch };

export const stripArabicDiacritics = (text: string): string =>
  (text || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();

export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  return copyPlainText(text);
};

export const shareOrCopyText = async (opts: {
  title: string;
  text: string;
  arabic?: string;
  subtitle?: string;
}): Promise<ShareResultStatus> => {
  return openShareSheet({
    title: opts.title,
    text: opts.text,
    arabic: opts.arabic,
    subtitle: opts.subtitle,
  });
};

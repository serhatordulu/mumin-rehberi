import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || '').replace(/^['"]|['"]$/g, '').trim() || 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL =
  (process.env.GEMINI_FALLBACK_MODEL || '').replace(/^['"]|['"]$/g, '').trim() ||
  'gemini-3.1-flash-lite';
const MAX_QUESTION_LENGTH = 1500;
const MAX_TOPIC_LENGTH = 60;
const GOLD_CACHE_TTL_MS = 15 * 60 * 1000;
const ASK_MAX_OUTPUT_TOKENS = 800;
const STREAM_MAX_OUTPUT_TOKENS = 1500;
const parsedDailyLimit = Number(process.env.DAILY_GEMINI_LIMIT);
const DAILY_GEMINI_LIMIT =
  Number.isFinite(parsedDailyLimit) && parsedDailyLimit > 0
    ? Math.floor(parsedDailyLimit)
    : 3000;

interface IncomingHistoryItem {
  role?: unknown;
  text?: unknown;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();

let dailyGeminiUsage: { dateKey: string; count: number } = {
  dateKey: new Date().toISOString().slice(0, 10),
  count: 0,
};

const consumeDailyGeminiQuota = (): boolean => {
  const todayKey = new Date().toISOString().slice(0, 10);
  if (dailyGeminiUsage.dateKey !== todayKey) {
    dailyGeminiUsage = { dateKey: todayKey, count: 0 };
  }
  if (dailyGeminiUsage.count >= DAILY_GEMINI_LIMIT) {
    return false;
  }
  dailyGeminiUsage.count += 1;
  return true;
};

let cachedGoldPrice: { price: number; source: string; updatedAt: number } | null = null;

const ALLOWED_NATIVE_ORIGINS = new Set([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : []),
]);

const getClientIp = (req: Request): string => {
  return req.ip || req.socket.remoteAddress || 'unknown';
};

const createRateLimiter = (scope: string, maxRequests: number, windowMs: number) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (rateLimitStore.size > 500) {
      for (const [key, bucket] of rateLimitStore.entries()) {
        if (bucket.resetAt <= now) {
          rateLimitStore.delete(key);
        }
      }
    }

    const bucketKey = `${scope}:${getClientIp(req)}`;
    const current = rateLimitStore.get(bucketKey);

    if (!current || current.resetAt <= now) {
      rateLimitStore.set(bucketKey, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (current.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Çok fazla istek gönderildi. Lütfen kısa bir süre bekleyip tekrar deneyin.',
      });
      return;
    }

    current.count += 1;
    next();
  };
};

const getAI = (): GoogleGenAI | null => {
  const apiKey = (process.env.GEMINI_API_KEY || '').replace(/^['"]|['"]$/g, '').trim();
  if (!apiKey || apiKey === 'undefined' || apiKey === 'null') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const formatGeminiError = (error: unknown): { status: number; message: string; reason?: string } => {
  const errObj = error as {
    status?: unknown;
    code?: unknown;
    name?: unknown;
    message?: unknown;
    cause?: { code?: unknown; message?: unknown };
  } | null;
  const numericStatus =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number'
        ? errObj.code
        : undefined;
  const causeCode = typeof errObj?.cause?.code === 'string' ? errObj.cause.code : undefined;
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const lower = rawMessage.toLowerCase();

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    console.warn('Gemini auth error:', rawMessage.slice(0, 200));
    return {
      status: 503,
      reason: 'service_unavailable',
      message: 'Servis şu anda kullanılamıyor.',
    };
  }

  if (
    numericStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota_exceeded') ||
    lower.includes('429')
  ) {
    console.warn('Gemini quota warning:', rawMessage.slice(0, 200));
    return {
      status: 429,
      reason: 'quota',
      message: 'Servis şu anda yoğun. Lütfen daha sonra tekrar deneyin.',
    };
  }

  if (numericStatus === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      reason: 'model_not_found',
      message: 'Seçili yapay zeka modeli şu anda kullanılamıyor. Lütfen daha sonra tekrar deneyin.',
    };
  }

  if (numericStatus === 400 || lower.includes('invalid_argument')) {
    return {
      status: 400,
      reason: 'invalid_argument',
      message: 'İstek parametreleri geçersiz. Lütfen sorunuzu kısaltıp tekrar deneyin.',
    };
  }

  if (
    lower.includes('abort') ||
    lower.includes('timeout') ||
    causeCode === 'ETIMEDOUT' ||
    causeCode === 'UND_ERR_CONNECT_TIMEOUT'
  ) {
    return {
      status: 504,
      reason: causeCode || 'timeout',
      message: 'Yapay zeka servisi zaman aşımına uğradı. Lütfen tekrar deneyin.',
    };
  }

  const isTransient =
    numericStatus === 500 ||
    numericStatus === 503 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded');

  if (isTransient) {
    return {
      status: 503,
      reason: numericStatus ? `http_${numericStatus}` : 'unavailable',
      message: 'Yapay zeka servisi şu anda yoğun. Lütfen birkaç saniye sonra tekrar deneyin.',
    };
  }

  return {
    status: 502,
    reason: causeCode || (numericStatus ? `http_${numericStatus}` : (typeof errObj?.name === 'string' ? errObj.name : 'upstream_error')),
    message: 'Dini asistan servisine şu anda ulaşılamıyor. Lütfen tekrar deneyin.',
  };
};

const isRetryableGeminiError = (error: unknown): boolean => {
  const formatted = formatGeminiError(error);
  return (
    formatted.reason !== 'service_unavailable' &&
    (formatted.status === 503 || formatted.status === 502 || formatted.status === 504)
  );
};

const shouldFallbackGeminiModel = (error: unknown): boolean => {
  const formatted = formatGeminiError(error);
  return (
    formatted.reason !== 'service_unavailable' &&
    (formatted.status === 503 ||
      formatted.status === 502 ||
      formatted.status === 504 ||
      formatted.status === 404 ||
      formatted.status === 429)
  );
};

const buildGeminiConfig = (
  model: string,
  options: {
    systemInstruction: string;
    maxOutputTokens: number;
    abortSignal: AbortSignal;
  }
) => {
  const config: {
    systemInstruction: string;
    maxOutputTokens: number;
    abortSignal: AbortSignal;
    thinkingConfig?: { thinkingLevel: ThinkingLevel };
  } = {
    systemInstruction: options.systemInstruction,
    maxOutputTokens: options.maxOutputTokens,
    abortSignal: options.abortSignal,
  };

  if (
    model === 'gemini-4-hydrogen' ||
    model === 'gemini-4-neon' ||
    model === 'gemini-4-argon' ||
    model === 'gemini-4-carbon'
  ) {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }

  return config;
};

const sleepWithAbort = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });

const sanitizeTopic = (rawTopic: unknown): string | undefined => {
  if (typeof rawTopic !== 'string') return undefined;
  const cleaned = rawTopic
    .replace(/[\r\n\t"'`\\<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TOPIC_LENGTH);
  return cleaned || undefined;
};

const buildSystemInstruction = (streaming: boolean, topic?: string): string => {
  const topicNote = topic
    ? `Kullanıcı şu konu başlığı altında soru sormaktadır: [${topic}]. Yanıtı bu konu bağlamına uygun şekilde odakla.\n`
    : '';

  if (streaming) {
    return `Sen bilgili, nazik, samimi ve Ehl-i Sünnet hassasiyetine sahip bir İslami asistansın.
${topicNote}Kurallar:
1. Yanıtın Türkçe, akıcı, anlaşılır ve dengeli olsun; gereksiz uzunluktan kaçın.
2. Gerektiğinde kısa başlıklar (**Başlık**) ve madde işaretleri (- ) kullanarak okunaklı yapı kur.
3. İlgili ayet meali veya sahih hadis paylaşırken yanıtın sonunda mutlaka ayrı bir satırda "**Kaynak / Referans:** ..." biçiminde kısa kaynak belirt (sure/ayet numarası veya hadis kitabı).
4. Fıkhî ihtilaflarda birleştirici ve mutedil bir üslup kullan; yalnızca dini ve ahlaki rehberlik konularında yanıt ver.`;
  }

  return `Sen bilgili, nazik ve Ehl-i Sünnet hassasiyetine sahip bir İslami asistansın.
${topicNote}Kurallar:
1. Cevabın kısa, net ve anlaşılır olsun (maksimum 3-4 cümle).
2. Mümkünse "**Kaynak / Referans:** ..." satırıyla ayet veya hadis kaynağı belirt.
3. Tartışmalı konularda birleştirici ol; yalnızca dini konularda cevap ver.`;
};

const MAX_TOTAL_HISTORY_CHARS = 6000;

const buildConversationContents = (
  question: string,
  rawHistory: unknown
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> => {
  const historyList = Array.isArray(rawHistory) ? (rawHistory as IncomingHistoryItem[]) : [];
  const filtered = historyList
    .slice(-6)
    .filter(
      (item): item is { role: 'user' | 'model'; text: string } =>
        (item?.role === 'user' || item?.role === 'model') &&
        typeof item?.text === 'string' &&
        item.text.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 1400),
    }));

  // En yeni mesajlara öncelik vererek toplam geçmiş karakter sayısını 6000 ile sınırla
  const boundedReversed: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  let totalChars = 0;

  for (let i = filtered.length - 1; i >= 0; i--) {
    const remainingBudget = MAX_TOTAL_HISTORY_CHARS - totalChars;
    if (remainingBudget <= 0) break;

    const item = filtered[i];
    const slicedText = item.text.length > remainingBudget ? item.text.slice(-remainingBudget) : item.text;
    totalChars += slicedText.length;
    boundedReversed.push({
      role: item.role,
      parts: [{ text: slicedText }],
    });
  }

  const sanitizedHistory = boundedReversed.reverse();

  return [
    ...sanitizedHistory,
    {
      role: 'user',
      parts: [{ text: question }],
    },
  ];
};

const parseTurkishNumber = (val: unknown): number => {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val !== 'string') return 0;

  let v = val.replace(/[^0-9.,]/g, '').trim();
  if (!v) return 0;

  if (v.includes('.') && v.includes(',')) {
    v = v.replace(/\./g, '').replace(',', '.');
  } else if (v.includes(',')) {
    v = v.replace(',', '.');
  }

  const parsed = parseFloat(v);
  return Number.isFinite(parsed) ? parsed : 0;
};

const isReasonableGoldPrice = (price: number): boolean =>
  Number.isFinite(price) && price >= 100 && price <= 1000000;

const TROY_OUNCE_IN_GRAMS = 31.1034768;

const extractTruncgilGramGold = (data: Record<string, unknown> | null | undefined): number => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 0;
  const candidateKeys = ['GRA', 'gram-altin', 'Gram Altın', 'altin-gram', 'HAS', 'gram-has-altin'];
  for (const key of candidateKeys) {
    const entry = data[key] as Record<string, unknown> | undefined;
    if (!entry || typeof entry !== 'object') continue;
    const rawPrice =
      entry['Selling'] ?? entry['Satış'] ?? entry['satis'] ?? entry['Buying'] ?? entry['Alış'];
    const parsed = parseTurkishNumber(rawPrice);
    if (isReasonableGoldPrice(parsed)) {
      return parsed;
    }
  }
  return 0;
};

const fetchWithTimeout = async (url: string, timeoutMs = 4500): Promise<globalThis.Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; MuminRehberi/1.0)',
      },
    });
  } finally {
    clearTimeout(timer);
  }
};

const fetchLiveGoldPriceFromVettedSources = async (): Promise<{
  price: number;
  source: string;
} | null> => {
  for (const url of [
    'https://finans.truncgil.com/v4/today.json',
    'https://finans.truncgil.com/today.json',
  ]) {
    try {
      const res = await fetchWithTimeout(url, 4500);
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        const parsed = extractTruncgilGramGold(data);
        if (isReasonableGoldPrice(parsed)) {
          return { price: Math.round(parsed * 100) / 100, source: 'truncgil' };
        }
      }
    } catch {
      // Try next source
    }
  }

  for (const url of [
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json',
    'https://latest.currency-api.pages.dev/v1/currencies/xau.json',
  ]) {
    try {
      const res = await fetchWithTimeout(url, 4500);
      if (res.ok) {
        const data = (await res.json()) as { xau?: { try?: unknown } };
        const xauTry = typeof data?.xau?.try === 'number' ? data.xau.try : Number(data?.xau?.try);
        if (Number.isFinite(xauTry) && xauTry > 0) {
          const gramTry = Math.round((xauTry / TROY_OUNCE_IN_GRAMS) * 100) / 100;
          if (isReasonableGoldPrice(gramTry)) {
            return { price: gramTry, source: 'xau_spot' };
          }
        }
      }
    } catch {
      // Try next CDN mirror
    }
  }

  return null;
};

interface MarketRatesSnapshot {
  goldGram24: number;
  silverGram: number;
  usd: number;
  eur: number;
  gbp: number;
  sar: number;
  source: string;
  updatedAt: number;
}

let cachedMarketRates: MarketRatesSnapshot | null = null;

const isReasonableSilverPrice = (price: number): boolean =>
  Number.isFinite(price) && price >= 2 && price <= 50000;

const isReasonableFxRate = (rate: number): boolean =>
  Number.isFinite(rate) && rate >= 1 && rate <= 2000;

const extractTruncgilEntryPrice = (
  data: Record<string, unknown>,
  candidateKeys: string[],
  validator: (n: number) => boolean
): number => {
  for (const key of candidateKeys) {
    const entry = data[key] as Record<string, unknown> | undefined;
    if (!entry || typeof entry !== 'object') continue;
    const rawPrice =
      entry['Selling'] ?? entry['Satış'] ?? entry['satis'] ?? entry['Buying'] ?? entry['Alış'];
    const parsed = parseTurkishNumber(rawPrice);
    if (validator(parsed)) {
      return Math.round(parsed * 100) / 100;
    }
  }
  return 0;
};

const fetchLiveMarketRatesFromVettedSources = async (): Promise<Omit<MarketRatesSnapshot, 'updatedAt'> | null> => {
  let goldGram24 = 0;
  let silverGram = 0;
  let usd = 0;
  let eur = 0;
  let gbp = 0;
  let sar = 0;
  let source = '';

  for (const url of [
    'https://finans.truncgil.com/v4/today.json',
    'https://finans.truncgil.com/today.json',
  ]) {
    try {
      const res = await fetchWithTimeout(url, 4500);
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        if (data && typeof data === 'object' && !Array.isArray(data)) {
          const g = extractTruncgilGramGold(data);
          if (isReasonableGoldPrice(g)) {
            goldGram24 = Math.round(g * 100) / 100;
            source = 'truncgil';
          }
          const s = extractTruncgilEntryPrice(
            data,
            ['GUM', 'gumus', 'Gümüş', 'gram-gumus', 'Gram Gümüş'],
            isReasonableSilverPrice
          );
          if (s > 0) silverGram = s;
          const u = extractTruncgilEntryPrice(data, ['USD', 'usd'], isReasonableFxRate);
          if (u > 0) usd = u;
          const e = extractTruncgilEntryPrice(data, ['EUR', 'eur'], isReasonableFxRate);
          if (e > 0) eur = e;
          const gb = extractTruncgilEntryPrice(data, ['GBP', 'gbp'], isReasonableFxRate);
          if (gb > 0) gbp = gb;
          const sa = extractTruncgilEntryPrice(data, ['SAR', 'sar'], isReasonableFxRate);
          if (sa > 0) sar = sa;
          if (goldGram24 > 0 && usd > 0 && eur > 0 && silverGram > 0) {
            return { goldGram24, silverGram, usd, eur, gbp, sar, source: source || 'truncgil' };
          }
          break;
        }
      }
    } catch {
      // Try next source
    }
  }

  for (const url of [
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/try.json',
    'https://latest.currency-api.pages.dev/v1/currencies/try.json',
  ]) {
    try {
      const res = await fetchWithTimeout(url, 4500);
      if (res.ok) {
        const payload = (await res.json()) as { try?: Record<string, unknown> };
        const rates = payload?.try;
        if (rates && typeof rates === 'object') {
          const inv = (code: string) => {
            const val = Number(rates[code]);
            return Number.isFinite(val) && val > 0 ? 1 / val : 0;
          };
          if (!goldGram24) {
            const xauTry = inv('xau');
            const gram = Math.round((xauTry / TROY_OUNCE_IN_GRAMS) * 100) / 100;
            if (isReasonableGoldPrice(gram)) {
              goldGram24 = gram;
              source = source ? `${source}+spot` : 'currency_api';
            }
          }
          if (!silverGram) {
            const xagTry = inv('xag');
            const gram = Math.round((xagTry / TROY_OUNCE_IN_GRAMS) * 100) / 100;
            if (isReasonableSilverPrice(gram)) silverGram = gram;
          }
          if (!usd) {
            const val = Math.round(inv('usd') * 100) / 100;
            if (isReasonableFxRate(val)) usd = val;
          }
          if (!eur) {
            const val = Math.round(inv('eur') * 100) / 100;
            if (isReasonableFxRate(val)) eur = val;
          }
          if (!gbp) {
            const val = Math.round(inv('gbp') * 100) / 100;
            if (isReasonableFxRate(val)) gbp = val;
          }
          if (!sar) {
            const val = Math.round(inv('sar') * 100) / 100;
            if (isReasonableFxRate(val)) sar = val;
          }
          if (goldGram24 > 0) {
            return { goldGram24, silverGram, usd, eur, gbp, sar, source: source || 'currency_api' };
          }
        }
      }
    } catch {
      // Try next mirror
    }
  }

  if (goldGram24 > 0) {
    return { goldGram24, silverGram, usd, eur, gbp, sar, source: source || 'truncgil' };
  }

  return null;
};

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Permissions-Policy',
        'geolocation=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self)'
      );
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'self'",
          "base-uri 'self'",
          "object-src 'none'",
          "frame-ancestors 'self'",
          "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' data: https://fonts.gstatic.com",
          "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://server.arcgisonline.com",
          "media-src 'self' blob: https://cdn.islamic.network https://*.mp3quran.net",
          "connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://api.alquran.cloud https://cdn.islamic.network https://*.mp3quran.net https://cdn.jsdelivr.net https://latest.currency-api.pages.dev https://nominatim.openstreetmap.org https://overpass-api.de https://overpass.kumi.systems https://maps.mail.ru https://api.aladhan.com https://ezanvakti.emushaf.net https://server.arcgisonline.com https://*.tile.openstreetmap.org https://finans.truncgil.com",
          "worker-src 'self' blob:",
        ].join('; ')
      );
    } else {
      res.setHeader(
        'Permissions-Policy',
        'accelerometer=*, gyroscope=*, magnetometer=*, geolocation=*'
      );
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

    const origin = req.headers.origin;
    if (origin && ALLOWED_NATIVE_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use(express.json({ limit: '64kb' }));

  const geminiLimiter = createRateLimiter('gemini', 25, 60 * 1000);
  const marketLimiter = createRateLimiter('market', 60, 60 * 1000);

  app.get('/api/market/gold', marketLimiter, async (_req, res) => {
    const now = Date.now();
    if (cachedGoldPrice && now - cachedGoldPrice.updatedAt < GOLD_CACHE_TTL_MS) {
      res.json({
        price: cachedGoldPrice.price,
        source: cachedGoldPrice.source,
        updatedAt: cachedGoldPrice.updatedAt,
        cached: true,
      });
      return;
    }

    const live = await fetchLiveGoldPriceFromVettedSources();
    if (live) {
      cachedGoldPrice = {
        price: live.price,
        source: live.source,
        updatedAt: now,
      };
      res.json({
        price: cachedGoldPrice.price,
        source: cachedGoldPrice.source,
        updatedAt: cachedGoldPrice.updatedAt,
        cached: false,
      });
      return;
    }

    if (cachedGoldPrice) {
      res.json({
        price: cachedGoldPrice.price,
        source: cachedGoldPrice.source,
        updatedAt: cachedGoldPrice.updatedAt,
        cached: true,
      });
      return;
    }

    res.status(503).json({
      error: 'Canlı altın kuru şu anda alınamıyor. Lütfen manuel fiyat girin.',
    });
  });

  app.get('/api/market/rates', marketLimiter, async (_req, res) => {
    const now = Date.now();
    if (cachedMarketRates && now - cachedMarketRates.updatedAt < GOLD_CACHE_TTL_MS) {
      res.json({ ...cachedMarketRates, cached: true });
      return;
    }

    const live = await fetchLiveMarketRatesFromVettedSources();
    if (live) {
      cachedMarketRates = {
        ...live,
        updatedAt: now,
      };
      cachedGoldPrice = {
        price: live.goldGram24,
        source: live.source,
        updatedAt: now,
      };
      res.json({ ...cachedMarketRates, cached: false });
      return;
    }

    if (cachedMarketRates) {
      res.json({ ...cachedMarketRates, cached: true });
      return;
    }

    res.status(503).json({
      error: 'Canlı piyasa kurları şu anda alınamıyor. Lütfen manuel fiyat girin.',
    });
  });

  app.post('/api/gemini/ask', geminiLimiter, async (req, res) => {
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const topic = sanitizeTopic(req.body?.topic);

    if (!rawQuestion) {
      res.status(400).json({ error: 'Lütfen geçerli bir soru girin.' });
      return;
    }
    if (rawQuestion.length > MAX_QUESTION_LENGTH) {
      res.status(400).json({
        error: `Soru en fazla ${MAX_QUESTION_LENGTH} karakter olabilir.`,
      });
      return;
    }

    const ai = getAI();
    if (!ai) {
      console.warn('Gemini ask unavailable: GEMINI_API_KEY is missing.');
      res.status(503).json({
        error: 'Servis şu anda kullanılamıyor.',
      });
      return;
    }

    if (!consumeDailyGeminiQuota()) {
      console.warn('Gemini daily global limit reached:', DAILY_GEMINI_LIMIT);
      res.status(429).json({
        error: 'Günlük toplam yapay zeka istek sınırına ulaşıldı. Lütfen yarın tekrar deneyin.',
      });
      return;
    }

    let clientClosed = false;
    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) {
        clientClosed = true;
        controller.abort('client_closed');
      }
    };
    res.on('close', onClose);
    const timeoutTimer = setTimeout(() => controller.abort('timeout'), 35000);
    const conversationContents = buildConversationContents(rawQuestion, req.body?.history);
    const systemInstruction = buildSystemInstruction(false, topic);

    const askWithModel = (model: string, signal: AbortSignal) =>
      ai.models.generateContent({
        model,
        contents: conversationContents,
        config: buildGeminiConfig(model, {
          systemInstruction,
          maxOutputTokens: ASK_MAX_OUTPUT_TOKENS,
          abortSignal: signal,
        }),
      });

    const primaryAttemptController = new AbortController();
    const onOverallAbort = () =>
      primaryAttemptController.abort(controller.signal.reason || 'aborted');
    controller.signal.addEventListener('abort', onOverallAbort, { once: true });
    const primaryTimer = setTimeout(() => {
      primaryAttemptController.abort('primary_timeout');
    }, 18000);

    try {
      let response;
      try {
        response = await askWithModel(GEMINI_MODEL, primaryAttemptController.signal);
      } catch (primaryError) {
        clearTimeout(primaryTimer);
        if (
          clientClosed ||
          controller.signal.reason === 'client_closed' ||
          controller.signal.reason === 'timeout'
        ) {
          throw primaryError;
        }

        const timedOutPrimary = primaryAttemptController.signal.reason === 'primary_timeout';
        const canFallbackModel =
          GEMINI_FALLBACK_MODEL &&
          GEMINI_FALLBACK_MODEL !== GEMINI_MODEL &&
          (timedOutPrimary || shouldFallbackGeminiModel(primaryError));

        if (canFallbackModel) {
          console.warn(
            `Gemini ask fallback (${GEMINI_MODEL} -> ${GEMINI_FALLBACK_MODEL}):`,
            timedOutPrimary ? 'primary_timeout' : formatGeminiError(primaryError).reason
          );
          response = await askWithModel(GEMINI_FALLBACK_MODEL, controller.signal);
        } else if (isRetryableGeminiError(primaryError)) {
          await sleepWithAbort(600, controller.signal);
          response = await askWithModel(GEMINI_MODEL, controller.signal);
        } else {
          throw primaryError;
        }
      } finally {
        clearTimeout(primaryTimer);
        controller.signal.removeEventListener('abort', onOverallAbort);
      }

      const text = response.text?.trim();
      if (!text) {
        if (!clientClosed && !res.writableEnded) {
          res.status(502).json({ error: 'Cevap alınamadı.' });
        }
        return;
      }

      if (!clientClosed && !res.writableEnded) {
        res.json({ text });
      }
    } catch (error) {
      if (clientClosed || controller.signal.reason === 'client_closed') {
        return;
      }
      const formatted = formatGeminiError(error);
      if (controller.signal.reason !== 'timeout') {
        console.warn('Gemini ask warning:', formatted.reason || formatted.status);
      }
      if (!res.writableEnded) {
        res.status(formatted.status).json({ error: formatted.message, reason: formatted.reason });
      }
    } finally {
      clearTimeout(timeoutTimer);
      res.off('close', onClose);
    }
  });

  app.post('/api/gemini/stream', geminiLimiter, async (req, res) => {
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const topic = sanitizeTopic(req.body?.topic);

    if (!rawQuestion) {
      res.status(400).json({ error: 'Lütfen geçerli bir soru girin.' });
      return;
    }
    if (rawQuestion.length > MAX_QUESTION_LENGTH) {
      res.status(400).json({
        error: `Soru en fazla ${MAX_QUESTION_LENGTH} karakter olabilir.`,
      });
      return;
    }

    const ai = getAI();
    if (!ai) {
      console.warn('Gemini stream unavailable: GEMINI_API_KEY is missing.');
      res.status(503).json({
        error: 'Servis şu anda kullanılamıyor.',
      });
      return;
    }

    if (!consumeDailyGeminiQuota()) {
      console.warn('Gemini daily global limit reached:', DAILY_GEMINI_LIMIT);
      res.status(429).json({
        error: 'Günlük toplam yapay zeka istek sınırına ulaşıldı. Lütfen yarın tekrar deneyin.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    let clientClosed = false;
    const clientController = new AbortController();
    const streamAttemptController = new AbortController();
    const onClientAbort = () => streamAttemptController.abort(clientController.signal.reason || 'client_closed');
    clientController.signal.addEventListener('abort', onClientAbort, { once: true });

    const onClose = () => {
      if (!res.writableEnded) {
        clientClosed = true;
        clientController.abort('client_closed');
      }
    };
    res.on('close', onClose);

    const overallTimeout = setTimeout(() => {
      clientController.abort('timeout');
    }, 45000);

    const keepaliveInterval = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 4000);

    const conversationContents = buildConversationContents(rawQuestion, req.body?.history);
    const systemInstruction = buildSystemInstruction(true, topic);
    let emittedText = false;
    let firstChunkTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      if (!emittedText && !clientClosed) {
        streamAttemptController.abort('first_chunk_timeout');
      }
    }, 5500);

    const runFallbackGenerate = async (tryPrimaryFirst: boolean) => {
      const hasDistinctFallback =
        Boolean(GEMINI_FALLBACK_MODEL) && GEMINI_FALLBACK_MODEL !== GEMINI_MODEL;
      const candidateModels = hasDistinctFallback
        ? tryPrimaryFirst
          ? [GEMINI_MODEL, GEMINI_FALLBACK_MODEL]
          : [GEMINI_FALLBACK_MODEL]
        : [GEMINI_MODEL, GEMINI_MODEL];

      let lastErr: unknown = null;
      for (let i = 0; i < candidateModels.length; i++) {
        const targetModel = candidateModels[i];
        if (clientClosed || clientController.signal.aborted) return;
        if (i > 0) {
          if (targetModel !== GEMINI_MODEL) {
            console.warn(
              `Gemini stream fallback (${GEMINI_MODEL} -> ${targetModel}):`,
              lastErr ? formatGeminiError(lastErr).reason : 'fallback'
            );
          } else {
            await sleepWithAbort(700, clientController.signal);
          }
        } else if (targetModel !== GEMINI_MODEL) {
          console.warn(`Gemini stream fallback (${GEMINI_MODEL} -> ${targetModel})`);
        }

        try {
          const fallbackResponse = await ai.models.generateContent({
            model: targetModel,
            contents: conversationContents,
            config: buildGeminiConfig(targetModel, {
              systemInstruction,
              maxOutputTokens: STREAM_MAX_OUTPUT_TOKENS,
              abortSignal: clientController.signal,
            }),
          });
          const fallbackText = fallbackResponse.text?.trim();
          if (!clientClosed && !res.writableEnded) {
            if (fallbackText) {
              res.write(`data: ${JSON.stringify({ text: fallbackText })}\n\n`);
            } else {
              res.write(`data: ${JSON.stringify({ error: 'Yanıt üretilemedi. Lütfen tekrar deneyin.' })}\n\n`);
            }
            res.write('data: [DONE]\n\n');
            res.end();
          }
          return;
        } catch (err) {
          lastErr = err;
          if (!shouldFallbackGeminiModel(err) || i === candidateModels.length - 1) {
            throw err;
          }
        }
      }
      if (lastErr) throw lastErr;
    };

    try {
      const responseStream = await ai.models.generateContentStream({
        model: GEMINI_MODEL,
        contents: conversationContents,
        config: buildGeminiConfig(GEMINI_MODEL, {
          systemInstruction,
          maxOutputTokens: STREAM_MAX_OUTPUT_TOKENS,
          abortSignal: streamAttemptController.signal,
        }),
      });

      for await (const chunk of responseStream) {
        if (clientClosed) break;
        if (chunk.text) {
          if (!emittedText && firstChunkTimer) {
            clearTimeout(firstChunkTimer);
            firstChunkTimer = null;
          }
          emittedText = true;
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }

      if (firstChunkTimer) {
        clearTimeout(firstChunkTimer);
        firstChunkTimer = null;
      }

      if (!clientClosed && !res.writableEnded) {
        if (!emittedText) {
          await runFallbackGenerate(true);
        } else {
          res.write('data: [DONE]\n\n');
          res.end();
        }
      }
    } catch (error) {
      if (firstChunkTimer) {
        clearTimeout(firstChunkTimer);
        firstChunkTimer = null;
      }

      if (clientClosed || clientController.signal.reason === 'client_closed') {
        return;
      }

      const timedOutFirstChunk = streamAttemptController.signal.reason === 'first_chunk_timeout';
      const shouldFallbackOnTransient =
        !emittedText &&
        clientController.signal.reason !== 'timeout' &&
        (timedOutFirstChunk || shouldFallbackGeminiModel(error));

      if (shouldFallbackOnTransient) {
        try {
          await runFallbackGenerate(timedOutFirstChunk);
          return;
        } catch (fallbackErr) {
          if (clientClosed || clientController.signal.reason === 'client_closed') {
            return;
          }
          const formattedFallback = formatGeminiError(fallbackErr);
          if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ error: formattedFallback.message, reason: formattedFallback.reason })}\n\n`);
            res.end();
          }
          return;
        }
      }

      const formatted = formatGeminiError(error);
      if (clientController.signal.reason !== 'timeout') {
        console.warn('Gemini stream warning:', formatted.reason || formatted.status);
      }
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: formatted.message, reason: formatted.reason })}\n\n`);
        res.end();
      }
    } finally {
      if (firstChunkTimer) clearTimeout(firstChunkTimer);
      clearInterval(keepaliveInterval);
      clearTimeout(overallTimeout);
      clientController.signal.removeEventListener('abort', onClientAbort);
      res.off('close', onClose);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

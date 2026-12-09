import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export const GEMINI_MODEL = (process.env.GEMINI_MODEL || '').replace(/^['"]|['"]$/g, '').trim() || 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_MODEL =
  (process.env.GEMINI_FALLBACK_MODEL || '').replace(/^['"]|['"]$/g, '').trim() ||
  'gemini-3.1-flash-lite';
export const MAX_QUESTION_LENGTH = 1500;
export const MAX_TOPIC_LENGTH = 60;
export const GOLD_CACHE_TTL_MS = 15 * 60 * 1000;
export const ASK_MAX_OUTPUT_TOKENS = 800;
export const STREAM_MAX_OUTPUT_TOKENS = 1500;
const MAX_TOTAL_HISTORY_CHARS = 6000;

const parsedDailyLimit = Number(process.env.DAILY_GEMINI_LIMIT);
export const DAILY_GEMINI_LIMIT =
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

interface HttpBodyError {
  status: number;
  message: string;
}

const rateLimitStore = new Map<string, RateLimitBucket>();

let dailyGeminiUsage: { dateKey: string; count: number } = {
  dateKey: new Date().toISOString().slice(0, 10),
  count: 0,
};

export const consumeDailyGeminiQuota = (): boolean => {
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

export interface MarketRatesSnapshot {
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

const BASE_ALLOWED_ORIGINS = new Set<string>([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
]);

const getAllowedOrigins = (req?: IncomingMessage): Set<string> => {
  const allowed = new Set<string>(BASE_ALLOWED_ORIGINS);
  for (const rawHost of [req?.headers?.host, req?.headers?.['x-forwarded-host']]) {
    const host = (Array.isArray(rawHost) ? rawHost[0] : rawHost || '').split(',')[0].trim();
    if (host) {
      allowed.add(`https://${host}`);
      if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
        allowed.add(`http://${host}`);
      }
    }
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    allowed.add(`https://${vercelUrl.replace(/^https?:\/\//, '')}`);
  }
  const rawEnv = process.env.ALLOWED_ORIGINS;
  if (typeof rawEnv === 'string' && rawEnv.trim()) {
    for (const part of rawEnv.split(',')) {
      const candidate = part.trim();
      if (!candidate) continue;
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          allowed.add(parsed.origin);
        }
      } catch {
        // Ignore invalid origin entries
      }
    }
  }
  return allowed;
};

const isAllowedOrigin = (origin: string, req?: IncomingMessage): boolean => {
  if (getAllowedOrigins(req).has(origin)) return true;
  try {
    const parsed = new URL(origin);
    if (
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
      (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'capacitor:')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
};

export const getClientIp = (req: IncomingMessage): string => {
  const vercelIp = req.headers['x-vercel-forwarded-for'] ?? req.headers['x-real-ip'];
  if (typeof vercelIp === 'string' && vercelIp.trim()) {
    return vercelIp.split(',')[0].trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
};

export const sendJson = (res: ServerResponse, statusCode: number, payload: unknown): void => {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
};

export const applySecurityAndCorsHeaders = (
  req: IncomingMessage,
  res: ServerResponse
): boolean => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const origin = req.headers.origin;
  if (typeof origin === 'string' && isAllowedOrigin(origin, req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }

  return false;
};

export const checkRateLimit = (
  req: IncomingMessage,
  res: ServerResponse,
  scope: string,
  maxRequests: number,
  windowMs: number
): boolean => {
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
    return true;
  }

  if (current.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    sendJson(res, 429, {
      error: 'Çok fazla istek gönderildi. Lütfen kısa bir süre bekleyip tekrar deneyin.',
    });
    return false;
  }

  current.count += 1;
  return true;
};

export const readJsonBody = async (
  req: IncomingMessage,
  maxBytes = 64 * 1024
): Promise<Record<string, unknown>> => {
  const maybePreparsed = (req as IncomingMessage & { body?: unknown }).body;
  if (maybePreparsed !== undefined) {
    if (typeof maybePreparsed === 'string') {
      if (!maybePreparsed.trim()) return {};
      try {
        const parsed = JSON.parse(maybePreparsed) as unknown;
        return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      } catch {
        throw { status: 400, message: 'Geçersiz JSON istek gövdesi.' } satisfies HttpBodyError;
      }
    }
    if (Buffer.isBuffer(maybePreparsed)) {
      const str = maybePreparsed.toString('utf8').trim();
      if (!str) return {};
      try {
        const parsed = JSON.parse(str) as unknown;
        return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      } catch {
        throw { status: 400, message: 'Geçersiz JSON istek gövdesi.' } satisfies HttpBodyError;
      }
    }
    if (typeof maybePreparsed === 'object' && maybePreparsed !== null && !Array.isArray(maybePreparsed)) {
      return maybePreparsed as Record<string, unknown>;
    }
    return {};
  }

  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = () => {
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('error', onError);
    };

    const onData = (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        cleanup();
        reject({ status: 413, message: 'İstek boyutu sınırı aşıldı.' } satisfies HttpBodyError);
        return;
      }
      chunks.push(buf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw) as unknown;
        resolve(
          typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {}
        );
      } catch {
        reject({ status: 400, message: 'Geçersiz JSON istek gövdesi.' } satisfies HttpBodyError);
      }
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject({ status: 400, message: 'İstek gövdesi okunamadı.' } satisfies HttpBodyError);
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
  });
};

export const getAI = (): GoogleGenAI | null => {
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

export const formatGeminiError = (
  error: unknown
): { status: number; message: string; reason?: string } => {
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
    return {
      status: 429,
      reason: 'quota',
      message: 'Kullanım kotasına ulaşıldı. Lütfen kısa bir süre bekleyip tekrar deneyin.',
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
    reason:
      causeCode ||
      (numericStatus
        ? `http_${numericStatus}`
        : typeof errObj?.name === 'string'
          ? errObj.name
          : 'upstream_error'),
    message: 'Dini asistan servisine şu anda ulaşılamıyor. Lütfen tekrar deneyin.',
  };
};

export const isRetryableGeminiError = (error: unknown): boolean => {
  const formatted = formatGeminiError(error);
  return (
    formatted.reason !== 'service_unavailable' &&
    (formatted.status === 503 || formatted.status === 502 || formatted.status === 504)
  );
};

export const shouldFallbackGeminiModel = (error: unknown): boolean => {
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

export const buildGeminiConfig = (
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

export const sleepWithAbort = (ms: number, signal: AbortSignal): Promise<void> =>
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

export const sanitizeTopic = (rawTopic: unknown): string | undefined => {
  if (typeof rawTopic !== 'string') return undefined;
  const cleaned = rawTopic
    .replace(/[\r\n\t"'`\\<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TOPIC_LENGTH);
  return cleaned || undefined;
};

export const buildSystemInstruction = (streaming: boolean, topic?: string): string => {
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

export const buildConversationContents = (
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

export const getLiveGoldPricePayload = async (): Promise<{
  price: number;
  source: string;
  updatedAt: number;
  cached: boolean;
} | null> => {
  const now = Date.now();
  if (cachedGoldPrice && now - cachedGoldPrice.updatedAt < GOLD_CACHE_TTL_MS) {
    return {
      price: cachedGoldPrice.price,
      source: cachedGoldPrice.source,
      updatedAt: cachedGoldPrice.updatedAt,
      cached: true,
    };
  }

  const live = await fetchLiveGoldPriceFromVettedSources();
  if (live) {
    cachedGoldPrice = {
      price: live.price,
      source: live.source,
      updatedAt: now,
    };
    return {
      price: cachedGoldPrice.price,
      source: cachedGoldPrice.source,
      updatedAt: cachedGoldPrice.updatedAt,
      cached: false,
    };
  }

  if (cachedGoldPrice) {
    return {
      price: cachedGoldPrice.price,
      source: cachedGoldPrice.source,
      updatedAt: cachedGoldPrice.updatedAt,
      cached: true,
    };
  }

  return null;
};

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

export const getLiveMarketRatesPayload = async (): Promise<
  (MarketRatesSnapshot & { cached: boolean }) | null
> => {
  const now = Date.now();
  if (cachedMarketRates && now - cachedMarketRates.updatedAt < GOLD_CACHE_TTL_MS) {
    return { ...cachedMarketRates, cached: true };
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
    return { ...cachedMarketRates, cached: false };
  }

  if (cachedMarketRates) {
    return { ...cachedMarketRates, cached: true };
  }

  return null;
};

export { ThinkingLevel };

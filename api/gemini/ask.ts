import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ASK_MAX_OUTPUT_TOKENS,
  DAILY_GEMINI_LIMIT,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  MAX_QUESTION_LENGTH,
  applySecurityAndCorsHeaders,
  buildConversationContents,
  buildGeminiConfig,
  buildSystemInstruction,
  checkRateLimit,
  consumeDailyGeminiQuota,
  formatGeminiError,
  getAI,
  isRetryableGeminiError,
  readJsonBody,
  sanitizeTopic,
  sendJson,
  shouldFallbackGeminiModel,
  sleepWithAbort,
} from '../_lib/backendCore.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
  if (applySecurityAndCorsHeaders(req, res)) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Yalnızca POST yöntemi desteklenmektedir.' });
    return;
  }

  if (!checkRateLimit(req, res, 'gemini', 25, 60 * 1000)) {
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 64 * 1024);
  } catch (err) {
    const bodyErr = err as { status?: number; message?: string };
    sendJson(res, bodyErr?.status || 400, {
      error: bodyErr?.message || 'İstek gövdesi okunamadı.',
    });
    return;
  }

  const rawQuestion = typeof body?.question === 'string' ? body.question.trim() : '';
  const topic = sanitizeTopic(body?.topic);

  if (!rawQuestion) {
    sendJson(res, 400, { error: 'Lütfen geçerli bir soru girin.' });
    return;
  }
  if (rawQuestion.length > MAX_QUESTION_LENGTH) {
    sendJson(res, 400, {
      error: `Soru en fazla ${MAX_QUESTION_LENGTH} karakter olabilir.`,
    });
    return;
  }

  const ai = getAI();
  if (!ai) {
    console.warn('Gemini ask unavailable: GEMINI_API_KEY is missing.');
    sendJson(res, 503, {
      error: 'Servis şu anda kullanılamıyor.',
    });
    return;
  }

  if (!consumeDailyGeminiQuota()) {
    console.warn('Gemini daily global limit reached:', DAILY_GEMINI_LIMIT);
    sendJson(res, 429, {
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
  req.on('close', onClose);
  res.on('close', onClose);
  const timeoutTimer = setTimeout(() => controller.abort('timeout'), 35000);
  const conversationContents = buildConversationContents(rawQuestion, body?.history);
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
        sendJson(res, 502, { error: 'Cevap alınamadı.' });
      }
      return;
    }

    if (!clientClosed && !res.writableEnded) {
      sendJson(res, 200, { text });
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
      sendJson(res, formatted.status, {
        error: formatted.message,
        reason: formatted.reason,
      });
    }
  } finally {
    clearTimeout(timeoutTimer);
    req.off('close', onClose);
    res.off('close', onClose);
  }
  } catch (unhandled) {
    console.error('Unhandled /api/gemini/ask error:', unhandled);
    if (!res.writableEnded) {
      sendJson(res, 500, { error: 'Servis şu anda kullanılamıyor.' });
    }
  }
}
